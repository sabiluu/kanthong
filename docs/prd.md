# PRD Kanthong – Aplikasi Keuangan Keluarga

Product Requirements Document · Versi 1.0 · Desember 2026

## 1. Ringkasan Produk

**Nama produk:** Kanthong

**Tagline:** Satu catatan uang untuk seluruh keluarga.

Kanthong (bahasa Jawa: kantong atau dompet) adalah aplikasi web (bisa dipasang di HP seperti aplikasi biasa) untuk mencatat pemasukan dan pengeluaran setiap anggota keluarga di satu tempat. Setiap anggota wajib mencatat transaksinya sendiri, lalu semua data otomatis terkumpul menjadi laporan keuangan keluarga. Tidak perlu lagi mencatat manual di Excel atau mengirim daftar belanja ke grup WhatsApp keluarga.

Nama ini dipilih karena akrab di telinga keluarga Jawa dan menggambarkan tempat menyimpan uang bersama. Alternatif yang sempat dipertimbangkan: Guyub, Kas Rumah, DompetRumah, dan Catatin.

## 2. Latar Belakang & Masalah

Saat ini pencatatan keuangan keluarga dilakukan secara manual di Excel atau lewat chat di grup WhatsApp keluarga. Cara ini menimbulkan beberapa masalah. Catatan tersebar dan sulit direkap karena pesan WhatsApp tenggelam di antara obrolan lain. Banyak pengeluaran kecil yang lupa dicatat, sehingga total pengeluaran bulanan tidak akurat. Orang tua kesulitan memakai Excel di HP. Tidak ada gambaran jelas uang habis ke mana setiap bulan, dan tidak ada cara mudah untuk mengingatkan anggota keluarga yang belum mencatat.

## 3. Tujuan & Metrik Keberhasilan

### Tujuan

Tujuan utama Kanthong adalah membuat semua pemasukan dan pengeluaran keluarga tercatat di satu tempat, membuat pencatatan secepat dan semudah mungkin (termasuk untuk orang tua), dan memberi gambaran keuangan keluarga yang jelas setiap bulan.

### Metrik Keberhasilan (3 bulan pertama)

| Metrik | Target |
| --- | --- |
| Anggota keluarga aktif mencatat minimal 5 hari per minggu | 100% anggota |
| Waktu rata-rata mencatat satu transaksi | Kurang dari 15 detik |
| Pencatatan di Excel/WhatsApp keluarga | Berhenti total |
| Laporan bulanan bisa dibuat tanpa rekap manual | Ya, otomatis |

## 4. Pengguna & Persona

**Admin Keluarga (kamu).** Paham teknologi, membuat grup keluarga, mengundang anggota, mengatur kategori dan anggaran, serta memantau laporan.

**Orang Tua (Ayah/Ibu).** Memakai HP Android untuk WhatsApp, tetapi tidak terbiasa dengan aplikasi keuangan. Butuh tampilan sederhana, huruf besar, dan langkah sesedikit mungkin. Ibu kemungkinan paling sering mencatat belanja dapur dan kebutuhan rumah.

**Anggota Lain (adik/kakak).** Mencatat uang jajan, transport, pulsa/data, dan pemasukan seperti uang saku atau gaji.

## 5. Ruang Lingkup

### Termasuk dalam versi pertama (MVP)

Pendaftaran dan grup keluarga, pencatatan pemasukan dan pengeluaran, kategori bawaan khas rumah tangga Indonesia, pengingat harian, dashboard keluarga dan pribadi, status siapa yang sudah/belum mencatat, anggaran bulanan per kategori, serta ekspor laporan ke Excel dan PDF.

### Tidak termasuk di versi pertama

Sinkronisasi otomatis dengan rekening bank atau e-wallet, investasi dan pencatatan aset, fitur utang-piutang antar anggota, dan aplikasi iOS/Android native (versi pertama berupa web yang bisa dipasang di HP).

