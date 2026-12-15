import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ARTICLES, getArticleBySlug } from "@/lib/articles";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://konsulpajak-ai.com").replace(/\/+$/, "");

type Props = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return ARTICLES.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = getArticleBySlug(slug);
  if (!article) {
    return { title: "Artikel Tidak Ditemukan | KonsulPajak AI" };
  }

  return {
    title: `${article.title} | KonsulPajak AI`,
    description: article.description,
    keywords: article.keywords,
    alternates: {
      canonical: `/artikel/${article.slug}`,
    },
    openGraph: {
      title: article.title,
      description: article.description,
      type: "article",
      url: `/artikel/${article.slug}`,
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
    },
  };
}

export default async function ArticleDetailPage({ params }: Props) {
  const { slug } = await params;
  const article = getArticleBySlug(slug);
  if (!article) {
    notFound();
  }

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.description,
    datePublished: article.publishedAt,
    dateModified: article.updatedAt,
    mainEntityOfPage: `${siteUrl}/artikel/${article.slug}`,
    author: {
      "@type": "Organization",
      name: "KonsulPajak AI",
    },
    publisher: {
      "@type": "Organization",
      name: "KonsulPajak AI",
      url: siteUrl,
    },
  };

  const faqJsonLd =
    article.faqs && article.faqs.length > 0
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
    <main
      style={{
        minHeight: "100vh",
        background: "linear-gradient(180deg, #F8FAFC 0%, #EEF4FF 100%)",
        color: "#0B1B3B",
        fontFamily: "var(--font-inter), system-ui, sans-serif",
        padding: "40px 20px 80px",
      }}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      )}

      <div style={{ maxWidth: "820px", margin: "0 auto" }}>
        <nav aria-label="Breadcrumb" style={{ fontSize: "13px", color: "#64748B", marginBottom: "20px", display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <Link href="/" style={{ color: "#2563EB", textDecoration: "none", fontWeight: 600 }}>
            Beranda
          </Link>
          <span>/</span>
          <Link href="/artikel" style={{ color: "#2563EB", textDecoration: "none", fontWeight: 600 }}>
            Artikel
          </Link>
          <span>/</span>
          <span style={{ color: "#475569" }}>{article.category}</span>
        </nav>

        <article
          style={{
            background: "#FFFFFF",
            border: "1px solid #E2E8F0",
            borderRadius: "18px",
            padding: "32px",
            boxShadow: "0 8px 30px rgba(15, 23, 42, 0.05)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px", flexWrap: "wrap" }}>
            <span
              style={{
                fontSize: "12px",
                fontWeight: 700,
                color: "#1D4ED8",
                background: "#EFF6FF",
                padding: "4px 12px",
                borderRadius: "99px",
              }}
            >
              {article.category}
            </span>
            <span style={{ fontSize: "12.5px", color: "#64748B" }}>
              {article.readingMinutes} menit baca · Diperbarui{" "}
              {new Date(article.updatedAt).toLocaleDateString("id-ID", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
          </div>

          <h1
            style={{
              fontFamily: "var(--font-poppins), sans-serif",
              fontSize: "clamp(24px, 3.5vw, 34px)",
              fontWeight: 800,
              lineHeight: 1.25,
              color: "#0B1B3B",
              margin: "0 0 14px",
            }}
          >
            {article.title}
          </h1>

          <p style={{ fontSize: "15.5px", lineHeight: 1.75, color: "#334155", margin: "0 0 28px" }}>
            {article.description}
          </p>

          {article.sections.map((section) => (
            <section key={section.heading} style={{ marginTop: "28px" }}>
              <h2 style={{ fontSize: "20px", fontWeight: 700, color: "#0F172A", margin: "0 0 12px" }}>
                {section.heading}
              </h2>
              {section.paragraphs.map((paragraph, idx) => (
                <p key={idx} style={{ fontSize: "15px", lineHeight: 1.8, color: "#334155", margin: "0 0 12px" }}>
                  {paragraph}
                </p>
              ))}
              {section.bullets && section.bullets.length > 0 && (
                <ul style={{ paddingLeft: "20px", margin: "8px 0 12px", color: "#334155", lineHeight: 1.75, fontSize: "14.5px" }}>
                  {section.bullets.map((bullet, idx) => (
                    <li key={idx} style={{ marginBottom: "6px" }}>
                      {bullet}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {article.faqs && article.faqs.length > 0 && (
            <section style={{ marginTop: "32px", paddingTop: "24px", borderTop: "1px solid #E2E8F0" }}>
              <h2 style={{ fontSize: "19px", fontWeight: 700, color: "#0F172A", margin: "0 0 14px" }}>
                Pertanyaan Umum (FAQ)
              </h2>
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {article.faqs.map((faq) => (
                  <div
                    key={faq.q}
                    style={{
                      background: "#F8FAFC",
                      border: "1px solid #E2E8F0",
                      borderRadius: "12px",
                      padding: "14px 16px",
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: "14.5px", color: "#0F172A", marginBottom: "6px" }}>
                      {faq.q}
                    </div>
                    <p style={{ fontSize: "14px", lineHeight: 1.7, color: "#475569", margin: 0 }}>{faq.a}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* CTA */}
          <div
            style={{
              marginTop: "32px",
              padding: "20px 22px",
              borderRadius: "14px",
              background: "linear-gradient(135deg, #EFF6FF, #EEF2FF)",
              border: "1px solid #BFDBFE",
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "14px",
            }}
          >
            <div style={{ maxWidth: "460px" }}>
              <div style={{ fontWeight: 700, fontSize: "16px", color: "#0B1B3B", marginBottom: "4px" }}>
                Butuh simulasi kasus Anda sendiri?
              </div>
              <div style={{ fontSize: "13.5px", color: "#334155", lineHeight: 1.55 }}>
                Diskusikan langsung bersama KonsulPajak AI berdasarkan kondisi SPT dan pembukuan Anda.
              </div>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
              <Link
                href="/"
                style={{
                  padding: "10px 18px",
                  borderRadius: "10px",
                  background: "linear-gradient(135deg, #3B82F6, #2563EB)",
                  color: "#FFFFFF",
                  fontSize: "13.5px",
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                Tanya KonsulPajak AI
              </Link>
              {article.relatedTool && (
                <Link
                  href={article.relatedTool.href}
                  style={{
                    padding: "10px 16px",
                    borderRadius: "10px",
                    background: "#FFFFFF",
                    border: "1px solid #CBD5E1",
                    color: "#1E293B",
                    fontSize: "13.5px",
                    fontWeight: 600,
                    textDecoration: "none",
                  }}
                >
                  {article.relatedTool.label}
                </Link>
              )}
            </div>
          </div>

          <section style={{ marginTop: "28px", paddingTop: "20px", borderTop: "1px solid #E2E8F0" }}>
            <h3 style={{ fontSize: "14px", fontWeight: 700, color: "#475569", margin: "0 0 8px" }}>
              Sumber Resmi & Referensi
            </h3>
            <ul style={{ paddingLeft: "18px", margin: 0, fontSize: "13.5px", lineHeight: 1.7 }}>
              {article.sources.map((src) => (
                <li key={src.label}>
                  <a href={src.url} target="_blank" rel="noopener noreferrer" style={{ color: "#2563EB", textDecoration: "underline" }}>
                    {src.label}
                  </a>
                </li>
              ))}
            </ul>
          </section>

          <p style={{ marginTop: "20px", fontSize: "12px", color: "#64748B", lineHeight: 1.6 }}>
            Disclaimer: Artikel ini disusun untuk tujuan informasi dan edukasi perpajakan berdasarkan regulasi yang dirujuk pada saat peninjauan. Untuk keputusan kepatuhan formal atau sengketa pajak, verifikasikan kembali dengan DJP atau konsultan pajak berlisensi.
          </p>
        </article>
      </div>
    </main>
  );
}
