"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import ArticleEditorPanel from "@/components/admin/ArticleEditorPanel";
import EditorsAndCategoriesPanel from "@/components/admin/EditorsAndCategoriesPanel";
import type { TokenPeriodSummary } from "@/lib/admin/pricing";
import type {
  ArticleCategory,
  EditorialAuthorPublic,
  EditorialAuthorRecord,
  PortalArticle,
} from "@/lib/articles/types";

type PeriodKey = "day" | "month" | "year";
type AdminTab = "artikel" | "monitoring" | "langganan" | "redaksi";

interface MeResponse {
  role: "admin" | "redaktur";
  email: string;
  displayName: string;
  roleTitle: string;
  authorId: string | null;
}

interface UserPeriodStats {
  active_users: number;
  logins: number;
  login_users: number;
  new_registrations: number;
  guest_chats: number;
}

interface DailyStat {
  day: string;
  total_tokens: number;
  requests: number;
  active_users: number;
}

interface AdminMetricsData {
  timezone: string;
  total_registered: number;
  tokens: Record<PeriodKey, TokenPeriodSummary>;
  users: Record<PeriodKey, UserPeriodStats>;
  daily: DailyStat[];
}

interface SubscriptionRow {
  id: string;
  email: string;
  plan_type: string;
  expires_at: string;
}

const PERIOD_LABELS: Record<PeriodKey, { tab: string; activeLabel: string }> = {
  day: { tab: "Hari Ini", activeLabel: "User Aktif Hari Ini (DAU)" },
  month: { tab: "Bulan Ini", activeLabel: "User Aktif Bulan Ini (MAU)" },
  year: { tab: "Tahun Ini", activeLabel: "User Aktif Tahun Ini (YAU)" },
};

function fmtNum(n: number | undefined): string {
  return new Intl.NumberFormat("id-ID").format(Number(n || 0));
}

function fmtUsd(n: number | undefined): string {
  return `$${Number(n || 0).toFixed(4)}`;
}

function fmtIdr(n: number | undefined): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(n || 0));
}

