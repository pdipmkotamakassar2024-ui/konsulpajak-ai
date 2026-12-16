"use client";

import { useState } from "react";
import type { ArticleCategory, EditorialAuthorRecord } from "@/lib/articles/types";

interface EditorsAndCategoriesPanelProps {
  isMainAdmin: boolean;
  categories: ArticleCategory[];
  editors: EditorialAuthorRecord[];
  onRefresh: () => Promise<void>;
}

export default function EditorsAndCategoriesPanel({
  isMainAdmin,
  categories,
  editors,
  onRefresh,
}: EditorsAndCategoriesPanelProps) {
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [catBusy, setCatBusy] = useState(false);

  const [edEmail, setEdEmail] = useState("");
  const [edName, setEdName] = useState("");
  const [edTitle, setEdTitle] = useState("Redaktur Pajak");
  const [edBio, setEdBio] = useState("");
  const [edRole, setEdRole] = useState<"redaktur" | "admin">("redaktur");
  const [edPassword, setEdPassword] = useState("");
  const [edBusy, setEdBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: catName, description: catDesc }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "err", text: data?.error || "Kategori gagal ditambah." });
        return;
      }
      setCatName("");
      setCatDesc("");
      setFeedback({ type: "ok", text: "Kategori berhasil ditambahkan." });
      await onRefresh();
    } finally {
      setCatBusy(false);
    }
  };

  const deleteCategory = async (cat: ArticleCategory) => {
    if (!window.confirm(`Hapus kategori "${cat.name}"?`)) return;
    const res = await fetch(`/api/admin/categories?id=${encodeURIComponent(cat.id)}`, {
      method: "DELETE",
    });
    if (res.ok) await onRefresh();
  };

  const addEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    setEdBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/editors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: edEmail,
          display_name: edName,
          role_title: edTitle,
          bio: edBio,
          role: edRole,
          password: edPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "err", text: data?.error || "Akun redaktur gagal dibuat." });
        return;
      }
      setEdEmail("");
      setEdName("");
      setEdBio("");
      setEdPassword("");
      setFeedback({ type: "ok", text: `Akun redaktur ${data.data.email} aktif dan siap login di /admin/login.` });
      await onRefresh();
    } finally {
      setEdBusy(false);
    }
  };

  const toggleEditorActive = async (editor: EditorialAuthorRecord) => {
    const res = await fetch(`/api/admin/editors/${editor.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !editor.is_active }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setFeedback({ type: "err", text: data?.error || "Gagal mengubah status redaktur." });
      return;
    }
    await onRefresh();
  };

  const resetEditorPassword = async (editor: EditorialAuthorRecord) => {
    const pw = window.prompt(`Masukkan password baru untuk ${editor.email} (minimal 8 karakter):`);
    if (!pw) return;
    const res = await fetch(`/api/admin/editors/${editor.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ new_password: pw }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setFeedback({ type: "err", text: data?.error || "Password gagal diperbarui." });
      return;
    }
    setFeedback({ type: "ok", text: `Password ${editor.email} berhasil diperbarui.` });
  };

  return (
    <div style={{ display: "grid", gap: "24px" }}>
      {feedback && (
        <div style={{ padding: "12px 16px", borderRadius: "10px", fontSize: "13.5px", background: feedback.type === "ok" ? "#D1FAE5" : "#FEE2E2", color: feedback.type === "ok" ? "#065F46" : "#991B1B" }}>
          {feedback.text}
        </div>
      )}

      {/* Categories section */}
      <section style={{ background: "white", padding: "26px", borderRadius: "16px", boxShadow: "0 4px 20px rgba(0,0,0,0.05)" }}>
        <h2 style={{ fontSize: "18px", fontWeight: 700, color: "#0B1B3B", margin: "0 0 16px" }}>Kategori Portal Artikel</h2>
        <form onSubmit={addCategory} style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr auto", gap: "10px", marginBottom: "18px" }}>
          <input
            type="text"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="Nama kategori baru..."
            required
            style={{ padding: "10px 12px", borderRadius: "8px", border: "1px solid #CBD5E1", fontSize: "13.5px" }}
          />
          <input
            type="text"
            value={catDesc}
            onChange={(e) => setCatDesc(e.target.value)}
            placeholder="Deskripsi singkat (opsional)"
            style={{ padding: "10px 12px", borderRadius: "8px", border: "1px solid #CBD5E1", fontSize: "13.5px" }}
          />
          <button
            type="submit"
            disabled={catBusy}
            style={{ padding: "10px 16px", borderRadius: "8px", border: 0, background: "#2563EB", color: "white", fontWeight: 600, fontSize: "13px", cursor: "pointer" }}
          >
            {catBusy ? "Menyimpan..." : "+ Kategori"}
          </button>
        </form>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
          {categories.map((cat) => (
            <div key={cat.id} style={{ display: "inline-flex", alignItems: "center", gap: "8px", padding: "6px 12px", borderRadius: "99px", border: "1px solid #E2E8F0", background: "#F8FAFC", fontSize: "13px" }}>
              <span style={{ fontWeight: 600, color: "#0F172A" }}>{cat.name}</span>
              <span style={{ fontSize: "11.5px", color: "#64748B", fontFamily: "monospace" }}>/{cat.slug}</span>
              {isMainAdmin && (
                <button
                  type="button"
                  onClick={() => void deleteCategory(cat)}
                  aria-label={`Hapus ${cat.name}`}
                  style={{ border: 0, background: "transparent", color: "#DC2626", cursor: "pointer", fontWeight: 700 }}
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Editorial Team management (Admin Utama only) */}
      {isMainAdmin && (
        <section style={{ background: "white", padding: "26px", borderRadius: "16px", boxShadow: "0 4px 20px rgba(0,0,0,0.05)" }}>
          <h2 style={{ fontSize: "18px", fontWeight: 700, color: "#0B1B3B", margin: "0 0 6px" }}>Kelola Akun &amp; Tim Redaktur</h2>
          <p style={{ margin: "0 0 18px", fontSize: "13px", color: "#64748B" }}>
            Redaktur login melalui <code>/admin/login</code> memakai email dan hanya mendapat akses ke manajemen artikel &amp; kategori.
          </p>

          <form onSubmit={addEditor} style={{ display: "grid", gap: "12px", padding: "16px", background: "#F8FAFC", borderRadius: "12px", border: "1px solid #E2E8F0", marginBottom: "22px" }}>
            <div style={{ fontSize: "14px", fontWeight: 700, color: "#0F172A" }}>Tambah / Perbarui Akun Redaktur</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "10px" }}>
              <input type="text" value={edName} onChange={(e) => setEdName(e.target.value)} placeholder="Nama Lengkap Redaktur *" required style={{ padding: "9px 11px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white", fontSize: "13px" }} />
              <input type="email" value={edEmail} onChange={(e) => setEdEmail(e.target.value)} placeholder="Email login redaktur *" required style={{ padding: "9px 11px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white", fontSize: "13px" }} />
              <input type="password" value={edPassword} onChange={(e) => setEdPassword(e.target.value)} placeholder="Password awal (min 8 huruf) *" required minLength={8} style={{ padding: "9px 11px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white", fontSize: "13px" }} />
              <input type="text" value={edTitle} onChange={(e) => setEdTitle(e.target.value)} placeholder="Jabatan (mis. Redaktur Pajak Senior)" style={{ padding: "9px 11px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white", fontSize: "13px" }} />
              <select value={edRole} onChange={(e) => setEdRole(e.target.value as "redaktur" | "admin")} style={{ padding: "9px 11px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white", fontSize: "13px" }}>
                <option value="redaktur">Role: Redaktur (Khusus Artikel)</option>
                <option value="admin">Role: Admin Redaksi</option>
              </select>
            </div>
            <input type="text" value={edBio} onChange={(e) => setEdBio(e.target.value)} placeholder="Bio singkat penulis yang tampil di halaman artikel..." style={{ padding: "9px 11px", borderRadius: "8px", border: "1px solid #CBD5E1", background: "white", fontSize: "13px" }} />
            <button
              type="submit"
              disabled={edBusy}
              style={{ justifySelf: "start", padding: "10px 18px", borderRadius: "8px", border: 0, background: "#10B981", color: "white", fontWeight: 700, fontSize: "13px", cursor: "pointer" }}
            >
              {edBusy ? "Menyimpan..." : "+ Buat Akun Redaktur"}
            </button>
          </form>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13.5px", textAlign: "left" }}>
              <thead>
                <tr style={{ borderBottom: "2px solid #E5E7EB", color: "#64748B" }}>
                  <th style={{ padding: "10px 8px 10px 0" }}>Nama &amp; Jabatan</th>
                  <th style={{ padding: "10px 8px" }}>Email</th>
                  <th style={{ padding: "10px 8px" }}>Role</th>
                  <th style={{ padding: "10px 8px" }}>Status</th>
                  <th style={{ padding: "10px 0 10px 8px", textAlign: "right" }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {editors.map((ed) => {
                  const isSystemDefault = ed.email === "redaksi@konsulpajak-ai.com";
                  return (
                    <tr key={ed.id} style={{ borderBottom: "1px solid #F1F5F9" }}>
                      <td style={{ padding: "12px 8px 12px 0" }}>
                        <div style={{ fontWeight: 700, color: "#0F172A" }}>{ed.display_name}</div>
                        <div style={{ fontSize: "12px", color: "#64748B" }}>{ed.role_title}</div>
                      </td>
                      <td style={{ padding: "12px 8px", color: "#334155", fontFamily: "monospace", fontSize: "12.5px" }}>{ed.email}</td>
                      <td style={{ padding: "12px 8px", color: "#334155" }}>{ed.role === "admin" ? "Admin" : "Redaktur"}</td>
                      <td style={{ padding: "12px 8px" }}>
                        <span style={{ padding: "3px 9px", borderRadius: "99px", fontSize: "11.5px", fontWeight: 700, background: isSystemDefault ? "#E2E8F0" : ed.is_active ? "#D1FAE5" : "#FEE2E2", color: isSystemDefault ? "#475569" : ed.is_active ? "#065F46" : "#991B1B" }}>
                          {isSystemDefault ? "Byline Default" : ed.is_active ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      <td style={{ padding: "12px 0 12px 8px", textAlign: "right", whiteSpace: "nowrap" }}>
                        {!isSystemDefault && (
                          <>
                            <button
                              type="button"
                              onClick={() => void resetEditorPassword(ed)}
                              style={{ padding: "5px 10px", marginRight: "6px", borderRadius: "6px", border: "1px solid #CBD5E1", background: "white", color: "#334155", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}
                            >
                              Reset Password
                            </button>
                            <button
                              type="button"
                              onClick={() => void toggleEditorActive(ed)}
                              style={{ padding: "5px 10px", borderRadius: "6px", border: "1px solid #CBD5E1", background: "white", color: ed.is_active ? "#DC2626" : "#059669", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}
                            >
                              {ed.is_active ? "Nonaktifkan" : "Aktifkan"}
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
