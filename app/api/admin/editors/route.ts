import { sanitizeImageUrl } from "@/lib/articles/helpers";
import { requireEditorialSession } from "@/lib/auth/editorial-server";

export const runtime = "nodejs";

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET() {
  const auth = await requireEditorialSession(["admin"]);
  if (auth.response) return auth.response;

  const { data, error } = await auth.admin
    .from("editorial_authors")
    .select("id, email, user_id, display_name, role_title, bio, avatar_url, role, is_active, created_at, updated_at")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("editors_list_failed", error);
    return json({ error: "Gagal memuat data redaktur." }, 500);
  }

  return json({ success: true, data });
}

export async function POST(req: Request) {
  const auth = await requireEditorialSession(["admin"]);
  if (auth.response) return auth.response;

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const displayName = typeof body?.display_name === "string" ? body.display_name.trim() : "";
  const roleTitle = typeof body?.role_title === "string" && body.role_title.trim() ? body.role_title.trim().slice(0, 80) : "Redaktur Pajak";
  const bio = typeof body?.bio === "string" ? body.bio.trim().slice(0, 400) : "";
  const role = body?.role === "admin" ? "admin" : "redaktur";
  const password = typeof body?.password === "string" ? body.password : "";
  const avatarUrl = sanitizeImageUrl(body?.avatar_url);

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "Email redaktur tidak valid." }, 400);
  }
  if (email === "redaksi@konsulpajak-ai.com") {
    return json({ error: "Email sistem bawaan tidak boleh diubah menjadi akun login." }, 400);
  }
  if (displayName.length < 2 || displayName.length > 80) {
    return json({ error: "Nama tampilan redaktur harus 2-80 karakter." }, 400);
  }
  if (password.length < 8) {
    return json({ error: "Password awal redaktur minimal 8 karakter." }, 400);
  }

  try {
    const { data: existingList } = await auth.admin.auth.admin.listUsers({ perPage: 200 });
    const existingAuthUser = existingList?.users?.find(
      (u) => u.email?.toLowerCase() === email && u.app_metadata?.provider === "email"
    );

    let authUserId: string;
    if (existingAuthUser) {
      const { data: updatedUser, error: updateUserErr } = await auth.admin.auth.admin.updateUserById(
        existingAuthUser.id,
        {
          password,
          email_confirm: true,
          user_metadata: { name: displayName },
        }
      );
      if (updateUserErr || !updatedUser.user) {
        return json({ error: updateUserErr?.message || "Gagal memperbarui akun Supabase user." }, 400);
      }
      authUserId = updatedUser.user.id;
    } else {
      const { data: createdUser, error: createUserErr } = await auth.admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { name: displayName },
      });
      if (createUserErr || !createdUser.user) {
        return json(
          {
            error:
              createUserErr?.message ||
              "Akun gagal dibuat di Supabase Auth (pastikan email belum terdaftar lewat login Google).",
          },
          400
        );
      }
      authUserId = createdUser.user.id;
    }

    const { data, error } = await auth.admin
      .from("editorial_authors")
      .upsert(
        {
          email,
          user_id: authUserId,
          display_name: displayName,
          role_title: roleTitle,
          bio,
          avatar_url: avatarUrl,
          role,
          is_active: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "email" }
      )
      .select("id, email, user_id, display_name, role_title, bio, avatar_url, role, is_active, created_at, updated_at")
      .single();

    if (error) {
      console.error("editorial_author_upsert_failed", error);
      return json({ error: "Profil redaktur gagal disimpan." }, 500);
    }

    return json({ success: true, data }, 201);
  } catch (err) {
    console.error("editors_post_failed", err);
    return json({ error: "Gagal membuat akun redaktur." }, 500);
  }
}
