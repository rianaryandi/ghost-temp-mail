# Ghost Temp Mail

Web email sementara sekali pakai, versi Ghost (logo asli Ghost absen), mobile-first, siap deploy Vercel.

- Buat alamat otomatis, salin alamat, ganti alamat (pop-up Oke/Batal)
- 10 pilihan domain, semua masuk ke inbox yang sama
- Inbox + refresh manual dan otomatis tiap 15 detik
- Baca isi email (teks aman, HTML di-strip jadi teks)
- Backend: satu serverless function `api/mail.js` sebagai proxy ke API publik Guerrilla Mail
- Tidak ada kredensial hardcode, tidak ada data pribadi disimpan di server;
  `sid_token` sesi hanya disimpan di localStorage browser pengguna

## Deploy

Import repo ini ke Vercel (framework: Other, root directory: `./`), lalu Deploy.
Tidak perlu environment variable.

## Batasan

Alamat sekali pakai dari layanan publik. Jangan untuk akun penting/bank/pemulihan password.
Sebagian situs memblokir domain email sementara.
