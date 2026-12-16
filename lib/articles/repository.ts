import { createAdminClient } from "@/utils/supabase/admin";
import { getSeedArticles, SEED_CATEGORIES } from "./seed";
import type {
  ArticleCategory,
  ArticleFaq,
  ArticleRelatedTool,
  ArticleSource,
  ArticleStatus,
  EditorialAuthorPublic,
  PortalArticle,
} from "./types";

const FALLBACK_AUTHOR: EditorialAuthorPublic = {
  id: "redaksi-default",
  display_name: "Tim Redaksi KonsulPajak AI",
  role_title: "Redaktur Perpajakan",
  bio: "Tim riset dan penyusun panduan perpajakan KonsulPajak AI berbasis regulasi resmi DJP dan Kementerian Keuangan.",
  avatar_url: null,
};

interface DbArticleRow {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content_markdown: string;
  cover_image_url: string | null;
  cover_image_caption: string | null;
  category_slug: string | null;
  tags: string[] | null;
  author_id: string | null;
  author_name_override: string | null;
  status: ArticleStatus;
  is_featured: boolean;
  published_at: string | null;
  meta_title: string | null;
  meta_description: string | null;
  faqs: unknown;
  sources: unknown;
  related_tool: unknown;
  reading_minutes: number;
  view_count: number;
  created_at: string;
  updated_at: string;
}

export function isArticleLive(
  article: Pick<PortalArticle, "status" | "published_at">,
  now = new Date()
): boolean {
  if (article.status === "published") return true;
  if (article.status === "scheduled" && article.published_at) {
    const pubTime = new Date(article.published_at).getTime();
    return Number.isFinite(pubTime) && pubTime <= now.getTime();
  }
  return false;
}

function mapDbRow(
  row: DbArticleRow,
  categoriesMap: Map<string, ArticleCategory>,
  authorsMap: Map<string, EditorialAuthorPublic>
): PortalArticle {
  const cat = row.category_slug ? categoriesMap.get(row.category_slug) : undefined;
  const authorFromMap = row.author_id ? authorsMap.get(row.author_id) : undefined;
  const author: EditorialAuthorPublic = row.author_name_override
    ? {
        ...(authorFromMap ?? FALLBACK_AUTHOR),
        display_name: row.author_name_override,
      }
    : authorFromMap ?? FALLBACK_AUTHOR;

  const faqs = Array.isArray(row.faqs) ? (row.faqs as ArticleFaq[]) : [];
  const sources = Array.isArray(row.sources) ? (row.sources as ArticleSource[]) : [];
  const relatedTool =
    row.related_tool && typeof row.related_tool === "object"
      ? (row.related_tool as ArticleRelatedTool)
      : null;

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    content_markdown: row.content_markdown,
    cover_image_url: row.cover_image_url,
    cover_image_caption: row.cover_image_caption,
    category_slug: row.category_slug,
    category_name: cat?.name || "Artikel Pajak",
    tags: Array.isArray(row.tags) ? row.tags : [],
    author_id: row.author_id,
    author,
    status: row.status,
    is_featured: Boolean(row.is_featured),
    published_at: row.published_at,
    meta_title: row.meta_title,
    meta_description: row.meta_description,
    faqs,
    sources,
    related_tool: relatedTool,
    reading_minutes: Number(row.reading_minutes || 5),
    view_count: Number(row.view_count || 0),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function isOfflineOrUnmigratedEnv(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  return !url || url.includes("example.supabase.co");
}

async function fetchCategoriesAndAuthors(admin: ReturnType<typeof createAdminClient>) {
  const [catRes, authorRes] = await Promise.all([
    admin.from("article_categories").select("id, name, slug, description, sort_order").order("sort_order", { ascending: true }).order("name", { ascending: true }),
    admin.from("editorial_authors").select("id, display_name, role_title, bio, avatar_url"),
  ]);

  if (catRes.error) throw catRes.error;
  if (authorRes.error) throw authorRes.error;

  const categories = (catRes.data || []) as ArticleCategory[];
  const authors = (authorRes.data || []) as EditorialAuthorPublic[];
  const categoriesMap = new Map(categories.map((c) => [c.slug, c]));
  const authorsMap = new Map(authors.map((a) => [a.id, a]));
  return { categories, authors, categoriesMap, authorsMap };
}

export async function listCategoriesSafe(): Promise<ArticleCategory[]> {
  if (isOfflineOrUnmigratedEnv()) return SEED_CATEGORIES;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("article_categories")
      .select("id, name, slug, description, sort_order")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true });
    if (error || !data || data.length === 0) return SEED_CATEGORIES;
    return data as ArticleCategory[];
  } catch {
    return SEED_CATEGORIES;
  }
}

export async function fetchLiveArticlesSafe(): Promise<{
  articles: PortalArticle[];
  categories: ArticleCategory[];
}> {
  if (isOfflineOrUnmigratedEnv()) {
    return { articles: getSeedArticles(), categories: SEED_CATEGORIES };
  }

  try {
    const admin = createAdminClient();
    const [{ categories, categoriesMap, authorsMap }, artRes] = await Promise.all([
      fetchCategoriesAndAuthors(admin),
      admin
        .from("articles")
        .select("*")
        .in("status", ["published", "scheduled"])
        .order("published_at", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false }),
    ]);

    if (artRes.error) throw artRes.error;

    const now = new Date();
    const mapped = ((artRes.data || []) as DbArticleRow[])
      .map((row) => mapDbRow(row, categoriesMap, authorsMap))
      .filter((article) => isArticleLive(article, now));

    if (mapped.length === 0) {
      // Check if table is genuinely empty vs articles exist only as drafts
      const { count } = await admin.from("articles").select("id", { count: "exact", head: true });
      if ((count ?? 0) === 0) {
        return { articles: getSeedArticles(), categories: categories.length ? categories : SEED_CATEGORIES };
      }
    }

    return { articles: mapped, categories: categories.length ? categories : SEED_CATEGORIES };
  } catch (err) {
    console.warn("articles_db_fallback_used", err);
    return { articles: getSeedArticles(), categories: SEED_CATEGORIES };
  }
}

