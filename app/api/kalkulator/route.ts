import { PPH21_FREE_LIMIT } from "@/lib/chat/quota";
import {
  getActiveSubscription,
  getFeatureUsage,
  recordUserActivity,
  resolveQuotaSubject,
} from "@/lib/chat/quota-server";
import { calculatePph21, type Pph21Mode } from "@/lib/tax/pph21-calc";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

export const runtime = "nodejs";

const VALID_MODES = new Set<Pph21Mode>(["bulanan", "tahunan", "final", "tidak_final"]);

export async function POST(req: Request) {
  let body: { mode?: unknown; input?: unknown };
  try {
    body = (await req.json()) as { mode?: unknown; input?: unknown };
  } catch {
    return Response.json({ error: "Payload perhitungan tidak valid." }, { status: 400 });
  }

  const mode = typeof body.mode === "string" && VALID_MODES.has(body.mode as Pph21Mode)
    ? (body.mode as Pph21Mode)
    : null;
  if (!mode || !body.input || typeof body.input !== "object" || Array.isArray(body.input)) {
    return Response.json({ error: "Mode atau input kalkulator tidak valid." }, { status: 400 });
  }

  // Validate and calculate BEFORE consuming quota so invalid inputs do not waste allowance.
  let calculated;
  try {
    calculated = calculatePph21(mode, body.input as Record<string, unknown>);
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Input perhitungan tidak valid." },
      { status: 400 }
    );
  }

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return Response.json({ error: "Konfigurasi server belum lengkap." }, { status: 503 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { subjectType, subjectId, setCookie } = resolveQuotaSubject(req, user);
  const baseHeaders: HeadersInit = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    ...(setCookie ? { "Set-Cookie": setCookie } : {}),
  };

  if (user) {
    await recordUserActivity(admin, user);
  }

  let subscription = { active: false, planType: null as string | null, expiresAt: null as string | null };
  try {
    subscription = user ? await getActiveSubscription(admin, user.email) : subscription;
  } catch (err) {
    console.error("kalkulator_subscription_check_failed", err);
    return new Response(JSON.stringify({ error: "Status langganan gagal diperiksa." }), {
      status: 500,
      headers: baseHeaders,
    });
  }

  if (!subscription.active) {
    const { data: eventId, error: rpcError } = await admin.rpc("consume_feature_quota", {
      p_subject_type: subjectType,
      p_subject_id: subjectId,
      p_user_id: user?.id || null,
      p_email: user?.email?.toLowerCase() || null,
      p_subscribed: false,
      p_event_type: "pph21_calculation",
      p_limit: PPH21_FREE_LIMIT,
      p_window_start: null,
    });

    if (rpcError) {
      console.error("consume_feature_quota_failed", rpcError);
      return new Response(
        JSON.stringify({ error: "Fitur kalkulator sedang disiapkan. Silakan coba beberapa saat lagi." }),
        { status: 503, headers: baseHeaders }
      );
    }

    if (!eventId) {
      return new Response(
        JSON.stringify({
          code: "calculator_quota_exhausted",
          tier: subjectType === "guest" ? "guest" : "free",
          limit: PPH21_FREE_LIMIT,
          used: PPH21_FREE_LIMIT,
        }),
        { status: 403, headers: baseHeaders }
      );
    }
  }

  const usage = await getFeatureUsage(admin, subjectType, subjectId, "pph21_calculation").catch(() => ({
    used: 1,
  }));

  return new Response(
    JSON.stringify({
      ...calculated,
      calculator: subscription.active
        ? { limit: null, used: usage.used, remaining: null }
        : {
            limit: PPH21_FREE_LIMIT,
            used: usage.used,
            remaining: Math.max(0, PPH21_FREE_LIMIT - usage.used),
          },
    }),
    { status: 200, headers: baseHeaders }
  );
}
