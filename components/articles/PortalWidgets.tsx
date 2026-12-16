import Link from "next/link";
import { ArrowRight, Calculator, Eye, Flame, Sparkles, Tag } from "lucide-react";
import type { PortalArticle } from "@/lib/articles/types";

export function formatIndonesianDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

const CATEGORY_GRADIENTS: Record<string, string> = {
  "sp2dk-pemeriksaan": "linear-gradient(135deg, #0F172A 0%, #1E3A8A 60%, #2563EB 100%)",
  "coretax-djp": "linear-gradient(135deg, #0C4A6E 0%, #0284C7 60%, #38BDF8 100%)",
  "pph-21-karyawan": "linear-gradient(135deg, #064E3B 0%, #059669 60%, #34D399 100%)",
  "umkm-pph-final": "linear-gradient(135deg, #312E81 0%, #4F46E5 60%, #818CF8 100%)",
  "pph-22-ppn-ecommerce": "linear-gradient(135deg, #7C2D12 0%, #EA580C 60%, #FB923C 100%)",
  "kepatuhan-deadline": "linear-gradient(135deg, #1E293B 0%, #334155 60%, #475569 100%)",
};

export function ArticleCoverVisual({
  article,
  aspectRatio = "16 / 9",
  priorityHero = false,
}: {
  article: PortalArticle;
  aspectRatio?: string;
  priorityHero?: boolean;
}) {
  if (article.cover_image_url) {
    return (
      <div
        style={{
          position: "relative",
          width: "100%",
          aspectRatio,
          overflow: "hidden",
          background: "#E2E8F0",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={article.cover_image_url}
          alt={article.cover_image_caption || article.title}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            display: "block",
          }}
        />
      </div>
    );
  }

  const bg =
    CATEGORY_GRADIENTS[article.category_slug || ""] ||
    "linear-gradient(135deg, #0B1B3B 0%, #1D4ED8 60%, #3B82F6 100%)";

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        aspectRatio,
        background: bg,
        padding: priorityHero ? "28px" : "18px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        overflow: "hidden",
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          right: "-32px",
          top: "-32px",
          width: "160px",
          height: "160px",
          borderRadius: "999px",
          background: "rgba(255, 255, 255, 0.08)",
        }}
      />
      <div style={{ position: "relative", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span
          style={{
            display: "inline-flex",
            padding: "4px 10px",
            borderRadius: "999px",
            fontSize: "11px",
            fontWeight: 700,
            letterSpacing: "0.04em",
            textTransform: "uppercase",
            background: "rgba(255, 255, 255, 0.16)",
            color: "#FFFFFF",
            border: "1px solid rgba(255, 255, 255, 0.24)",
          }}
        >
          {article.category_name}
        </span>
        <span style={{ fontSize: "11px", fontWeight: 600, color: "rgba(255,255,255,0.85)" }}>
          {article.reading_minutes} mnt baca
        </span>
      </div>
      <div style={{ position: "relative" }}>
        <p
          style={{
            margin: 0,
            fontSize: priorityHero ? "19px" : "15px",
            fontWeight: 700,
            lineHeight: 1.35,
            color: "#FFFFFF",
            display: "-webkit-box",
            WebkitLineClamp: priorityHero ? 3 : 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {article.title}
        </p>
      </div>
    </div>
  );
}

export function PortalSidebar({
  popular,
  topTags,
  activeTag,
}: {
  popular: PortalArticle[];
  topTags?: { label: string; count: number }[];
  activeTag?: string;
}) {
  return (
    <aside aria-label="Sidebar Portal Artikel" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* Widget CTA Tanya AI */}
      <div
        style={{
          padding: "20px",
          borderRadius: "16px",
          background: "linear-gradient(135deg, #0B1B3B 0%, #1D4ED8 100%)",
          color: "#FFFFFF",
          boxShadow: "0 10px 25px -10px rgba(37, 99, 235, 0.45)",
        }}
      >
        <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "11.5px", fontWeight: 700, color: "#93C5FD", marginBottom: "8px" }}>
          <Sparkles size={14} />
          ASISTEN PAJAK 24/7
        </div>
        <h2 style={{ fontSize: "17px", fontWeight: 700, margin: "0 0 8px", lineHeight: 1.35, color: "#FFFFFF" }}>
          Butuh Jawaban Khusus Kasus Pajak Anda?
        </h2>
        <p style={{ fontSize: "13px", lineHeight: 1.6, margin: "0 0 14px", color: "#E2E8F0" }}>
          Unggah surat SP2DK, faktur, atau tanyakan simulasi Coretax langsung ke KonsulPajak AI.
        </p>
        <Link
          href="/"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "6px",
            width: "100%",
            padding: "10px 14px",
            borderRadius: "10px",
            background: "#FFFFFF",
            color: "#1D4ED8",
            fontWeight: 700,
            fontSize: "13.5px",
            textDecoration: "none",
          }}
        >
          Mulai Konsultasi Gratis
          <ArrowRight size={15} />
        </Link>
      </div>

      {/* Widget Artikel Terpopuler */}
      <div
        style={{
          padding: "18px",
          borderRadius: "16px",
          background: "#FFFFFF",
          border: "1px solid #E2E8F0",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "14px" }}>
          <Flame size={17} color="#EA580C" />
          <h2 style={{ margin: 0, fontSize: "15.5px", fontWeight: 700, color: "#0F172A" }}>
            Artikel Terpopuler
          </h2>
        </div>

        <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "12px" }}>
          {popular.map((item, idx) => (
            <li
              key={item.id}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "11px",
                paddingTop: idx === 0 ? 0 : "12px",
                borderTop: idx === 0 ? "none" : "1px solid #F1F5F9",
              }}
            >
              <span
                style={{
                  width: "24px",
                  height: "24px",
                  borderRadius: "7px",
                  background: idx < 3 ? "#EFF6FF" : "#F1F5F9",
                  color: idx < 3 ? "#1D4ED8" : "#475569",
                  fontSize: "12px",
                  fontWeight: 800,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  marginTop: "2px",
                }}
              >
                {idx + 1}
              </span>
              <div style={{ minWidth: 0 }}>
                <Link
                  href={`/artikel/${item.slug}`}
                  style={{
                    display: "block",
                    fontSize: "13.5px",
                    fontWeight: 600,
                    lineHeight: 1.45,
                    color: "#0F172A",
                    textDecoration: "none",
                    marginBottom: "4px",
                  }}
                >
                  {item.title}
                </Link>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "11.5px", color: "#64748B" }}>
                  <span>{item.category_name}</span>
                  <span>·</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "3px" }}>
                    <Eye size={12} />
                    {item.view_count.toLocaleString("id-ID")}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {/* Widget Topik Populer */}
      {topTags && topTags.length > 0 && (
        <div
          style={{
            padding: "18px",
            borderRadius: "16px",
            background: "#FFFFFF",
            border: "1px solid #E2E8F0",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
            <Tag size={16} color="#2563EB" />
            <h2 style={{ margin: 0, fontSize: "15.5px", fontWeight: 700, color: "#0F172A" }}>
              Topik Populer
            </h2>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "7px" }}>
            {topTags.map((tagItem) => {
              const isSelected = activeTag?.toLowerCase() === tagItem.label.toLowerCase();
              return (
                <Link
                  key={tagItem.label}
                  href={isSelected ? "/artikel" : `/artikel?tag=${encodeURIComponent(tagItem.label)}`}
                  style={{
                    padding: "5px 10px",
                    borderRadius: "999px",
                    fontSize: "12px",
                    fontWeight: 600,
                    textDecoration: "none",
                    background: isSelected ? "#2563EB" : "#F8FAFC",
                    color: isSelected ? "#FFFFFF" : "#334155",
                    border: `1px solid ${isSelected ? "#2563EB" : "#E2E8F0"}`,
                  }}
                >
                  #{tagItem.label}
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Widget Kalkulator PPh 21 */}
      <div
        style={{
          padding: "18px",
          borderRadius: "16px",
          background: "#FFFFFF",
          border: "1px solid #E2E8F0",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
          <Calculator size={17} color="#059669" />
          <h2 style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "#0F172A" }}>
            Kalkulator PPh 21 TER
          </h2>
        </div>
        <p style={{ fontSize: "13px", lineHeight: 1.55, color: "#475569", margin: "0 0 12px" }}>
          Hitung cepat potongan gaji berdasarkan kategori TER A, B, dan C sesuai PP 58/2023.
        </p>
        <Link
          href="/kalkulator"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "6px",
            width: "100%",
            padding: "9px 14px",
            borderRadius: "10px",
            background: "#ECFDF5",
            border: "1px solid #A7F3D0",
            color: "#047857",
            fontSize: "13px",
            fontWeight: 700,
            textDecoration: "none",
          }}
        >
          Buka Kalkulator PPh 21
          <ArrowRight size={14} />
        </Link>
      </div>
    </aside>
  );
}

export function PortalFooter() {
  return (
    <footer
      style={{
        marginTop: "56px",
        borderTop: "1px solid #E2E8F0",
        background: "#FFFFFF",
      }}
    >
      <div
        style={{
          maxWidth: "1200px",
          margin: "0 auto",
          padding: "28px 20px",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "16px",
          fontSize: "13px",
          color: "#475569",
        }}
      >
        <div>
          <strong style={{ color: "#0F172A" }}>KonsulPajak AI</strong> — Berita Pajak Terkini & Asisten Perpajakan Indonesia.
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "18px", flexWrap: "wrap" }}>
          <Link href="/" style={{ color: "#334155", textDecoration: "none", fontWeight: 500 }}>
            Tanya AI
          </Link>
          <Link href="/artikel" style={{ color: "#334155", textDecoration: "none", fontWeight: 500 }}>
            Berita Pajak Terkini
          </Link>
          <Link href="/kalkulator" style={{ color: "#334155", textDecoration: "none", fontWeight: 500 }}>
            Kalkulator PPh 21
          </Link>
          <Link href="/deadline" style={{ color: "#334155", textDecoration: "none", fontWeight: 500 }}>
            Kalender Pajak
          </Link>
          <Link href="/harga" style={{ color: "#334155", textDecoration: "none", fontWeight: 500 }}>
            Paket Pro
          </Link>
          <Link href="/privasi" style={{ color: "#334155", textDecoration: "none", fontWeight: 500 }}>
            Privasi
          </Link>
        </div>
      </div>
    </footer>
  );
}
