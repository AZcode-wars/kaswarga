# Product Requirements Document (PRD)
**Nama Produk:** Jimpitan Digital (Sistem Kas Jimpitan Warga Berbasis QR & Ledger Hybrid)  
**Versi:** 1.0 (MVP)  
**Status:** Finalized for Development  
**Platform:** Progressive Web App (PWA) / Mobile-First Web Application  

---

## 1. Latar Belakang & Masalah (Problem Statement)
Tradisi jimpitan warga (pengumpulan dana kas lingkungan secara harian/malam hari menggunakan wadah fisik di depan setiap rumah yang diambil oleh petugas ronda) menghadapi dua masalah utama:
1. **Kerawanan Pencurian:** Uang fisik yang diletakkan di tempat terbuka pada malam hari sering dicuri oleh oknum tidak dikenal sebelum sempat diambil oleh petugas ronda, menyebabkan kerugian kas warga secara berulang.
2. **Validasi Patroli Ronda:** Sulit memastikan apakah petugas ronda benar-benar berkeliling memeriksa keamanan setiap rumah pada malam hari atau tidak.

### Solusi yang Diusulkan
Menggantikan wadah uang fisik di depan rumah dengan **stiker QR statis unik per rumah**. Warga menyetorkan dana jimpitan di muka (secara digital melalui QRIS otomatis atau secara tunai langsung ke Bendahara) untuk disimpan dalam saldo virtual rumah masing-masing. Setiap malam, petugas ronda berkeliling dan memindai (*scan*) QR di pagar rumah untuk memindahkan saldo harian warga ke Kas RT Sah sekaligus mencatat bukti kehadiran patroli.

---

## 2. Tujuan Produk & Metrik Keberhasilan (Goals & Metrics)
* **Zero Theft Loss:** Menghilangkan 100% risiko pencurian uang jimpitan fisik di teras rumah pada malam hari.
* **Inklusivitas Warga (Hybrid Payment):** Memfasilitasi warga melek digital melalui pembayaran otomatis (QRIS Payment Gateway) maupun warga lansia/non-digital melalui setoran tunai langsung ke Bendahara tanpa friksi.
* **Transparansi & Akurasi Akuntansi:** Memisahkan secara ketat antara *Uang Titipan Warga* (belum di-scan ronda) dan *Kas RT Sah* (sudah di-scan ronda) agar Bendahara tidak salah menggunakan dana.

---

## 3. Peran Pengguna (User Roles & Permissions)

| Role | Deskripsi | Hak Akses & Fitur Utama |
| :--- | :--- | :--- |
| **Warga** | Kepala keluarga / penghuni rumah terdaftar | Melihat sisa saldo jimpitan rumah, mengatur tarif jimpitan per malam, melakukan top-up saldo via QRIS otomatis, melihat riwayat pemotongan malam hari oleh petugas ronda, dan memantau laporan transparansi Kas RT. |
| **Petugas Ronda** | Warga yang terjadwal piket keamanan malam (akses Mode Ronda terbuka otomatis sesuai jadwal dari Admin/Bendahara) atau petugas khusus | Membuka pemindai kamera QR (tanpa upload galeri), memindai QR rumah warga saat patroli, melihat daftar rumah yang sudah/belum dipindai malam itu, dan menambahkan catatan keamanan rumah. |
| **Bendahara / Admin RT** | Pengurus keuangan dan administrasi lingkungan | Mendaftarkan data rumah, mencetak stiker QR statis per rumah, mencatat setoran tunai (*cash*) dari warga, menarik (*payout*) dana Kas Sah dari Payment Gateway ke rekening RT, serta mencatat pengeluaran kas beserta bukti nota. |

---

## 4. Alur Bisnis & Aturan Sistem (Business Logic & Rules)

