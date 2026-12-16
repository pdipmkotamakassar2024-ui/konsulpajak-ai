import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  ChevronRight,
  Clock,
  ExternalLink,
  ListTree,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from "lucide-react";
import ArticleActionsClient from "@/components/articles/ArticleActionsClient";
import ArticleMarkdown from "@/components/articles/ArticleMarkdown";
import PortalHeader from "@/components/articles/PortalHeader";
import {
  ArticleCoverVisual,
  PortalFooter,
  PortalSidebar,
  formatIndonesianDate,
} from "@/components/articles/PortalWidgets";
import { getArticleForPreview, getPublicArticleBySlug } from "@/lib/articles";
import { extractTocFromMarkdown } from "@/lib/articles/helpers";
import type { PortalArticle } from "@/lib/articles/types";
import { resolveEditorialSession } from "@/lib/auth/editorial-server";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://konsulpajak-ai.com").replace(/\/+$/, "");

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ preview?: string }>;
};

async function checkIsEditorialViewer(): Promise<boolean> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;
    const admin = createAdminClient();
    const session = await resolveEditorialSession(admin, user);
    return session !== null;
  } catch {
    return false;
  }
}

async function resolveArticleContext(slug: string, wantPreview: boolean): Promise<{
  article: PortalArticle | null;
  related: PortalArticle[];
  popular: PortalArticle[];
  isPreviewMode: boolean;
}> {
  const publicBundle = await getPublicArticleBySlug(slug);
  if (publicBundle.article && !wantPreview) {
    return {
      article: publicBundle.article,
      related: publicBundle.related,
      popular: publicBundle.popular,
      isPreviewMode: false,
    };
  }

  if (wantPreview) {
    const canPreview = await checkIsEditorialViewer();
    if (canPreview) {
      const previewArticle = await getArticleForPreview(slug);
      if (previewArticle) {
        return {
          article: previewArticle,
          related: publicBundle.related.filter((item) => item.id !== previewArticle.id).slice(0, 3),
          popular: publicBundle.popular,
          isPreviewMode: true,
        };
      }
    }
  }

  return {
    article: publicBundle.article,
    related: publicBundle.related,
    popular: publicBundle.popular,
    isPreviewMode: false,
  };
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const wantPreview = sp.preview === "1" || sp.preview === "true";
  const { article, isPreviewMode } = await resolveArticleContext(slug, wantPreview);

  if (!article) {
    return {
      title: "Artikel Tidak Ditemukan — KonsulPajak AI",
    };
  }

  const seoTitle = article.meta_title?.trim() || `${article.title} | KonsulPajak AI`;
  const seoDesc = article.meta_description?.trim() || article.excerpt;
  const canonicalUrl = `${SITE_URL}/artikel/${article.slug}`;
  const ogImage = article.cover_image_url || `${SITE_URL}/logo-icon.jpeg`;

  return {
    title: seoTitle,
    description: seoDesc,
    keywords: article.tags,
    alternates: {
      canonical: canonicalUrl,
    },
    robots:
      isPreviewMode && article.status !== "published"
        ? { index: false, follow: false }
        : { index: true, follow: true },
    openGraph: {
      title: seoTitle,
      description: seoDesc,
      url: canonicalUrl,
      type: "article",
      locale: "id_ID",
      publishedTime: article.published_at || article.created_at,
      modifiedTime: article.updated_at,
      authors: [article.author.display_name],
      tags: article.tags,
      images: [{ url: ogImage, alt: article.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: seoTitle,
      description: seoDesc,
      images: [ogImage],
    },
  };
}

function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export default async function ArtikelDetailPage({ params, searchParams }: PageProps) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const wantPreview = sp.preview === "1" || sp.preview === "true";
  const { article, related, popular, isPreviewMode } = await resolveArticleContext(slug, wantPreview);

  if (!article) {
    notFound();
  }

  const canonicalUrl = `${SITE_URL}/artikel/${article.slug}`;
  const tocItems = extractTocFromMarkdown(article.content_markdown);
  const publishedDate = article.published_at || article.created_at;
  const authorInitial = article.author.display_name.trim().charAt(0).toUpperCase() || "R";

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.meta_description || article.excerpt,
    datePublished: publishedDate,
    dateModified: article.updated_at,
    mainEntityOfPage: canonicalUrl,
    image: article.cover_image_url || `${SITE_URL}/logo-icon.jpeg`,
    articleSection: article.category_name,
    keywords: article.tags.join(", "),
    author: {
      "@type": "Person",
      name: article.author.display_name,
      jobTitle: article.author.role_title,
    },
    publisher: {
      "@type": "Organization",
      name: "KonsulPajak AI",
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/logo-icon.jpeg`,
      },
    },
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Beranda", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Artikel", item: `${SITE_URL}/artikel` },
      { "@type": "ListItem", position: 3, name: article.title, item: canonicalUrl },
    ],
  };

  const faqJsonLd =
    article.faqs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: article.faqs.map((faq) => ({
            "@type": "Question",
            name: faq.q,
            acceptedAnswer: {
              "@type": "Answer",
              text: faq.a,
            },
          })),
        }
      : null;

  return (
    <div style={{ minHeight: "100vh", background: "#F8FAFC", color: "#0F172A" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(articleJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }} />
      {faqJsonLd ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(faqJsonLd) }} />
      ) : null}

      <PortalHeader activeSection="detail" />

      {isPreviewMode && (
        <div
          style={{
            background: "#FEF3C7",
            borderBottom: "1px solid #FDE68A",
            padding: "10px 20px",
          }}
        >
          <div
            style={{
              maxWidth: "1200px",
              margin: "0 auto",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "10px",
              fontSize: "13px",
              color: "#92400E",
            }}
          >
            <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontWeight: 600 }}>
              <ShieldAlert size={16} />
              <span>
                Mode Pratinjau Redaksi — Status artikel: <strong style={{ textTransform: "uppercase" }}>{article.status}</strong>
              </span>
            </div>
            <Link
              href="/admin"
              style={{
                padding: "4px 10px",
                borderRadius: "7px",
                background: "#FFFFFF",
                border: "1px solid #F59E0B",
                color: "#92400E",
                fontWeight: 700,
                textDecoration: "none",
                fontSize: "12px",
              }}
            >
              Kembali ke Dashboard Redaksi
            </Link>
          </div>
        </div>
      )}

      <main style={{ maxWidth: "1200px", margin: "0 auto", padding: "24px 20px 20px" }}>
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            flexWrap: "wrap",
            fontSize: "12.5px",
            color: "#64748B",
            marginBottom: "18px",
          }}
        >
          <Link href="/" style={{ color: "#475569", textDecoration: "none", fontWeight: 500 }}>
            Beranda
          </Link>
          <ChevronRight size={13} />
          <Link href="/artikel" style={{ color: "#475569", textDecoration: "none", fontWeight: 500 }}>
            Artikel
          </Link>
          {article.category_slug ? (
            <>
              <ChevronRight size={13} />
              <Link
                href={`/artikel?kategori=${encodeURIComponent(article.category_slug)}`}
                style={{ color: "#2563EB", textDecoration: "none", fontWeight: 600 }}
              >
                {article.category_name}
              </Link>
            </>
          ) : null}
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-8 items-start">
          {/* Article Content Column */}
          <article
            style={{
              background: "#FFFFFF",
              borderRadius: "18px",
              border: "1px solid #E2E8F0",
              overflow: "hidden",
              boxShadow: "0 8px 24px -18px rgba(15, 23, 42, 0.2)",
            }}
          >
            {/* Article Header */}
            <header style={{ padding: "26px 26px 0" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
                <Link
                  href={`/artikel?kategori=${encodeURIComponent(article.category_slug || "")}`}
                  style={{
                    padding: "4px 11px",
                    borderRadius: "999px",
                    fontSize: "12px",
                    fontWeight: 700,
                    background: "#EFF6FF",
                    color: "#1D4ED8",
                    textDecoration: "none",
                  }}
                >
                  {article.category_name}
                </Link>
                {article.is_featured && (
                  <span
                    style={{
                      padding: "4px 10px",
                      borderRadius: "999px",
                      fontSize: "11px",
                      fontWeight: 700,
                      background: "#FEF3C7",
                      color: "#B45309",
                    }}
                  >
                    Pilihan Redaksi
                  </span>
                )}
              </div>

              <h1
                style={{
                  margin: "0 0 14px",
                  fontSize: "clamp(1.5rem, 3vw, 2.15rem)",
                  fontWeight: 800,
                  lineHeight: 1.25,
                  letterSpacing: "-0.02em",
                  color: "#0B1B3B",
                }}
              >
                {article.title}
              </h1>

              <p style={{ margin: "0 0 18px", fontSize: "15.5px", lineHeight: 1.65, color: "#475569" }}>
                {article.excerpt}
              </p>

              {/* Author Byline & Meta */}
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  paddingTop: "14px",
                  borderTop: "1px solid #F1F5F9",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "11px" }}>
                  <div
                    aria-hidden="true"
                    style={{
                      width: "38px",
                      height: "38px",
                      borderRadius: "999px",
                      background: "linear-gradient(135deg, #2563EB, #0B1B3B)",
                      color: "#FFFFFF",
                      fontWeight: 700,
                      fontSize: "14px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {authorInitial}
                  </div>
                  <div style={{ lineHeight: 1.3 }}>
                    <div style={{ fontSize: "13.5px", fontWeight: 700, color: "#0F172A" }}>
                      {article.author.display_name}
                    </div>
                    <div style={{ fontSize: "12px", color: "#64748B" }}>
                      {article.author.role_title}
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap", fontSize: "12.5px", color: "#475569" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                    <Calendar size={14} color="#64748B" />
                    Terbit {formatIndonesianDate(publishedDate)}
                  </span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                    <Clock size={14} color="#64748B" />
                    {article.reading_minutes} menit baca
                  </span>
                </div>
              </div>

              <ArticleActionsClient
                slug={article.slug}
                title={article.title}
                canonicalUrl={canonicalUrl}
                initialViewCount={article.view_count}
                isPreview={isPreviewMode}
              />
            </header>

            {/* Cover Image */}
            <figure style={{ margin: "22px 26px 0" }}>
              <div style={{ borderRadius: "14px", overflow: "hidden", border: "1px solid #E2E8F0" }}>
                <ArticleCoverVisual article={article} aspectRatio="16 / 9" priorityHero />
              </div>
              {article.cover_image_caption && (
                <figcaption style={{ marginTop: "8px", fontSize: "12px", color: "#64748B", textAlign: "center" }}>
                  {article.cover_image_caption}
                </figcaption>
              )}
            </figure>

            {/* Body */}
            <div style={{ padding: "24px 26px 30px" }}>
              {/* Table of Contents */}
              {tocItems.length >= 2 && (
                <nav
                  aria-label="Daftar Isi Artikel"
                  style={{
                    padding: "16px 18px",
                    borderRadius: "14px",
                    background: "#F8FAFC",
                    border: "1px solid #E2E8F0",
                    marginBottom: "24px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "7px", fontSize: "13.5px", fontWeight: 700, color: "#0F172A", marginBottom: "10px" }}>
                    <ListTree size={16} color="#2563EB" />
                    Daftar Isi Artikel
                  </div>
                  <ol style={{ margin: 0, paddingLeft: "18px", display: "flex", flexDirection: "column", gap: "6px", fontSize: "13.5px" }}>
                    {tocItems.map((item) => (
                      <li
                        key={item.id}
                        style={{
                          marginLeft: item.level === 3 ? "14px" : "0",
                          color: "#334155",
                        }}
                      >
                        <a
                          href={`#${item.id}`}
                          style={{
                            color: item.level === 2 ? "#1E40AF" : "#334155",
                            fontWeight: item.level === 2 ? 600 : 500,
                            textDecoration: "none",
                          }}
                        >
                          {item.text}
                        </a>
                      </li>
                    ))}
                  </ol>
                </nav>
              )}

              {/* Markdown Content */}
              <ArticleMarkdown markdown={article.content_markdown} />

              {/* Tags */}
              {article.tags.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", marginTop: "28px", paddingTop: "20px", borderTop: "1px solid #F1F5F9" }}>
                  <span style={{ fontSize: "12.5px", fontWeight: 700, color: "#475569" }}>Topik Terkait:</span>
                  {article.tags.map((t) => (
                    <Link
                      key={t}
                      href={`/artikel?tag=${encodeURIComponent(t)}`}
                      style={{
                        padding: "4px 10px",
                        borderRadius: "999px",
                        fontSize: "12px",
                        fontWeight: 600,
                        background: "#F1F5F9",
                        color: "#334155",
                        textDecoration: "none",
                      }}
                    >
                      #{t}
                    </Link>
                  ))}
                </div>
              )}

              {/* FAQ Section */}
              {article.faqs.length > 0 && (
                <section
                  aria-label="Pertanyaan yang Sering Diajukan"
                  style={{
                    marginTop: "28px",
                    padding: "20px",
                    borderRadius: "14px",
                    background: "#F8FAFC",
                    border: "1px solid #E2E8F0",
                  }}
                >
                  <h2 style={{ margin: "0 0 14px", fontSize: "18px", fontWeight: 800, color: "#0F172A" }}>
                    Pertanyaan yang Sering Diajukan (FAQ)
                  </h2>
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {article.faqs.map((faq, idx) => (
                      <details
                        key={idx}
                        open={idx === 0}
                        style={{
                          background: "#FFFFFF",
                          border: "1px solid #E2E8F0",
                          borderRadius: "10px",
                          padding: "12px 14px",
                        }}
                      >
                        <summary style={{ cursor: "pointer", fontWeight: 700, fontSize: "14px", color: "#0F172A" }}>
                          {faq.q}
                        </summary>
                        <p style={{ margin: "8px 0 0", fontSize: "13.5px", lineHeight: 1.65, color: "#334155" }}>
                          {faq.a}
                        </p>
                      </details>
                    ))}
                  </div>
                </section>
              )}

              {/* Author Bio Box */}
              <div
                style={{
                  marginTop: "26px",
                  padding: "18px",
                  borderRadius: "14px",
                  background: "#EFF6FF",
                  border: "1px solid #BFDBFE",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "14px",
                }}
              >
                <div
                  aria-hidden="true"
                  style={{
                    width: "44px",
                    height: "44px",
                    borderRadius: "12px",
                    background: "#1D4ED8",
                    color: "#FFFFFF",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <UserCheck size={20} />
                </div>
                <div>
                  <div style={{ fontSize: "14px", fontWeight: 800, color: "#0B1B3B" }}>
                    {article.author.display_name} · <span style={{ color: "#1D4ED8", fontWeight: 600 }}>{article.author.role_title}</span>
                  </div>
                  <p style={{ margin: "4px 0 0", fontSize: "13px", lineHeight: 1.6, color: "#1E3A8A" }}>
                    {article.author.bio || "Tim penyusun konten edukasi regulasi perpajakan Indonesia di KonsulPajak AI."}
                  </p>
                </div>
              </div>

              {/* Official Sources */}
              {article.sources.length > 0 && (
                <section style={{ marginTop: "24px", padding: "16px 18px", borderRadius: "12px", border: "1px solid #E2E8F0" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "7px", fontSize: "13.5px", fontWeight: 700, color: "#0F172A", marginBottom: "10px" }}>
                    <BookOpen size={15} color="#2563EB" />
                    Dasar Regulasi & Referensi Resmi
                  </div>
                  <ul style={{ margin: 0, paddingLeft: "18px", display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px" }}>
                    {article.sources.map((src, idx) => (
                      <li key={idx}>
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: "#1D4ED8", textDecoration: "underline", inlineSize: "fit-content", display: "inline-flex", alignItems: "center", gap: "4px" }}
                        >
                          {src.label}
                          <ExternalLink size={12} />
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* CTA Banner inside article */}
              <div
                style={{
                  marginTop: "28px",
                  padding: "20px",
                  borderRadius: "16px",
                  background: "linear-gradient(135deg, #0B1B3B 0%, #1D4ED8 100%)",
                  color: "#FFFFFF",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "16px",
                }}
              >
                <div style={{ maxWidth: "460px" }}>
                  <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "11.5px", fontWeight: 700, color: "#93C5FD", marginBottom: "4px" }}>
                    <Sparkles size={13} />
                    BUTUH PENJELASAN LEBIH LANJUT?
                  </div>
                  <h2 style={{ margin: "0 0 6px", fontSize: "17.5px", fontWeight: 800, color: "#FFFFFF" }}>
                    Konsultasikan Kasus Pajak Anda di KonsulPajak AI
                  </h2>
                  <p style={{ margin: 0, fontSize: "13px", lineHeight: 1.55, color: "#E2E8F0" }}>
                    Tanyakan rincian hitungan, draf klarifikasi, atau simulasi kewajiban pajak sesuai kondisi usaha Anda.
                  </p>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                  <Link
                    href={`/?q=${encodeURIComponent(`Jelaskan lebih lanjut tentang ${article.title}`)}`}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "10px 16px",
                      borderRadius: "10px",
                      background: "#FFFFFF",
                      color: "#1D4ED8",
                      fontSize: "13px",
                      fontWeight: 700,
                      textDecoration: "none",
                    }}
                  >
                    Tanya AI Sekarang
                    <ArrowRight size={15} />
                  </Link>
                  {article.related_tool && (
                    <Link
                      href={article.related_tool.href}
                      style={{
                        padding: "10px 14px",
                        borderRadius: "10px",
                        background: "rgba(255,255,255,0.14)",
                        border: "1px solid rgba(255,255,255,0.28)",
                        color: "#FFFFFF",
                        fontSize: "13px",
                        fontWeight: 600,
                        textDecoration: "none",
                      }}
                    >
                      {article.related_tool.label}
                    </Link>
                  )}
                </div>
              </div>

              {/* Related Articles ("Baca Juga") */}
              {related.length > 0 && (
                <section aria-label="Artikel Terkait" style={{ marginTop: "32px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
                    <h2 style={{ margin: 0, fontSize: "17.5px", fontWeight: 800, color: "#0F172A" }}>
                      Baca Juga
                    </h2>
                    <Link href="/artikel" style={{ fontSize: "13px", fontWeight: 600, color: "#2563EB", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                      <ArrowLeft size={14} />
                      Semua Artikel
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {related.map((rel) => (
                      <Link
                        key={rel.id}
                        href={`/artikel/${rel.slug}`}
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          background: "#F8FAFC",
                          borderRadius: "12px",
                          border: "1px solid #E2E8F0",
                          overflow: "hidden",
                          textDecoration: "none",
                        }}
                      >
                        <ArticleCoverVisual article={rel} aspectRatio="16 / 9" />
                        <div style={{ padding: "12px" }}>
                          <span style={{ fontSize: "11px", fontWeight: 700, color: "#2563EB" }}>
                            {rel.category_name}
                          </span>
                          <h3 style={{ margin: "4px 0 0", fontSize: "13.5px", fontWeight: 700, lineHeight: 1.4, color: "#0F172A" }}>
                            {rel.title}
                          </h3>
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </article>

          <PortalSidebar popular={popular} />
        </div>
      </main>

      <PortalFooter />
    </div>
  );
}
