import Link from "next/link";
import { Search, Sparkles, Calculator, Crown, Newspaper } from "lucide-react";

interface PortalHeaderProps {
  initialQuery?: string;
  activeSection?: "portal" | "detail";
}

export default function PortalHeader({ initialQuery = "", activeSection = "portal" }: PortalHeaderProps) {
  return (
    <header
      style={{
        position: "sticky",
        top: 0,
        zIndex: 40,
        background: "rgba(255, 255, 255, 0.94)",
        backdropFilter: "blur(12px)",
        borderBottom: "1px solid #E2E8F0",
      }}
    >
      <div
        style={{
          maxWidth: "1200px",
          margin: "0 auto",
          padding: "12px 20px",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "14px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "20px", flexWrap: "wrap" }}>
          <Link
            href="/artikel"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "10px",
              textDecoration: "none",
              color: "#0F172A",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-icon.jpeg"
              alt="Logo KonsulPajak AI"
              width={34}
              height={34}
              style={{
                borderRadius: "10px",
                objectFit: "cover",
                border: "1px solid #CBD5E1",
              }}
            />
            <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.15 }}>
              <span style={{ fontWeight: 700, fontSize: "15.5px", letterSpacing: "-0.02em", color: "#0B1B3B" }}>
                KonsulPajak AI
              </span>
              <span style={{ fontSize: "11px", fontWeight: 700, color: "#2563EB", letterSpacing: "0.04em" }}>
                BERITA PAJAK TERKINI
              </span>
            </div>
          </Link>

          <nav
            aria-label="Navigasi Portal Artikel"
            style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}
          >
            <Link
              href="/artikel"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "7px 12px",
                borderRadius: "8px",
                fontSize: "13px",
                fontWeight: activeSection === "portal" ? 700 : 600,
                color: activeSection === "portal" ? "#1D4ED8" : "#334155",
                background: activeSection === "portal" ? "#EFF6FF" : "transparent",
                textDecoration: "none",
              }}
            >
              <Newspaper size={14} />
              Beranda Berita
            </Link>
            <Link
              href="/"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "7px 12px",
                borderRadius: "8px",
                fontSize: "13px",
                fontWeight: 600,
                color: "#334155",
                textDecoration: "none",
              }}
            >
              <Sparkles size={14} />
              Tanya AI
            </Link>
            <Link
              href="/kalkulator"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "7px 12px",
                borderRadius: "8px",
                fontSize: "13px",
                fontWeight: 600,
                color: "#334155",
                textDecoration: "none",
              }}
            >
              <Calculator size={14} />
              Kalkulator PPh 21
            </Link>
            <Link
              href="/harga"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "7px 12px",
                borderRadius: "8px",
                fontSize: "13px",
                fontWeight: 600,
                color: "#334155",
                textDecoration: "none",
              }}
            >
              <Crown size={14} />
              Paket Pro
            </Link>
          </nav>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", flex: "1 1 auto", justifyContent: "flex-end" }}>
          <form
            action="/artikel"
            method="GET"
            role="search"
            style={{
              display: "flex",
              alignItems: "center",
              background: "#F8FAFC",
              border: "1px solid #CBD5E1",
              borderRadius: "10px",
              padding: "3px 4px 3px 12px",
              minWidth: "220px",
              maxWidth: "340px",
              width: "100%",
            }}
          >
            <Search size={15} color="#64748B" style={{ flexShrink: 0 }} />
            <input
              type="search"
              name="q"
              id="portal-search-q"
              defaultValue={initialQuery}
              placeholder="Cari berita, SP2DK, PPh 21..."
              aria-label="Cari berita pajak terkini"
              style={{
                border: "none",
                outline: "none",
                background: "transparent",
                fontSize: "13px",
                color: "#0F172A",
                padding: "6px 8px",
                width: "100%",
                minWidth: 0,
              }}
            />
            <button
              type="submit"
              style={{
                border: "none",
                background: "#2563EB",
                color: "#FFFFFF",
                fontSize: "12px",
                fontWeight: 600,
                borderRadius: "7px",
                padding: "6px 12px",
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              Cari
            </button>
          </form>

          <Link
            href="/login"
            style={{
              padding: "8px 14px",
              borderRadius: "10px",
              fontSize: "13px",
              fontWeight: 600,
              color: "#1E293B",
              background: "#F1F5F9",
              border: "1px solid #E2E8F0",
              textDecoration: "none",
              whiteSpace: "nowrap",
            }}
          >
            Masuk
          </Link>
        </div>
      </div>
    </header>
  );
}
