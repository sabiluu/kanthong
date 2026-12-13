# Arsitektur Teknis – Kanthong

Dokumen ini merangkum keputusan arsitektur, desain database & keamanan, serta pola rekayasa utama yang diterapkan pada **Kanthong**.

## 1. Diagram Sistem

```mermaid
flowchart TD
    Client["PWA Client (Next.js App Router + React 19 + Tailwind v4)"]
    Offline["IndexedDB Offline Queue (Dexie.js) & Service Worker"]
    Proxy["src/proxy.ts (Supabase Auth Session Refresh & Guard)"]
    App["Next.js Server Actions & Route Handlers (Vercel Node.js Fluid Compute · sin1)"]
    Schedule["Vercel Schedules (Pengingat 30 menit & Transaksi Rutin 06:00 WIB)"]
    Gateway["Vercel AI Gateway + AI SDK 7 (Vision Structured Output)"]
    Push["Web Push Service (VAPID)"]
    DB["Supabase PostgreSQL (12 Tabel · RLS · Triggers · v_transactions)"]
    Storage["Supabase Storage (Private Bucket: receipts)"]

    Client --> Offline
    Offline --> Proxy
    Proxy --> App
    App --> DB
    App --> Storage
    App --> Gateway
    Schedule --> App
    App --> Push
    Push --> Client
```

## 2. Pemisahan Lapisan Kode (Feature-Based Architecture)

- **`src/app/`** — Lapisan routing tipis (*thin routing layer*): hanya berisi halaman (`page.tsx`, `layout.tsx`), metadata PWA (`manifest.ts`, `icon.png`, `apple-icon.png`), dan REST Route Handlers (`api/**/route.ts`).
- **`src/features/<domain>/`** — Modul per fitur (`auth`, `family`, `categories`, `transactions`, `dashboard`, `status`, `budgets`, `reports`, `recurring`, `settings`) yang menyatukan Server Actions (`actions.ts`), server queries ter-cache (`queries.ts`), dan komponen UI khusus fitur tersebut (`components/`).
- **`src/components/`** — Komponen lintas-fitur yang dipakai bersama (`layout/app-shell.tsx` dan modul `pwa/`).
- **`src/lib/`** — Adapter infrastruktur eksternal (`supabase/`, `ai/`, `offline/`, `push/`), validasi Zod (`validators/`), dan utilitas murni (`utils/`).
- **`src/types/`** — Definisi tipe domain TypeScript bersama.

## 3. Keamanan Database & Privasi Tingkat Kolom

Seluruh 12 tabel PostgreSQL mengaktifkan **Row Level Security (RLS)** dengan fungsi helper `SECURITY DEFINER` (`is_family_member`, `is_family_admin`, `shares_family_with`) untuk menghindari rekursi kebijakan pada tabel keanggotaan.

### Privasi Transaksi "Pribadi"
Sesuai [docs/prd.md](./prd.md), transaksi bertanda `pribadi = true` nominalnya **tetap masuk total keluarga**, tetapi `catatan`, `foto_struk_path`, dan `hasil_ai` hanya boleh terlihat oleh pembuat dan Admin:
1. Policy `SELECT` pada tabel mentah `transactions` memblokir akses langsung baris pribadi milik orang lain bagi non-Admin.
2. Pembacaan aplikasi melalui view `public.v_transactions` yang menampilkan nominal seluruh anggota keluarga sambil menyamarkan kolom sensitif menjadi `NULL` bagi yang tidak berwenang.
3. Bucket Storage `receipts` bersifat **private (`public = false`)** — foto struk hanya dikirim lewat Signed URL 5 menit dari `/api/receipts/url` setelah memverifikasi izin melalui `v_transactions`.
4. Trigger PostgreSQL `trg_transactions_audit` otomatis mencatat setiap perubahan dan penghapusan transaksi ke `transaction_audit_logs`, dan kebijakan RLS log audit turut mematuhi privasi transaksi pribadi.

## 4. Pipeline AI Scan Nota Otomatis

