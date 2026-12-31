# Demo PPDB / SPMB satu yayasan (PG sampai SMA/SMK)

Yayasan "Cahaya Insani" dan seluruh datanya fiktif.

## Yang bisa dicoba
- Daftar 4 langkah, dengan isian yang menyesuaikan jenjang dan cek batas usia
- Bayar formulir dan uang pangkal (simulasi)
- Tes online berwaktu untuk SMP, SMA, SMK (jalur Reguler dan Internal)
- Cek status dengan nomor daftar dan PIN, cetak ke PDF, unggah ulang berkas
- Panel panitia (kunci demo: `demo`): cari, saring, verifikasi, ekspor CSV, kabari via WhatsApp

## Jalankan
    python3 -m http.server 8000     # lalu buka http://localhost:8000
    node test.mjs                   # cek aturan pendaftaran

## Isi folder
| Berkas | Fungsi |
|---|---|
| `js/core.js` | Aturan: jenjang, biaya, kuota, status, tes. Dipakai browser dan server |
| `js/app.js` | Tampilan |
| `js/config.js` | Kosong = mode demo. Diisi URL Worker = pakai server |
| `js/soal-demo.js` | Soal contoh (publik) |
| `server/` | Cloudflare Worker, skema database D1, Midtrans |
| `docs/LANJUTAN.md` | Langkah berikutnya |
