import { revalidateArticlePortal, validateArticlePayload } from "@/lib/articles/validation";
import { requireEditorialSession } from "@/lib/auth/editorial-server";

export const runtime = "nodejs";

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: Request, context: RouteContext) {
  const auth = await requireEditorialSession(["admin", "redaktur"]);
  if (auth.response) return auth.response;

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return json({ error: "ID artikel tidak valid." }, 400);
  }

  const { data, error } = await auth.admin.from("articles").select("*").eq("id", id).maybeSingle();
  if (error || !data) {
    return json({ error: "Artikel tidak ditemukan." }, 404);
  }

  return json({ success: true, data });
}

export async function PATCH(req: Request, context: RouteContext) {
  const auth = await requireEditorialSession(["admin", "redaktur"]);
  if (auth.response) return auth.response;

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return json({ error: "ID artikel tidak valid." }, 400);
  }

  const { data: existing, error: fetchError } = await auth.admin
    .from("articles")
    .select("id, slug, author_id")
    .eq("id", id)
    .maybeSingle();

  if (fetchError || !existing) {
    return json({ error: "Artikel tidak ditemukan." }, 404);
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ error: "Payload artikel tidak valid." }, 400);
  }

  const validated = validateArticlePayload(body);
  if (validated.error || !validated.data) {
    return json({ error: validated.error || "Data artikel tidak valid." }, 400);
  }

  const input = validated.data;

  try {
    if (input.slug !== existing.slug) {
      const { data: conflict } = await auth.admin
        .from("articles")
        .select("id")
        .eq("slug", input.slug)
        .neq("id", id)
        .maybeSingle();
      if (conflict) {
        return json({ error: `Slug "${input.slug}" sudah digunakan artikel lain.` }, 409);
      }
    }

    if (input.is_featured) {
      await auth.admin
        .from("articles")
        .update({ is_featured: false })
        .eq("is_featured", true)
        .neq("id", id);
    }

    const { data, error } = await auth.admin
      .from("articles")
      .update({
        ...input,
        author_id: input.author_id ?? existing.author_id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      console.error("admin_article_update_failed", error);
      return json({ error: error.message || "Artikel gagal diperbarui." }, 500);
    }

    revalidateArticlePortal(input.slug, existing.slug);
    return json({ success: true, data });
  } catch (err) {
    console.error("admin_article_patch_failed", err);
    return json({ error: "Terjadi kesalahan saat memperbarui artikel." }, 500);
  }
}

export async function DELETE(_req: Request, context: RouteContext) {
  const auth = await requireEditorialSession(["admin", "redaktur"]);
  if (auth.response) return auth.response;

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return json({ error: "ID artikel tidak valid." }, 400);
  }

  const { data: deleted, error } = await auth.admin
    .from("articles")
    .delete()
    .eq("id", id)
    .select("id, slug")
    .maybeSingle();

  if (error) {
    console.error("admin_article_delete_failed", error);
    return json({ error: "Artikel gagal dihapus." }, 500);
  }
  if (!deleted) {
    return json({ error: "Artikel tidak ditemukan." }, 404);
  }

  revalidateArticlePortal(deleted.slug);
  return json({ success: true });
}