## 6. Kebutuhan Fungsional

### 6.1 Akun & Grup Keluarga

Pengguna bisa daftar dengan nomor HP (kode OTP) atau akun Google. Admin membuat grup keluarga, lalu mendapat kode undangan dan link yang bisa langsung dibagikan ke grup WhatsApp keluarga. Anggota bergabung cukup dengan membuka link tersebut. Ada dua peran: Admin (atur anggota, kategori, anggaran) dan Anggota (catat transaksi, lihat laporan). Admin bisa mengatur anggota mana yang wajib mencatat.

**User story:** Sebagai admin, aku ingin mengundang orang tuaku cukup lewat link WhatsApp, supaya mereka tidak perlu repot mengisi formulir panjang.

### 6.2 Pencatatan Transaksi (fitur inti)

Tombol besar "+ Catat" selalu ada di layar utama. Satu transaksi berisi: jenis (pengeluaran/pemasukan), nominal, kategori, tanggal (otomatis hari ini), catatan opsional, dan foto struk opsional. Input nominal memakai keypad angka besar dengan format Rupiah otomatis (misalnya 25000 tampil Rp25.000). Kategori yang paling sering dipakai muncul paling atas. Target: satu transaksi selesai dalam 3 ketukan setelah nominal diisi.

Fitur tambahan untuk mempercepat pencatatan: transaksi berulang (misalnya bayar listrik, iuran sampah, cicilan setiap bulan), salin transaksi sebelumnya, dan input cepat dengan suara atau teks bebas seperti "beli sayur 35rb" yang otomatis dikenali sebagai kategori Belanja Dapur Rp35.000.

Transaksi bisa diedit atau dihapus oleh pembuatnya. Admin bisa mengedit transaksi siapa pun, dan setiap perubahan tercatat di riwayat.

**User story:** Sebagai ibu, aku ingin mencatat belanja pasar dengan cepat tanpa mengetik banyak, supaya tidak malas mencatat.

### 6.3 Kategori Bawaan

Kategori pengeluaran: Belanja Dapur, Makan & Jajan, Transport & Bensin, Listrik, Air/PDAM, Pulsa & Internet, Pendidikan, Kesehatan, Arisan, Kondangan & Sumbangan, Zakat/Infaq/Sedekah, Cicilan, Rumah Tangga, Pakaian, Hiburan, dan Lain-lain.

Kategori pemasukan: Gaji, Usaha/Dagang, Uang Saku, Bonus/THR, Kiriman Keluarga, dan Lain-lain.

Admin bisa menambah, mengubah nama, memberi ikon, atau menyembunyikan kategori.

### 6.4 Pengingat & Kewajiban Mencatat

Notifikasi pengingat harian di jam yang bisa diatur (bawaan pukul 20.00). Halaman "Status Hari Ini" menampilkan siapa saja yang sudah dan belum mencatat. Admin bisa mengirim pengingat ke anggota tertentu dengan satu tombol, atau membagikan pengingat ke WhatsApp. Ada tombol "Hari ini tidak ada pengeluaran" agar anggota tetap terhitung sudah lapor meskipun tidak belanja apa pun. Rekap mingguan menampilkan tingkat kepatuhan mencatat setiap anggota.

### 6.5 Dashboard

**Dashboard keluarga:** total pemasukan, total pengeluaran, dan sisa saldo bulan ini; grafik pengeluaran per kategori; grafik pengeluaran per anggota; tren 6 bulan terakhir; dan daftar transaksi terbaru seluruh keluarga.

**Dashboard pribadi:** ringkasan pemasukan dan pengeluaran milik pengguna sendiri.

Semua daftar transaksi bisa difilter berdasarkan anggota, kategori, jenis, dan rentang tanggal, serta bisa dicari lewat kata kunci catatan.

### 6.6 Anggaran Bulanan

