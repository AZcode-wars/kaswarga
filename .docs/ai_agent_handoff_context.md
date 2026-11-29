# HANDSOFF.md — Konteks Proyek & Panduan Implementasi untuk AI Agent

Dokumen ini berisi seluruh konteks latar belakang, evolusi keputusan desain, aturan bisnis yang tidak boleh dilanggar, serta jebakan (*anti-patterns*) yang telah dieliminasi selama sesi perancangan **Aplikasi Jimpitan Digital**. 

**Instruksi untuk AI Agent:** Baca dokumen ini secara menyeluruh sebelum membuat skema database, endpoint API, atau komponen UI. Patuhi seluruh aturan di bagian *Strict Guardrails* agar implementasi tidak melenceng dari kebutuhan lapangan.

---

## 1. Konteks Masalah & Filosofi Produk
* **Akar Masalah:** Di lingkungan RT/RW Indonesia, warga menaruh uang receh (Rp 500 – Rp 2.000) di wadah terbuka di depan rumah setiap malam untuk diambil petugas ronda (*jimpitan*). Uang ini sering dicuri orang tidak dikenal sebelum petugas ronda lewat.
* **Solusi Inti:** Wadah uang fisik diganti dengan **stiker QR statis** di pagar rumah. Warga mengisi saldo di muka, dan petugas ronda memindai QR tersebut saat keliling malam sebagai pemicu pemindahan saldo dari dompet warga ke kas RT sekaligus bukti patroli.
* **Karakteristik Pengguna:** Warga memiliki tingkat literasi digital yang beragam (dari pengguna M-Banking hingga lansia yang hanya memegang uang tunai). Nominal transaksi sangat kecil (Rp 2.000 – Rp 10.000), sehingga **biaya admin transaksi dan friksi pengguna harus ditekan seminimal mungkin**.

---

## 2. Keputusan Arsitektur yang Sudah Dikunci (Jangan Diubah!)

Selama sesi brainstorming, beberapa opsi telah diuji dan ditolak karena menciptakan kerumitan operasional. Berikut adalah **keputusan final yang wajib diimplementasikan**:

### A. Dua Jenis QR yang Berbeda Fungsi
Jangan pernah mencampuradukkan kedua QR ini di dalam kode:
1. **QR Rumah Warga (Statis / Permanen):** Dibuat oleh sistem aplikasi kita sendiri (berisi string unik `qr_token` milik rumah). Dicetak fisik dan ditempel di pagar rumah. Dipindai oleh **Petugas Ronda** menggunakan kamera di dalam aplikasi kita. Tidak menyimpan nominal uang secara langsung.
2. **QRIS Pembayaran (Dinamis / Sekali Pakai):** Dibuat oleh API Payment Gateway (Midtrans) saat warga ingin melakukan *top-up*. Hanya muncul di layar HP warga dan dipindai menggunakan aplikasi M-Banking/E-Wallet warga.

### B. Alur Pembayaran Hybrid (PG Otomatis + Catat Tunai Bendahara)
* **Digital (QRIS Payment Gateway):** Warga top-up via QRIS Dinamis $\rightarrow$ *Webhook* PG menembak backend kita $\rightarrow$ saldo rumah langsung aktif otomatis tanpa perlu verifikasi manual Bendahara. Uang mengendap di akun PG.
* **Tunai (Cash ke Bendahara):** Warga menyerahkan uang tunai langsung ke Bendahara $\rightarrow$ Bendahara memilih rumah dan menginput nominal setoran langsung di aplikasi $\rightarrow$ saldo rumah warga langsung aktif. Tarif per malam diatur oleh masing-masing warga di aplikasinya (default Rp 1.000). Uang tunai tetap dipegang fisik oleh Bendahara (tidak perlu ditransfer ulang ke PG).
* **Ditolak (Anti-Pattern):** Jangan membuat fitur upload screenshot bukti transfer manual atau fitur "ajukan titip tunai" yang memaksa Bendahara melakukan verifikasi dua kali seperti CS.

### C. Perhitungan Saldo Menggunakan "Nominal + Tarif Per Malam"
* Warga menginput **Nominal Deposit** (misal `Rp 5.000`) dan memilih **Tarif Per Malam** (misal `Rp 1.000`, kelipatan 500/1000).
* **Ditolak (Anti-Pattern):** Jangan meminta warga menginput "Nominal + Jumlah Hari" lalu membaginya (`5000 / 3 = 1666.66...`) karena akan menghasilkan angka desimal/koma yang merusak integritas akuntansi ledger.
* Saldo dipotong secara **Pay-per-Scan** saat petugas ronda memindai QR, **bukan** menggunakan *cron job* tengah malam.

### D. Pembukuan Dua Kantong (*Double-Bucket Ledger*)
Ini adalah aturan akuntansi paling krusial untuk mencegah Bendahara salah memakai uang titipan warga:
1. **`Uncollected Balance` (Dompet Warga):** Uang yang sudah masuk (baik di PG maupun cash di tangan Bendahara) tetapi **belum dipindai** petugas ronda. Statusnya masih milik warga dan **terkunci (tidak boleh ditarik/dibelanjakan)**.
2. **`Available Kas RT` (Kas Sah):** Uang yang sudah berpindah karena QR rumah berhasil dipindai petugas ronda.
3. **Pelacakan Lokasi Fisik Dana:** Sistem harus melacak berapa porsi uang yang berada di **Brankas Digital (PG)** dan berapa porsi yang berada di **Brankas Tunai (Cash di Bendahara)**, serta memisahkan mana yang sudah sah menjadi Kas RT dan mana yang masih titipan warga.

