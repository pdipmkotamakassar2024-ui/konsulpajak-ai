-- Editorial Article Portal CMS & Supabase Storage setup.
-- Idempotent migration: creates storage bucket, categories, editorial_authors, articles,
-- increment_article_view RPC, and seeds the 7 existing curated Indonesian tax articles.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'article-images',
  'article-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "Public read article images" ON storage.objects;
CREATE POLICY "Public read article images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'article-images');

CREATE TABLE IF NOT EXISTS public.article_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.article_categories ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.article_categories FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.article_categories TO service_role;

INSERT INTO public.article_categories (name, slug, description, sort_order) VALUES
  ('Pengawasan & Kepatuhan', 'pengawasan-kepatuhan', 'Panduan SP2DK, LHP2DK, pemeriksaan, dan hak wajib pajak', 1),
  ('Coretax DJP', 'coretax-djp', 'Tutorial pendaftaran NPWP, aktivasi akun, dan pelaporan di Coretax', 2),
  ('PPh Pasal 21', 'pph-pasal-21', 'Aturan TER PP 58/2023, PMK 168/2023, dan perhitungan gaji karyawan', 3),
  ('Pajak UMKM', 'pajak-umkm', 'PPh Final 0,5%, batas omzet Rp500 juta, dan kewajiban pelaku usaha', 4),
  ('E-Commerce & Marketplace', 'e-commerce-marketplace', 'PPh 22 marketplace PMK 37/2025 dan pajak penjual online', 5),
  ('Kepatuhan Rutin', 'kepatuhan-rutin', 'Jadwal setor dan lapor SPT Masa sesuai PMK 81/2024', 6),
  ('PPh Potong Pungut', 'pph-potong-pungut', 'PPh Pasal 23 jasa, bukti potong, dan SPT Unifikasi', 7),
  ('Regulasi Terbaru', 'regulasi-terbaru', 'Ringkasan PMK, PER DJP, dan pembaruan kebijakan pajak', 8)
ON CONFLICT (slug) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.editorial_authors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  display_name TEXT NOT NULL,
  role_title TEXT NOT NULL DEFAULT 'Redaktur Pajak',
  bio TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  role TEXT NOT NULL DEFAULT 'redaktur' CHECK (role IN ('admin', 'redaktur')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.editorial_authors ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.editorial_authors FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.editorial_authors TO service_role;

-- System byline author (inactive login; cannot sign in directly)
INSERT INTO public.editorial_authors (email, display_name, role_title, bio, role, is_active)
VALUES (
  'redaksi@konsulpajak-ai.com',
  'Tim Redaksi KonsulPajak AI',
  'Redaktur Perpajakan',
  'Tim riset dan penyusun panduan perpajakan KonsulPajak AI berbasis regulasi resmi DJP dan Kementerian Keuangan.',
  'redaktur',
  false
)
ON CONFLICT (email) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL,
  content_markdown TEXT NOT NULL,
  cover_image_url TEXT,
  cover_image_caption TEXT,
  category_slug TEXT REFERENCES public.article_categories(slug) ON UPDATE CASCADE ON DELETE SET NULL,
  tags TEXT[] NOT NULL DEFAULT '{}'::text[],
  author_id UUID REFERENCES public.editorial_authors(id) ON DELETE SET NULL,
  author_name_override TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'published', 'archived')),
  is_featured BOOLEAN NOT NULL DEFAULT false,
  published_at TIMESTAMPTZ,
  meta_title TEXT,
  meta_description TEXT,
  faqs JSONB NOT NULL DEFAULT '[]'::jsonb,
  sources JSONB NOT NULL DEFAULT '[]'::jsonb,
  related_tool JSONB,
  reading_minutes INTEGER NOT NULL DEFAULT 5,
  view_count BIGINT NOT NULL DEFAULT 0,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS articles_status_pub_idx ON public.articles (status, published_at DESC);
CREATE INDEX IF NOT EXISTS articles_category_idx ON public.articles (category_slug, published_at DESC);
CREATE INDEX IF NOT EXISTS articles_views_idx ON public.articles (view_count DESC);

ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.articles FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.articles TO service_role;

CREATE OR REPLACE FUNCTION public.increment_article_view(p_slug TEXT)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_views BIGINT;
BEGIN
  UPDATE public.articles
  SET view_count = view_count + 1
  WHERE slug = p_slug
    AND (
      status = 'published'
      OR (status = 'scheduled' AND published_at IS NOT NULL AND published_at <= timezone('utc'::text, now()))
    )
  RETURNING view_count INTO v_views;

  RETURN COALESCE(v_views, 0);