Admin menetapkan batas anggaran per kategori (misalnya Belanja Dapur Rp2.000.000 per bulan). Setiap kategori menampilkan progress bar pemakaian. Notifikasi dikirim saat pemakaian mencapai 80% dan 100% anggaran. Anggaran bisa disalin otomatis ke bulan berikutnya.

### 6.7 Laporan & Ekspor

Laporan bulanan otomatis berisi ringkasan, rincian per kategori, rincian per anggota, dan perbandingan dengan bulan lalu. Laporan bisa diekspor ke Excel dan PDF, serta dibagikan ringkasannya ke WhatsApp dalam bentuk gambar. Ada fitur impor data lama dari Excel agar catatan sebelumnya tidak hilang.

### 6.8 Privasi

Secara bawaan semua transaksi terlihat oleh seluruh anggota keluarga. Anggota bisa menandai transaksi sebagai "Pribadi": nominalnya tetap masuk ke total keluarga, tetapi rinciannya (catatan dan foto) hanya terlihat oleh pembuat dan admin. Pengaturan ini perlu disepakati bersama keluarga sebelum aplikasi dipakai.

### 6.9 Mode Sederhana untuk Orang Tua

Pilihan tampilan dengan huruf ekstra besar, tombol besar, ikon berwarna untuk tiap kategori, dan hanya menampilkan fitur inti (catat dan lihat ringkasan). Seluruh teks memakai bahasa Indonesia sehari-hari, tanpa istilah keuangan yang rumit.

## 7. Kebutuhan Non-Fungsional

| Aspek | Kebutuhan |
| --- | --- |
| Platform | Web responsif + PWA (bisa dipasang di layar utama HP Android dan iPhone) |
| Kinerja | Halaman utama terbuka kurang dari 2 detik di jaringan 4G |
| Mode offline | Transaksi bisa dicatat tanpa sinyal, lalu tersinkron otomatis saat online |
| Keamanan | Login OTP/Google, koneksi HTTPS, data hanya bisa diakses anggota keluarga yang sama |
| Cadangan data | Backup otomatis harian |
| Bahasa | Bahasa Indonesia |
| Mata uang | Rupiah, format titik ribuan |
| Aksesibilitas | Kontras warna cukup, ukuran huruf bisa diperbesar |

## 8. Alur Pengguna Utama

### Alur pertama kali

Admin daftar, membuat grup "Keluarga \[Nama\]", lalu membagikan link undangan ke grup WhatsApp. Orang tua membuka link, login dengan nomor HP, dan langsung masuk ke grup. Aplikasi menyarankan memasang Kanthong ke layar utama HP.

### Alur harian

Anggota mendapat notifikasi pukul 20.00, membuka aplikasi, menekan "+ Catat", mengetik nominal, memilih kategori, lalu menyimpan. Admin mengecek halaman Status Hari Ini dan mengingatkan anggota yang belum mencatat.

### Alur akhir bulan

Admin membuka laporan bulanan, mengecek kategori yang melebihi anggaran, lalu membagikan ringkasan ke keluarga atau mengekspornya ke Excel/PDF.

## 9. Model Data Sederhana

| Tabel | Kolom utama |
| --- | --- |
| users | id, nama, no\_hp, email, foto, mode\_sederhana |
| families | id, nama\_keluarga, kode\_undangan, dibuat\_oleh |
| family\_members | id, family\_id, user\_id, peran (admin/anggota), wajib\_catat |
| categories | id, family\_id, nama, jenis (masuk/keluar), ikon, warna, aktif |
| transactions | id, family\_id, user\_id, jenis, nominal, category\_id, tanggal, catatan, foto\_struk, pribadi, dibuat\_pada, diubah\_pada |
| recurring\_transactions | id, family\_id, user\_id, template transaksi, frekuensi, tanggal\_berikutnya |
| budgets | id, family\_id, category\_id, bulan, batas\_nominal |
| daily\_checkins | id, user\_id, tanggal, status (ada transaksi / tidak ada pengeluaran) |

