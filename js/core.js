// Aturan bisnis. Dipakai browser (mode demo) dan server (worker.js), jadi aturannya cuma satu.
export const YAYASAN = 'Yayasan Cahaya Insani';
export const TAHUN = '2027/2028';
export const ACUAN_USIA = '2027-07-01';
export const UNIT = {
  PG:  { nama: 'Playgroup', usia: [2, 4],  kursi: 30,  formulir: 200000, pangkal: 3000000 },
  TK:  { nama: 'TK',        usia: [4, 6],  kursi: 60,  formulir: 250000, pangkal: 4000000 },
  SD:  { nama: 'SD',        usia: [6, 12], kursi: 112, formulir: 300000, pangkal: 8000000 },
  SMP: { nama: 'SMP',       usia: [0, 15], kursi: 128, formulir: 350000, pangkal: 9000000, tes: true },
  SMA: { nama: 'SMA',       usia: [0, 21], kursi: 108, formulir: 400000, pangkal: 10000000, tes: true },
  SMK: { nama: 'SMK',       usia: [0, 21], kursi: 144, formulir: 400000, pangkal: 9500000, tes: true,
         jurusan: ['Rekayasa Perangkat Lunak', 'Desain Komunikasi Visual', 'Akuntansi', 'Manajemen Perkantoran'] },
};
export const JALUR = { reguler: 'Reguler', internal: 'Internal (dari unit yayasan)', prestasi: 'Prestasi', beasiswa: 'Beasiswa Prestasi' };
export const STATUS = { menunggu_bayar: 'Menunggu pembayaran', diperiksa: 'Sedang diperiksa', perlu_perbaikan: 'Perlu perbaikan', terverifikasi: 'Terverifikasi', diterima: 'Diterima', ditolak: 'Tidak diterima' };
export const DURASI_TES = 10 * 60 * 1000;

export const berkasWajib = (unit, jalur) => [
  'Akta kelahiran', 'Kartu Keluarga', 'Pas foto',
  ...(UNIT[unit]?.tes ? ['Rapor terakhir'] : []),
  ...(jalur === 'prestasi' || jalur === 'beasiswa' ? ['Sertifikat prestasi'] : []),
];
export const perluTes = (r) => !!UNIT[r.unit].tes && (r.jalur === 'reguler' || r.jalur === 'internal');
export const usia = (lahir, acuan = ACUAN_USIA) => {
  const a = new Date(acuan), l = new Date(lahir);
  return a.getFullYear() - l.getFullYear() - (a.getMonth() < l.getMonth() || (a.getMonth() === l.getMonth() && a.getDate() < l.getDate()) ? 1 : 0);
};

class Salah extends Error {}
const wajib = (ok, pesan) => { if (!ok) throw new Salah(pesan); };
const teks = (v) => String(v ?? '').trim().slice(0, 120);
const pin = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');

function bersihkanBerkas(daftar, unit, jalur) {
  const out = {};
  for (const n of berkasWajib(unit, jalur)) {
    const f = daftar?.[n];
    wajib(f && teks(f.nama), `Berkas "${n}" belum diunggah.`);
    wajib(/\.(pdf|jpe?g|png)$/i.test(teks(f.nama)) && Number(f.ukuran) <= 2 * 1024 * 1024, `Berkas "${n}" harus PDF/JPG/PNG maksimal 2 MB.`);
    out[n] = { nama: teks(f.nama), ukuran: Number(f.ukuran) || 0 };
  }
  return out;
}