END;
$$;

REVOKE ALL ON FUNCTION public.increment_article_view(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_article_view(TEXT) TO service_role;

DO $$
DECLARE
  v_author_id UUID;
BEGIN
  SELECT id INTO v_author_id FROM public.editorial_authors WHERE email = 'redaksi@konsulpajak-ai.com' LIMIT 1;

  INSERT INTO public.articles (
    slug, title, excerpt, content_markdown, category_slug, tags, author_id,
    status, is_featured, published_at, meta_title, meta_description,
    faqs, sources, related_tool, reading_minutes
  ) VALUES
  (
    'cara-menanggapi-sp2dk',
    'Cara Menanggapi SP2DK Terbaru: Dasar Hukum PMK 111/2025, Tenggat 14 Hari, dan Langkah Praktis',
    'Panduan lengkap menghadapi SP2DK dari KPP sesuai PMK Nomor 111 Tahun 2025 dan SE-05/PJ/2022: arti surat, tenggat 14 hari kalender, hak perpanjangan 7 hari, hingga penyusunan LHP2DK.',
    $md1$## Apa Itu SP2DK dan Apakah Sama dengan Pemeriksaan Pajak?

SP2DK adalah singkatan dari Surat Permintaan Penjelasan atas Data dan/atau Keterangan. Surat ini diterbitkan oleh Kepala Kantor Pelayanan Pajak (KPP) dan dikelola melalui Account Representative (AR) dalam rangka fungsi pengawasan kepatuhan Wajib Pajak.

Penting dipahami sejak awal bahwa **SP2DK bukanlah pemeriksaan pajak dan bukan pula surat ketetapan pajak (SKP)**. Surat ini muncul ketika sistem DJP menemukan perbedaan atau indikasi data pembanding—misalnya antara laporan SPT yang Anda sampaikan dengan bukti potong lawan transaksi, faktur pajak, data perbankan/ILAP, atau transaksi pihak ketiga.

Menerima SP2DK tidak langsung berarti Anda terkena denda atau sanksi pidana. Namun, apabila setelah diklarifikasi ternyata memang terdapat pajak yang kurang dibayar dan Anda melakukan pembetulan SPT, maka kekurangan bayar tersebut dikenai sanksi administrasi bunga sesuai Pasal 8 ayat (2) UU KUP.

## Payung Hukum Terbaru: PMK Nomor 111 Tahun 2025 & SE-05/PJ/2022

Sebelumnya, tata cara penerbitan dan tindak lanjut SP2DK berpedoman pada aturan internal SE-05/PJ/2022 tentang Pengawasan Kepatuhan Wajib Pajak. Mulai **1 Januari 2026**, kerangka pengawasan kepatuhan tersebut diperkuat ke tingkat Peraturan Menteri Keuangan melalui **PMK Nomor 111 Tahun 2025** yang ditetapkan pada 30 Desember 2025.

- Pengawasan mencakup Wajib Pajak terdaftar, Wajib Pajak belum terdaftar yang telah memenuhi syarat subjektif/objektif, serta pengawasan kewilayahan.
- Korespondensi resmi disampaikan melalui akun Coretax DJP, pos/kurir, email terdaftar, atau penyerahan langsung oleh petugas KPP.
- Hasil pembahasan antara Wajib Pajak dan petugas pajak dituangkan dalam Berita Acara, sedangkan kesimpulan akhir dicatat pada **LHP2DK**.

## Tenggat 14 Hari Kalender dan Hak Perpanjangan 7 Hari

Wajib Pajak diberi waktu paling lama **14 hari kalender** untuk memberikan tanggapan atau penjelasan atas SP2DK, dihitung sejak tanggal penerbitan, tanggal pengiriman (termasuk pengiriman elektronik melalui Coretax/email terdaftar), atau tanggal penyerahan langsung.

> [!NOTE]
> Berdasarkan PMK Nomor 111 Tahun 2025, apabila Anda memerlukan tambahan waktu untuk mengumpulkan bukti atau melakukan rekonsiliasi pembukuan, Anda berhak menyampaikan pemberitahuan perpanjangan paling lama **7 hari kalender**. Syarat mutlaknya: pemberitahuan perpanjangan secara tertulis atau melalui sarana elektronik Coretax wajib diterima KPP sebelum jangka waktu 14 hari kalender normal berakhir.

## 5 Langkah Praktis Menjawab SP2DK dengan Rapi

Jangan panik dan jangan pula mengabaikan surat SP2DK. Sikap yang kooperatif, terstruktur, dan berbasis bukti akan mempercepat penutupan kasus pada tahap LHP2DK tanpa harus meningkat ke usulan pemeriksaan.

1. **Verifikasi keaslian surat:** cek nomor SP2DK, nama KPP, identitas Account Representative (AR), dan konfirmasikan melalui saluran resmi KPP atau portal Coretax DJP. Waspadai penipuan yang meminta transfer ke rekening pribadi atau meminta OTP.
2. **Petakan pos data pembanding:** identifikasi tahun pajak, jenis pajak (PPN, PPh 21, PPh 23, PPh Badan/OP), serta rincian nominal atau nomor transaksi yang diminta penjelasannya.
3. **Lakukan rekonsiliasi internal:** bandingkan data pembanding AR dengan SPT yang telah dilaporkan, general ledger pembukuan, rekening koran, faktur pajak, dan bukti potong yang sah.
4. **Siapkan dokumen pendukung dan kronologi:** misalnya bukti bahwa transaksi sebenarnya adalah reimbursement murni, salah input nomor NPWP lawan transaksi, beda waktu pengakuan akrual vs kas, atau sudah dilaporkan pada masa pajak berbeda.
5. **Kirim surat tanggapan tepat waktu:** sampaikan penjelasan tertulis disertai lampiran terstruktur, dan hadiri pembahasan tatap muka atau audiovisual bila diundang KPP agar isi Berita Acara sesuai fakta pembukuan Anda.

## Apa Saja Kemungkinan Tindak Lanjut di LHP2DK?

Setelah proses klarifikasi berakhir, AR menuangkan kesimpulannya dalam Laporan Hasil Permintaan Penjelasan atas Data dan/atau Keterangan (LHP2DK). Apabila penjelasan Anda terbukti sesuai ketentuan, proses pengawasan dianggap selesai. Jika ditemukan kewajiban yang memang belum dilaporkan atau dibayar, Wajib Pajak diarahkan menyampaikan atau membetulkan SPT serta menyetor pajak terutang.

> [!WARNING]
> Mengabaikan SP2DK atau memberikan penjelasan tanpa bukti memadai berisiko memicu kunjungan lapangan (visit) dan pengusulan Pemeriksaan maupun Pemeriksaan Bukti Permulaan oleh KPP.$md1$,
    'pengawasan-kepatuhan',
    ARRAY['SP2DK', 'PMK 111/2025', 'SE-05/PJ/2022', 'LHP2DK', 'KPP'],
    v_author_id,
    'published',
    true,
    '2026-12-16T00:00:00Z',
    'Cara Menanggapi SP2DK Terbaru (PMK 111/2025) & Tenggat 14 Hari',
    'Panduan lengkap menghadapi SP2DK dari KPP sesuai PMK Nomor 111 Tahun 2025 dan SE-05/PJ/2022: tenggat 14 hari kalender, perpanjangan 7 hari, hingga LHP2DK.',
    '[{"q":"Apakah setiap SP2DK pasti berujung denda besar?","a":"Tidak. Jika Anda dapat membuktikan dan merekonsiliasi bahwa kewajiban perpajakan telah dipenuhi dengan benar atau terdapat salah baca data pembanding, pengawasan selesai tanpa tagihan tambahan."},{"q":"Bagaimana jika waktu 14 hari kalender tidak cukup?","a":"Sesuai PMK 111 Tahun 2025, ajukan pemberitahuan perpanjangan tertulis atau lewat Coretax maksimal 7 hari kalender sebelum hari ke-14 berakhir."}]'::jsonb,
    '[{"label":"DJP — Portal Resmi Direktorat Jenderal Pajak","url":"https://www.pajak.go.id"},{"label":"Portal Resmi Coretax DJP","url":"https://coretaxdjp.pajak.go.id"},{"label":"JDIH Kementerian Keuangan (PMK 111/2025)","url":"https://jdih.kemenkeu.go.id"}]'::jsonb,
    '{"label":"Lihat Panduan Template SP2DK","href":"/template-sp2dk"}'::jsonb,
    6
  ),
  (
    'panduan-daftar-npwp-dan-aktivasi-coretax',
    'Panduan Daftar NPWP Online dan Aktivasi Akun Coretax DJP Tanpa Salah Alur',
    'Langkah resmi mendaftar NPWP Orang Pribadi lewat aktivasi NIK dan cara mengaktifkan akun di portal Coretax DJP agar tidak terjebak situs atau aplikasi lama.',
    $md2$## Gunakan Portal Resmi Coretax DJP, Bukan e-Registration Lama

Pendaftaran NPWP online saat ini dipusatkan langsung melalui portal resmi Coretax DJP di **https://coretaxdjp.pajak.go.id**. Wajib Pajak tidak lagi diarahkan ke portal e-Registration/ereg lama.

Sebelum memulai, pastikan Anda membedakan dua kebutuhan yang berbeda: **pendaftaran Wajib Pajak baru** (bagi yang belum pernah ber-NPWP) versus **aktivasi akun Coretax** (bagi yang sudah memiliki NPWP tetapi belum pernah login ke sistem Coretax).

## Alur Pendaftaran NPWP Orang Pribadi dengan Aktivasi NIK

Bagi penduduk Indonesia yang belum terdaftar sebagai Wajib Pajak, proses integrasi NIK sebagai NPWP dilakukan dalam satu alur daring:

- Buka **https://coretaxdjp.pajak.go.id** lalu pilih menu **Daftar di sini**.
- Pilih kategori **Perorangan**, konfirmasi bahwa Anda memiliki NIK, lalu pilih opsi **Pendaftaran dengan Aktivasi NIK/Aktivasi NIK**.
- Lengkapi data identitas, sumber penghasilan, serta alamat email dan nomor ponsel aktif untuk menerima kode OTP.
- Lakukan verifikasi identitas menggunakan swafoto dan Validasi Foto, centang pernyataan kebenaran data, lalu klik Kirim Pengajuan.
- Periksa kotak masuk email yang didaftarkan untuk memperoleh nomor NPWP serta cetakan NPWP digital berformat PDF (kartu fisik tidak lagi dikirim via pos).

## Jika Sudah Punya NPWP, Jangan Daftar Ulang!

Pengguna yang sebelumnya telah memiliki NPWP tidak boleh membuat permohonan NPWP baru karena akan ditolak atau berisiko duplikasi data. Sebagai gantinya, pilih menu **Aktivasi Akun Wajib Pajak** di halaman login Coretax DJP dengan menyiapkan NIK/NPWP serta email/nomor ponsel yang terdaftar di DJP.

Jika kontak email atau nomor ponsel lama sudah tidak aktif, lakukan pembaruan data melalui kanal layanan resmi KPP atau Kring Pajak sebelum aktivasi.

## Keamanan Data Pribadi Saat Pendaftaran

Pastikan alamat peramban Anda persis mengarah ke domain **coretaxdjp.pajak.go.id**. Jangan pernah membagikan NIK, swafoto KTP, kode OTP, atau kata sandi akun pajak kepada pihak tidak dikenal maupun di ruang percakapan publik.$md2$,
    'coretax-djp',
    ARRAY['Coretax', 'NPWP Online', 'Aktivasi NIK', 'DJP'],
    v_author_id,
    'published',
    false,
    '2026-12-15T10:00:00Z',
    null,
    null,
    '[{"q":"Apakah kartu NPWP fisik masih dikirim ke rumah?","a":"Tidak. Setelah pengajuan di Coretax DJP berhasil, cetakan NPWP digital dalam format PDF dikirim ke email terdaftar Anda."}]'::jsonb,
    '[{"label":"DJP Coretaxpedia — Pendaftaran WP Orang Pribadi","url":"https://www.pajak.go.id/coretaxpedia/pendaftaran-wp-orang-pribadi"},{"label":"Portal Resmi Coretax DJP","url":"https://coretaxdjp.pajak.go.id"}]'::jsonb,
    '{"label":"Tanya Alur Coretax ke AI","href":"/"}'::jsonb,
    5
  ),
  (
    'cara-hitung-pph-21-ter-pp-58-2023',
    'Cara Hitung PPh 21 Skema TER (PP 58/2023 & PMK 168/2023) Beserta Contoh',
    'Pahami cara kerja Tarif Efektif Rata-rata (TER) Kategori A, B, dan C untuk pemotongan PPh 21 bulanan serta rekonsiliasi masa pajak terakhir dengan tarif Pasal 17.',
    $md3$## Mengenal Kategori TER A, B, dan C Berdasarkan Status PTKP

Sejak berlakunya **PP Nomor 58 Tahun 2023** dan aturan teknis **PMK 168/2023**, pemotongan PPh Pasal 21 bulanan pegawai tetap untuk masa pajak selain masa pajak terakhir menggunakan Tarif Efektif Rata-rata (TER) bulanan yang dikalikan langsung dengan penghasilan bruto bulanan.

- **Kategori A:** TK/0 (PTKP Rp54 juta) dan TK/1 (PTKP Rp58,5 juta). Untuk gaji bruto sampai Rp5.400.000/bulan, tarif TER adalah **0%**.
- **Kategori B:** TK/2 (Rp63 juta), TK/3 (Rp67,5 juta), dan K/0 (Rp58,5 juta).
- **Kategori C:** K/1 (Rp63 juta), K/2 (Rp67,5 juta), dan K/3 (Rp72 juta).

## Contoh Perhitungan Bulanan dengan TER Kategori A

Misalnya seorang karyawan berstatus TK/0 menerima gaji pokok beserta seluruh tunjangan (penghasilan bruto) sebesar **Rp10.000.000** pada bulan Maret. Berdasarkan matriks TER Kategori A dalam PP 58/2023, rentang bruto Rp9.650.001 sampai Rp10.050.000 dikenai tarif TER **2%**.

Dengan demikian, PPh 21 yang dipotong pada bulan tersebut adalah **2% × Rp10.000.000 = Rp200.000**, sehingga penghasilan neto yang diterima sebesar **Rp9.800.000**.

## Mengapa Hasil Bulanan Tidak Boleh Sekadar Dikali 12?

TER hanya dipakai pada masa pajak selain masa pajak terakhir (umumnya Januari sampai November). Pada masa pajak terakhir (Desember atau bulan karyawan berhenti bekerja), pemberi kerja wajib menghitung ulang total PPh 21 terutang setahun memakai tarif progresif Pasal 17 setelah dikurangi Biaya Jabatan (5% dari bruto, maksimal Rp500.000 per bulan bekerja) dan iuran pensiun/JHT yang dibayar karyawan sendiri serta PTKP.

Seluruh PPh 21 yang sudah dipotong lewat TER pada bulan-bulan sebelumnya menjadi kredit pajak pengurang pada masa pajak terakhir, sehingga tidak terjadi pajak ganda di akhir tahun.

## Jenis Pemotongan Lain di Kalkulator PPh 21

Selain skema pegawai tetap bulanan dan rekap tahunan A1/A2, KonsulPajak AI juga menyediakan simulasi untuk PPh 21 Final (pesangon, uang pensiun/THT/JHT berdasarkan PP 68/2009 serta honorarium PNS/TNI/Polri sesuai PP 80/2010) maupun PPh 21 Tidak Final untuk tenaga ahli dan bukan pegawai dengan DPP 50% dari bruto.$md3$,
    'pph-pasal-21',
    ARRAY['PPh 21', 'TER', 'PP 58/2023', 'PMK 168/2023', 'PTKP'],
    v_author_id,
    'published',
    false,
    '2026-12-14T09:00:00Z',
    null,
    null,
    '[{"q":"Apakah bonus/THR ikut dihitung dalam TER bulanan?","a":"Ya. Pada bulan diterimanya bonus atau THR, seluruh penghasilan bruto bulan tersebut digabung untuk menentukan lapisan tarif TER bulanan, lalu disesuaikan kembali pada perhitungan masa pajak terakhir."}]'::jsonb,
    '[{"label":"DJP — Portal Informasi PPh Pasal 21","url":"https://www.pajak.go.id"},{"label":"Kalkulator PPh 21 KonsulPajak AI","url":"https://konsulpajak-ai.com/kalkulator"}]'::jsonb,
    '{"label":"Coba Kalkulator PPh 21","href":"/kalkulator"}'::jsonb,
    6
  ),
  (
    'panduan-pph-final-umkm-pp-20-2026',
    'PPh Final UMKM 0,5% Berdasarkan PP 20 Tahun 2026 dan Ambang Omzet Rp500 Juta',
    'Aturan PPh Final UMKM 0,5% terbaru menurut PP 20 Tahun 2026: siapa saja penerimanya, cara menghitung omzet bebas pajak Rp500 juta bagi orang pribadi, dan contoh kasus toko online.',
    $md4$## Siapa Saja Penerima Tarif PPh Final UMKM 0,5%?

**PP Nomor 20 Tahun 2026** mempertahankan tarif PPh Final UMKM sebesar **0,5%** sekaligus menajamkan ketepatan sasaran penerimanya menjadi Wajib Pajak orang pribadi, perseroan perorangan, dan koperasi yang memenuhi syarat ketentuan perpajakan.

Sebelum menghitung besaran pajak usaha, langkah pertama yang wajib diverifikasi adalah bentuk badan hukum Wajib Pajak, jenis penghasilan usaha, serta sisa jangka waktu pemanfaatan fasilitas PPh Final UMKM tersebut.

## Cara Tepat Menghitung Batas Omzet Rp500 Juta Orang Pribadi

Fasilitas bagian omzet sampai **Rp500.000.000** dalam satu tahun pajak yang tidak dikenai PPh Final 0,5% hanya berlaku bagi **Wajib Pajak orang pribadi**—bukan otomatis berlaku bagi semua bentuk usaha badan.

Apabila omzet kumulatif Wajib Pajak orang pribadi dalam tahun berjalan masih di bawah atau tepat Rp500 juta, PPh Final 0,5% yang harus disetor masih nihil. Baru setelah omzet kumulatif melewati Rp500 juta, tarif 0,5% dikenakan atas **bagian omzet setelah ambang Rp500 juta** secara kumulatif bulanan, bukan dihitung atas seluruh omzet dari nol.

## Simulasi Kasus Toko Online Omzet Rp30 Juta/Bulan

Ambil contoh pemilik toko online orang pribadi dengan omzet rata-rata Rp30 juta per bulan (proyeksi Rp360 juta setahun). Karena total akumulasi peredaran brutonya selama setahun belum menembus Rp500 juta dan sepanjang memenuhi syarat PP 20 Tahun 2026, PPh Final terutangnya adalah **Rp0 (nihil)**.

Namun bila toko online tersebut dijalankan oleh perseroan/badan selain ketentuan pembebasan orang pribadi, kesimpulan nihil tidak berlaku otomatis sehingga tetap harus dicek bentuk Wajib Pajak dan masa fasilitasnya.$md4$,
    'pajak-umkm',
    ARRAY['UMKM', 'PP 20/2026', 'PPh Final 0,5%', 'Omzet 500 Juta'],
    v_author_id,
    'published',
    false,
    '2026-12-13T08:00:00Z',
    null,
    null,
    '[{"q":"Apakah jika omzet tembus Rp600 juta, pajak 0,5% dihitung dari Rp600 juta?","a":"Untuk Wajib Pajak orang pribadi yang memenuhi syarat fasilitas, PPh Final 0,5% hanya dikenakan atas selisih omzet di atas Rp500 juta (yakni Rp100 juta), bukan seluruh Rp600 juta."}]'::jsonb,
    '[{"label":"DJP — PPh Final UMKM Tetap 0,5 Persen","url":"https://www.pajak.go.id/id/siaran-pers/pph-final-umkm-tetap-05-persen-djp-perkuat-ketepatan-sasaran"}]'::jsonb,
    '{"label":"Konsultasi Pajak UMKM via AI","href":"/"}'::jsonb,
    5
  ),
  (
    'pph-22-marketplace-pmk-37-2025',
    'Pemungutan PPh Pasal 22 oleh Marketplace (PMK 37/2025): Tarif, Syarat & Pengecualian',
    'Penjelasan lengkap penunjukan marketplace seperti Shopee, Tokopedia, Blibli, dan Lazada sebagai pemungut PPh 22 tarif 0,5% berdasarkan PMK 37 Tahun 2025.',
    $md5$## PMK 37 Tahun 2025 Bukan Pajak Baru

**PMK Nomor 37 Tahun 2025** yang berlaku sejak **14 Juli 2025** mengatur penunjukan penyedia marketplace (Perdagangan Melalui Sistem Elektronik) sebagai pihak pemungut PPh Pasal 22 atas penghasilan pedagang dalam negeri yang berjualan lewat platform.

Ketentuan ini bukan jenis pajak baru, melainkan mekanisme pemungutan agar administrasi perpajakan transaksi e-commerce lebih sederhana. Pada **1 Juli 2026**, DJP secara resmi menunjuk Blibli, Shopee, Tokopedia, dan Lazada sebagai pemungut PPh Pasal 22.

## Tarif 0,5% dan Cara Pengecualian Omzet di Bawah Rp500 Juta

Besaran pungutan PPh Pasal 22 adalah **0,5%** dari peredaran bruto yang tercantum pada dokumen tagihan transaksi, tidak termasuk PPN maupun PPnBM.

- Bagi pedagang Wajib Pajak orang pribadi dengan peredaran bruto tahun berjalan sampai Rp500 juta, marketplace dapat tidak melakukan pemungutan PPh Pasal 22 setelah penjual menyampaikan surat pernyataan sesuai ketentuan kepada pihak marketplace.
- Bedakan tiga tanggal penting: tanggal PMK berlaku (14 Juli 2025), tanggal penunjukan empat marketplace (1 Juli 2026), dan tanggal implementasi teknis di masing-masing platform.
- Pantau dokumen bukti pungut dari dashboard penjual agar dapat diperhitungkan atau dikreditkan sesuai status pajak Anda.$md5$,
    'e-commerce-marketplace',
    ARRAY['PPh 22', 'Marketplace', 'PMK 37/2025', 'Tokopedia', 'Shopee'],
    v_author_id,
    'published',
    false,
    '2026-12-12T08:00:00Z',
    null,
    null,
    '[]'::jsonb,
    '[{"label":"DJP — Pemungutan PPh oleh Marketplace","url":"https://pajak.go.id/id/pemungutan-pph-oleh-marketplace"},{"label":"DJP — Penunjukan Empat Marketplace (1 Juli 2026)","url":"https://pajak.go.id/id/siaran-pers/pemerintah-implementasi-pmk-372025-melalui-penunjukan-empat-marketplace-sebagai"},{"label":"JDIH Kemenkeu — PMK 37 Tahun 2025","url":"https://jdih.kemenkeu.go.id/dok/pmk-37-tahun-2025"}]'::jsonb,
    '{"label":"Cek Kewajiban Pedagang Online","href":"/"}'::jsonb,
    5
  ),
  (
    'jadwal-jatuh-tempo-bayar-lapor-pajak-pmk-81-2024',
    'Jadwal Jatuh Tempo Setor & Lapor Pajak Masa Sesuai PMK 81 Tahun 2024',
    'Aturan penyeragaman tanggal batas bayar (tanggal 15) dan lapor (tanggal 20) untuk PPh Pasal 21, PPh Unifikasi, serta SPT Masa PPN sesuai PMK 81/2024 dan Coretax.',
    $md6$## Tanggal 10 Sudah Diganti: Penyeragaman Jatuh Tempo Setor Tanggal 15

Salah satu perubahan paling berdampak dari **PMK Nomor 81 Tahun 2024** dan implementasi Coretax adalah penyeragaman batas waktu penyetoran berbagai pajak masa—termasuk PPh Pasal 21 serta jenis pajak dalam cakupan PPh Unifikasi (PPh Pasal 4 ayat 2, Pasal 15, Pasal 22, dan Pasal 23/26)—menjadi **paling lambat tanggal 15 bulan berikutnya**.

Dengan aturan ini, perusahaan dan pemotong pajak tidak perlu lagi mengingat batas setor lama seperti tanggal 10 yang kerap memicu keterlambatan.

## Batas Pelaporan SPT Masa PPh 21, PPh Unifikasi, dan PPN

- **SPT Masa PPh Pasal 21/26 dan SPT Masa PPh Unifikasi:** dilaporkan melalui Coretax DJP paling lambat **tanggal 20 bulan berikutnya** setelah Masa Pajak berakhir.
- **SPT Masa PPN (bagi PKP):** dilaporkan paling lambat **akhir bulan berikutnya** setelah Masa Pajak berakhir dan tetap wajib dilaporkan meski tidak ada penyerahan BKP/JKP (nihil).
- **PPN kurang bayar:** wajib disetor paling lambat akhir bulan berikutnya sebelum SPT Masa PPN disampaikan.
- Apabila tanggal jatuh tempo bertepatan dengan hari libur nasional atau cuti bersama, ikuti ketentuan pergeseran ke hari kerja berikutnya sesuai PMK 81/2024.$md6$,
    'kepatuhan-rutin',
    ARRAY['Jatuh Tempo Pajak', 'PMK 81/2024', 'SPT Masa', 'PPN', 'PPh Unifikasi'],
    v_author_id,
    'published',
    false,
    '2026-12-11T08:00:00Z',
    null,
    null,
    '[]'::jsonb,
    '[{"label":"DJP — Penyederhanaan Jatuh Tempo Pembayaran","url":"https://www.pajak.go.id/id/berita/pemerintah-sederhanakan-jatuh-tempo-pembayaran-pajak-lewat-peraturan-menkeu"},{"label":"DJP — SPT Masa PPN","url":"https://www.pajak.go.id/panduan-layanan-pajak/konten/pelaporan/2025/badan/spt/spt-masa-ppn"}]'::jsonb,
    '{"label":"Lihat Kalender Deadline Pajak","href":"/deadline"}'::jsonb,
    5
  ),
  (
    'objek-jasa-pph-23-pmk-141-2015',
    'Daftar Objek Jasa PPh Pasal 23 Tarif 2% Berdasarkan PMK 141/PMK.03/2015',
    'Kenali jenis jasa yang dikenai pemotongan PPh Pasal 23 sebesar 2% dari jumlah bruto, perbedaan dengan jasa konstruksi dan PPh 21, serta aturan bukti reimbursement.',
    $md7$## Prinsip Dasar Pemotongan PPh Pasal 23 atas Jasa

Imbalan jasa yang termasuk objek PPh Pasal 23 dikenai pemotongan sebesar **2% dari jumlah bruto tidak termasuk PPN** apabila dibayarkan kepada Wajib Pajak dalam negeri atau Bentuk Usaha Tetap (BUT), tidak sudah dikenai PPh Final (seperti jasa konstruksi berdasarkan PP 9 Tahun 2022), dan bukan merupakan imbalan pekerjaan/jasa orang pribadi yang tunduk pada pemotongan PPh Pasal 21.

Kelompok utama objek jasanya terdiri atas **jasa teknik**, **jasa manajemen**, **jasa konsultan**, serta daftar *jasa lain* yang dirinci di dalam **PMK Nomor 141/PMK.03/2015**. Pelaporan bukti potong PPh 23 dilakukan dalam SPT Masa PPh Unifikasi di Coretax.

## Contoh Ragam Jasa Lain dalam PMK 141/PMK.03/2015

- **Jasa profesional & teknis:** akuntansi/pembukuan, hukum, arsitektur, desain, penilai/appraisal, survei, serta sertifikasi.
- **Jasa teknologi informasi:** pembuatan atau pengelolaan website, software, hardware, sistem komputer, internet, serta pengelolaan/penyaluran data.
- **Jasa operasional & logistik:** freight forwarding, logistik, ekspedisi (selain yang diatur PPh Pasal 15), perawatan kendaraan, instalasi/pemeliharaan mesin, keamanan, cleaning service, event organizer, dan jasa maklon.
- **Jasa katering/tata boga** serta seluruh jasa lain yang pembayarannya dibebankan pada APBN/APBD.

## Hati-hati Soal Reimbursement dan Material dalam Kontrak

Untuk jasa selain katering, dasar pemotongan pada dasarnya adalah seluruh pembayaran tidak termasuk PPN. Biaya gaji tenaga kerja, pembelian material, pembayaran pihak ketiga, atau reimbursement hanya boleh dikeluarkan dari jumlah bruto pemotongan PPh 23 apabila memenuhi syarat serta didukung **kontrak kerja, faktur, dan bukti pembayaran pihak ketiga yang lengkap**. Tanpa bukti lengkap, tarif 2% dihitung dari nilai penuh tagihan.$md7$,
    'pph-potong-pungut',
    ARRAY['PPh Pasal 23', 'PMK 141/2015', 'Jasa Lain', 'SPT Unifikasi'],
    v_author_id,
    'published',
    false,
    '2026-12-10T08:00:00Z',
    null,
    null,
    '[]'::jsonb,
    '[{"label":"DJP — PPh Pasal 23/26","url":"https://www.pajak.go.id/id/pph-pasal-2326"},{"label":"DJP — PMK 141/PMK.03/2015","url":"https://pajak.go.id/en/node/63200"}]'::jsonb,
    '{"label":"Konsultasi Klasifikasi Jasa di AI","href":"/"}'::jsonb,
    6
  )
  ON CONFLICT (slug) DO NOTHING;
END $$;