## 10. Rekomendasi Teknologi

**Frontend:** Next.js (React) + Tailwind CSS, dibuat sebagai PWA agar bisa dipasang di HP dan bekerja offline.

**Backend & database:** Supabase (PostgreSQL, autentikasi OTP/Google, penyimpanan foto struk, dan Row Level Security agar data tiap keluarga terpisah). Alternatif: Firebase.

**Notifikasi:** Web Push Notification; opsi lanjutan pengingat via WhatsApp API.

**Hosting:** Vercel (gratis untuk skala keluarga).

**Ekspor:** SheetJS untuk Excel, pembuatan PDF di sisi server.

Dengan kombinasi ini, biaya operasional untuk satu keluarga bisa nol rupiah karena masih masuk kuota gratis.

## 11. Rencana Rilis

| Tahap | Perkiraan waktu | Isi |
| --- | --- | --- |
| Tahap 1 – MVP | 3–4 minggu | Akun, grup keluarga, catat transaksi, kategori, dashboard dasar |
| Tahap 2 | 2 minggu | Pengingat harian, Status Hari Ini, PWA offline, dan AI Scan Nota Otomatis |
| Tahap 3 | 2 minggu | Anggaran, laporan bulanan, ekspor Excel/PDF, impor dari Excel |
| Tahap 4 | Menyusul | Input suara/teks bebas, transaksi berulang, kirim nota lewat WhatsApp |

## 12. Risiko & Mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Anggota malas atau lupa mencatat | Pengingat harian, Status Hari Ini, input secepat mungkin, tombol "tidak ada pengeluaran" |
| Orang tua kesulitan memakai aplikasi | Mode sederhana, login lewat link WhatsApp, pendampingan di minggu pertama |
| Anggota merasa diawasi | Opsi transaksi pribadi dan kesepakatan aturan bersama sejak awal |
| Data hilang | Backup harian dan ekspor Excel kapan saja |
| Sinyal lemah | Mode offline dengan sinkronisasi otomatis |

## 13. Pertanyaan Terbuka

Beberapa hal yang perlu diputuskan bersama keluarga: apakah semua transaksi boleh dilihat semua anggota atau perlu ada transaksi pribadi; siapa saja yang wajib mencatat (semua anggota atau hanya yang punya penghasilan dan pengeluaran rutin); apakah perlu memisahkan uang pribadi dan uang kas bersama keluarga; dan jam berapa pengingat harian paling cocok untuk semua anggota.

## 14. Fitur AI: Scan Nota Otomatis

### Gambaran

Anggota cukup memotret nota atau struk belanja, lalu AI membaca isinya dan mengisi formulir transaksi secara otomatis: nama toko, tanggal, total belanja, daftar barang, dan saran kategori. Pengguna tinggal mengecek lalu menekan Simpan. Fitur ini dinaikkan dari Tahap 4 menjadi bagian dari Tahap 2 karena paling membantu orang tua yang malas mengetik.

**User story:** Sebagai ibu, aku ingin cukup memotret struk minimarket atau nota pasar, supaya pengeluaranku tercatat tanpa mengetik.

### Alur Pengguna

Pengguna menekan tombol "Scan Nota" di layar utama, memotret nota (atau memilih foto dari galeri), lalu aplikasi menampilkan tulisan "Sedang membaca nota..." selama beberapa detik. Setelah itu muncul layar konfirmasi berisi hasil bacaan AI yang sudah terisi. Pengguna bisa mengubah nominal, tanggal, atau kategori bila ada yang salah, lalu menekan Simpan. Foto nota otomatis terlampir pada transaksi sebagai bukti.

### Kebutuhan Fungsional

