import { buildQuotaSnapshot, recordUserActivity, resolveQuotaSubject } from "@/lib/chat/quota-server";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const admin = createAdminClient();
    const { subjectType, subjectId, setCookie } = resolveQuotaSubject(req, user);

    if (user) {
      await recordUserActivity(admin, user);
    }

    const snapshot = await buildQuotaSnapshot(admin, {
      user,
      subjectType,
      subjectId,
    });

    const headers = new Headers({
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    if (setCookie) headers.set("Set-Cookie", setCookie);

    return new Response(JSON.stringify(snapshot), { status: 200, headers });
  } catch (error) {
    console.error("quota_get_failed", error);
    return Response.json(
      { error: "Status kuota belum dapat dimuat." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
