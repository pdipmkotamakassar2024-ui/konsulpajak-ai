import { sanitizeImageUrl } from "@/lib/articles/helpers";
import { requireEditorialSession } from "@/lib/auth/editorial-server";

export const runtime = "nodejs";

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, context: RouteContext) {
  const auth = await requireEditorialSession(["admin"]);
  if (auth.response) return auth.response;

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return json({ error: "ID redaktur tidak valid." }, 400);
  }

  const { data: existing, error: fetchErr } = await auth.admin
    .from("editorial_authors")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr || !existing) {
    return json({ error: "Redaktur tidak ditemukan." }, 404);
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ error: "Payload tidak valid." }, 400);
  }

  if (existing.email === "redaksi@konsulpajak-ai.com" && body.is_active === true) {
    return json({ error: "Profil sistem bawaan tidak boleh diaktifkan untuk login." }, 400);
  }

  if (existing.email === auth.session.email && body.is_active === false) {
    return json({ error: "Anda tidak dapat menonaktifkan akun yang sedang dipakai." }, 400);
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (typeof body.display_name === "string" && body.display_name.trim().length >= 2) {
    updates.display_name = body.display_name.trim().slice(0, 80);
  }
  if (typeof body.role_title === "string") {
    updates.role_title = body.role_title.trim().slice(0, 80) || "Redaktur Pajak";
  }
  if (typeof body.bio === "string") {
    updates.bio = body.bio.trim().slice(0, 400);
  }
  if ("avatar_url" in body) {
    updates.avatar_url = sanitizeImageUrl(body.avatar_url);
  }
  if (body.role === "admin" || body.role === "redaktur") {
    updates.role = body.role;
  }
  if (typeof body.is_active === "boolean") {
    updates.is_active = body.is_active;
  }

  const newPassword = typeof body.new_password === "string" ? body.new_password : "";
  if (newPassword) {
    if (newPassword.length < 8) {
      return json({ error: "Password baru minimal 8 karakter." }, 400);
    }
    if (!existing.user_id) {
      return json({ error: "Akun redaktur belum tertaut ke auth user." }, 400);
    }
    const { error: pwErr } = await auth.admin.auth.admin.updateUserById(existing.user_id, {
      password: newPassword,
    });
    if (pwErr) {
      return json({ error: pwErr.message || "Gagal memperbarui password redaktur." }, 400);
    }
  }

  const { data, error } = await auth.admin
    .from("editorial_authors")
    .update(updates)
    .eq("id", id)
    .select("id, email, user_id, display_name, role_title, bio, avatar_url, role, is_active, created_at, updated_at")
    .single();

  if (error) {
    console.error("editor_patch_failed", error);
    return json({ error: "Gagal memperbarui data redaktur." }, 500);
  }

  return json({ success: true, data });
}
