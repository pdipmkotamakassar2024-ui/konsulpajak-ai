import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Calendar, ChevronLeft, ChevronRight, Clock, Eye, FilterX, Search, Sparkles } from "lucide-react";
import PortalHeader from "@/components/articles/PortalHeader";
import {
  ArticleCoverVisual,
  PortalFooter,
  PortalSidebar,
  formatIndonesianDate,
} from "@/components/articles/PortalWidgets";
import { listPortalArticles } from "@/lib/articles";

export const dynamic = "force-dynamic";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://konsulpajak-ai.com").replace(/\/+$/, "");

type SearchParamsInput = Promise<{
  q?: string;
  kategori?: string;
  tag?: string;
  page?: string;
}>;

function buildPortalHref(params: {
  q?: string;
  kategori?: string;
  tag?: string;
  page?: number;
}) {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.kategori) sp.set("kategori", params.kategori);
  if (params.tag) sp.set("tag", params.tag);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/artikel?${qs}` : "/artikel";
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParamsInput;
}): Promise<Metadata> {
  const sp = await searchParams;
  const q = sp.q?.trim() || "";
  const kategori = sp.kategori?.trim() || "";
  const tag = sp.tag?.trim() || "";
  const page = Math.max(1, Number.parseInt(sp.page || "1", 10) || 1);
  const isFilteredOrPaginated = Boolean(q || kategori || tag || page > 1);

  let title = "Portal Artikel & Panduan Pajak Indonesia Terbaru | KonsulPajak AI";
  if (q) {
    title = `Cari "${q}" — Artikel Pajak Indonesia | KonsulPajak AI`;
  } else if (kategori) {
    title = `Kategori ${kategori} — Artikel Pajak Indonesia | KonsulPajak AI`;
  } else if (tag) {
    title = `Topik #${tag} — Artikel Pajak Indonesia | KonsulPajak AI`;
  } else if (page > 1) {
    title = `Artikel Pajak Indonesia (Halaman ${page}) | KonsulPajak AI`;
  }

  return {
    title,
    description:
      "Portal berita, panduan praktis, dan analisis regulasi perpajakan Indonesia: SP2DK, Coretax DJP, PPh 21 TER, PPh Final UMKM 0,5%, PPh 22 Marketplace, dan kalender jatuh tempo.",
    alternates: {
      canonical: `${SITE_URL}/artikel`,
    },
    robots: isFilteredOrPaginated
      ? { index: false, follow: true }
      : { index: true, follow: true },
    openGraph: {
      title,
      description:
        "Panduan lengkap dan analisis regulasi perpajakan Indonesia terkini dari tim redaksi KonsulPajak AI.",
      url: `${SITE_URL}/artikel`,
      type: "website",
      locale: "id_ID",
    },
  };
}