### 4.1. Mekanisme Saldo & Tarif Jimpitan (Anti-Desimal)
* **Input Fleksibel:** Tidak ada patokan nominal wajib bulanan. Warga bebas menyetor nominal kecil (contoh: Rp 2.000, Rp 5.000, Rp 10.000).
* **Logika Nominal + Tarif Per Malam:** Untuk menghindari pembagian angka desimal/koma yang merusak pembukuan, warga menginput **Nominal Deposit** dan **Tarif Per Malam** (kelipatan Rp 500 atau Rp 1.000). Sistem otomatis menghitung estimasi hari aktif (`Nominal ÷ Tarif`). Sisa saldo yang lebih kecil dari tarif harian tetap tersimpan aman di dompet rumah untuk digabung dengan deposit berikutnya.
* **Pay-per-Scan (Bukan Cron Job):** Saldo rumah **hanya berkurang saat QR rumah dipindai oleh petugas ronda**. Jika malam itu tidak ada jadwal ronda atau hujan sehingga rumah tidak dipindai, saldo tidak hangus.

### 4.2. Alur Pemasukan Dana (Hybrid Top-Up)
1. **Jalur Digital (Payment Gateway QRIS Otomatis):**
   * Warga menginput nominal deposit dan tarif per malam $\rightarrow$ klik **Bayar via QRIS**.
   * Sistem memanggil API Payment Gateway (Midtrans) untuk menghasilkan **QRIS Dinamis** dengan nominal terkunci.
   * Setelah warga membayar, *Webhook* dari PG memverifikasi transaksi dan langsung menambahkan saldo ke `active_balance` rumah warga secara *real-time* tanpa campur tangan Bendahara.
   * Uang fisik mengendap aman di brankas akun Payment Gateway.
2. **Jalur Tunai (Cash ke Bendahara):**
   * Warga menyerahkan uang tunai langsung kepada Bendahara.
   * Bendahara membuka menu **Terima Setoran Tunai**, memilih rumah warga, menginput nominal setoran, lalu menyimpan. (Tarif per malam diatur oleh masing-masing warga melalui Dashboard Warga.)
   * Saldo `active_balance` rumah warga langsung bertambah dan siap dipindai malam itu. Uang fisik disimpan langsung oleh Bendahara (tidak perlu ditransfer ulang ke PG).

### 4.3. Mekanisme Patroli Ronda & Anti-Fraud (MVP)
* **Tanpa GPS dan NFC:** Dihindari pada versi MVP untuk menjaga kompatibilitas perangkat warga dan kecepatan eksekusi.
* **Kamera Langsung (Live Camera Only):** Fitur *scanner* QR wajib membuka kamera belakang perangkat secara langsung (`facingMode: "environment"`) dan menonaktifkan opsi pemilihan gambar dari galeri.
* **Validasi Backend Berlapis saat Scan QR:**
  1. **Time-Window Check:** Pemindaian hanya diizinkan pada jam operasional ronda (misal pukul `22:00 – 04:00` WIB).
  2. **Idempotency / 1x Scan per Siklus:** Satu QR rumah hanya dapat dipindai maksimal 1 kali dalam satu siklus malam ronda untuk mencegah pemotongan saldo ganda.
  3. **Anti-Batch Scan Cooldown:** Jeda minimal antar-pemindaian rumah yang berbeda adalah **10–15 detik** untuk mencegah petugas memotret kumpulan QR lalu memindainya sekaligus dari pos ronda.
  4. **Zero-Balance Patrol Logging:** Jika saldo rumah Rp 0 atau kurang dari tarif harian, pemindaian **tetap berhasil dicatat** sebagai bukti kehadiran ronda dengan nominal `Rp 0`.

