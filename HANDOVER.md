# Handover Kerja Remote — KonsulPajak AI

Dokumen ini menjadi titik lanjut utama agar pengembangan **`konsulpajak-ai.com`** dapat diteruskan langsung dari perangkat mana saja (laptop lain, VS Code Dev Container, GitHub Codespaces, maupun sesi AI agent baru).

---

## 1. Status Produksi & Infrastruktur Terkini

| Komponen | Lokasi / Nilai Aktif | Catatan |
|---|---|---|
| **Repository GitHub** | `pdipmkotamakassar2024-ui/konsulpajak-ai` (`main`) | Branch protection aktif (wajib PR + lolos CI `verify`) |
| **Domain Produksi** | `https://konsulpajak-ai.com` | Deploy otomatis Vercel dari branch `main` (region `sin1`) |
| **Database & Storage** | Supabase project `konsulpajak` (`ap-southeast-1`) | Sudah menjalankan ke-4 file migrasi di `supabase/migrations/` |
| **Bucket Storage CMS** | `article-images` (public read, max 5 MB) | Upload dilakukan server-side via `/api/admin/articles/upload` |
| **Login Pengelola** | `https://konsulpajak-ai.com/admin/login` | Mendukung **Admin Utama** (username `admin`) & **Redaktur** (email + password) |

> **Penting:** Password admin, API key Gemini/Groq, dan `SUPABASE_SERVICE_ROLE_KEY` **tidak boleh** ditulis ke repository atau file Markdown. Ambil hanya dari Vercel Project Settings, Supabase Dashboard, atau password manager pengelola.

---

## 2. Ringkasan Pekerjaan Terakhir (Sudah Live di `main`)

Sampai commit terakhir (`05b6903`), fitur-fitur berikut sudah terpasang, termigrasi di database produksi, dan live:

1. **AI Konsultasi Pajak & Analisis Dokumen (`/`, `/api/chat`):**
   - Provider utama Groq dengan **fallback otomatis ke Google Gemini** apabila Groq bermasalah.
   - Lampiran gambar otomatis dirutekan ke model vision Gemini (`gemini-2.5-flash`), sedangkan PDF diekstrak dengan `unpdf` yang kompatibel di serverless Node/Vercel (tanpa error `DOMMatrix is not defined`).
   - Routing kecerdasan model & penguatan knowledge base regulasi (SP2DK sesuai PMK 111/2025 & SE-05/PJ/2022, Coretax, PPh 21 TER, UMKM 0,5% PP 20/2026, PPh 22 Marketplace PMK 37/2025, PMK 81/2024).
2. **Sistem Kuota & Paket Langganan (`/harga`, `/api/quota`, `/kalkulator`, `/api/kalkulator`):**
   - Chat gratis dibatasi **3 permintaan/24 jam** untuk tamu dan **5 permintaan/24 jam** untuk user login gratis (Pro unlimited), lengkap dengan live counter dan kartu ajakan berlangganan saat kuota habis.
   - Kalkulator PPh 21 dibatasi **1x pemakaian gratis** (tamu & user login gratis) melalui validasi server `/api/kalkulator` dan terbuka penuh untuk seluruh paket Pro termasuk paket **1 Bulan**.
3. **Portal Artikel Pajak (`/artikel`, `/artikel/[slug]`, `/sitemap.xml`):**
   - Portal artikel penuh berbasis CMS Supabase (`articles`, `article_categories`, `editorial_authors`) dengan 7 artikel terbit dan 8 kategori rubrik awal.
   - Fitur portal: pencarian (`?q=`), filter kategori (`?kategori=`), topik populer (`?tag=`), paginasi, Daftar Isi (TOC) otomatis, live view counter (`POST /api/artikel/[slug]/view`), tombol bagikan (WhatsApp/LinkedIn/X/Salin Link), artikel terkait, sumber resmi, preview redaksi (`?preview=1`), serta JSON-LD `Article` & `BreadcrumbList`.
   - Bagian FAQ pada halaman baca artikel maupun form FAQ di editor admin sudah **dihilangkan** sesuai permintaan terakhir.