// store: { list(), insert(rec) -> seq, save(rec) }
// env: { adminKey, soal: [{t, o:[], k}], simulasi, buatTagihan?(orderId, jumlah) -> url }
export async function api(aksi, d, store, env) {
  const cari = async () => {
    const r = (await store.list()).find((x) => x.no === teks(d.no).toUpperCase() && x.pin === teks(d.pin).toUpperCase());
    wajib(r, 'Nomor pendaftaran atau PIN tidak cocok.');
    return r;
  };
  const admin = () => wajib(env.adminKey && d.key === env.adminKey, 'Kunci panitia salah.');

  if (aksi === 'info') {
    const semua = await store.list();
    return { kursi: Object.fromEntries(Object.entries(UNIT).map(([k, u]) => [k, u.kursi - semua.filter((r) => r.unit === k && r.status === 'diterima').length])) };
  }
  if (aksi === 'daftar') {
    const u = UNIT[d.unit];
    wajib(u, 'Pilih jenjang.');
    wajib(JALUR[d.jalur], 'Pilih jalur.');
    const isi = {};
    for (const f of ['nama', 'lahir', 'tempat', 'jk', 'wali', 'wa', 'alamat']) { isi[f] = teks(d[f]); wajib(isi[f], `Isian "${f}" masih kosong.`); }
    for (const f of ['asal', 'nisn', 'email', 'jurusan']) isi[f] = teks(d[f]);
    wajib(/^\d{4}-\d{2}-\d{2}$/.test(isi.lahir) && !Number.isNaN(Date.parse(isi.lahir)), 'Tanggal lahir tidak valid.');
    const umur = usia(isi.lahir);
    wajib(umur >= u.usia[0] && umur <= u.usia[1], `Usia per 1 Juli 2027 ${umur} tahun, di luar batas ${u.nama} (${u.usia[0]}–${u.usia[1]} tahun).`);
    wajib(/^0\d{8,13}$/.test(isi.wa.replace(/[-\s]/g, '')), 'Nomor WhatsApp harus diawali 0, 9–14 angka.');
    if (u.tes) { wajib(/^\d{10}$/.test(isi.nisn), 'NISN harus 10 angka.'); wajib(isi.asal, 'Isi asal sekolah.'); }
    if (u.jurusan) wajib(u.jurusan.includes(isi.jurusan), 'Pilih jurusan.'); else isi.jurusan = '';
    const rec = { ...isi, unit: d.unit, jalur: d.jalur, berkas: bersihkanBerkas(d.berkas, d.unit, d.jalur), pin: pin(), status: 'menunggu_bayar', bayar: {}, tes: null, catatan: '', dibuat: new Date().toISOString() };
    rec.seq = await store.insert(rec);
    rec.no = `YCI-${d.unit}-${String(rec.seq).padStart(4, '0')}`;
    await store.save(rec);
    return rec;
  }
  if (aksi === 'status') return cari();
  if (aksi === 'bayar') {
    const r = await cari();
    const jenis = d.jenis === 'pangkal' ? 'pangkal' : 'formulir';
    wajib(!r.bayar[jenis], 'Tagihan ini sudah lunas.');
    wajib(jenis === 'formulir' || r.status === 'diterima', 'Uang pangkal dibayar setelah dinyatakan diterima.');
    if (env.buatTagihan) return { url: await env.buatTagihan(`${r.no}_${jenis}_${Date.now()}`, UNIT[r.unit][jenis]) };
    wajib(env.simulasi, 'Pembayaran online belum diaktifkan. Hubungi panitia.');
    lunasi(r, jenis);
    await store.save(r);
    return r;
  }
  if (aksi === 'soal') {
    const r = await cari();
    wajib(perluTes(r), 'Jalur ini tidak pakai tes online.');
    wajib(r.bayar.formulir, 'Bayar biaya formulir dulu.');
    wajib(r.tes?.nilai === undefined, 'Tes sudah dikerjakan.');
    wajib(env.soal.length, 'Bank soal belum diisi panitia.');
    if (!r.tes) { r.tes = { mulai: Date.now() }; await store.save(r); }
    return { sampai: r.tes.mulai + DURASI_TES, soal: env.soal.map(({ t, o }) => ({ t, o })) };
  }
  if (aksi === 'jawab') {
    const r = await cari();
    wajib(r.tes && r.tes.nilai === undefined, 'Tes belum dimulai atau sudah dikumpulkan.');
    const telat = Date.now() > r.tes.mulai + DURASI_TES + 30000;
    const benar = telat ? 0 : env.soal.filter((s, i) => d.jawaban?.[i] === s.k).length;
    r.tes = { ...r.tes, nilai: Math.round((benar / env.soal.length) * 100), telat };
    await store.save(r);
    return r;
  }
  if (aksi === 'perbaiki') {
    const r = await cari();
    wajib(r.status === 'perlu_perbaikan', 'Tidak ada yang perlu diperbaiki.');
    r.berkas = bersihkanBerkas({ ...r.berkas, ...d.berkas }, r.unit, r.jalur);
    r.status = 'diperiksa';
    await store.save(r);
    return r;
  }
  if (aksi === 'admin_list') { admin(); return { data: await store.list() }; }
  if (aksi === 'admin_putus') {
    admin();
    const r = (await store.list()).find((x) => x.no === d.no);
    wajib(r, 'Data tidak ditemukan.');
    wajib(STATUS[d.status], 'Status tidak dikenal.');
    wajib(!['terverifikasi', 'diterima'].includes(d.status) || r.bayar.formulir, 'Biaya formulir belum lunas.');
    if (d.status === 'diterima' && r.status !== 'diterima') wajib((await store.list()).filter((x) => x.unit === r.unit && x.status === 'diterima').length < UNIT[r.unit].kursi, 'Kuota jenjang ini sudah penuh.');
    r.status = d.status;
    r.catatan = teks(d.catatan);
    await store.save(r);
    return r;
  }
  throw new Salah('Aksi tidak dikenal.');
}

export function lunasi(r, jenis) {
  r.bayar[jenis] = new Date().toISOString();
  if (jenis === 'formulir' && r.status === 'menunggu_bayar') r.status = 'diperiksa';
}
export { Salah };
