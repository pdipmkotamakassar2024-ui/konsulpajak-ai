import { createAdminClient } from "@/utils/supabase/admin";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ slug: string }> };

export async function POST(_req: Request, context: RouteContext) {
  const { slug } = await context.params;
  if (!slug || slug.length > 140) {
    return Response.json({ views: 0, view_count: 0 }, { status: 400 });
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("increment_article_view", { p_slug: slug });
    if (error) {
      return Response.json({ views: 0, view_count: 0 }, { status: 200 });
    }
    const count = Number(data || 0);
    return Response.json({ views: count, view_count: count }, { status: 200 });
  } catch {
    return Response.json({ views: 0, view_count: 0 }, { status: 200 });
  }
}
