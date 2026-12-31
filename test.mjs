// node test.mjs
import assert from 'node:assert';
import { api, usia } from './js/core.js';
import soal from './js/soal-demo.js';

let db = [];
const store = { list: async () => structuredClone(db), insert: async (r) => db.push({ ...r, seq: db.length + 1 }), save: async (r) => { db[r.seq - 1] = structuredClone(r); } };
const env = { adminKey: 'k', soal, simulasi: true };
const panggil = (a, d = {}) => api(a, d, store, env);
const f = { nama: 'pdf.pdf', ukuran: 10 };
const form = { unit: 'SMA', jalur: 'reguler', nama: 'A', tempat: 'B', lahir: '2011-01-01', jk: 'L', nisn: '0000000001', asal: 'S', wali: 'W', wa: '080000000000', alamat: 'X', berkas: { 'Akta kelahiran': f, 'Kartu Keluarga': f, 'Pas foto': f, 'Rapor terakhir': f } };

assert.equal(usia('2021-07-01'), 6);
assert.equal(usia('2021-07-02'), 5);
await assert.rejects(panggil('daftar', { ...form, unit: 'SD' }), /Usia/);
await assert.rejects(panggil('daftar', { ...form, nisn: '1' }), /NISN/);
await assert.rejects(panggil('daftar', { ...form, berkas: {} }), /belum diunggah/);
const r = await panggil('daftar', form);
assert.equal(r.no, 'YCI-SMA-0001');
const a = { no: r.no, pin: r.pin };
await assert.rejects(panggil('status', { no: r.no, pin: 'XXXXXX' }), /tidak cocok/);
await assert.rejects(panggil('soal', a), /Bayar/);
await assert.rejects(panggil('admin_putus', { key: 'k', no: r.no, status: 'diterima' }), /belum lunas/);
await assert.rejects(panggil('bayar', { ...a, jenis: 'pangkal' }), /setelah/);
assert.equal((await panggil('bayar', a)).status, 'diperiksa');
const s = await panggil('soal', a);
assert.ok(s.soal.every((x) => !('k' in x)), 'kunci jawaban tidak boleh ikut terkirim');
assert.equal((await panggil('jawab', { ...a, jawaban: soal.map((x) => x.k) })).tes.nilai, 100);
await assert.rejects(panggil('jawab', a), /sudah/);
await assert.rejects(panggil('admin_list', { key: 'salah' }), /Kunci/);
await panggil('admin_putus', { key: 'k', no: r.no, status: 'diterima' });
assert.ok((await panggil('bayar', { ...a, jenis: 'pangkal' })).bayar.pangkal);
assert.equal((await panggil('info')).kursi.SMA, 107);
console.log('OK');
