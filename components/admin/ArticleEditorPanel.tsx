"use client";

import { useState, useRef, useMemo } from "react";
import Link from "next/link";
import ArticleMarkdown from "@/components/articles/ArticleMarkdown";
import { slugifyTitle } from "@/lib/articles/helpers";
import type {
  ArticleCategory,
  ArticleFaq,
  ArticleSource,
  ArticleStatus,
  EditorialAuthorPublic,
  PortalArticle,
} from "@/lib/articles/types";

interface ArticleEditorPanelProps {
  articles: PortalArticle[];
  categories: ArticleCategory[];
  authors: EditorialAuthorPublic[];
  currentAuthorId: string | null;
  onRefresh: () => Promise<void>;
}

const STATUS_BADGE: Record<ArticleStatus, { label: string; bg: string; color: string }> = {
  published: { label: "Terbit", bg: "#D1FAE5", color: "#065F46" },
  scheduled: { label: "Terjadwal", bg: "#FEF3C7", color: "#92400E" },
  draft: { label: "Draf", bg: "#E2E8F0", color: "#334155" },
  archived: { label: "Arsip", bg: "#FEE2E2", color: "#991B1B" },
};

const TOOLBAR_SNIPPETS: { label: string; before: string; after: string; placeholder: string }[] = [
  { label: "H2", before: "\n## ", after: "\n", placeholder: "Judul Bagian" },
  { label: "H3", before: "\n### ", after: "\n", placeholder: "Subjudul" },
  { label: "Bold", before: "**", after: "**", placeholder: "teks tebal" },
  { label: "Italic", before: "*", after: "*", placeholder: "teks miring" },
  { label: "• List", before: "\n- ", after: "\n", placeholder: "Poin penting" },
  { label: "1. List", before: "\n1. ", after: "\n", placeholder: "Langkah pertama" },
  { label: "Link", before: "[", after: "](https://www.pajak.go.id)", placeholder: "Teks Tautan" },
  { label: "Kutipan", before: "\n> ", after: "\n", placeholder: "Kutipan regulasi" },
  { label: "💡 Note", before: "\n> [!NOTE]\n> ", after: "\n", placeholder: "Catatan penting pajak..." },
  { label: "⚠️ Warning", before: "\n> [!WARNING]\n> ", after: "\n", placeholder: "Perhatian risiko/tenggat..." },
  { label: "📊 Tabel", before: "\n| Kategori | Tarif | Keterangan |\n|---|---|---|\n| Contoh | 2% | Penjelasan |\n", after: "", placeholder: "" },
];

const TOOL_PRESETS = [
  { label: "(Tanpa alat bantu)", value: "" },
  { label: "Kalkulator PPh 21 (/kalkulator)", value: "/kalkulator|Coba Kalkulator PPh 21" },
  { label: "Panduan SP2DK (/template-sp2dk)", value: "/template-sp2dk|Lihat Panduan Template SP2DK" },
  { label: "Deadline Pajak (/deadline)", value: "/deadline|Lihat Kalender Deadline Pajak" },
  { label: "Konsultasi AI (/)", value: "/|Tanya KonsulPajak AI" },
  { label: "Paket Pro (/harga)", value: "/harga|Lihat Paket Pro" },
];

function toLocalInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function ArticleEditorPanel({
  articles,
  categories,
  authors,
  currentAuthorId,
  onRefresh,
}: ArticleEditorPanelProps) {
  const [filterStatus, setFilterStatus] = useState<"all" | ArticleStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [mode, setMode] = useState<"list" | "edit">("list");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"write" | "split" | "preview">("split");

  // Form states
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [excerpt, setExcerpt] = useState("");
  const [contentMarkdown, setContentMarkdown] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [coverImageCaption, setCoverImageCaption] = useState("");
  const [categorySlug, setCategorySlug] = useState(categories[0]?.slug || "regulasi-terbaru");
  const [tagsText, setTagsText] = useState("");
  const [authorId, setAuthorId] = useState(currentAuthorId || authors[0]?.id || "");
  const [status, setStatus] = useState<ArticleStatus>("draft");
  const [isFeatured, setIsFeatured] = useState(false);
  const [publishedLocal, setPublishedLocal] = useState("");
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [faqs, setFaqs] = useState<ArticleFaq[]>([]);
  const [sources, setSources] = useState<ArticleSource[]>([]);
  const [relatedToolLabel, setRelatedToolLabel] = useState("");
  const [relatedToolHref, setRelatedToolHref] = useState("");

  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingInline, setUploadingInline] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const coverFileRef = useRef<HTMLInputElement>(null);
  const inlineFileRef = useRef<HTMLInputElement>(null);

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((art) => {
      if (filterStatus !== "all" && art.status !== filterStatus) return false;
      if (q) {
        const hay = `${art.title} ${art.slug} ${art.category_name} ${art.author.display_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [articles, filterStatus, searchQuery]);

  const startCreate = () => {
    setEditingId(null);
    setTitle("");
    setSlug("");
    setSlugEdited(false);
    setExcerpt("");
    setContentMarkdown("## Pembahasan Utama\n\nTuliskan isi artikel di sini.\n\n## Langkah Praktis\n\n- Poin pertama\n- Poin kedua");
    setCoverImageUrl("");
    setCoverImageCaption("");
    setCategorySlug(categories[0]?.slug || "regulasi-terbaru");
    setTagsText("");
    setAuthorId(currentAuthorId || authors[0]?.id || "");
    setStatus("draft");
    setIsFeatured(false);
    setPublishedLocal("");
    setMetaTitle("");
    setMetaDescription("");
    setFaqs([]);
    setSources([{ label: "DJP — Portal Resmi Direktorat Jenderal Pajak", url: "https://www.pajak.go.id" }]);
    setRelatedToolLabel("Tanya KonsulPajak AI");
    setRelatedToolHref("/");
    setFeedback(null);
    setMode("edit");
  };

  const startEdit = (art: PortalArticle) => {
    setEditingId(art.id);
    setTitle(art.title);
    setSlug(art.slug);
    setSlugEdited(true);
    setExcerpt(art.excerpt);
    setContentMarkdown(art.content_markdown);
    setCoverImageUrl(art.cover_image_url || "");
    setCoverImageCaption(art.cover_image_caption || "");
    setCategorySlug(art.category_slug || categories[0]?.slug || "");
    setTagsText(art.tags.join(", "));
    setAuthorId(art.author_id || currentAuthorId || authors[0]?.id || "");
    setStatus(art.status);
    setIsFeatured(art.is_featured);
    setPublishedLocal(toLocalInputValue(art.published_at));
    setMetaTitle(art.meta_title || "");
    setMetaDescription(art.meta_description || "");
    setFaqs(art.faqs || []);
    setSources(art.sources || []);
    setRelatedToolLabel(art.related_tool?.label || "");
    setRelatedToolHref(art.related_tool?.href || "");
    setFeedback(null);
    setMode("edit");
  };

  const insertSnippet = (before: string, after = "", placeholder = "teks") => {
    const ta = textareaRef.current;
    if (!ta) {
      setContentMarkdown((prev) => `${prev}\n${before}${placeholder}${after}`);
      return;
    }
    const start = ta.selectionStart ?? contentMarkdown.length;
    const end = ta.selectionEnd ?? contentMarkdown.length;
    const selected = contentMarkdown.slice(start, end) || placeholder;
    const next = contentMarkdown.slice(0, start) + before + selected + after + contentMarkdown.slice(end);
    setContentMarkdown(next);
    setTimeout(() => {
      ta.focus();
      const cursor = start + before.length + selected.length;
      ta.setSelectionRange(cursor, cursor);
    }, 0);
  };

  const uploadImage = async (file: File): Promise<string | null> => {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/admin/articles/upload", { method: "POST", body: form });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.url) {
      setFeedback({ type: "err", text: data?.error || "Upload gambar gagal." });
      return null;
    }
    return data.url as string;
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingCover(true);
    setFeedback(null);
    try {
      const url = await uploadImage(file);
      if (url) {
        setCoverImageUrl(url);
        setFeedback({ type: "ok", text: "Gambar cover berhasil diunggah." });
      }
    } finally {
      setUploadingCover(false);
    }
  };

  const handleInlineImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingInline(true);
    setFeedback(null);
    try {
      const url = await uploadImage(file);
      if (url) {
        insertSnippet(`\n![Keterangan gambar](${url})\n`, "", "");
        setFeedback({ type: "ok", text: "Gambar disisipkan ke isi artikel." });
      }
    } finally {
      setUploadingInline(false);
    }
  };

  const submitArticle = async (overrideStatus?: ArticleStatus) => {
    const targetStatus = overrideStatus || status;
    setSaving(true);
    setFeedback(null);

    try {
      const payload = {
        title,
        slug: slug || slugifyTitle(title),
        excerpt,
        content_markdown: contentMarkdown,
        cover_image_url: coverImageUrl || null,
        cover_image_caption: coverImageCaption || null,
        category_slug: categorySlug || null,
        tags: tagsText,
        author_id: authorId || null,
        status: targetStatus,
        is_featured: isFeatured,
        published_at: publishedLocal ? new Date(publishedLocal).toISOString() : null,
        meta_title: metaTitle || null,
        meta_description: metaDescription || null,
        faqs,
        sources,
        related_tool:
          relatedToolLabel.trim() && relatedToolHref.trim()
            ? { label: relatedToolLabel.trim(), href: relatedToolHref.trim() }
            : null,
      };

      const url = editingId ? `/api/admin/articles/${editingId}` : "/api/admin/articles";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setFeedback({ type: "err", text: data?.error || "Artikel gagal disimpan." });
        return;
      }

      if (data.data?.id) {
        setEditingId(data.data.id);
        setSlug(data.data.slug);
        setStatus(data.data.status);
      }

      setFeedback({
        type: "ok",
        text:
          targetStatus === "published"
            ? "Artikel berhasil diterbitkan dan portal artikel sudah diperbarui."
            : "Perubahan artikel berhasil disimpan.",
      });
      await onRefresh();
    } catch {
      setFeedback({ type: "err", text: "Gagal terhubung ke server." });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (art: PortalArticle) => {
    if (!window.confirm(`Hapus permanen artikel "${art.title}"?`)) return;
    const res = await fetch(`/api/admin/articles/${art.id}`, { method: "DELETE" });
    if (res.ok) {
      await onRefresh();
    } else {
      const data = await res.json().catch(() => ({}));
      window.alert(data?.error || "Gagal menghapus artikel.");
    }
  };

  if (mode === "edit") {
    return (
      <section style={{ background: "white", padding: "24px", borderRadius: "16px", boxShadow: "0 4px 20px rgba(0,0,0,0.05)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", marginBottom: "20px", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <button
              type="button"
              onClick={() => setMode("list")}
              style={{ padding: "8px 14px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "#F8FAFC", color: "#334155", fontWeight: 600, cursor: "pointer", fontSize: "13px" }}
            >
              ← Daftar Artikel
            </button>
            <h2 style={{ fontSize: "18px", fontWeight: 700, color: "#0B1B3B", margin: 0 }}>
              {editingId ? "Edit Artikel" : "Tulis Artikel Baru"}
            </h2>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {slug && editingId && (
              <a
                href={`/artikel/${slug}?preview=1`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ padding: "8px 14px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white", color: "#1D4ED8", fontWeight: 600, fontSize: "13px", textDecoration: "none" }}
              >
                Pratinjau Halaman ↗
              </a>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => void submitArticle("draft")}
              style={{ padding: "8px 14px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white", color: "#334155", fontWeight: 600, cursor: saving ? "wait" : "pointer", fontSize: "13px" }}
            >
              Simpan Draf
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void submitArticle(status === "scheduled" || status === "archived" ? status : "published")}
              style={{ padding: "8px 16px", borderRadius: "8px", border: 0, background: "#2563EB", color: "white", fontWeight: 700, cursor: saving ? "wait" : "pointer", fontSize: "13px" }}
            >
              {saving ? "Menyimpan..." : status === "scheduled" ? "Jadwalkan Tayang" : status === "archived" ? "Simpan Arsip" : "Terbitkan Sekarang"}
            </button>
          </div>
        </div>

        {feedback && (
          <div style={{ padding: "12px 14px", borderRadius: "10px", marginBottom: "18px", fontSize: "13.5px", background: feedback.type === "ok" ? "#D1FAE5" : "#FEE2E2", color: feedback.type === "ok" ? "#065F46" : "#991B1B" }}>
            {feedback.text}
          </div>
        )}

        <div style={{ display: "grid", gap: "16px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "14px" }}>
            <label style={{ display: "grid", gap: "6px", fontSize: "13px", fontWeight: 600, color: "#334155" }}>
              Judul Artikel *
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  const val = e.target.value;
                  setTitle(val);
                  if (!slugEdited) setSlug(slugifyTitle(val));
                }}
                placeholder="Contoh: Panduan Lapor SPT Masa Unifikasi di Coretax"
                style={{ padding: "10px 12px", borderRadius: "8px", border: "1px solid #CBD5E1", fontSize: "14px" }}
              />
            </label>

            <label style={{ display: "grid", gap: "6px", fontSize: "13px", fontWeight: 600, color: "#334155" }}>
              Slug URL (/artikel/...)
              <div style={{ display: "flex", gap: "6px" }}>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlugEdited(true);
                    setSlug(e.target.value);
                  }}
                  placeholder="panduan-lapor-spt-unifikasi"
                  style={{ flex: 1, padding: "10px 12px", borderRadius: "8px", border: "1px solid #CBD5E1", fontSize: "13.5px", fontFamily: "monospace" }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setSlugEdited(false);
                    setSlug(slugifyTitle(title));
                  }}
                  style={{ padding: "0 10px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "#F8FAFC", fontSize: "12px", cursor: "pointer" }}
                >
                  Auto
                </button>
              </div>
            </label>
          </div>

          <label style={{ display: "grid", gap: "6px", fontSize: "13px", fontWeight: 600, color: "#334155" }}>
            Ringkasan / Excerpt * ({excerpt.length}/600)
            <textarea
              rows={2}
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder="Ringkasan singkat artikel yang tampil di halaman depan portal & deskripsi SEO..."
              style={{ padding: "10px 12px", borderRadius: "8px", border: "1px solid #CBD5E1", fontSize: "13.5px" }}
            />
          </label>

          {/* Metadata row */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "12px", padding: "14px", background: "#F8FAFC", borderRadius: "12px", border: "1px solid #E2E8F0" }}>
            <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600, color: "#334155" }}>
              Kategori
              <select value={categorySlug} onChange={(e) => setCategorySlug(e.target.value)} style={{ padding: "9px 10px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white" }}>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </label>

            <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600, color: "#334155" }}>
              Penulis / Redaktur
              <select value={authorId} onChange={(e) => setAuthorId(e.target.value)} style={{ padding: "9px 10px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white" }}>
                {authors.map((a) => (
                  <option key={a.id} value={a.id}>{a.display_name} ({a.role_title})</option>
                ))}
              </select>
            </label>

            <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600, color: "#334155" }}>
              Status Publikasi
              <select value={status} onChange={(e) => setStatus(e.target.value as ArticleStatus)} style={{ padding: "9px 10px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white" }}>
                <option value="draft">Draft (Belum Tayang)</option>
                <option value="scheduled">Terjadwal (Auto Publish)</option>
                <option value="published">Published (Tayang)</option>
                <option value="archived">Archived (Diarsipkan)</option>
              </select>
            </label>

            <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600, color: "#334155" }}>
              {status === "scheduled" ? "Jadwal Tayang *" : "Tanggal Publikasi"}
              <input
                type="datetime-local"
                value={publishedLocal}
                onChange={(e) => setPublishedLocal(e.target.value)}
                style={{ padding: "8px 10px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white", fontSize: "12.5px" }}
              />
            </label>

            <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600, color: "#334155" }}>
              Tag (pisahkan koma)
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="SP2DK, Coretax, UMKM"
                style={{ padding: "9px 10px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white" }}
              />
            </label>

            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", fontWeight: 600, color: "#0F172A", cursor: "pointer", paddingTop: "18px" }}>
              <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
              Jadikan Headline / Featured
            </label>
          </div>

          {/* Cover image upload */}
          <div style={{ padding: "14px", background: "#F8FAFC", borderRadius: "12px", border: "1px solid #E2E8F0", display: "grid", gap: "10px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "13px", fontWeight: 700, color: "#0F172A" }}>Gambar Cover / Thumbnail (Opsional)</span>
              <div>
                <input ref={coverFileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleCoverUpload} style={{ display: "none" }} />
                <button
                  type="button"
                  disabled={uploadingCover}
                  onClick={() => coverFileRef.current?.click()}
                  style={{ padding: "7px 12px", borderRadius: "8px", border: "1px solid #2563EB", background: "#EFF6FF", color: "#1D4ED8", fontWeight: 600, fontSize: "12.5px", cursor: "pointer" }}
                >
                  {uploadingCover ? "Mengunggah..." : "📤 Upload Gambar Cover"}
                </button>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px" }}>
              <input
                type="url"
                value={coverImageUrl}
                onChange={(e) => setCoverImageUrl(e.target.value)}
                placeholder="https://... atau klik Upload Gambar Cover"
                style={{ padding: "9px 11px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white", fontSize: "13px" }}
              />
              <input
                type="text"
                value={coverImageCaption}
                onChange={(e) => setCoverImageCaption(e.target.value)}
                placeholder="Keterangan / caption gambar (opsional)"
                style={{ padding: "9px 11px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white", fontSize: "13px" }}
              />
            </div>
            {coverImageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={coverImageUrl} alt="Preview Cover" style={{ maxHeight: "180px", width: "auto", borderRadius: "10px", objectFit: "cover", border: "1px solid #CBD5E1" }} />
            )}
          </div>

          {/* Rich visual toolbar & split preview editor */}
          <div style={{ border: "1px solid #CBD5E1", borderRadius: "12px", overflow: "hidden" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", padding: "10px 12px", background: "#F1F5F9", borderBottom: "1px solid #CBD5E1", flexWrap: "wrap" }}>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                <input ref={inlineFileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleInlineImageUpload} style={{ display: "none" }} />
                {TOOLBAR_SNIPPETS.map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    onClick={() => insertSnippet(btn.before, btn.after, btn.placeholder)}
                    style={{ padding: "5px 9px", borderRadius: "6px", border: "1px solid #CBD5E1", background: "white", fontSize: "12px", fontWeight: 600, color: "#1E293B", cursor: "pointer" }}
                  >
                    {btn.label}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={uploadingInline}
                  onClick={() => inlineFileRef.current?.click()}
                  style={{ padding: "5px 9px", borderRadius: "6px", border: "1px solid #2563EB", background: "#EFF6FF", fontSize: "12px", fontWeight: 600, color: "#1D4ED8", cursor: "pointer" }}
                >
                  {uploadingInline ? "Uploading..." : "🖼️ Sisip Gambar"}
                </button>
              </div>

              <div style={{ display: "flex", gap: "4px" }}>
                {(["write", "split", "preview"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setViewMode(m)}
                    style={{
                      padding: "5px 10px",
                      borderRadius: "6px",
                      border: viewMode === m ? "1px solid #2563EB" : "1px solid #CBD5E1",
                      background: viewMode === m ? "#2563EB" : "white",
                      color: viewMode === m ? "white" : "#334155",
                      fontSize: "12px",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {m === "write" ? "Tulis" : m === "split" ? "Split" : "Preview"}
                  </button>
                ))}
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: viewMode === "split" ? "1fr 1fr" : "1fr",
                minHeight: "420px",
              }}
            >
              {viewMode !== "preview" && (
                <textarea
                  ref={textareaRef}
                  value={contentMarkdown}
                  onChange={(e) => setContentMarkdown(e.target.value)}
                  style={{
                    width: "100%",
                    minHeight: "420px",
                    padding: "16px",
                    border: 0,
                    borderRight: viewMode === "split" ? "1px solid #E2E8F0" : 0,
                    outline: "none",
                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                    fontSize: "13.5px",
                    lineHeight: 1.7,
                    resize: "vertical",
                  }}
                />
              )}
              {viewMode !== "write" && (
                <div style={{ padding: "16px 20px", overflowY: "auto", maxHeight: "560px", background: "#FFFFFF" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#64748B", textTransform: "uppercase", marginBottom: "10px" }}>
                    Live Preview Artikel
                  </div>
                  <ArticleMarkdown markdown={contentMarkdown || "*Belum ada konten.*"} />
                </div>
              )}
            </div>
          </div>

          {/* FAQ, Sources & Related Tool */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "14px" }}>
            <div style={{ padding: "14px", background: "#F8FAFC", borderRadius: "12px", border: "1px solid #E2E8F0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                <span style={{ fontSize: "13px", fontWeight: 700, color: "#0F172A" }}>FAQ Artikel ({faqs.length})</span>
                <button
                  type="button"
                  onClick={() => setFaqs((prev) => [...prev, { q: "", a: "" }])}
                  style={{ padding: "4px 10px", borderRadius: "6px", border: "1px solid #CBD5E1", background: "white", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}
                >
                  + FAQ
                </button>
              </div>
              <div style={{ display: "grid", gap: "8px" }}>
                {faqs.map((faq, idx) => (
                  <div key={idx} style={{ display: "grid", gap: "4px", padding: "8px", background: "white", borderRadius: "8px", border: "1px solid #E2E8F0" }}>
                    <input
                      type="text"
                      value={faq.q}
                      onChange={(e) => setFaqs((prev) => prev.map((x, i) => (i === idx ? { ...x, q: e.target.value } : x)))}
                      placeholder="Pertanyaan..."
                      style={{ padding: "6px 8px", borderRadius: "6px", border: "1px solid #CBD5E1", fontSize: "12.5px" }}
                    />
                    <textarea
                      rows={2}
                      value={faq.a}
                      onChange={(e) => setFaqs((prev) => prev.map((x, i) => (i === idx ? { ...x, a: e.target.value } : x)))}
                      placeholder="Jawaban ringkas..."
                      style={{ padding: "6px 8px", borderRadius: "6px", border: "1px solid #CBD5E1", fontSize: "12.5px" }}
                    />
                    <button
                      type="button"
                      onClick={() => setFaqs((prev) => prev.filter((_, i) => i !== idx))}
                      style={{ justifySelf: "end", border: 0, background: "transparent", color: "#DC2626", fontSize: "11.5px", cursor: "pointer" }}
                    >
                      Hapus
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ padding: "14px", background: "#F8FAFC", borderRadius: "12px", border: "1px solid #E2E8F0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                <span style={{ fontSize: "13px", fontWeight: 700, color: "#0F172A" }}>Sumber Resmi ({sources.length})</span>
                <button
                  type="button"
                  onClick={() => setSources((prev) => [...prev, { label: "", url: "https://" }])}
                  style={{ padding: "4px 10px", borderRadius: "6px", border: "1px solid #CBD5E1", background: "white", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}
                >
                  + Sumber
                </button>
              </div>
              <div style={{ display: "grid", gap: "8px" }}>
                {sources.map((src, idx) => (
                  <div key={idx} style={{ display: "grid", gap: "4px", padding: "8px", background: "white", borderRadius: "8px", border: "1px solid #E2E8F0" }}>
                    <input
                      type="text"
                      value={src.label}
                      onChange={(e) => setSources((prev) => prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))}
                      placeholder="Label (mis. DJP — PMK 111/2025)"
                      style={{ padding: "6px 8px", borderRadius: "6px", border: "1px solid #CBD5E1", fontSize: "12.5px" }}
                    />
                    <input
                      type="url"
                      value={src.url}
                      onChange={(e) => setSources((prev) => prev.map((x, i) => (i === idx ? { ...x, url: e.target.value } : x)))}
                      placeholder="https://www.pajak.go.id/..."
                      style={{ padding: "6px 8px", borderRadius: "6px", border: "1px solid #CBD5E1", fontSize: "12.5px" }}
                    />
                    <button
                      type="button"
                      onClick={() => setSources((prev) => prev.filter((_, i) => i !== idx))}
                      style={{ justifySelf: "end", border: 0, background: "transparent", color: "#DC2626", fontSize: "11.5px", cursor: "pointer" }}
                    >
                      Hapus
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Related tool & SEO section */}
          <div style={{ padding: "14px", background: "#F8FAFC", borderRadius: "12px", border: "1px solid #E2E8F0", display: "grid", gap: "12px" }}>
            <div style={{ fontSize: "13px", fontWeight: 700, color: "#0F172A" }}>Tombol Alat Terkait & Pengaturan SEO</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px" }}>
              <label style={{ display: "grid", gap: "4px", fontSize: "12px", color: "#475569", fontWeight: 600 }}>
                Preset Tombol Alat
                <select
                  value=""
                  onChange={(e) => {
                    if (!e.target.value) return;
                    const [href, label] = e.target.value.split("|");
                    setRelatedToolHref(href || "");
                    setRelatedToolLabel(label || "");
                  }}
                  style={{ padding: "8px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white" }}
                >
                  {TOOL_PRESETS.map((p) => (
                    <option key={p.label} value={p.value}>{p.label}</option>
                  ))}
                </select>
              </label>
              <label style={{ display: "grid", gap: "4px", fontSize: "12px", color: "#475569", fontWeight: 600 }}>
                Label Tombol CTA
                <input type="text" value={relatedToolLabel} onChange={(e) => setRelatedToolLabel(e.target.value)} placeholder="Coba Kalkulator PPh 21" style={{ padding: "8px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white" }} />
              </label>
              <label style={{ display: "grid", gap: "4px", fontSize: "12px", color: "#475569", fontWeight: 600 }}>
                Link Tujuan CTA
                <input type="text" value={relatedToolHref} onChange={(e) => setRelatedToolHref(e.target.value)} placeholder="/kalkulator" style={{ padding: "8px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white" }} />
              </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "10px" }}>
              <label style={{ display: "grid", gap: "4px", fontSize: "12px", color: "#475569", fontWeight: 600 }}>
                Meta Title SEO (opsional)
                <input type="text" value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} placeholder={title || "Mengikuti judul artikel"} style={{ padding: "8px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white" }} />
              </label>
              <label style={{ display: "grid", gap: "4px", fontSize: "12px", color: "#475569", fontWeight: 600 }}>
                Meta Description SEO (opsional)
                <input type="text" value={metaDescription} onChange={(e) => setMetaDescription(e.target.value)} placeholder={excerpt || "Mengikuti ringkasan artikel"} style={{ padding: "8px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white" }} />
              </label>
            </div>

            {/* SERP Preview */}
            <div style={{ padding: "12px 14px", background: "white", borderRadius: "8px", border: "1px solid #E2E8F0" }}>
              <div style={{ fontSize: "11px", color: "#64748B", marginBottom: "4px" }}>Pratinjau Hasil Pencarian Google</div>
              <div style={{ fontSize: "12px", color: "#006621" }}>https://konsulpajak-ai.com/artikel/{slug || "slug-artikel"}</div>
              <div style={{ fontSize: "16px", color: "#1A0DAB", fontWeight: 500, marginTop: "2px" }}>
                {(metaTitle || title || "Judul Artikel Pajak").slice(0, 65)} | KonsulPajak AI
              </div>
              <div style={{ fontSize: "13px", color: "#4D5156", marginTop: "2px" }}>
                {(metaDescription || excerpt || "Ringkasan artikel akan tampil di sini...").slice(0, 155)}
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section style={{ background: "white", padding: "26px", borderRadius: "16px", boxShadow: "0 4px 20px rgba(0,0,0,0.05)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", marginBottom: "20px", flexWrap: "wrap" }}>
        <div>
          <h2 style={{ fontSize: "18px", fontWeight: 700, color: "#0B1B3B", margin: 0 }}>Kelola Artikel Portal (Redaksi)</h2>
          <p style={{ margin: "4px 0 0", fontSize: "12.5px", color: "#64748B" }}>
            {articles.length} total artikel · Buat, jadwalkan, tentukan Headline, dan kelola konten SEO
          </p>
        </div>
        <button
          type="button"
          onClick={startCreate}
          style={{ padding: "10px 18px", borderRadius: "10px", border: 0, background: "linear-gradient(135deg, #3B82F6, #2563EB)", color: "white", fontWeight: 700, fontSize: "13.5px", cursor: "pointer" }}
        >
          + Tulis Artikel Baru
        </button>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", marginBottom: "16px", flexWrap: "wrap" }}>
        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
          {(["all", "published", "scheduled", "draft", "archived"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilterStatus(s)}
              style={{
                padding: "6px 12px",
                borderRadius: "8px",
                border: filterStatus === s ? "1px solid #2563EB" : "1px solid #CBD5E1",
                background: filterStatus === s ? "#EFF6FF" : "white",
                color: filterStatus === s ? "#1D4ED8" : "#475569",
                fontWeight: 600,
                fontSize: "12.5px",
                cursor: "pointer",
              }}
            >
              {s === "all" ? "Semua" : STATUS_BADGE[s].label}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Cari judul, kategori, atau penulis..."
          style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid #CBD5E1", fontSize: "13px", minWidth: "240px" }}
        />
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13.5px", textAlign: "left" }}>
          <thead>
            <tr style={{ borderBottom: "2px solid #E5E7EB", color: "#64748B" }}>
              <th style={{ padding: "10px 8px 10px 0" }}>Judul &amp; Kategori</th>
              <th style={{ padding: "10px 8px" }}>Penulis</th>
              <th style={{ padding: "10px 8px" }}>Status</th>
              <th style={{ padding: "10px 8px" }}>Views</th>
              <th style={{ padding: "10px 0 10px 8px", textAlign: "right" }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filteredArticles.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: "24px 0", textAlign: "center", color: "#94A3B8" }}>
                  Tidak ada artikel pada filter ini.
                </td>
              </tr>
            ) : (
              filteredArticles.map((art) => {
                const badge = STATUS_BADGE[art.status];
                return (
                  <tr key={art.id} style={{ borderBottom: "1px solid #F1F5F9" }}>
                    <td style={{ padding: "12px 8px 12px 0", maxWidth: "380px" }}>
                      <div style={{ fontWeight: 700, color: "#0F172A", lineHeight: 1.4 }}>
                        {art.is_featured && (
                          <span style={{ display: "inline-block", marginRight: "6px", padding: "1px 7px", borderRadius: "99px", fontSize: "10.5px", background: "#FEF3C7", color: "#B45309", fontWeight: 700 }}>
                            ★ Headline
                          </span>
                        )}
                        {art.title}
                      </div>
                      <div style={{ fontSize: "12px", color: "#64748B", marginTop: "3px" }}>
                        {art.category_name} · <span style={{ fontFamily: "monospace" }}>/artikel/{art.slug}</span>
                      </div>
                    </td>
                    <td style={{ padding: "12px 8px", color: "#334155", fontSize: "13px" }}>
                      {art.author.display_name}
                    </td>
                    <td style={{ padding: "12px 8px" }}>
                      <span style={{ padding: "3px 9px", borderRadius: "99px", fontSize: "11.5px", fontWeight: 700, background: badge.bg, color: badge.color }}>
                        {badge.label}
                      </span>
                    </td>
                    <td style={{ padding: "12px 8px", color: "#334155", fontWeight: 600 }}>
                      {art.view_count.toLocaleString("id-ID")}
                    </td>
                    <td style={{ padding: "12px 0 12px 8px", textAlign: "right", whiteSpace: "nowrap" }}>
                      <button
                        type="button"
                        onClick={() => startEdit(art)}
                        style={{ padding: "5px 10px", marginRight: "6px", borderRadius: "6px", border: "1px solid #CBD5E1", background: "white", color: "#1D4ED8", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}
                      >
                        Edit
                      </button>
                      <Link
                        href={`/artikel/${art.slug}?preview=1`}
                        target="_blank"
                        style={{ padding: "5px 10px", marginRight: "6px", borderRadius: "6px", border: "1px solid #CBD5E1", background: "white", color: "#334155", fontSize: "12px", fontWeight: 600, textDecoration: "none" }}
                      >
                        Lihat
                      </Link>
                      <button
                        type="button"
                        onClick={() => void handleDelete(art)}
                        style={{ padding: "5px 9px", borderRadius: "6px", border: "1px solid #FECACA", background: "#FEF2F2", color: "#DC2626", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
