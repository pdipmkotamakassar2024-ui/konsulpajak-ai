# KonsulPajak AI

Aplikasi konsultasi pajak Indonesia dan portal edukasi perpajakan berbasis **Next.js 16**, **Vercel AI SDK** (Groq & Google Gemini), serta **Supabase** (Auth, Postgres, Storage).

Fitur utama yang tersedia:
- Konsultasi AI streaming dengan basis pengetahuan regulasi resmi Indonesia (SP2DK, Coretax DJP, PPh 21, UMKM, PPh 22 Marketplace, PPh 23, PMK 81/2024).
- Upload & analisis lampiran gambar (vision) dan PDF (`unpdf`), serta riwayat chat untuk pengguna login.
- Pembatasan kuota gratis otomatis (3x/24 jam tamu, 5x/24 jam user login gratis) dan paket berlangganan Pro.
- Kalkulator PPh 21 TER / Pasal 17 (`/kalkulator`) dengan 1x jatah gratis dan akses penuh pada paket Pro.
- Portal Artikel Pajak publik (`/artikel`, `/artikel/[slug]`) lengkap dengan `/sitemap.xml` dinamis dan Dashboard Admin + Redaktur (`/admin`).

## Menjalankan Secara Lokal atau Remote

Persyaratan: **Node.js 20+**, proyek **Supabase**, dan akses repository GitHub.

Project ini sudah dilengkapi konfigurasi `.devcontainer/devcontainer.json` untuk **GitHub Codespaces** dan **VS Code Dev Containers**, serta panduan lengkap pada [HANDOVER.md](./HANDOVER.md).

```bash
npm ci
copy .env.example .env.local   # di Windows CMD/PowerShell, atau: npx vercel env pull .env.local
npm run dev
```

Isi seluruh variabel pada `.env.local`. Jangan pernah memasukkan `SUPABASE_SERVICE_ROLE_KEY`, API key AI, atau password admin ke source control maupun variabel `NEXT_PUBLIC_*`.

## Verifikasi

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

CI GitHub Actions (`.github/workflows/ci.yml`) menjalankan empat pemeriksaan tersebut pada setiap pull request dan push ke `main`.

## Database & Migrasi Supabase

Jalankan file migrasi berikut secara berurutan pada Supabase SQL Editor atau CLI:

1. `supabase/migrations/202606300001_harden_chat_schema.sql`
2. `supabase/migrations/202607150001_atomic_quota_and_constraints.sql`
3. `supabase/migrations/202612160001_usage_monitoring_and_feature_quota.sql`
4. `supabase/migrations/202612160002_editorial_portal_cms.sql`

Semua endpoint backend dan portal CMS mengandalkan `SUPABASE_SERVICE_ROLE_KEY`; RLS pada tabel inti memblokir akses langsung dari `anon` dan `authenticated`.

## Knowledge Base Regulasi

Fakta terkurasi berada di `lib/ai/regulatory-knowledge.ts` dan mencantumkan tanggal peninjauan serta sumber resmi DJP/JDIH. Tambahkan atau ubah entri hanya setelah memeriksa sumber primer, lalu perbarui unit test terkait.

## Batas Lampiran dan Kuota Chat

- Maksimal 3 lampiran dan total 3 MB per pesan.
- Gambar: JPG, PNG, WebP, maksimal 2 MB per file.
- PDF: maksimal 3 MB; PDF digital diekstrak di server (`unpdf`), sedangkan PDF hasil scan diteruskan multimodal ke Gemini.
- Pesan: maksimal 8.000 karakter per pesan dan 40.000 karakter untuk riwayat request.
- Kuota gratis: 3 permintaan/24 jam untuk pengunjung tamu, 5 permintaan/24 jam untuk pengguna login gratis.

## Keamanan Operasional

- Rotasi segera setiap secret yang pernah tampil di commit, issue, log, atau tangkapan layar.
- Lindungi branch `main`, wajibkan CI `verify` via Pull Request, dan batasi akses `SUPABASE_SERVICE_ROLE_KEY`.
- Terapkan migrasi database baru sebelum men-deploy perubahan API ke production.

Detail panduan deployment ada di [DEPLOYMENT.md](./DEPLOYMENT.md), dan ringkasan kondisi terakhir untuk kerja remote ada di [HANDOVER.md](./HANDOVER.md).
