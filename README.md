<p align="center">
  <img src="./public/brand/kanthong-logo.png" alt="Kanthong — Satu catatan uang untuk seluruh keluarga." width="420" />
</p>

# Kanthong — Aplikasi Keuangan Keluarga

> **Satu catatan uang untuk seluruh keluarga.**

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-149ECA?logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript)](https://www.typescriptlang.org)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20RLS-3ECF8E?logo=supabase)](https://supabase.com)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?logo=tailwindcss)](https://tailwindcss.com)
[![Deployed on Vercel](https://img.shields.io/badge/Vercel-sin1%20Singapore-000000?logo=vercel)](https://kanthong.vercel.app)

**Kanthong** (*bahasa Jawa: kantong/dompet*) adalah aplikasi web mobile-first **PWA** untuk mencatat pemasukan dan pengeluaran seluruh anggota keluarga di satu tempat — dilengkapi **AI Scan Nota Otomatis**, **Status Kepatuhan Harian + Web Push**, **Mode Offline IndexedDB**, **Anggaran & Laporan Bulanan (Excel/PDF/WA)**, **Input Cepat Suara/Teks Bahasa Indonesia**, serta **Transaksi Berulang Otomatis**.

🔗 **Live App:** https://kanthong.vercel.app  
📄 **Dokumen Produk:** [docs/prd.md](./docs/prd.md) · **Arsitektur Teknis:** [docs/architecture.md](./docs/architecture.md)

---

## Fitur Utama

### Tahap 1 — MVP Inti
- **Akun & Grup Keluarga:** Login Google OAuth & Email (Magic Link / Kata Sandi), pembuatan grup keluarga otomatis dengan **22 kategori khas rumah tangga Indonesia**, undangan 1-klik lewat **link & kode WhatsApp** (`/join/[code]`), serta pengaturan peran **Admin / Anggota** dan kewajiban mencatat (`wajib_catat`).
- **Pencatatan Cepat "+ Catat" (< 15 detik):** Keypad angka Rupiah kustom dengan format titik ribuan otomatis (`Rp25.000`), tombol cepat `+10rb`/`+50rb`, urutan kategori paling sering dipakai di atas, kompresi & lampiran foto struk privat, serta **Riwayat Perubahan (Audit Log)** otomatis setiap transaksi diedit/dihapus.
- **Privasi Transaksi "Pribadi":** Nominal tetap masuk ke total keluarga, tetapi catatan & foto struk disembunyikan dari anggota lain selain pembuat dan Admin (ditegakkan di level PostgreSQL View & private Storage).
- **Dashboard Keluarga & Pribadi:** Ringkasan saldo bulanan, grafik pengeluaran per kategori, perbandingan pengeluaran per anggota, tren 6 bulan terakhir, serta halaman `/transaksi` dengan pencarian & filter lengkap.

### Tahap 2 — AI, Kebiasaan Harian & Offline PWA
- **AI Scan Nota Otomatis:** Foto struk kasir, nota tulis tangan warung, tagihan PLN/PDAM, atau screenshot e-wallet → AI mengekstrak nama toko, tanggal, total, daftar barang, dan saran kategori menggunakan **Vercel AI SDK 7 + Vercel AI Gateway** (`Output.object`). Dilengkapi **validasi silang matematika** (highlight kuning jika perlu dicek), **pecah nota multi-kategori**, dan kuota harian keluarga.
- **Halaman Status Hari Ini (`/status`):** Progres harian anggota wajib catat, tombol 1-ketuk *"Hari ini tidak ada pengeluaran"*, kirim pengingat langsung via Web Push / WhatsApp, **rekap kepatuhan 7 hari terakhir**, dan pengaturan jam pengingat (`WIB`/`WITA`/`WIT`).
- **Pengingat Harian Web Push & Vercel Schedules:** Service Worker push notification (`VAPID`) dan scheduled private function (`/api/schedules/daily-reminders`) yang idempoten.
- **Mode Offline PWA & Install Prompt:** Pencatatan tanpa sinyal menggunakan **IndexedDB (`Dexie.js`)** (termasuk foto struk terkompresi) dengan sinkronisasi idempoten otomatis saat koneksi kembali, serta saran pasang aplikasi ke layar utama HP.

### Tahap 3 — Anggaran, Laporan Bulanan, Ekspor & Impor
- **Anggaran Bulanan (`/anggaran`):** Batas nominal per kategori dengan progress bar warna (aman/peringatan 80%/melebihi 100%), notifikasi Web Push otomatis saat menyentuh **80% & 100%**, serta salin anggaran ke bulan berikutnya.
- **Laporan Bulanan Otomatis (`/laporan`):** Ringkasan pemasukan, pengeluaran, sisa saldo, rincian kategori & anggota, serta perbandingan otomatis dengan bulan lalu.
- **Ekspor & Bagikan:** Ekspor **Excel (`.xlsx`)** 3-sheet terformat (`exceljs`), unduh **PDF A4** berlogo Kanthong di server (`pdf-lib`), dan **Kartu Gambar Ringkasan WhatsApp** (`1080×1350` via `ImageResponse` + Web Share API).
- **Impor Excel Lama:** Unggah file `.xlsx`/`.csv` catatan lama (disertai template Excel siap unduh), deteksi kolom & kategori otomatis, pratinjau, lalu simpan massal.

### Tahap 4 — Otomatisasi & Input Super Cepat
- **Input Cepat Suara & Teks Bebas Bahasa Indonesia:** Ketik atau ucapkan *"beli sayur bayam 35rb"* atau *"terima gaji 5 juta"* di layar `+ Catat` (Web Speech API `id-ID` + parser lokal *zero-latency*) — nominal, jenis, kategori, dan catatan terisi otomatis seketika.
- **Salin Transaksi 1-Ketuk:** Duplikasi transaksi sebelumnya untuk hari ini langsung dari modal detail transaksi.
- **Transaksi Berulang Otomatis (`/rutin`):** Atur tagihan/pemasukan rutin (harian, mingguan, bulanan, tahunan) lengkap dengan estimasi beban bulanan, tombol 1-ketuk *"Catat Sekarang"*, jeda/aktifkan jadwal, serta **Vercel Schedule harian (`06:00 WIB`)** yang mencatat otomatis secara idempoten dan mengirim notifikasi Web Push.

---

## Sorotan Rekayasa (Engineering Highlights)

| Aspek | Implementasi |
| --- | --- |
| **Database & Keamanan** | 12 tabel PostgreSQL dengan RLS penuh, `SECURITY DEFINER` helper functions, column-level privacy view (`v_transactions`), private Storage bucket + Signed URL, serta trigger otomatis untuk audit log & daily check-in. |
| **AI Terstruktur & Aman** | Vercel AI SDK 7 (`generateText` + Zod `Output.object`) via Vercel AI Gateway (OIDC, multi-provider fallback), kompresi gambar client-side (< 300 KB), validasi silang total vs item, dan batas kuota harian per keluarga. |
| **Offline-First & Idempotensi** | Antrean transaksi lokal di IndexedDB dengan `client_mutation_id` (UUID v4) + upsert idempoten `ON CONFLICT DO NOTHING` sehingga bebas duplikasi di jaringan 4G yang tidak stabil. |
| **Penjadwalan & Observabilitas** | Vercel Schedules (`schedule/v1beta` private handler, tanpa endpoint publik), delivery log idempoten, dan Vercel Custom Metrics (`@vercel/functions`). |
| **Arsitektur Kode** | Feature-based modular architecture (`src/features/`), strict TypeScript, Next.js 16 `proxy.ts`, Server Actions + `React.cache()`, dan GitHub Actions CI. |

---

## Struktur Folder

```text
kanthong/
├── .github/workflows/ci.yml        # CI: lint, typecheck, production build
├── docs/
│   ├── prd.md                      # Product Requirements Document
│   └── architecture.md             # Arsitektur sistem, RLS, AI & offline sync
├── public/
│   ├── brand/                      # Logo & ikon resmi Kanthong
│   ├── icons/                      # Ikon manifest PWA (192px & 512px)
│   └── sw.js                       # Service Worker (App Shell + Web Push)
├── scripts/
│   └── db-migrate.ts               # Runner migrasi SQL & bootstrap Storage
├── supabase/migrations/            # Skema SQL terurut (0001–0004)
└── src/
    ├── proxy.ts                    # Session refresh & proteksi rute Next.js 16
    ├── app/                        # Thin routing layer (Pages & Route Handlers)
    │   ├── (auth)/login/           # Halaman login Google & Email
    │   ├── (app)/                  # Beranda, Status, Anggaran, Laporan, Transaksi, Rutin, Pengaturan
    │   ├── join/[code]/            # Landing link undangan WhatsApp
    │   ├── onboarding/             # Buat / gabung grup keluarga
    │   └── api/                    # auth, scan-receipt, receipts, push, sync, export, import, schedules
    ├── features/                   # Modul per domain (actions, queries, components)
    │   ├── auth/
    │   ├── budgets/
    │   ├── categories/
    │   ├── dashboard/
    │   ├── family/
    │   ├── recurring/
    │   ├── reports/
    │   ├── settings/
    │   ├── status/
    │   └── transactions/
    ├── components/                 # Komponen bersama (AppShell & PWA)
    │   ├── layout/
    │   └── pwa/
    ├── lib/                        # Adapter infrastruktur & utilitas murni
    │   ├── ai/
    │   ├── offline/
    │   ├── push/
    │   ├── supabase/
    │   ├── utils/
    │   └── validators/
    └── types/                      # Tipe TypeScript domain database
```

---

## Menjalankan Secara Lokal

### Prasyarat
- Node.js `>= 22.0.0`
- Proyek Supabase (PostgreSQL + Auth + Storage)
- Akun Vercel *(opsional, untuk AI Gateway OIDC & Schedules)*

### Langkah Instalasi

```bash
# 1. Clone repositori & pasang dependensi
git clone https://github.com/sabiluu/kanthong.git
cd kanthong
npm install

# 2. Siapkan environment variables (salin .env.example ke .env.local atau tarik dari Vercel)
cp .env.example .env.local
# atau jika terhubung ke Vercel:
vercel env pull .env.local --yes

# 3. Jalankan migrasi database & buat private Storage bucket 'receipts'
npm run db:migrate

# 4. Jalankan server pengembangan
npm run dev
```

Buka http://localhost:3000 di browser Anda.

### Skrip Tersedia

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan server pengembangan Next.js (Turbopack) |
| `npm run build` | Membuild bundel produksi Next.js |
| `npm run lint` | Menjalankan ESLint (Next.js + React 19 + TypeScript) |
| `npm run typecheck` | Memeriksa tipe TypeScript ketat (`tsc --noEmit`) |
| `npm run db:migrate` | Menjalankan migrasi SQL `supabase/migrations/*.sql` & setup Storage |

---

## Roadmap

- [x] **Tahap 1 (MVP):** Autentikasi, grup keluarga, undangan WA, 22 kategori bawaan, "+ Catat" keypad Rupiah, privasi transaksi, audit log, dashboard keluarga & pribadi, filter/pencarian.
- [x] **Tahap 2:** AI Scan Nota Otomatis (termasuk pecah kategori), Halaman Status Hari Ini & rekap 7 hari, Web Push Notification + Vercel Schedules, Mode Offline IndexedDB + PWA Install Prompt.
- [x] **Tahap 3:** Anggaran bulanan per kategori (notifikasi 80% & 100%), laporan bulanan otomatis, ekspor Excel/PDF/kartu WA, impor data Excel lama.
- [x] **Tahap 4:** Transaksi berulang otomatis (`/rutin` + Vercel Schedule harian), salin transaksi 1-ketuk, dan input cepat suara/teks bebas Bahasa Indonesia. *(Opsional lanjutan: bot WhatsApp Business API.)*

---

Dibuat oleh **Sabil** · Lisensi [MIT](./LICENSE)
