import { listAllArticlesAdmin } from "@/lib/articles/repository";
import { revalidateArticlePortal, validateArticlePayload } from "@/lib/articles/validation";
import { requireEditorialSession } from "@/lib/auth/editorial-server";

export const runtime = "nodejs";

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET() {
  const auth = await requireEditorialSession(["admin", "redaktur"]);
  if (auth.response) return auth.response;

  try {
    const payload = await listAllArticlesAdmin(auth.admin);
    return json({ success: true, ...payload });
  } catch (err) {
    console.error("admin_articles_list_failed", err);
    const isMissingTable = String((err as { code?: string })?.code || "") === "42P01";
    return json(
      {
        error: isMissingTable
          ? "Tabel artikel belum dipasang di Supabase. Jalankan migrasi SQL 202612160002 terlebih dahulu."
          : "Gagal memuat data artikel.",
      },
      isMissingTable ? 503 : 500
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireEditorialSession(["admin", "redaktur"]);
  if (auth.response) return auth.response;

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
    // Ensure unique slug when colliding
    let finalSlug = input.slug;
    const { data: existing } = await auth.admin
      .from("articles")
      .select("id")
      .eq("slug", finalSlug)
      .maybeSingle();
    if (existing) {
      finalSlug = `${input.slug.slice(0, 105)}-${Date.now().toString(36)}`;
    }

    let resolvedAuthorId = input.author_id || auth.session.authorId;
    if (!resolvedAuthorId) {
      const { data: defaultAuthor } = await auth.admin
        .from("editorial_authors")
        .select("id")
        .eq("email", "redaksi@konsulpajak-ai.com")
        .maybeSingle();
      resolvedAuthorId = defaultAuthor?.id ?? null;
    }

    if (input.is_featured) {
      await auth.admin.from("articles").update({ is_featured: false }).eq("is_featured", true);
    }

    const { data, error } = await auth.admin
      .from("articles")
      .insert({
        ...input,
        slug: finalSlug,
        author_id: resolvedAuthorId,
        created_by: auth.session.userId,
        updated_at: new Date().toISOString(),
      })
      .select("*")
      .single();

    if (error) {
      console.error("admin_article_create_failed", error);
      return json({ error: error.message || "Artikel gagal disimpan." }, 500);
    }

    revalidateArticlePortal(finalSlug);
    return json({ success: true, data }, 201);
  } catch (err) {
    console.error("admin_article_post_failed", err);
    return json({ error: "Terjadi kesalahan saat menyimpan artikel." }, 500);
  }
}
