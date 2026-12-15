import type { Metadata } from "next";
import Link from "next/link";
import { ARTICLES } from "@/lib/articles";

export const metadata: Metadata = {
  title: "Artikel Pajak Indonesia Terbaru | KonsulPajak AI",
  description:
    "Kumpulan panduan lengkap perpajakan Indonesia: cara menanggapi SP2DK PMK 111/2025, aktivasi Coretax, hitung PPh 21 TER, PPh Final UMKM 0,5%, PPh 22 marketplace, dan jatuh tempo PMK 81/2024.",
  alternates: {
    canonical: "/artikel",
  },
  openGraph: {
    title: "Artikel Pajak Indonesia Terbaru | KonsulPajak AI",
    description:
      "Panduan pajak praktis dan terkurasi berdasarkan regulasi resmi DJP dan Kementerian Keuangan.",
    type: "website",
    url: "/artikel",
  },
};

export default function ArtikelIndexPage() {
  return (
    <main
      style={{
        minHeight: "100vh",
        background: "linear-gradient(180deg, #F8FAFC 0%, #EEF4FF 100%)",
        color: "#0B1B3B",
        fontFamily: "var(--font-inter), system-ui, sans-serif",
        padding: "44px 20px 80px",
      }}
    >
      <div style={{ maxWidth: "960px", margin: "0 auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", marginBottom: "28px", flexWrap: "wrap" }}>
          <Link
            href="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "13.5px",
              fontWeight: 600,
              color: "#2563EB",
              textDecoration: "none",
              padding: "8px 14px",
              borderRadius: "8px",
              background: "#FFFFFF",
              border: "1px solid #DBEAFE",
            }}
          >
            ← Kembali ke Konsultasi AI
          </Link>
          <div style={{ display: "flex", gap: "10px" }}>
            <Link
              href="/kalkulator"
              style={{
                fontSize: "13px",
                fontWeight: 600,
                color: "#334155",
                textDecoration: "none",
                padding: "8px 14px",
                borderRadius: "8px",
                background: "#FFFFFF",
                border: "1px solid #CBD5E1",
              }}
            >
              Kalkulator PPh 21
            </Link>
            <Link
              href="/harga"
              style={{
                fontSize: "13px",
                fontWeight: 600,
                color: "#FFFFFF",
                textDecoration: "none",
                padding: "8px 14px",
                borderRadius: "8px",
                background: "linear-gradient(135deg, #3B82F6, #2563EB)",
              }}
            >
              Paket Pro
            </Link>
          </div>
        </div>

        <header style={{ marginBottom: "36px" }}>
          <span
            style={{
              display: "inline-block",
              padding: "5px 12px",
              borderRadius: "99px",
              background: "rgba(37, 99, 235, 0.1)",
              color: "#1D4ED8",
              fontSize: "12.5px",
              fontWeight: 700,
              marginBottom: "12px",
            }}
          >
            Edukasi Perpajakan Indonesia
          </span>
          <h1
            style={{
              fontFamily: "var(--font-poppins), sans-serif",
              fontSize: "clamp(28px, 4vw, 40px)",
              fontWeight: 800,
              lineHeight: 1.2,
              margin: "0 0 12px",
              color: "#0B1B3B",
            }}
          >
            Artikel & Panduan Pajak Terkurasi
          </h1>
          <p style={{ fontSize: "16px", lineHeight: 1.7, color: "#475569", maxWidth: "680px", margin: 0 }}>
            Referensi praktis untuk wajib pajak orang pribadi, UMKM, dan perusahaan—disusun berdasarkan ketentuan resmi DJP, Coretax, dan Peraturan Menteri Keuangan terkini.
          </p>
        </header>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))",
            gap: "20px",
          }}
        >
          {ARTICLES.map((article) => (
            <article
              key={article.slug}
              style={{
                background: "#FFFFFF",
                border: "1px solid #E2E8F0",
                borderRadius: "16px",
                padding: "22px",
                boxShadow: "0 4px 18px rgba(15, 23, 42, 0.04)",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: "14px",
              }}
            >
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
                  <span
                    style={{
                      fontSize: "11.5px",
                      fontWeight: 700,
                      color: "#1D4ED8",
                      background: "#EFF6FF",
                      padding: "3px 10px",
                      borderRadius: "99px",
                    }}
                  >
                    {article.category}
                  </span>
                  <span style={{ fontSize: "12px", color: "#64748B" }}>{article.readingMinutes} menit baca</span>
                </div>
                <h2 style={{ fontSize: "17.5px", fontWeight: 700, lineHeight: 1.35, margin: "0 0 8px", color: "#0F172A" }}>
                  <Link href={`/artikel/${article.slug}`} style={{ color: "inherit", textDecoration: "none" }}>
                    {article.title}
                  </Link>
                </h2>
                <p style={{ fontSize: "13.5px", lineHeight: 1.65, color: "#475569", margin: 0 }}>
                  {article.description}
                </p>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "10px", borderTop: "1px solid #F1F5F9" }}>
                <span style={{ fontSize: "12px", color: "#64748B" }}>
                  Diperbarui {new Date(article.updatedAt).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}
                </span>
                <Link
                  href={`/artikel/${article.slug}`}
                  style={{ fontSize: "13px", fontWeight: 700, color: "#2563EB", textDecoration: "none" }}
                >
                  Baca →
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