export function filterAndPaginateArticles(
  articles: PortalArticle[],
  options: {
    search?: string;
    category?: string;
    tag?: string;
    page?: number;
    pageSize?: number;
  } = {}
) {
  const search = (options.search || "").trim().toLowerCase();
  const category = (options.category || "").trim().toLowerCase();
  const tag = (options.tag || "").trim().toLowerCase();
  const pageSize = Math.max(1, options.pageSize ?? 6);
  const requestedPage = Math.max(1, options.page ?? 1);

  const popular = [...articles]
    .sort((a, b) => {
      if (b.view_count !== a.view_count) return b.view_count - a.view_count;
      return new Date(b.published_at || b.created_at).getTime() - new Date(a.published_at || a.created_at).getTime();
    })
    .slice(0, 5);

  const tagCounts = new Map<string, { label: string; count: number }>();
  for (const art of articles) {
    for (const rawTag of art.tags) {
      const key = rawTag.toLowerCase();
      const prev = tagCounts.get(key);
      tagCounts.set(key, { label: prev?.label ?? rawTag, count: (prev?.count ?? 0) + 1 });
    }
  }
  const topTags = Array.from(tagCounts.values())
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "id-ID"))
    .slice(0, 12);

  const isFiltered = Boolean(search || category || tag);

  let filtered = articles.filter((article) => {
    if (category && (article.category_slug || "").toLowerCase() !== category) return false;
    if (tag && !article.tags.some((t) => t.toLowerCase() === tag)) return false;
    if (search) {
      const haystack = `${article.title} ${article.excerpt} ${article.category_name} ${article.tags.join(" ")}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  let featured: PortalArticle | null = null;
  if (!isFiltered && filtered.length > 0) {
    featured = filtered.find((a) => a.is_featured) ?? filtered[0];
    if (filtered.length > 1) {
      filtered = filtered.filter((a) => a.id !== featured!.id);
    }
  }

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const start = (page - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize);

  return {
    featured: !isFiltered && page === 1 ? featured : null,
    items,
    popular,
    topTags,
    total,
    page,
    totalPages,
    pageSize,
    isFiltered,
  };
}

export async function listPortalArticles(options: {
  search?: string;
  category?: string;
  tag?: string;
  page?: number;
  pageSize?: number;
}) {
  const { articles, categories } = await fetchLiveArticlesSafe();
  const paginated = filterAndPaginateArticles(articles, options);
  return { ...paginated, categories };
}

export async function getPublicArticleBySlug(slug: string): Promise<{
  article: PortalArticle | null;
  related: PortalArticle[];
  popular: PortalArticle[];
  categories: ArticleCategory[];
}> {
  const { articles, categories } = await fetchLiveArticlesSafe();
  const article = articles.find((item) => item.slug === slug) ?? null;

  const popular = [...articles]
    .sort((a, b) => b.view_count - a.view_count)
    .slice(0, 5);

  if (!article) {
    return { article: null, related: [], popular, categories };
  }

  const articleTags = new Set(article.tags.map((t) => t.toLowerCase()));
  const related = articles
    .filter((candidate) => candidate.id !== article.id)
    .map((candidate) => {
      let score = candidate.category_slug === article.category_slug ? 3 : 0;
      for (const t of candidate.tags) {
        if (articleTags.has(t.toLowerCase())) score += 1;
      }
      return { candidate, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ candidate }) => candidate);

  return { article, related, popular, categories };
}

export async function getArticleForPreview(slugOrId: string): Promise<PortalArticle | null> {
  if (isOfflineOrUnmigratedEnv()) {
    return getSeedArticles().find((a) => a.slug === slugOrId || a.id === slugOrId) ?? null;
  }
  const admin = createAdminClient();
  const { categoriesMap, authorsMap } = await fetchCategoriesAndAuthors(admin);
  const isUuid = /^[0-9a-f-]{36}$/i.test(slugOrId);
  const query = admin.from("articles").select("*");
  const { data, error } = isUuid
    ? await query.eq("id", slugOrId).maybeSingle()
    : await query.eq("slug", slugOrId).maybeSingle();
  if (error || !data) return null;
  return mapDbRow(data as DbArticleRow, categoriesMap, authorsMap);
}

export async function listAllArticlesAdmin(admin: ReturnType<typeof createAdminClient>) {
  const [{ categories, authors, categoriesMap, authorsMap }, artRes] = await Promise.all([
    fetchCategoriesAndAuthors(admin),
    admin.from("articles").select("*").order("updated_at", { ascending: false }),
  ]);
  if (artRes.error) throw artRes.error;
  const articles = ((artRes.data || []) as DbArticleRow[]).map((row) =>
    mapDbRow(row, categoriesMap, authorsMap)
  );
  return { articles, categories, authors };
}
