import { revalidatePath } from "next/cache";
import {
  estimateReadingMinutes,
  normalizeTags,
  sanitizeExternalUrl,
  sanitizeImageUrl,
  slugifyTitle,
} from "./helpers";
import type { ArticleFaq, ArticleRelatedTool, ArticleSource, ArticleStatus } from "./types";

const VALID_STATUSES = new Set<ArticleStatus>(["draft", "scheduled", "published", "archived"]);

export interface ValidatedArticleInput {
  slug: string;
  title: string;
  excerpt: string;
  content_markdown: string;
  cover_image_url: string | null;
  cover_image_caption: string | null;
  category_slug: string | null;
  tags: string[];
  author_id: string | null;
  author_name_override: string | null;
  status: ArticleStatus;
  is_featured: boolean;
  published_at: string | null;
  meta_title: string | null;
  meta_description: string | null;
  faqs: ArticleFaq[];
  sources: ArticleSource[];
  related_tool: ArticleRelatedTool | null;
  reading_minutes: number;
}

export function validateArticlePayload(
  raw: Record<string, unknown>
): { data?: ValidatedArticleInput; error?: string } {
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  if (title.length < 4 || title.length > 220) {
    return { error: "Judul artikel harus antara 4 hingga 220 karakter." };
  }

  const excerpt = typeof raw.excerpt === "string" ? raw.excerpt.trim() : "";
  if (excerpt.length < 10 || excerpt.length > 600) {
    return { error: "Ringkasan (excerpt) harus antara 10 hingga 600 karakter." };
  }

  const contentMarkdown = typeof raw.content_markdown === "string" ? raw.content_markdown.trim() : "";
  if (contentMarkdown.length < 20) {
    return { error: "Isi artikel minimal 20 karakter." };
  }

  const rawSlug = typeof raw.slug === "string" && raw.slug.trim() ? raw.slug.trim() : title;
  const slug = slugifyTitle(rawSlug);

  const statusRaw = typeof raw.status === "string" ? raw.status.trim() : "draft";
  if (!VALID_STATUSES.has(statusRaw as ArticleStatus)) {
    return { error: "Status artikel tidak valid." };
  }
  const status = statusRaw as ArticleStatus;

  let publishedAt: string | null = null;
  if (typeof raw.published_at === "string" && raw.published_at.trim()) {
    const dt = new Date(raw.published_at);
    if (Number.isNaN(dt.getTime())) {
      return { error: "Format tanggal publikasi tidak valid." };
    }
    publishedAt = dt.toISOString();
  }
  if (status === "scheduled" && !publishedAt) {
    return { error: "Jadwal tanggal & jam tayang wajib diisi untuk status Terjadwal." };
  }
  if (status === "published" && !publishedAt) {
    publishedAt = new Date().toISOString();
  }

  const coverUrlRaw = typeof raw.cover_image_url === "string" ? raw.cover_image_url.trim() : "";
  const coverImageUrl = coverUrlRaw ? sanitizeImageUrl(coverUrlRaw) : null;
  if (coverUrlRaw && !coverImageUrl) {
    return { error: "URL gambar cover harus berawal https:// atau path lokal /..." };
  }

  const faqs: ArticleFaq[] = Array.isArray(raw.faqs)
    ? raw.faqs
        .filter((f): f is { q?: unknown; a?: unknown } => Boolean(f && typeof f === "object"))
        .map((f) => ({ q: String(f.q || "").trim(), a: String(f.a || "").trim() }))
        .filter((f) => f.q.length > 0 && f.a.length > 0)
        .slice(0, 12)
    : [];

  const sources: ArticleSource[] = Array.isArray(raw.sources)
    ? raw.sources
        .filter((s): s is { label?: unknown; url?: unknown } => Boolean(s && typeof s === "object"))
        .map((s) => ({
          label: String(s.label || "").trim(),
          url: sanitizeExternalUrl(s.url) || "",
        }))
        .filter((s) => s.label.length > 0 && s.url.length > 0)
        .slice(0, 12)
    : [];

  let relatedTool: ArticleRelatedTool | null = null;
  if (raw.related_tool && typeof raw.related_tool === "object") {
    const rt = raw.related_tool as { label?: unknown; href?: unknown };
    const label = String(rt.label || "").trim();
    const href = sanitizeExternalUrl(rt.href);
    if (label && href) {
      relatedTool = { label, href };
    }
  }

  const authorIdRaw =
    typeof raw.author_id === "string" && /^[0-9a-f-]{36}$/i.test(raw.author_id)
      ? raw.author_id
      : null;

  return {
    data: {
      slug,
      title,
      excerpt,
      content_markdown: contentMarkdown,
      cover_image_url: coverImageUrl,
      cover_image_caption:
        typeof raw.cover_image_caption === "string" && raw.cover_image_caption.trim()
          ? raw.cover_image_caption.trim().slice(0, 200)
          : null,
      category_slug:
        typeof raw.category_slug === "string" && raw.category_slug.trim()
          ? slugifyTitle(raw.category_slug)
          : null,
      tags: normalizeTags(raw.tags),
      author_id: authorIdRaw,
      author_name_override:
        typeof raw.author_name_override === "string" && raw.author_name_override.trim()
          ? raw.author_name_override.trim().slice(0, 100)
          : null,
      status,
      is_featured: raw.is_featured === true,
      published_at: publishedAt,
      meta_title:
        typeof raw.meta_title === "string" && raw.meta_title.trim()
          ? raw.meta_title.trim().slice(0, 160)
          : null,
      meta_description:
        typeof raw.meta_description === "string" && raw.meta_description.trim()
          ? raw.meta_description.trim().slice(0, 300)
          : null,
      faqs,
      sources,
      related_tool: relatedTool,
      reading_minutes: estimateReadingMinutes(contentMarkdown),
    },
  };
}

export function revalidateArticlePortal(slug?: string | null, prevSlug?: string | null) {
  try {
    revalidatePath("/artikel");
    revalidatePath("/sitemap.xml");
    if (slug) revalidatePath(`/artikel/${slug}`);
    if (prevSlug && prevSlug !== slug) revalidatePath(`/artikel/${prevSlug}`);
  } catch (err) {
    console.warn("revalidate_article_failed", err);
  }
}
