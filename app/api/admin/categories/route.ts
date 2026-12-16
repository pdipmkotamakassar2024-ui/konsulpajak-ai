import { slugifyTitle } from "@/lib/articles/helpers";
import { revalidateArticlePortal } from "@/lib/articles/validation";
import { requireEditorialSession } from "@/lib/auth/editorial-server";

export const runtime = "nodejs";

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET() {
  const auth = await requireEditorialSession(["admin", "redaktur"]);
  if (auth.response) return auth.response;

  const { data, error } = await auth.admin
    .from("article_categories")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) return json({ error: "Gagal memuat kategori." }, 500);
  return json({ success: true, data });
}

export async function POST(req: Request) {
  const auth = await requireEditorialSession(["admin", "redaktur"]);
  if (auth.response) return auth.response;

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (name.length < 2 || name.length > 60) {
    return json({ error: "Nama kategori harus 2-60 karakter." }, 400);
  }

  const slug = slugifyTitle(typeof body?.slug === "string" && body.slug.trim() ? body.slug : name);
  const description = typeof body?.description === "string" ? body.description.trim().slice(0, 200) : null;
  const sortOrder = Number.isFinite(Number(body?.sort_order)) ? Number(body?.sort_order) : 50;

  const { data, error } = await auth.admin
    .from("article_categories")
    .upsert({ name, slug, description, sort_order: sortOrder }, { onConflict: "slug" })
    .select("*")
    .single();

  if (error) {
    console.error("category_upsert_failed", error);
    return json({ error: "Gagal menyimpan kategori." }, 500);
  }

  revalidateArticlePortal();
  return json({ success: true, data }, 201);
}

export async function DELETE(req: Request) {
  const auth = await requireEditorialSession(["admin"]);
  if (auth.response) return auth.response;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id") || "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return json({ error: "ID kategori tidak valid." }, 400);
  }

  const { error } = await auth.admin.from("article_categories").delete().eq("id", id);
  if (error) {
    return json({ error: "Kategori gagal dihapus." }, 500);
  }

  revalidateArticlePortal();
  return json({ success: true });
}