export default function AdminDashboard() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [authState, setAuthState] = useState<"loading" | "ok" | "denied">("loading");
  const [activeTab, setActiveTab] = useState<AdminTab>("artikel");

  const [email, setEmail] = useState("");
  const [planType, setPlanType] = useState("1_bulan");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([]);

  const [metrics, setMetrics] = useState<AdminMetricsData | null>(null);
  const [metricsError, setMetricsError] = useState<string | null>(null);
  const [metricsLoading, setMetricsLoading] = useState(false);
  const [period, setPeriod] = useState<PeriodKey>("day");

  const [articles, setArticles] = useState<PortalArticle[]>([]);
  const [categories, setCategories] = useState<ArticleCategory[]>([]);
  const [authors, setAuthors] = useState<EditorialAuthorPublic[]>([]);
  const [editors, setEditors] = useState<EditorialAuthorRecord[]>([]);
  const [cmsError, setCmsError] = useState<string | null>(null);

  const fetchCmsData = useCallback(async (role: "admin" | "redaktur") => {
    setCmsError(null);
    try {
      const [artRes, edRes] = await Promise.all([
        fetch("/api/admin/articles", { cache: "no-store" }),
        role === "admin" ? fetch("/api/admin/editors", { cache: "no-store" }) : Promise.resolve(null),
      ]);
      const artJson = await artRes.json().catch(() => ({}));
      if (artRes.ok) {
        setArticles(artJson.articles || []);
        setCategories(artJson.categories || []);
        setAuthors(artJson.authors || []);
      } else {
        setCmsError(artJson?.error || "Gagal memuat data artikel redaksi.");
      }

      if (edRes && edRes.ok) {
        const edJson = await edRes.json().catch(() => ({}));
        setEditors(edJson.data || []);
      }
    } catch {
      setCmsError("Gagal terhubung ke API redaksi.");
    }
  }, []);

  const fetchMetrics = useCallback(async () => {
    setMetricsLoading(true);
    setMetricsError(null);
    try {
      const res = await fetch("/api/admin/metrics", { cache: "no-store" });
      const payload = await res.json().catch(() => ({}));
      if (res.ok && payload?.data) {
        setMetrics(payload.data as AdminMetricsData);
      } else {
        setMetricsError(payload?.error || "Gagal memuat metrik monitoring.");
      }
    } catch {
      setMetricsError("Gagal terhubung ke endpoint monitoring.");
    } finally {
      setMetricsLoading(false);
    }
  }, []);

  const fetchSubscriptions = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/subscriptions", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setSubscriptions(data.data || []);
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/me", { cache: "no-store" });
        if (!res.ok) {
          if (!cancelled) setAuthState("denied");
          return;
        }
        const profile = (await res.json()) as MeResponse;
        if (cancelled) return;
        setMe(profile);
        setAuthState("ok");
        if (profile.role === "admin") {
          setActiveTab("monitoring");
          void fetchMetrics();
          void fetchSubscriptions();
        } else {
          setActiveTab("artikel");
        }
        void fetchCmsData(profile.role);
      } catch {
        if (!cancelled) setAuthState("denied");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [fetchCmsData, fetchMetrics, fetchSubscriptions]);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const res = await fetch("/api/admin/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, plan_type: planType }),
      });

      const data = await res.json();
      if (res.ok) {
        setMessage(`Sukses! Paket untuk ${email} telah diaktifkan.`);
        setEmail("");
        void fetchSubscriptions();
      } else {
        setMessage(`Gagal: ${data.error}`);
      }
    } catch (err: unknown) {
      setMessage(`Gagal: ${err instanceof Error ? err.message : "Error"}`);
    }
    setLoading(false);
  };

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.assign("/admin/login");
  };

  if (authState === "loading") {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#F8FAFC", fontFamily: "var(--font-inter), sans-serif" }}>
        <p style={{ color: "#6B7280" }}>Memeriksa otentikasi...</p>
      </div>
    );
  }

  if (authState === "denied" || !me) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#F8FAFC", fontFamily: "var(--font-inter), sans-serif" }}>
        <div style={{ background: "white", padding: "40px", borderRadius: "16px", boxShadow: "0 4px 20px rgba(0,0,0,0.05)", width: "100%", maxWidth: "420px", textAlign: "center" }}>
          <h1 style={{ fontSize: "24px", fontWeight: 700, color: "#991B1B", marginBottom: "14px" }}>Akses Ditolak</h1>
          <p style={{ color: "#374151", marginBottom: "24px", fontSize: "14px" }}>
            Silakan login sebagai Admin Utama atau Redaktur KonsulPajak AI.
          </p>
          <Link href="/admin/login" style={{ display: "inline-block", padding: "12px 24px", background: "#3B82F6", color: "white", textDecoration: "none", borderRadius: "8px", fontWeight: 600 }}>
            Login Admin / Redaktur
          </Link>
        </div>
      </div>
    );
  }

  const isMainAdmin = me.role === "admin";
  const activeTokens = metrics?.tokens?.[period];
  const activeUsers = metrics?.users?.[period];
  const maxDailyTokens = Math.max(1, ...(metrics?.daily || []).map((d) => Number(d.total_tokens || 0)));

  const visibleTabs: { key: AdminTab; label: string }[] = isMainAdmin
    ? [
        { key: "monitoring", label: "Monitoring Token & User" },
        { key: "artikel", label: `Kelola Artikel (${articles.length})` },
        { key: "redaksi", label: "Kategori & Tim Redaktur" },
        { key: "langganan", label: "Langganan Pro" },
      ]
    : [
        { key: "artikel", label: `Kelola Artikel (${articles.length})` },
        { key: "redaksi", label: "Kategori Artikel" },
      ];

  return (
    <div style={{ minHeight: "100vh", background: "#F8FAFC", fontFamily: "var(--font-inter), sans-serif", padding: "32px 20px 64px" }}>
      <div style={{ maxWidth: "1060px", margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", marginBottom: "22px", flexWrap: "wrap" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <h1 style={{ fontSize: "26px", fontWeight: 800, color: "#0B1B3B", margin: 0 }}>
                {isMainAdmin ? "Dashboard Admin" : "Ruang Redaksi KonsulPajak AI"}
              </h1>
              <span style={{ padding: "3px 10px", borderRadius: "99px", fontSize: "12px", fontWeight: 700, background: isMainAdmin ? "#DBEAFE" : "#D1FAE5", color: isMainAdmin ? "#1D4ED8" : "#065F46" }}>
                {isMainAdmin ? "Admin Utama" : `Redaktur · ${me.displayName}`}
              </span>
            </div>
            <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#64748B" }}>
              {isMainAdmin
                ? "Kelola portal artikel & tim redaktur, pantau token AI, dan aktifkan langganan Pro"
                : `Masuk sebagai ${me.email} (${me.roleTitle})`}
            </p>
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <Link href="/artikel" target="_blank" style={{ padding: "9px 14px", border: "1px solid #BFDBFE", borderRadius: "8px", color: "#1D4ED8", background: "#EFF6FF", fontWeight: 600, textDecoration: "none", fontSize: "13px" }}>
              Portal Artikel ↗
            </Link>
            <Link href="/" style={{ padding: "9px 14px", border: "1px solid #CBD5E1", borderRadius: "8px", color: "#334155", background: "white", fontWeight: 600, textDecoration: "none", fontSize: "13px" }}>
              ← Ke Aplikasi
            </Link>
            <button onClick={handleLogout} type="button" style={{ padding: "9px 14px", border: "1px solid #CBD5E1", borderRadius: "8px", color: "#334155", background: "white", fontWeight: 600, cursor: "pointer", fontSize: "13px" }}>
              Keluar
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div style={{ display: "flex", gap: "8px", marginBottom: "24px", flexWrap: "wrap" }}>
          {visibleTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              style={{
                padding: "10px 16px",
                borderRadius: "10px",
                border: activeTab === tab.key ? "1.5px solid #2563EB" : "1px solid #CBD5E1",
                background: activeTab === tab.key ? "#2563EB" : "white",
                color: activeTab === tab.key ? "white" : "#334155",
                fontWeight: 700,
                fontSize: "13.5px",
                cursor: "pointer",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {cmsError && (activeTab === "artikel" || activeTab === "redaksi") && (
          <div style={{ padding: "14px 16px", borderRadius: "10px", background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: "13.5px", marginBottom: "18px" }}>
            {cmsError}
          </div>
        )}

        {/* TAB: Kelola Artikel */}
        {activeTab === "artikel" && (
          <ArticleEditorPanel
            articles={articles}
            categories={categories}
            authors={authors}
            currentAuthorId={me.authorId}
            onRefresh={() => fetchCmsData(me.role)}
          />
        )}

        {/* TAB: Kategori & Tim Redaktur */}
        {activeTab === "redaksi" && (
          <EditorsAndCategoriesPanel
            isMainAdmin={isMainAdmin}
            categories={categories}
            editors={editors}
            onRefresh={() => fetchCmsData(me.role)}
          />
        )}

        {/* TAB: Monitoring (Admin Utama only) */}
        {isMainAdmin && activeTab === "monitoring" && (
          <section style={{ background: "white", padding: "28px", borderRadius: "16px", boxShadow: "0 4px 20px rgba(0,0,0,0.05)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", marginBottom: "20px", flexWrap: "wrap" }}>
              <div>
                <h2 style={{ fontSize: "18px", fontWeight: 700, color: "#0B1B3B", margin: 0 }}>Monitoring Token AI &amp; Pengguna</h2>
                <p style={{ margin: "4px 0 0", fontSize: "12.5px", color: "#64748B" }}>
                  Zona waktu: {metrics?.timezone || "Asia/Makassar"} · Biaya bersifat estimasi
                </p>
              </div>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                {(["day", "month", "year"] as PeriodKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPeriod(key)}
                    style={{
                      padding: "8px 14px",
                      borderRadius: "8px",
                      border: period === key ? "1px solid #2563EB" : "1px solid #CBD5E1",
                      background: period === key ? "#EFF6FF" : "white",
                      color: period === key ? "#1D4ED8" : "#475569",
                      fontWeight: 600,
                      fontSize: "13px",
                      cursor: "pointer",
                    }}
                  >
                    {PERIOD_LABELS[key].tab}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => void fetchMetrics()}
                  disabled={metricsLoading}
                  style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white", color: "#334155", fontSize: "12.5px", fontWeight: 600, cursor: metricsLoading ? "not-allowed" : "pointer" }}
                >
                  {metricsLoading ? "Memuat..." : "Refresh"}
                </button>
              </div>
            </div>

            {metricsError && (
              <div style={{ padding: "14px 16px", borderRadius: "10px", background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: "13.5px", marginBottom: "18px" }}>
                {metricsError}
              </div>
            )}

            {metrics && activeTokens && activeUsers && (
              <>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "12px", marginBottom: "20px" }}>
                  <div style={{ padding: "14px 16px", borderRadius: "12px", border: "1px solid #E2E8F0", background: "#F8FAFC" }}>
                    <div style={{ fontSize: "12px", color: "#64748B", fontWeight: 600 }}>Total Token</div>
                    <div style={{ fontSize: "22px", fontWeight: 700, color: "#0B1B3B", marginTop: "4px" }}>{fmtNum(activeTokens.totals.total_tokens)}</div>
                    <div style={{ fontSize: "11.5px", color: "#64748B", marginTop: "2px" }}>{fmtNum(activeTokens.totals.requests)} request AI</div>
                  </div>
                  <div style={{ padding: "14px 16px", borderRadius: "12px", border: "1px solid #E2E8F0", background: "#F8FAFC" }}>
                    <div style={{ fontSize: "12px", color: "#64748B", fontWeight: 600 }}>Input / Prompt</div>
                    <div style={{ fontSize: "22px", fontWeight: 700, color: "#0B1B3B", marginTop: "4px" }}>{fmtNum(activeTokens.totals.input_tokens)}</div>
                    <div style={{ fontSize: "11.5px", color: "#64748B", marginTop: "2px" }}>token dikirim</div>
                  </div>
                  <div style={{ padding: "14px 16px", borderRadius: "12px", border: "1px solid #E2E8F0", background: "#F8FAFC" }}>
                    <div style={{ fontSize: "12px", color: "#64748B", fontWeight: 600 }}>Output / Jawaban</div>
                    <div style={{ fontSize: "22px", fontWeight: 700, color: "#0B1B3B", marginTop: "4px" }}>{fmtNum(activeTokens.totals.output_tokens)}</div>
                    <div style={{ fontSize: "11.5px", color: "#64748B", marginTop: "2px" }}>reasoning: {fmtNum(activeTokens.totals.reasoning_tokens)}</div>
                  </div>
                  <div style={{ padding: "14px 16px", borderRadius: "12px", border: "1px solid #DBEAFE", background: "#EFF6FF" }}>
                    <div style={{ fontSize: "12px", color: "#1D4ED8", fontWeight: 600 }}>Estimasi Biaya AI</div>
                    <div style={{ fontSize: "20px", fontWeight: 700, color: "#1E3A8A", marginTop: "4px" }}>{fmtUsd(activeTokens.totals.estimated_cost_usd)}</div>
                    <div style={{ fontSize: "11.5px", color: "#1D4ED8", marginTop: "2px" }}>≈ {fmtIdr(activeTokens.totals.estimated_cost_idr)} (estimasi)</div>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "12px", marginBottom: "24px" }}>
                  <div style={{ padding: "14px 16px", borderRadius: "12px", border: "1px solid #E2E8F0", background: "#FFFFFF" }}>
                    <div style={{ fontSize: "12px", color: "#64748B", fontWeight: 600 }}>Total Akun Terdaftar</div>
                    <div style={{ fontSize: "22px", fontWeight: 700, color: "#0B1B3B", marginTop: "4px" }}>{fmtNum(metrics.total_registered)}</div>
                    <div style={{ fontSize: "11.5px", color: "#64748B", marginTop: "2px" }}>Akun baru ({PERIOD_LABELS[period].tab}): +{fmtNum(activeUsers.new_registrations)}</div>
                  </div>
                  <div style={{ padding: "14px 16px", borderRadius: "12px", border: "1px solid #D1FAE5", background: "#ECFDF5" }}>
                    <div style={{ fontSize: "12px", color: "#065F46", fontWeight: 600 }}>{PERIOD_LABELS[period].activeLabel}</div>
                    <div style={{ fontSize: "22px", fontWeight: 700, color: "#064E3B", marginTop: "4px" }}>{fmtNum(activeUsers.active_users)}</div>
                    <div style={{ fontSize: "11.5px", color: "#047857", marginTop: "2px" }}>Termasuk user sesi kembali</div>
                  </div>
                  <div style={{ padding: "14px 16px", borderRadius: "12px", border: "1px solid #E2E8F0", background: "#FFFFFF" }}>
                    <div style={{ fontSize: "12px", color: "#64748B", fontWeight: 600 }}>Aktivitas Login ({PERIOD_LABELS[period].tab})</div>
                    <div style={{ fontSize: "22px", fontWeight: 700, color: "#0B1B3B", marginTop: "4px" }}>{fmtNum(activeUsers.logins)}</div>
                    <div style={{ fontSize: "11.5px", color: "#64748B", marginTop: "2px" }}>{fmtNum(activeUsers.login_users)} akun login ulang</div>
                  </div>
                  <div style={{ padding: "14px 16px", borderRadius: "12px", border: "1px solid #E2E8F0", background: "#FFFFFF" }}>
                    <div style={{ fontSize: "12px", color: "#64748B", fontWeight: 600 }}>Chat Tamu ({PERIOD_LABELS[period].tab})</div>
                    <div style={{ fontSize: "22px", fontWeight: 700, color: "#0B1B3B", marginTop: "4px" }}>{fmtNum(activeUsers.guest_chats)}</div>
                    <div style={{ fontSize: "11.5px", color: "#64748B", marginTop: "2px" }}>Pengunjung belum login</div>
                  </div>
                </div>

                <h3 style={{ fontSize: "14px", fontWeight: 700, color: "#1E293B", margin: "0 0 10px" }}>
                  Rincian Pemakaian per Model ({PERIOD_LABELS[period].tab})
                </h3>
                <div style={{ overflowX: "auto", marginBottom: "24px" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px", textAlign: "left" }}>
                    <thead>
                      <tr style={{ borderBottom: "2px solid #E5E7EB", color: "#64748B" }}>
                        <th style={{ padding: "10px 8px 10px 0" }}>Provider</th>
                        <th style={{ padding: "10px 8px" }}>Model</th>
                        <th style={{ padding: "10px 8px" }}>Request</th>
                        <th style={{ padding: "10px 8px" }}>Input</th>
                        <th style={{ padding: "10px 8px" }}>Output</th>
                        <th style={{ padding: "10px 8px" }}>Total Token</th>
                        <th style={{ padding: "10px 0 10px 8px" }}>Estimasi Biaya</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeTokens.rows.length === 0 ? (
                        <tr>
                          <td colSpan={7} style={{ padding: "18px 0", textAlign: "center", color: "#94A3B8" }}>
                            Belum ada data pemakaian token pada periode ini.
                          </td>
                        </tr>
                      ) : (
                        activeTokens.rows.map((row, idx) => (
                          <tr key={`${row.provider || "unknown"}-${row.model || idx}`} style={{ borderBottom: "1px solid #F1F5F9" }}>
                            <td style={{ padding: "10px 8px 10px 0", fontWeight: 600, color: "#0F172A" }}>{row.provider || "(lama/fallback)"}</td>
                            <td style={{ padding: "10px 8px", color: "#334155", fontFamily: "monospace", fontSize: "12.5px" }}>{row.model || "-"}</td>
                            <td style={{ padding: "10px 8px", color: "#334155" }}>{fmtNum(row.requests)}</td>
                            <td style={{ padding: "10px 8px", color: "#334155" }}>{fmtNum(row.input_tokens)}</td>
                            <td style={{ padding: "10px 8px", color: "#334155" }}>{fmtNum(row.output_tokens)}</td>
                            <td style={{ padding: "10px 8px", fontWeight: 600, color: "#0F172A" }}>{fmtNum(row.total_tokens)}</td>
                            <td style={{ padding: "10px 0 10px 8px", color: "#1D4ED8", fontWeight: 600 }}>
                              {fmtUsd(row.estimated_cost_usd)} <span style={{ color: "#64748B", fontWeight: 400 }}>({fmtIdr(row.estimated_cost_idr)})</span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <h3 style={{ fontSize: "14px", fontWeight: 700, color: "#1E293B", margin: "0 0 10px" }}>
                  Tren 14 Hari Terakhir
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  {(metrics.daily || []).map((item) => {
                    const pct = Math.min(100, Math.round((Number(item.total_tokens || 0) / maxDailyTokens) * 100));
                    return (
                      <div key={item.day} style={{ display: "grid", gridTemplateColumns: "92px 1fr 180px", gap: "10px", alignItems: "center", fontSize: "12px" }}>
                        <span style={{ color: "#475569", fontFamily: "monospace" }}>{item.day}</span>
                        <div style={{ height: "10px", borderRadius: "99px", background: "#F1F5F9", overflow: "hidden" }}>
                          <div style={{ height: "100%", width: `${pct}%`, background: "linear-gradient(90deg, #3B82F6, #6366F1)", borderRadius: "99px" }} />
                        </div>
                        <span style={{ color: "#334155", textAlign: "right" }}>
                          {fmtNum(item.total_tokens)} tok · {fmtNum(item.requests)} req · {fmtNum(item.active_users)} user
                        </span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        )}

        {/* TAB: Langganan Pro (Admin Utama only) */}
        {isMainAdmin && activeTab === "langganan" && (
          <div style={{ display: "grid", gap: "24px" }}>
            <div style={{ background: "white", padding: "30px", borderRadius: "16px", boxShadow: "0 4px 20px rgba(0,0,0,0.05)" }}>
              <h2 style={{ fontSize: "18px", fontWeight: 600, color: "#1F2937", marginBottom: "20px" }}>Aktivasi Paket Manual</h2>
              {message && (
                <div style={{ padding: "12px", borderRadius: "8px", background: message.includes("Sukses") ? "#D1FAE5" : "#FEE2E2", color: message.includes("Sukses") ? "#065F46" : "#991B1B", marginBottom: "20px", fontSize: "14px" }}>
                  {message}
                </div>
              )}
              <form onSubmit={handleActivate} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "14px", fontWeight: 500, color: "#374151", marginBottom: "8px" }}>Email Pengguna (yang terdaftar di sistem)</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@contoh.com" required style={{ width: "100%", padding: "12px", border: "1px solid #D1D5DB", borderRadius: "8px", outline: "none" }} />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "14px", fontWeight: 500, color: "#374151", marginBottom: "8px" }}>Pilih Paket</label>
                  <select value={planType} onChange={(e) => setPlanType(e.target.value)} style={{ width: "100%", padding: "12px", border: "1px solid #D1D5DB", borderRadius: "8px", outline: "none", background: "white" }}>
                    <option value="1_bulan">Paket Bulanan (1 Bulan)</option>
                    <option value="3_bulan">Paket 3 Bulan</option>
                    <option value="1_tahun">Paket Tahunan (1 Tahun)</option>
                  </select>
                </div>
                <button type="submit" disabled={loading} style={{ width: "100%", padding: "14px", background: "#10B981", color: "white", border: "none", borderRadius: "8px", fontWeight: 600, cursor: loading ? "not-allowed" : "pointer", marginTop: "8px" }}>
                  {loading ? "Memproses..." : "Aktifkan Paket Sekarang"}
                </button>
              </form>
            </div>

            <div style={{ background: "white", padding: "30px", borderRadius: "16px", boxShadow: "0 4px 20px rgba(0,0,0,0.05)" }}>
              <h2 style={{ fontSize: "18px", fontWeight: 600, color: "#1F2937", marginBottom: "20px" }}>Daftar Pelanggan Aktif</h2>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px", textAlign: "left" }}>
                  <thead>
                    <tr style={{ borderBottom: "2px solid #E5E7EB", color: "#6B7280" }}>
                      <th style={{ padding: "12px 0" }}>Email</th>
                      <th style={{ padding: "12px 0" }}>Paket</th>
                      <th style={{ padding: "12px 0" }}>Kedaluwarsa Pada</th>
                      <th style={{ padding: "12px 0" }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subscriptions.length === 0 ? (
                      <tr>
                        <td colSpan={4} style={{ padding: "24px 0", textAlign: "center", color: "#9CA3AF" }}>Belum ada data pelanggan.</td>
                      </tr>
                    ) : (
                      subscriptions.map((sub) => {
                        const isExpired = new Date(sub.expires_at) < new Date();
                        return (
                          <tr key={sub.id} style={{ borderBottom: "1px solid #E5E7EB" }}>
                            <td style={{ padding: "16px 0", color: "#111827", fontWeight: 500 }}>{sub.email}</td>
                            <td style={{ padding: "16px 0", color: "#374151" }}>
                              {sub.plan_type === "1_bulan" ? "1 Bulan" : sub.plan_type === "3_bulan" ? "3 Bulan" : "1 Tahun"}
                            </td>
                            <td style={{ padding: "16px 0", color: "#6B7280" }}>
                              {new Date(sub.expires_at).toLocaleDateString("id-ID", { year: "numeric", month: "long", day: "numeric" })}
                            </td>
                            <td style={{ padding: "16px 0" }}>
                              <span style={{ padding: "4px 10px", borderRadius: "99px", fontSize: "12px", fontWeight: 600, background: isExpired ? "#FEE2E2" : "#D1FAE5", color: isExpired ? "#991B1B" : "#065F46" }}>
                                {isExpired ? "Kedaluwarsa" : "Aktif"}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
