# Rencana Testing End-to-End (E2E) — KasWarga

Dokumen ini berisi skenario pengujian *end-to-end* untuk memverifikasi seluruh alur bisnis, integritas database (ACID), dan *strict guardrails* pada aplikasi **KasWarga** menggunakan **Playwright MCP**.

## Prasyarat
1. Server aplikasi berjalan di `http://localhost:3000` (`npm run build && npm run start`).
2. Database Neon sudah ter-seed (`npx tsx prisma/seed.ts`).
3. `TRIPAY_MODE="MOCK"` aktif di `.env`.

---

## Skenario Pengujian (Test Cases)

### TC-01: Autentikasi & Proteksi Role
- **Langkah:**
  1. Buka `http://localhost:3000` $\rightarrow$ pastikan otomatis redirect ke `/login`.
  2. Coba login dengan Nomor HP `081111111111` dan PIN salah (`000000`) $\rightarrow$ pastikan muncul pesan error.
  3. Login sebagai Bendahara (`081111111111` / PIN `123456`) $\rightarrow$ pastikan redirect ke `/bendahara`.
- **Ekspektasi:** Login invalid ditolak; login valid masuk ke dashboard sesuai role.

### TC-02: Bendahara — Manajemen Rumah, Stiker QR & Setoran Tunai
- **Langkah:**
  1. Di tab **Rumah**, tambah rumah baru (mis. `T-01`, `Keluarga Test`, No HP `081299990001`).
  2. Pastikan `T-01` muncul di Daftar Rumah dengan saldo Rp 0 dan tampil di tab **Cetak QR**.
  3. Di tab **Tunai**, pilih rumah `T-01` dan catat setoran tunai `Rp 5.000`.
- **Ekspektasi:** Saldo rumah `T-01` langsung bertambah menjadi `Rp 5.000` tanpa mengubah tarif default (`Rp 1.000/malam`).

### TC-03: Bendahara — Jadwal Ronda
- **Langkah:**
  1. Buka tab **Jadwal**.
  2. Jadwalkan Warga `A-01` (`Keluarga Andi`) untuk tanggal siklus ronda hari ini.
- **Ekspektasi:** Jadwal tersimpan dan tampil pada daftar jadwal terdaftar.

### TC-04: Warga — Ubah Tarif, Banner Ronda & Top-Up QRIS (Mock)
- **Langkah:**
  1. Keluar dari akun Bendahara, login sebagai Warga `A-01` (`081200000001` / PIN `123456`).
  2. Pastikan banner **Jadwal Piket Ronda Malam Ini Aktif** muncul di `/warga`.
  3. Ubah tarif jimpitan per malam menjadi `Rp 1.500` lalu klik **Simpan**.
  4. Buat tagihan Top-Up QRIS sebesar `Rp 5.000` $\rightarrow$ pastikan QRIS Dinamis muncul dengan status `PENDING`.
  5. Klik **Simulasikan Bayar Sukses (Mock Mode)**.
- **Ekspektasi:** Status berubah menjadi `PAID`, saldo `A-01` bertambah tepat `Rp 5.000`, dan transaksi tercatat di Riwayat Top-Up.

### TC-05: Patroli Ronda — Validasi 3 Lapis & Atomic Scan
- **Langkah:**
  1. Dari `/warga`, klik **Buka Mode Patroli Ronda** menuju `/ronda`.
  2. Uji pemanggilan `/api/patrol/scan` di luar jam ronda (`22:00–04:00` WIB) $\rightarrow$ pastikan ditolak (`403`).
  3. Untuk verifikasi alur scan sukses, buka sementara jendela waktu ronda di `app_settings` (`0`–`0`), lalu panggil `POST /api/patrol/scan` untuk `qr-house-a01`:
     - Scan ke-1 `qr-house-a01`: sukses (`201`), saldo terpotong sesuai tarif, tercatat di checklist.
     - Scan ke-2 `qr-house-a01` di malam yang sama: ditolak (`409` anti double-scan).
     - Scan rumah lain (`qr-house-a02`) dalam `< 10 detik`: ditolak (`429` anti-batch cooldown).
  4. Kembalikan `app_settings` ke `22`–`4` setelah pengujian selesai.
- **Ekspektasi:** Ketiga lapis validasi ronda bekerja akurat dan transaksi tercatat atomik di `patrol_logs` serta `kas_ledger`.

### TC-06: Buku Kas, Payout Guardrail & Pengeluaran
- **Langkah:**
  1. Login kembali sebagai Bendahara, buka tab **Buku Kas**.
  2. Periksa nilai **Kas RT Sah (Siap Pakai)** vs **Titipan Warga Mengendap (Terkunci)**.
  3. Uji **Payout PG** dengan nominal melebihi *Kas Sah di PG* (misal `Rp 999.000`) $\rightarrow$ pastikan ditolak oleh Guardrail.
  4. Uji **Payout PG** dengan nominal yang valid ($\le$ *Kas Sah di PG*) $\rightarrow$ pastikan berhasil.
  5. Uji **Catat Pengeluaran Kas** dari `CASH_HAND` atau `DIGITAL_PG` $\rightarrow$ pastikan berhasil dan mutasinya tampil di **Laporan Transparansi Kas RT** pada akun Warga.
- **Ekspektasi:** Guardrail payout mencegah penarikan dana titipan warga; mutasi kas konsisten di Bendahara dan Warga.