4. **Dashboard Admin & Tim Redaktur (`/admin`):**
   - **Admin Utama** memiliki 4 tab: *Monitoring Token & User* (Hari Ini / Bulan Ini / Tahun Ini, Groq vs Gemini, DAU/MAU/YAU), *Kelola Artikel*, *Kategori & Tim Redaktur*, dan *Langganan Pro*.
   - **Redaktur** login dengan email & password di `/admin/login` dan hanya dapat mengakses *Kelola Artikel* dan *Kategori Portal* (diblokir dari metrik finansial/token, langganan, dan manajemen akun).

---

## 3. Cara Mulai Kerja Remote dari Perangkat Baru

### Opsi A — GitHub Codespaces / VS Code Dev Container (Paling Cepat)
1. Buka repository `pdipmkotamakassar2024-ui/konsulpajak-ai` di GitHub -> klik **Code -> Codespaces -> Create codespace on main** (atau buka di VS Code dengan *Reopen in Container*).
2. Container otomatis memakai **Node.js 20**, mengatur `NODE_OPTIONS=--dns-result-order=ipv4first`, dan menjalankan `npm ci`.
3. Buat `.env.local` dengan salah satu cara:
   - Menggunakan Vercel CLI: `npx vercel link` lalu `npx vercel env pull .env.local`
   - Atau manual: salin `.env.example` menjadi `.env.local` lalu isi kunci dari Vercel/Supabase.
4. Jalankan server dev: `npm run dev` dan buka `http://localhost:3000`.

### Opsi B — Laptop / Server Lain via Git Biasa
```bash
git clone https://github.com/pdipmkotamakassar2024-ui/konsulpajak-ai.git
cd konsulpajak-ai
git checkout main && git pull origin main
npm ci
copy .env.example .env.local   # atau cp .env.example .env.local di macOS/Linux
npm run dev
```

*(Catatan jaringan Windows: gunakan `NODE_OPTIONS=--dns-result-order=ipv4first`, `git push -4`, dan `curl.exe -4` bila jaringan IPv6 lokal sering timeout.)*

---

## 4. Urutan Migrasi Database Supabase

Seluruh file di `supabase/migrations/` harus dijalankan berurutan pada setiap environment Supabase baru (production sudah menjalankan keempatnya):

1. `supabase/migrations/202606300001_harden_chat_schema.sql`
2. `supabase/migrations/202607150001_atomic_quota_and_constraints.sql`
3. `supabase/migrations/202612160001_usage_monitoring_and_feature_quota.sql`
4. `supabase/migrations/202612160002_editorial_portal_cms.sql`

---

## 5. Alur Pengembangan & Checklist Sebelum Merge ke `main`

Karena branch `main` dilindungi branch protection, selalu kerjakan perubahan pada branch fitur lalu buat Pull Request:

```bash
git checkout main && git pull origin main
git checkout -b feat/nama-perubahan
# ... edit & uji lokal ...
npm test
npm run lint
npm run typecheck
npm run build
git add -A && git commit -m "feat: deskripsi singkat"
git push -u origin feat/nama-perubahan
```

Untuk menjalankan `npm run build` di environment lokal tanpa kredensial produksi, Anda dapat memakai placeholder env yang sama dengan `.github/workflows/ci.yml`.

---

## 6. Pekerjaan Lanjutan yang Siap Dikerjakan Berikutnya

- Mengunggah gambar cover/ilustrasi khusus untuk ke-7 artikel awal lewat tab **Kelola Artikel** di `/admin`.
- Menambahkan akun Redaktur pertama dari tab **Kategori & Tim Redaktur** di `/admin` agar tim penulis dapat menerbitkan artikel mandiri.
- Menguji atau memperluas cakupan konten artikel pajak, template surat, maupun integrasi pembayaran otomatis langganan Pro bila dibutuhkan.
