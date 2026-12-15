import { summarizePeriodTokens, type TokenBreakdownRow } from "@/lib/admin/pricing";
import { isPasswordAdminSession } from "@/lib/auth/admin";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

export const runtime = "nodejs";

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

interface RawMetricsRpc {
  timezone?: string;
  total_registered?: number;
  tokens?: {
    day?: TokenBreakdownRow[];
    month?: TokenBreakdownRow[];
    year?: TokenBreakdownRow[];
  };
  users?: {
    day?: Record<string, number>;
    month?: Record<string, number>;
    year?: Record<string, number>;
  };
  daily?: Array<{
    day: string;
    total_tokens: number;
    requests: number;
    active_users: number;
  }>;
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !isPasswordAdminSession(user)) {
      return json({ error: "Unauthorized: Admin access required" }, 401);
    }

    const admin = createAdminClient();
    const { data, error } = await admin.rpc("admin_usage_metrics", { p_tz: "Asia/Makassar" });

    if (error) {
      console.error("admin_usage_metrics_failed", error);
      const isMissingFn =
        error.code === "42883" ||
        error.code === "PGRST202" ||
        String(error.message || "").includes("admin_usage_metrics");
      return json(
        {
          error: isMissingFn
            ? "Fungsi analitik belum tersedia di Supabase. Jalankan migrasi SQL 202612160001 terlebih dahulu."
            : "Gagal memuat metrik penggunaan dari database.",
          code: isMissingFn ? "migration_missing" : "metrics_error",
        },
        isMissingFn ? 503 : 500
      );
    }

    const raw = (data || {}) as RawMetricsRpc;

    return json({
      success: true,
      data: {
        timezone: raw.timezone || "Asia/Makassar",
        total_registered: Number(raw.total_registered || 0),
        tokens: {
          day: summarizePeriodTokens(raw.tokens?.day),
          month: summarizePeriodTokens(raw.tokens?.month),
          year: summarizePeriodTokens(raw.tokens?.year),
        },
        users: {
          day: raw.users?.day || { active_users: 0, logins: 0, login_users: 0, new_registrations: 0, guest_chats: 0 },
          month: raw.users?.month || { active_users: 0, logins: 0, login_users: 0, new_registrations: 0, guest_chats: 0 },
          year: raw.users?.year || { active_users: 0, logins: 0, login_users: 0, new_registrations: 0, guest_chats: 0 },
        },
        daily: Array.isArray(raw.daily) ? raw.daily : [],
      },
    });
  } catch (err) {
    console.error("admin_metrics_get_failed", err);
    return json({ error: "Unexpected server error" }, 500);
  }
}
