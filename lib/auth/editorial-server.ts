import { isPasswordAdminSession } from "@/lib/auth/admin";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

export type EditorialRole = "admin" | "redaktur";

export interface EditorialSession {
  role: EditorialRole;
  email: string;
  userId: string;
  authorId: string | null;
  displayName: string;
  roleTitle: string;
}

interface AuthUserLike {
  id: string;
  email?: string | null;
  app_metadata?: { provider?: unknown };
}

export async function resolveEditorialSession(
  admin: ReturnType<typeof createAdminClient>,
  user: AuthUserLike | null | undefined
): Promise<EditorialSession | null> {
  if (!user?.id || !user.email || user.app_metadata?.provider !== "email") {
    return null;
  }

  const email = user.email.trim().toLowerCase();

  const { data: authorRow } = await admin
    .from("editorial_authors")
    .select("id, display_name, role_title, role, is_active, user_id")
    .eq("email", email)
    .maybeSingle();

  if (isPasswordAdminSession(user)) {
    return {
      role: "admin",
      email,
      userId: user.id,
      authorId: authorRow?.id ?? null,
      displayName: authorRow?.display_name || "Administrator Utama",
      roleTitle: authorRow?.role_title || "Administrator",
    };
  }

  if (
    authorRow &&
    authorRow.is_active &&
    authorRow.user_id &&
    authorRow.user_id === user.id &&
    (authorRow.role === "admin" || authorRow.role === "redaktur")
  ) {
    return {
      role: authorRow.role,
      email,
      userId: user.id,
      authorId: authorRow.id,
      displayName: authorRow.display_name || email,
      roleTitle: authorRow.role_title || "Redaktur Pajak",
    };
  }

  return null;
}

export async function requireEditorialSession(
  allowedRoles: EditorialRole[] = ["admin", "redaktur"]
): Promise<
  | { session: EditorialSession; admin: ReturnType<typeof createAdminClient>; response?: never }
  | { session?: never; admin?: never; response: Response }
> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      response: Response.json(
        { error: "Unauthorized: Silakan login terlebih dahulu." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }

  const admin = createAdminClient();
  const session = await resolveEditorialSession(admin, user);
  if (!session) {
    return {
      response: Response.json(
        { error: "Unauthorized: Akses admin atau redaktur diperlukan." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }

  if (!allowedRoles.includes(session.role)) {
    return {
      response: Response.json(
        { error: "Forbidden: Fitur ini khusus Admin Utama." },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }

  return { session, admin };
}