1. **Kompresi Client-Side:** Gambar di-resize via Canvas maksimal `1500px` di sisi terpanjang (WebP/JPEG) sebelum dikirim agar cepat di jaringan 4G dan hemat bandwidth.
2. **Validasi Kuota & Parallel Execution:** `/api/scan-receipt` mengecek kuota harian keluarga (`families.daily_scan_limit`), lalu mengunggah foto ke private bucket Storage **secara paralel** dengan pemanggilan model vision melalui **Vercel AI SDK 7** (`generateText` + `Output.object`) dan **Vercel AI Gateway** (`anthropic/claude-sonnet-5.5` dengan fallback `google/gemini-3.8-flash` & `anthropic/claude-haiku-5.5`).
3. **Cross-Check Matematika & Pecah Kategori:** Server membandingkan `sum(items) - diskon + pajak + biaya_layanan` dengan `total`. Jika ada selisih > Rp500 atau keyakinan bukan `tinggi`, kolom ditandai `needsReviewFields` untuk highlight kuning di UI konfirmasi. Nota multi-kategori dapat dipecah menjadi beberapa baris transaksi yang berbagi `split_group_id`.
4. **Konfirmasi Wajib:** Transaksi tidak pernah disimpan otomatis; status koreksi (`dikoreksi_pengguna`) dan raw output (`hasil_ai`) dicatat untuk evaluasi akurasi.

## 5. Offline-First PWA & Pengingat Terjadwal

- **Idempotent Offline Queue:** Saat offline atau sinyal putus, transaksi (termasuk `Blob` foto struk terkompresi) disimpan ke IndexedDB (`dexie`) dengan `client_mutation_id` (UUID v4). Saat koneksi kembali, sinkronisasi memanggil `/api/transactions/sync` yang memakai `ON CONFLICT (client_mutation_id) DO NOTHING` sehingga bebas duplikasi.
- **Idempotent Daily Reminders:** **Vercel Schedule** (`daily-family-reminders`, setiap 30 menit, zona waktu `Asia/Jakarta`) memanggil private handler `handleSchedule` di `/api/schedules/daily-reminders`. Tabel `reminder_deliveries` dengan unique index harian menjamin setiap anggota menerima maksimal 1 pengingat terjadwal per hari.

## 6. Anggaran, Ekspor/Impor & Otomatisasi Tahap 3–4

- **Notifikasi Anggaran Non-Blocking (`after()`):** Setiap transaksi baru (manual, suara, scan nota, atau rutin) menjalankan pemeriksaan ambang batas **80% & 100%** anggaran kategori secara asinkron di `after()` (`src/lib/push/budget-alerts.ts`) dengan log idempoten agar tidak pernah mengirim notifikasi ganda di bulan yang sama.
- **Server-Side Export & Import:** Ekspor laporan bulanan berjalan penuh di server (`/api/export/excel` via `exceljs` 3-sheet, `/api/export/pdf` via `pdf-lib` dengan logo resmi, `/api/export/wa-card` via `next/og` `ImageResponse` `1080×1350`). Impor `/api/import/excel` mendukung unggah `.xlsx`/`.csv`, pratinjau pemetaan kategori otomatis, dan penyimpanan massal.
- **Parser Lokal Suara/Teks Bahasa Indonesia:** `parseQuickIndonesianText` (`src/lib/utils/quick-text-parser.ts`) mengurai ucapan/ketikan bebas (*"beli sayur 35rb"*, *"terima gaji 5 juta"*) secara instan di klien (0 ms, tanpa panggilan LLM tambahan) dengan dukungan Web Speech API `id-ID`.
- **Transaksi Berulang Idempoten (`daily-recurring-transactions`):** **Vercel Schedule** harian (`0 6 * * *`, `Asia/Jakarta`) memanggil `/api/schedules/recurring-runner`, menghasilkan `client_mutation_id` UUID deterministik berbasis SHA-256 `(recurring_id + tanggal_berikutnya)` untuk upsert `ON CONFLICT DO NOTHING`, memajukan `tanggal_berikutnya` dengan aman (termasuk clamping akhir bulan), mengecek ambang anggaran, dan mengirim Web Push ke pemilik jadwal.
