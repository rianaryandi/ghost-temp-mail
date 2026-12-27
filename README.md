# Ghost Temp Mail

Web email sementara sekali pakai, versi Ghost (logo asli Ghost absen), mobile-first, siap deploy Vercel. 3 API publik gratis tanpa key: Guerrilla Mail, 1sec.email, Maildrop — pilih penyedia di UI, fallback otomatis berurutan bila satu gagal.

- Buat alamat otomatis, salin alamat, ganti alamat (pop-up Oke/Batal)
- 10 pilihan domain, semua masuk ke inbox yang sama
- Inbox + refresh manual dan otomatis tiap 15 detik
- Baca Email ringkas: hanya yang penting — kode OTP (tombol Salin Kode) dan/atau tombol link verifikasi utama yang bisa diklik (+ Salin Link); isi panjang, header/footer, gambar, dan link berulang disembunyikan di balik "Lihat isi lengkap" (HTML disanitasi whitelist, script/iframe/form/gambar tracking dibuang). Tanpa OTP/link verifikasi tampil ringkasan teks secukupnya
- Backend: satu serverless function `api/mail.js` sebagai proxy ke 3 API publik (Guerrilla Mail 10 domain, 1sec.email, Maildrop), respons dinormalisasi
- Tidak ada kredensial hardcode, tidak ada data pribadi disimpan di server;
  `sid_token` sesi hanya disimpan di localStorage browser pengguna

## Deploy

Import repo ini ke Vercel (framework: Other, root directory: `./`), lalu Deploy.
Tidak perlu environment variable.

## Batasan

Alamat sekali pakai dari layanan publik. Jangan untuk akun penting/bank/pemulihan password.
Sebagian situs memblokir domain email sementara.