### E. Keamanan Ronda Tanpa GPS & Tanpa NFC
* **Ditolak (Anti-Pattern):** Jangan mengimplementasikan Geofencing GPS atau Web NFC pada tahap MVP.
* **Implementasi Wajib:**
  * Nonaktifkan upload gambar dari galeri pada komponen QR Scanner; paksa akses kamera belakang langsung (`facingMode: "environment"`).
  * Validasi di level backend/database saat endpoint `/api/patrol/scan` dipanggil:
    1. Waktu server harus berada dalam jam operasional ronda (misal `22:00 – 04:00` WIB, configurable).
    2. Rumah tersebut belum dipindai pada siklus malam ronda yang sama.
    3. Selisih waktu dengan pemindaian rumah sebelumnya oleh petugas yang sama minimal **10 detik** (mencegah pemindaian kumpulan foto QR dari pos ronda).
  * Jika saldo rumah `Rp 0`, pemindaian tetap sukses dan tercatat di `patrol_logs` dengan `amount_collected = 0` sebagai bukti kehadiran patroli.

---

## 3. Panduan Skema Database & Transaksi Atomik

Saat merancang skema database (PostgreSQL / Prisma), pastikan entitas dan relasi berikut terpenuhi dengan prinsip transaksi ACID:

1. **`users`**: `id`, `name`, `phone` (unique), `password_hash`, `role` (`WARGA`, `RONDA`, `BENDAHARA`), `house_id` (nullable untuk ronda/bendahara yang tidak terikat rumah).
2. **`houses`**: `id`, `house_number` (unique), `owner_name`, `qr_token` (unique UUID/nanoid), `active_balance` (integer, default 0), `daily_rate` (integer, default 1000).
3. **`topup_transactions`**: `id`, `house_id`, `amount` (integer), `daily_rate_set` (integer), `channel` (`QRIS_PG`, `CASH_BENDAHARA`), `pg_reference` (nullable), `status` (`PENDING`, `PAID`, `EXPIRED`), `created_by` (user_id), `paid_at`.
4. **`patrol_logs`**: `id`, `house_id`, `patrol_user_id`, `amount_collected` (integer), `patrol_date` (date siklus malam ronda, misal tanggal mulai shift pukul 22:00), `notes` (nullable), `scanned_at` (timestamp). *Tambahkan unique constraint pada `(house_id, patrol_date)` untuk mencegah double-scan di level database!*
5. **`kas_ledger`**: `id`, `type` (`IN_JIMPITAN`, `OUT_EXPENSE`, `PAYOUT_PG`), `source_bucket` (`DIGITAL_PG`, `CASH_HAND`), `amount` (integer), `description`, `receipt_url` (nullable), `recorded_by`, `created_at`.
6. **`patrol_schedules`**: `id`, `patrol_date` (date siklus malam ronda), `user_id` (warga yang dijadwalkan piket), `created_at`. *Unique constraint pada `(patrol_date, user_id)`.* Warga otomatis mendapat akses Mode Ronda hanya pada tanggal jadwal piketnya.

---

## 4. Strict Guardrails untuk AI Agent (Anti-Halusinasi)
1. **Integer Currency Only:** Semua nominal rupiah wajib disimpan dalam tipe data `INTEGER` (bukan `FLOAT` atau `DECIMAL`).
2. **Atomic Scan Operation:** Proses pengecekan saldo rumah, pengurangan `houses.active_balance`, penambahan log `patrol_logs`, dan pencatatan pemasukan `kas_ledger` wajib dibungkus dalam satu transaksi database (`prisma.$transaction` atau PostgreSQL RPC function) agar tidak terjadi *race condition*.
3. **Webhook Idempotency:** Endpoint webhook Payment Gateway wajib memverifikasi *signature* kriptografi dari PG dan mengecek apakah `topup_transactions.status` sudah `PAID` sebelum menambahkan saldo ke `houses.active_balance` (mencegah saldo bertambah dua kali jika PG mengirim ulang webhook).
4. **Payout Guardrail:** Fitur pencairan dana (*payout*) dari PG ke rekening RT harus memvalidasi bahwa nominal penarikan tidak boleh melebihi saldo **Kas RT Sah yang berada di PG** (tidak boleh menarik dana titipan warga yang masih mengendap di PG).
5. **Mobile-First UX:** Seluruh antarmuka dirancang untuk layar smartphone (lebar 360px–430px) dengan tombol aksi besar, kontras tinggi (penting untuk petugas ronda yang menggunakan aplikasi di kondisi gelap malam hari), dan bahasa Indonesia yang sederhana.

---

## 5. Urutan Pengerjaan yang Disarankan (Step-by-Step)
1. **Tahap 1:** Inisialisasi project Next.js (TypeScript + Tailwind CSS + Prisma + Neon PostgreSQL) dan terapkan skema database beserta *seed data* (1 Bendahara, 1 Petugas Ronda, 5 Rumah Warga).
2. **Tahap 2:** Bangun sistem autentikasi berbasis role dan halaman **Dashboard Bendahara** (manajemen rumah, generator cetak stiker QR statis, dan form input Setoran Tunai Warga).
3. **Tahap 3:** Bangun modul **Patroli Ronda** (integrasi kamera scanner QR langsung + backend RPC/API dengan 3 lapis validasi keamanan + checklist status rumah malam ini).
4. **Tahap 4:** Integrasikan **Midtrans Payment Gateway (Sandbox Mode)** untuk fitur Top-Up QRIS Dinamis warga dan endpoint Webhook otomatis.
5. **Tahap 5:** Bangun **Laporan Buku Kas Transparan** (*Double-Bucket Ledger* Digital vs Cash), fitur Pencairan PG, dan Catat Pengeluaran Kas dengan upload foto nota.