import { ARTICLES as RAW_ARTICLES } from "./seed-data";
import { slugifyTitle } from "./helpers";
import type { ArticleCategory, EditorialAuthorPublic, PortalArticle } from "./types";

const DEFAULT_AUTHOR: EditorialAuthorPublic = {
  id: "seed-redaksi",
  display_name: "Tim Redaksi KonsulPajak AI",
  role_title: "Redaktur Perpajakan",
  bio: "Tim riset dan penyusun panduan perpajakan KonsulPajak AI berbasis regulasi resmi DJP dan Kementerian Keuangan.",
  avatar_url: null,
};

export const SEED_CATEGORIES: ArticleCategory[] = [
  { id: "cat-1", name: "Pengawasan & Kepatuhan", slug: "pengawasan-kepatuhan", description: "Panduan SP2DK, LHP2DK, pemeriksaan, dan hak wajib pajak", sort_order: 1 },
  { id: "cat-2", name: "Coretax DJP", slug: "coretax-djp", description: "Tutorial pendaftaran NPWP, aktivasi akun, dan pelaporan di Coretax", sort_order: 2 },
  { id: "cat-3", name: "PPh Pasal 21", slug: "pph-pasal-21", description: "Aturan TER PP 58/2023, PMK 168/2023, dan perhitungan gaji karyawan", sort_order: 3 },
  { id: "cat-4", name: "Pajak UMKM", slug: "pajak-umkm", description: "PPh Final 0,5%, batas omzet Rp500 juta, dan kewajiban pelaku usaha", sort_order: 4 },
  { id: "cat-5", name: "E-Commerce & Marketplace", slug: "e-commerce-marketplace", description: "PPh 22 marketplace PMK 37/2025 dan pajak penjual online", sort_order: 5 },
  { id: "cat-6", name: "Kepatuhan Rutin", slug: "kepatuhan-rutin", description: "Jadwal setor dan lapor SPT Masa sesuai PMK 81/2024", sort_order: 6 },
  { id: "cat-7", name: "PPh Potong Pungut", slug: "pph-potong-pungut", description: "PPh Pasal 23 jasa, bukti potong, dan SPT Unifikasi", sort_order: 7 },
  { id: "cat-8", name: "Regulasi Terbaru", slug: "regulasi-terbaru", description: "Ringkasan PMK, PER DJP, dan pembaruan kebijakan pajak", sort_order: 8 },
];

export function getSeedArticles(): PortalArticle[] {
  return RAW_ARTICLES.map((article, index) => {
    const markdown = article.sections
      .map((section) => {
        const parts = [`## ${section.heading}`, ...section.paragraphs];
        if (section.bullets && section.bullets.length > 0) {
          parts.push(section.bullets.map((b) => `- ${b}`).join("\n"));
        }
        return parts.join("\n\n");
      })
      .join("\n\n");

    return {
      id: `seed-${index + 1}`,
      slug: article.slug,
      title: article.title,
      excerpt: article.description,
      content_markdown: markdown,
      cover_image_url: null,
      cover_image_caption: null,
      category_slug: slugifyTitle(article.category),
      category_name: article.category,
      tags: article.keywords.slice(0, 5),
      author_id: DEFAULT_AUTHOR.id,
      author: DEFAULT_AUTHOR,
      status: "published",
      is_featured: index === 0,
      published_at: `${article.publishedAt}T00:00:00.000Z`,
      meta_title: null,
      meta_description: article.description,
      faqs: article.faqs ?? [],
      sources: article.sources,
      related_tool: article.relatedTool ?? null,
      reading_minutes: article.readingMinutes,
      view_count: 0,
      created_at: `${article.publishedAt}T00:00:00.000Z`,
      updated_at: `${article.updatedAt}T00:00:00.000Z`,
    };
  });
}