### 4.4. Sistem Pembukuan Dua Kantong (*Double-Bucket Ledger*) & Pencairan
Sistem memisahkan kepemilikan uang dan lokasi penyimpanan fisik secara ketat:
1. **Dompet Warga (*Uncollected Balance*):** Uang yang sudah masuk (baik di PG maupun tunai di tangan Bendahara), tetapi **belum dipindai** petugas ronda. Statusnya masih **titipan warga** dan **dilarang keras** ditarik atau dibelanjakan oleh Bendahara.
2. **Kas RT Sah (*Available Kas*):** Akumulasi nominal yang telah dipotong saat petugas ronda memindai QR rumah. Hanya bagian ini yang sah menjadi milik RT dan boleh digunakan.
3. **Pencairan (*Payout*) & Pengeluaran:**
   * Penarikan dana dari Payment Gateway ke rekening bank RT dibatasi maksimal sebesar porsi **Kas RT Sah** yang berada di PG.
   * Setiap penggunaan dana untuk keperluan RT wajib dicatat di menu **Pengeluaran Kas** beserta nominal, keterangan, sumber dana (Digital/Cash), dan foto nota belanja.

---

## 5. Kebutuhan Fungsional (Functional Requirements)

### FR-01: Autentikasi & Manajemen Rumah
* Login berbasis nomor HP/PIN atau Email/Password (disederhanakan untuk warga).
* CRUD Data Rumah oleh Admin/Bendahara (Nomor Rumah, Nama Kepala Keluarga, Nomor HP, `qr_token` unik).
* Generator QR Statis per rumah dengan fitur unduh/cetak massal format PDF siap tempel.

### FR-02: Dashboard & Transaksi Warga
* Kartu informasi saldo aktif, tarif per malam saat ini, dan estimasi sisa malam ronda.
* Form Top-Up QRIS Dinamis terintegrasi Payment Gateway + status pembayaran *real-time*.
* Riwayat log pemindaian malam hari (jam dipindai, nama petugas ronda, nominal terpotong).

### FR-03: Modul Patroli Petugas Ronda
* Pemindai QR berbasis kamera langsung dengan umpan balik visual & suara (berhasil / saldo kosong / ditolak validasi).
* Checklist daftar seluruh rumah di RT dengan indikator status malam ini (*Sudah Dipindai* vs *Belum Dipindai*).

### FR-04: Dashboard Keuangan & Buku Kas Bendahara
* Form input **Setoran Tunai Warga**.
* Ringkasan **Buku Besar Transparan** yang menampilkan:
  * Total Kas RT Sah (Siap Pakai) — dirinci menjadi *Saldo Digital PG* dan *Saldo Cash di Bendahara*.
  * Total Titipan Warga Mengendap (Belum Dipindai).
* Fitur **Payout PG** (penarikan dana sah ke rekening Kas RT) dan **Catat Pengeluaran Kas** (dengan upload foto struk).

---

## 6. Spesifikasi Teknis & Arsitektur (Tech Stack)
* **Frontend & Backend:** Next.js (App Router, TypeScript), Tailwind CSS (Mobile-First PWA).
* **Database & ORM:** Neon (Serverless PostgreSQL) + Prisma ORM dengan transaksi ACID (`prisma.$transaction`) untuk pemotongan saldo atomik.
* **Autentikasi:** Custom JWT / Session Cookie (`httpOnly`) + `bcryptjs` untuk login sederhana berbasis Nomor HP & PIN/Password.
* **Payment Gateway:** Midtrans (Channel aktif: `QRIS` Dinamis Core API + Webhook SHA-512, menggunakan Sandbox Mode untuk uji coba).
* **QR Engine:** `qrcode.react` (generator stiker rumah) & `html5-qrcode` (kamera scanner tanpa galeri).
* **Object Storage:** Supabase Storage / Cloudflare R2 (penyimpanan gambar nota pengeluaran).

---

## 7. Di Luar Cakupan MVP (Out of Scope)
* Pelacakan koordinat GPS / Geofencing saat ronda.
* Integrasi stiker NFC.
* Notifikasi WhatsApp Blast berbayar otomatis (cukup notifikasi di dalam aplikasi pada v1.0).