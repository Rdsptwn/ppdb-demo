# Lanjutan: dari demo ke pemakaian asli

## Kondisi sekarang
| Bagian | Status |
|---|---|
| Tampilan dan alur, mode demo | Dites otomatis di Chromium (desktop 1180 px dan HP 375 px) |
| Server + database (Worker + D1) | Dites di komputer lokal dengan `wrangler dev`, **belum di-deploy** |
| Tes CBT | Dites (mode demo dan server lokal) |
| Notifikasi Midtrans | Tanda tangan dites dengan kunci palsu |
| Pembuatan tagihan Midtrans | **Belum pernah dites** ke Midtrans |
| Tampilan di HP asli, Safari | Belum dicek |

## 1. Tayangkan demo (gratis, tanpa server)
1. GitHub > repo `ppdb-demo` > Settings > Pages > Deploy from a branch > `main`, folder `/ (root)`.
2. Buka https://rdsptwn.github.io/ppdb-demo/ dan coba daftar sampai selesai.
3. Di repo portofolio, tambahkan satu blok di `data/projects.json` (salin blok yang ada, ikuti kolomnya): `"cat": "web"`, `"status": "live"`, `"url": "https://rdsptwn.github.io/ppdb-demo/"`. Isi `live` setelah halaman benar-benar terbuka.

## 2. Nyalakan server dan database
Butuh Node.js dan akun Cloudflare. Jalankan dari folder `server/`:

    npx wrangler login
    npx wrangler d1 create ppdb          # salin database_id ke wrangler.toml
    npx wrangler d1 execute ppdb --remote --file=schema.sql
    npx wrangler secret put ADMIN_KEY    # string acak panjang, minimal 32 karakter
    npx wrangler deploy

Lalu isi `API_URL` di `js/config.js` dengan alamat Worker, naikkan `?v=` di `index.html`, commit, push.
Kalau situs pindah domain, ubah `ALLOW_ORIGIN` di `wrangler.toml`.

## 3. Isi soal tes asli
Jangan taruh soal asli di repo publik. Buat `server/soal-asli.sql` (sudah masuk `.gitignore`):

    INSERT INTO soal (pertanyaan, opsi, kunci) VALUES ('2 + 3 = ?', '["4","5","6"]', 1);

`kunci` adalah urutan jawaban benar, mulai dari 0.

    npx wrangler d1 execute ppdb --remote --file=soal-asli.sql

Saat ini satu bank soal dipakai SMP, SMA, dan SMK, durasi 10 menit (`DURASI_TES` di `core.js`).

## 4. Pembayaran (Midtrans)
1. Daftar di midtrans.com, mulai dari mode Sandbox.
2. `npx wrangler secret put MIDTRANS_SERVER_KEY` (kunci Sandbox).
3. Di dashboard Midtrans, isi Payment Notification URL: `https://<alamat-worker>/midtrans`.
4. Coba bayar dari situs, pastikan status berubah jadi lunas.
5. Untuk uang sungguhan: verifikasi usaha di Midtrans, ganti kunci Production, set `MIDTRANS_PRODUKSI = "1"`.

Cek biaya per transaksi di situs Midtrans sebelum memberi harga ke sekolah.
Tanpa kunci Midtrans dan dengan `SIMULASI = "0"`, tombol bayar di server akan menolak. `SIMULASI = "1"` hanya untuk uji coba.

## 5. Wajib dibereskan sebelum dipakai sekolah sungguhan
- **Berkas belum disimpan.** Hanya nama dan ukuran file yang dicatat. Perlu penyimpanan privat (misalnya Cloudflare R2), cek isi file di server, dan akses khusus panitia.
- **Akun panitia.** Sekarang satu kunci bersama. Perlu akun per orang dan catatan siapa mengubah apa.
- **Anti-spam dan tebak PIN.** Pasang rate limiting dan Turnstile.
- **Data pribadi anak.** Ada kewajiban UU Pelindungan Data Pribadi: persetujuan orang tua, pemberitahuan privasi, batas lama penyimpanan. Konsultasikan ke yang paham hukum.
- **Cadangan database** dan cara memulihkannya.
- **NIK** sengaja tidak diminta di demo. Tambahkan hanya kalau sekolah memang perlu.
- **Aturan sekolah.** Biaya, kuota, jadwal, batas usia, jalur, dan syarat berkas di `core.js` masih contoh.

## 6. Belum dibuat
Notifikasi WhatsApp otomatis (sekarang panitia klik tombol, pesan terisi sendiri), jadwal observasi/wawancara di sistem, soal per jenjang, pengaturan biaya dan kuota dari panel.

## Yang perlu ditanyakan ke calon pembeli
Unit apa saja, jadwal gelombang, biaya per unit, berkas wajib, siapa panitianya, pembayaran lewat apa, dan siapa yang mengurus server.
