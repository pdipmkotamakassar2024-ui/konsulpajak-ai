import { requireEditorialSession } from "@/lib/auth/editorial-server";

export const runtime = "nodejs";

export async function GET() {
  const auth = await requireEditorialSession(["admin", "redaktur"]);
  if (auth.response) return auth.response;

  return Response.json(
    {
      role: auth.session.role,
      email: auth.session.email,
      displayName: auth.session.displayName,
      roleTitle: auth.session.roleTitle,
      authorId: auth.session.authorId,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
