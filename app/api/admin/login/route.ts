import { getAdminLoginEmail, isAdminEmail, isAdminUsername, isPasswordAdminSession } from "@/lib/auth/admin";
import { resolveEditorialSession } from "@/lib/auth/editorial-server";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const identifier = typeof body?.username === "string" ? body.username.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!identifier || !password || identifier.length > 150 || password.length > 500) {
      return json({ error: "Username/email atau password salah." }, 401);
    }

    const admin = createAdminClient();
    const supabase = await createClient();

    if (isAdminUsername(identifier)) {
      const adminEmail = getAdminLoginEmail();
      if (!adminEmail || !isAdminEmail(adminEmail)) {
        console.error("admin_login_not_configured");
        return json({ error: "Login admin belum dikonfigurasi pada server." }, 503);
      }

      const { data, error } = await supabase.auth.signInWithPassword({ email: adminEmail, password });
      if (error || !isPasswordAdminSession(data.user)) {
        if (data.session) await supabase.auth.signOut();
        return json({ error: "Username atau password salah." }, 401);
      }

      return json({ success: true, role: "admin" });
    }

    if (identifier.includes("@")) {
      const candidateEmail = identifier.toLowerCase();
      const { data: editor } = await admin
        .from("editorial_authors")
        .select("id, user_id, is_active")
        .eq("email", candidateEmail)
        .maybeSingle();

      if (!editor || !editor.is_active || !editor.user_id) {
        return json({ error: "Username/email atau password salah." }, 401);
      }

      const { data, error } = await supabase.auth.signInWithPassword({ email: candidateEmail, password });
      const session = data.user ? await resolveEditorialSession(admin, data.user) : null;
      if (error || !session) {
        if (data.session) await supabase.auth.signOut();
        return json({ error: "Username/email atau password salah." }, 401);
      }

      return json({ success: true, role: session.role });
    }

    return json({ error: "Username/email atau password salah." }, 401);
  } catch (error) {
    console.error("admin_login_failed", error);
    return json({ error: "Login admin gagal diproses." }, 500);
  }
}