export default async function ArtikelPortalPage({
  searchParams,
}: {
  searchParams: SearchParamsInput;
}) {
  const sp = await searchParams;
  const search = sp.q?.trim() || "";
  const category = sp.kategori?.trim() || "";
  const tag = sp.tag?.trim() || "";
  const requestedPage = Math.max(1, Number.parseInt(sp.page || "1", 10) || 1);

  const data = await listPortalArticles({
    search,
    category,
    tag,
    page: requestedPage,
    pageSize: 6,
  });

  const activeCategoryObj = category
    ? data.categories.find((c) => c.slug.toLowerCase() === category.toLowerCase())
    : null;

  const pageNumbers = Array.from({ length: data.totalPages }, (_, i) => i + 1);

  return (
    <div style={{ minHeight: "100vh", background: "#F8FAFC", color: "#0F172A" }}>
      <PortalHeader initialQuery={search} activeSection="portal" />

      {/* Category Strip */}
      <div
        style={{
          background: "#FFFFFF",
          borderBottom: "1px solid #E2E8F0",
        }}
      >
        <div
          style={{
            maxWidth: "1200px",
            margin: "0 auto",
            padding: "10px 20px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            overflowX: "auto",
          }}
        >
          <Link
            href="/artikel"
            style={{
              flexShrink: 0,
              padding: "6px 13px",
              borderRadius: "999px",
              fontSize: "12.5px",
              fontWeight: !category ? 700 : 600,
              textDecoration: "none",
              background: !category ? "#0B1B3B" : "#F1F5F9",
              color: !category ? "#FFFFFF" : "#334155",
            }}
          >
            Semua Rubrik
          </Link>

          {data.categories.map((cat) => {
            const isActive = cat.slug.toLowerCase() === category.toLowerCase();
            return (
              <Link
                key={cat.id}
                href={buildPortalHref({ q: search || undefined, kategori: cat.slug })}
                style={{
                  flexShrink: 0,
                  padding: "6px 13px",
                  borderRadius: "999px",
                  fontSize: "12.5px",
                  fontWeight: isActive ? 700 : 600,
                  textDecoration: "none",
                  background: isActive ? "#2563EB" : "#F8FAFC",
                  color: isActive ? "#FFFFFF" : "#334155",
                  border: `1px solid ${isActive ? "#2563EB" : "#E2E8F0"}`,
                  whiteSpace: "nowrap",
                }}
              >
                {cat.name}
              </Link>
            );
          })}
        </div>
      </div>

      <main style={{ maxWidth: "1200px", margin: "0 auto", padding: "28px 20px 20px" }}>
        {/* Page Heading */}
        <div style={{ marginBottom: "22px" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12px", fontWeight: 700, color: "#2563EB", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "6px" }}>
            <Sparkles size={14} />
            Media Edukasi & Regulasi Perpajakan Indonesia
          </div>
          <h1 style={{ margin: "0 0 8px", fontSize: "clamp(1.55rem, 3vw, 2.15rem)", fontWeight: 800, color: "#0B1B3B", letterSpacing: "-0.025em", lineHeight: 1.2 }}>
            {activeCategoryObj
              ? activeCategoryObj.name
              : tag
                ? `Artikel Topik #${tag}`
                : search
                  ? `Hasil Pencarian "${search}"`
                  : "Portal Artikel & Panduan Pajak Terkini"}
          </h1>
          <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.6, color: "#475569", maxWidth: "760px" }}>
            {activeCategoryObj?.description ||
              "Referensi terstruktur seputar SP2DK, Coretax DJP, PPh 21 TER, PPh Final UMKM, PPN & e-commerce, serta batas waktu pelaporan SPT terbaru."}
          </p>
        </div>

        {/* Active Filter Indicator */}
        {data.isFiltered && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              padding: "12px 16px",
              borderRadius: "12px",
              background: "#EFF6FF",
              border: "1px solid #BFDBFE",
              marginBottom: "22px",
              fontSize: "13px",
              color: "#1E3A8A",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <Search size={15} />
              <span>
                Menampilkan <strong>{data.total}</strong> artikel
                {search ? ` untuk kata kunci "${search}"` : ""}
                {activeCategoryObj ? ` di rubrik ${activeCategoryObj.name}` : ""}
                {tag ? ` dengan topik #${tag}` : ""}.
              </span>
            </div>
            <Link
              href="/artikel"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "5px 11px",
                borderRadius: "8px",
                background: "#FFFFFF",
                border: "1px solid #93C5FD",
                color: "#1D4ED8",
                fontWeight: 600,
                fontSize: "12.5px",
                textDecoration: "none",
              }}
            >
              <FilterX size={13} />
              Reset Filter
            </Link>
          </div>
        )}

        {/* Featured Headline Card */}
        {data.featured && (
          <section aria-label="Artikel Pilihan Utama" style={{ marginBottom: "28px" }}>
            <Link
              href={`/artikel/${data.featured.slug}`}
              style={{
                display: "block",
                textDecoration: "none",
                background: "#FFFFFF",
                borderRadius: "18px",
                border: "1px solid #E2E8F0",
                overflow: "hidden",
                boxShadow: "0 12px 30px -18px rgba(15, 23, 42, 0.25)",
              }}
            >
              <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] items-stretch">
                <ArticleCoverVisual article={data.featured} aspectRatio="16 / 9" priorityHero />

                <div style={{ padding: "24px 26px", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "16px" }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "10px" }}>
                      <span
                        style={{
                          padding: "4px 10px",
                          borderRadius: "999px",
                          fontSize: "11px",
                          fontWeight: 800,
                          letterSpacing: "0.04em",
                          textTransform: "uppercase",
                          background: "#FEF3C7",
                          color: "#B45309",
                        }}
                      >
                        PILIHAN REDAKSI
                      </span>
                      <span
                        style={{
                          padding: "4px 10px",
                          borderRadius: "999px",
                          fontSize: "11.5px",
                          fontWeight: 700,
                          background: "#EFF6FF",
                          color: "#1D4ED8",
                        }}
                      >
                        {data.featured.category_name}
                      </span>
                    </div>

                    <h2 style={{ margin: "0 0 10px", fontSize: "clamp(1.25rem, 2.2vw, 1.65rem)", fontWeight: 800, lineHeight: 1.3, color: "#0F172A" }}>
                      {data.featured.title}
                    </h2>
                    <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.65, color: "#475569" }}>
                      {data.featured.excerpt}
                    </p>
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px", paddingTop: "14px", borderTop: "1px solid #F1F5F9" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", fontSize: "12px", color: "#475569", flexWrap: "wrap" }}>
                      <strong style={{ color: "#0F172A" }}>{data.featured.author.display_name}</strong>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                        <Calendar size={13} />
                        {formatIndonesianDate(data.featured.published_at || data.featured.created_at)}
                      </span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                        <Clock size={13} />
                        {data.featured.reading_minutes} menit
                      </span>
                    </div>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "13px", fontWeight: 700, color: "#2563EB" }}>
                      Baca Selengkapnya
                      <ArrowRight size={15} />
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          </section>
        )}

        {/* Main 2-column Layout: Article Grid + Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-8 items-start">
          <section aria-label="Daftar Artikel Terbaru">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
              <h2 style={{ margin: 0, fontSize: "18px", fontWeight: 800, color: "#0F172A" }}>
                {data.isFiltered ? "Artikel Ditemukan" : "Artikel Pajak Terbaru"}
              </h2>
              <span style={{ fontSize: "12.5px", color: "#64748B", fontWeight: 600 }}>
                Halaman {data.page} dari {data.totalPages}
              </span>
            </div>

            {data.items.length === 0 ? (
              <div
                style={{
                  padding: "40px 24px",
                  borderRadius: "16px",
                  background: "#FFFFFF",
                  border: "1px solid #E2E8F0",
                  textAlign: "center",
                }}
              >
                <p style={{ margin: "0 0 8px", fontSize: "16px", fontWeight: 700, color: "#0F172A" }}>
                  Belum ada artikel yang cocok dengan filter ini
                </p>
                <p style={{ margin: "0 0 18px", fontSize: "13.5px", color: "#475569" }}>
                  Coba kata kunci lain atau lihat seluruh artikel perpajakan di beranda portal.
                </p>
                <Link
                  href="/artikel"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "9px 16px",
                    borderRadius: "10px",
                    background: "#2563EB",
                    color: "#FFFFFF",
                    fontSize: "13px",
                    fontWeight: 600,
                    textDecoration: "none",
                  }}
                >
                  Lihat Semua Artikel
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {data.items.map((article) => (
                  <article
                    key={article.id}
                    style={{
                      background: "#FFFFFF",
                      borderRadius: "16px",
                      border: "1px solid #E2E8F0",
                      overflow: "hidden",
                      display: "flex",
                      flexDirection: "column",
                      boxShadow: "0 4px 16px -12px rgba(15, 23, 42, 0.16)",
                    }}
                  >
                    <Link href={`/artikel/${article.slug}`} style={{ display: "block", textDecoration: "none" }}>
                      <ArticleCoverVisual article={article} aspectRatio="16 / 9" />
                    </Link>

                    <div style={{ padding: "18px", display: "flex", flexDirection: "column", flex: 1, justifyContent: "space-between", gap: "14px" }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "8px" }}>
                          <Link
                            href={`/artikel?kategori=${encodeURIComponent(article.category_slug || "")}`}
                            style={{
                              padding: "3px 9px",
                              borderRadius: "999px",
                              fontSize: "11px",
                              fontWeight: 700,
                              background: "#EFF6FF",
                              color: "#1D4ED8",
                              textDecoration: "none",
                            }}
                          >
                            {article.category_name}
                          </Link>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "11.5px", color: "#64748B" }}>
                            <Eye size={12} />
                            {article.view_count.toLocaleString("id-ID")}
                          </span>
                        </div>

                        <h3 style={{ margin: "0 0 8px", fontSize: "16.5px", fontWeight: 700, lineHeight: 1.4, color: "#0F172A" }}>
                          <Link href={`/artikel/${article.slug}`} style={{ color: "inherit", textDecoration: "none" }}>
                            {article.title}
                          </Link>
                        </h3>

                        <p
                          style={{
                            margin: 0,
                            fontSize: "13px",
                            lineHeight: 1.6,
                            color: "#475569",
                            display: "-webkit-box",
                            WebkitLineClamp: 3,
                            WebkitBoxOrient: "vertical",
                            overflow: "hidden",
                          }}
                        >
                          {article.excerpt}
                        </p>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", paddingTop: "12px", borderTop: "1px solid #F1F5F9", fontSize: "11.5px", color: "#64748B" }}>
                        <div style={{ minWidth: 0 }}>
                          <span style={{ fontWeight: 600, color: "#334155" }}>{article.author.display_name}</span>
                          <span> · {formatIndonesianDate(article.published_at || article.created_at)}</span>
                        </div>
                        <span style={{ flexShrink: 0, fontWeight: 600, color: "#2563EB" }}>
                          {article.reading_minutes} mnt
                        </span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* Pagination */}
            {data.totalPages > 1 && (
              <nav
                aria-label="Navigasi Halaman Artikel"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  marginTop: "28px",
                  flexWrap: "wrap",
                }}
              >
                {data.page > 1 ? (
                  <Link
                    href={buildPortalHref({
                      q: search || undefined,
                      kategori: category || undefined,
                      tag: tag || undefined,
                      page: data.page - 1,
                    })}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "8px 12px",
                      borderRadius: "10px",
                      background: "#FFFFFF",
                      border: "1px solid #CBD5E1",
                      color: "#1E293B",
                      fontSize: "13px",
                      fontWeight: 600,
                      textDecoration: "none",
                    }}
                  >
                    <ChevronLeft size={15} />
                    Sebelumnya
                  </Link>
                ) : null}

                {pageNumbers.map((num) => {
                  const isCurrent = num === data.page;
                  return (
                    <Link
                      key={num}
                      href={buildPortalHref({
                        q: search || undefined,
                        kategori: category || undefined,
                        tag: tag || undefined,
                        page: num,
                      })}
                      aria-current={isCurrent ? "page" : undefined}
                      style={{
                        minWidth: "36px",
                        height: "36px",
                        padding: "0 10px",
                        borderRadius: "10px",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "13px",
                        fontWeight: 700,
                        textDecoration: "none",
                        background: isCurrent ? "#2563EB" : "#FFFFFF",
                        color: isCurrent ? "#FFFFFF" : "#334155",
                        border: `1px solid ${isCurrent ? "#2563EB" : "#CBD5E1"}`,
                      }}
                    >
                      {num}
                    </Link>
                  );
                })}

                {data.page < data.totalPages ? (
                  <Link
                    href={buildPortalHref({
                      q: search || undefined,
                      kategori: category || undefined,
                      tag: tag || undefined,
                      page: data.page + 1,
                    })}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "8px 12px",
                      borderRadius: "10px",
                      background: "#FFFFFF",
                      border: "1px solid #CBD5E1",
                      color: "#1E293B",
                      fontSize: "13px",
                      fontWeight: 600,
                      textDecoration: "none",
                    }}
                  >
                    Berikutnya
                    <ChevronRight size={15} />
                  </Link>
                ) : null}
              </nav>
            )}
          </section>

          <PortalSidebar popular={data.popular} topTags={data.topTags} activeTag={tag} />
        </div>
      </main>

      <PortalFooter />
    </div>
  );
}