AI wajib mengenali total yang dibayar, tanggal transaksi, dan nama toko. AI juga membaca daftar barang beserta harganya bila terbaca. Kategori disarankan otomatis dari jenis toko dan barang, misalnya nota apotek menjadi Kesehatan dan struk SPBU menjadi Transport & Bensin. Satu nota bisa dipecah ke beberapa kategori, misalnya belanja minimarket yang berisi bahan dapur dan sabun mandi. Diskon, pajak, dan biaya layanan diperhitungkan sehingga yang tercatat adalah total akhir yang dibayar.

Jenis nota yang harus didukung: struk printer kasir (minimarket, supermarket, SPBU, restoran), nota tulisan tangan dari warung atau toko bangunan, tagihan listrik/PDAM, dan tangkapan layar bukti bayar e-wallet atau transfer bank.

AI tidak pernah menyimpan transaksi tanpa konfirmasi pengguna. Bila foto buram atau total tidak terbaca, aplikasi meminta foto ulang atau mengisi nominal secara manual, dan kolom yang kurang yakin diberi tanda kuning agar dicek.

### Opsi Lanjutan: Kirim Nota lewat WhatsApp

Anggota keluarga, terutama orang tua, bisa mengirim foto nota ke nomor WhatsApp Kanthong. Bot membaca nota, membalas dengan ringkasan (misalnya "Belanja Dapur Rp87.500 di Indomaret, benar?"), dan transaksi tersimpan setelah anggota membalas "ya". Cara ini paling mudah karena orang tua sudah terbiasa dengan WhatsApp, tetapi butuh WhatsApp Business API yang berbayar, sehingga dijadwalkan setelah fitur scan di aplikasi stabil.

### Rancangan Teknis

Foto dikompres di HP (maksimal sekitar 1.500 piksel di sisi terpanjang) lalu diunggah ke penyimpanan Supabase. Sebuah fungsi server (Supabase Edge Function) mengirim foto ke model AI yang bisa membaca gambar, seperti Claude dari Anthropic, dengan instruksi untuk mengembalikan data dalam format JSON. Kunci API disimpan di server, tidak pernah di aplikasi HP.

Contoh struktur data hasil bacaan AI:

```json
{
  "nama_toko": "Indomaret Jl. Panglima Sudirman",
  "tanggal": "2026-12-10",
  "total": 87500,
  "items": [
    {"nama": "Minyak goreng 2L", "harga": 38000, "kategori": "Belanja Dapur"},
    {"nama": "Sabun mandi", "harga": 12500, "kategori": "Rumah Tangga"}
  ],
  "kategori_saran": "Belanja Dapur",
  "tingkat_keyakinan": "tinggi"
}
```

Kolom baru pada tabel transactions: sumber\_input (manual / scan / whatsapp), hasil\_ai (JSON mentah untuk evaluasi), dan dikoreksi\_pengguna (ya/tidak) untuk mengukur akurasi.

### Metrik Keberhasilan

| Metrik | Target |
| --- | --- |
| Total belanja terbaca benar pada struk cetak | Minimal 95% |
| Total belanja terbaca benar pada nota tulisan tangan | Minimal 80% |
| Waktu dari foto sampai layar konfirmasi | Kurang dari 8 detik |
| Transaksi yang disimpan tanpa koreksi | Minimal 85% |

### Biaya, Privasi & Risiko

Setiap scan memanggil API AI yang berbayar per pemakaian. Untuk skala satu keluarga biayanya kecil, tetapi tetap perlu batas scan harian per keluarga dan pengecekan harga terbaru di situs penyedia AI. Foto nota bisa berisi data pribadi seperti nomor kartu atau alamat, jadi foto hanya bisa dilihat anggota keluarga yang sama dan bisa dihapus kapan saja. Risiko utama adalah salah baca angka (misalnya 87.500 terbaca 37.500); mitigasinya adalah layar konfirmasi wajib, penandaan kolom yang kurang yakin, dan pengecekan otomatis bahwa jumlah harga barang sama dengan total.
