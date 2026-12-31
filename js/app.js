import { api, UNIT, JALUR, STATUS, YAYASAN, TAHUN, berkasWajib, perluTes } from './core.js';
import soalDemo from './soal-demo.js';
import { API_URL } from './config.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const rp = (n) => 'Rp' + n.toLocaleString('id-ID');
const simpan = {
  ambil: (k, d) => { try { return JSON.parse(localStorage.getItem('ppdb-' + k)) ?? d; } catch { return d; } },
  taruh: (k, v) => { try { localStorage.setItem('ppdb-' + k, JSON.stringify(v)); } catch { /* mode privat: data hilang saat halaman ditutup */ } },
};

let memori = simpan.ambil('data', []);
const store = {
  list: async () => structuredClone(memori),
  insert: async (r) => { const seq = Math.max(0, ...memori.map((x) => x.seq)) + 1; memori.push(structuredClone({ ...r, seq })); return seq; },
  save: async (r) => { memori = memori.map((x) => (x.seq === r.seq ? structuredClone(r) : x)); simpan.taruh('data', memori); },
};

async function panggil(aksi, d = {}) {
  if (!API_URL) return api(aksi, d, store, { adminKey: 'demo', soal: soalDemo, simulasi: true });
  const res = await fetch(API_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...d, aksi }) });
  const j = await res.json().catch(() => ({ error: 'Server tidak menjawab dengan benar.' }));
  if (!res.ok || j.error) throw new Error(j.error || 'Server bermasalah.');
  return j;
}
function galat(e) {
  const t = $('#toast');
  t.textContent = e.message; t.hidden = false;
  clearTimeout(galat.t); galat.t = setTimeout(() => (t.hidden = true), 7000);
}
const coba = (fn) => async (ev) => { ev?.preventDefault(); try { $('#toast').hidden = true; await fn(ev); } catch (e) { galat(e); } };

let akun = null;      // {no, pin} pendaftar yang sedang dibuka
let kunci = '';       // kunci panitia, hanya di memori
let form = {}, langkah = 1, timer;

const main = $('#isi');
const tampil = (html) => { main.innerHTML = html; };
const baris = (rows) => `<dl>${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
const input = (n, label, type = 'text', extra = '') => `<label>${label}<input name="${n}" type="${type}" value="${esc(form[n])}" ${extra}></label>`;
const pilih = (n, label, opsi, extra = 'required', kosong = 'Pilih…') => `<label>${label}<select name="${n}" ${extra}><option value="">${kosong}</option>${Object.entries(opsi).map(([v, t]) => `<option value="${esc(v)}" ${form[n] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const inputBerkas = (n, wajibIsi) => `<label>${n}${form.berkas?.[n] ? ` <span class="tag diterima">${esc(form.berkas[n].nama)}</span>` : ''}<input type="file" data-berkas="${n}" accept=".pdf,.jpg,.jpeg,.png" ${wajibIsi && !form.berkas?.[n] ? 'required' : ''}></label>`;
const ambilBerkas = () => Object.fromEntries([...main.querySelectorAll('[data-berkas]')].filter((i) => i.files[0]).map((i) => [i.dataset.berkas, { nama: i.files[0].name, ukuran: i.files[0].size }]));

async function beranda() {
  const { kursi } = await panggil('info');
  tampil(`<h1>Satu yayasan,<br>dari Playgroup sampai SMA/SMK.</h1>
  <p class="m">Penerimaan murid baru (PPDB / SPMB) ${YAYASAN}, tahun ajaran ${TAHUN}. Gelombang 1: 4 Januari – 31 Maret 2027.</p>
  <p class="aksi" style="justify-content:flex-start"><a class="btn" href="#/daftar">Daftar sekarang</a><a class="btn g" href="#/status">Cek status</a></p>
  <div class="tangga">${Object.entries(UNIT).map(([k, u], i) => `<a style="--i:${i}" href="#/daftar/${k}"><b>${k}</b><small>sisa ${kursi[k]} kursi</small></a>`).join('')}</div>
  <h2>Alur pendaftaran</h2><div class="grid">${[['Isi formulir', 'Data anak, wali, dan berkas.'], ['Bayar formulir', 'Lewat transfer atau e-wallet.'], ['Tes atau observasi', 'SMP–SMK tes online. PG–SD observasi dan wawancara, tanpa tes calistung.'], ['Pengumuman', 'Cek dengan nomor daftar dan PIN, lalu daftar ulang.']].map(([a, b], i) => `<div class="card"><div class="angka">${i + 1}</div><b>${a}</b><p class="m">${b}</p></div>`).join('')}</div>
  <h2>Biaya (contoh)</h2><div class="card tabel"><table><tr><th>Jenjang</th><th>Formulir</th><th>Uang pangkal</th></tr>${Object.values(UNIT).map((u) => `<tr><td>${u.nama}</td><td>${rp(u.formulir)}</td><td>${rp(u.pangkal)}</td></tr>`).join('')}</table></div>
  <h2>Jalur masuk</h2><div class="grid">${[['reguler', 'Untuk umum. SMP–SMK ikut tes.'], ['internal', 'Siswa yang naik jenjang di yayasan.'], ['prestasi', 'Tanpa tes, dengan bukti prestasi.'], ['beasiswa', 'Tanpa tes, potongan ditentukan panitia.']].map(([k, b]) => `<div class="card"><b>${JALUR[k]}</b><p class="m">${b}</p></div>`).join('')}</div>`);
}

function daftar() {
  const u = UNIT[form.unit];
  const tahap = ['Anak', 'Wali', 'Berkas', 'Kirim'];
  let isi = '';
  if (langkah === 1) isi = `<div class="grid">${pilih('unit', 'Jenjang', Object.fromEntries(Object.entries(UNIT).map(([k, x]) => [k, x.nama])))}${pilih('jalur', 'Jalur', JALUR)}${input('nama', 'Nama lengkap anak', 'text', 'required')}${input('tempat', 'Tempat lahir', 'text', 'required')}${input('lahir', 'Tanggal lahir', 'date', 'required')}${pilih('jk', 'Jenis kelamin', { L: 'Laki-laki', P: 'Perempuan' })}${u?.tes ? input('nisn', 'NISN (10 angka)', 'text', 'required pattern="\\d{10}" inputmode="numeric"') + input('asal', 'Asal sekolah', 'text', 'required') : input('asal', 'Asal sekolah (opsional)')}${u?.jurusan ? pilih('jurusan', 'Jurusan', Object.fromEntries(u.jurusan.map((j) => [j, j]))) : ''}</div>`;
  if (langkah === 2) isi = `<div class="grid">${input('wali', 'Nama orang tua / wali', 'text', 'required')}${input('wa', 'Nomor WhatsApp', 'tel', 'required')}${input('email', 'Email (opsional)', 'email')}${input('alamat', 'Alamat', 'text', 'required')}</div>`;
  if (langkah === 3) isi = `<p class="m">PDF/JPG/PNG, maksimal 2 MB. Di demo, file tidak dikirim ke mana pun.</p><div class="grid">${berkasWajib(form.unit, form.jalur).map((n) => inputBerkas(n, true)).join('')}</div>`;
  if (langkah === 4) isi = baris([['Nama', esc(form.nama)], ['Jenjang', `${u.nama} ${u.jurusan ? '· ' + esc(form.jurusan) : ''}`], ['Jalur', JALUR[form.jalur]], ['Lahir', `${esc(form.tempat)}, ${esc(form.lahir)}`], ['Wali', `${esc(form.wali)} · ${esc(form.wa)}`], ['Biaya formulir', rp(u.formulir)]]) + '<label class="opsi"><input type="checkbox" required>Data yang saya isi benar.</label>';
  tampil(`<ol class="langkah">${tahap.map((t, i) => `<li class="${i < langkah ? 'on' : ''}">${i + 1}. ${t}</li>`).join('')}</ol>
  <form class="card">${isi}<div class="aksi">${langkah > 1 ? '<button type="button" class="btn g" id="mundur">Kembali</button>' : API_URL ? '<span></span>' : '<button type="button" class="btn g" id="contoh">Isi data contoh</button>'}<button class="btn">${langkah === 4 ? 'Kirim pendaftaran' : 'Lanjut'}</button></div></form>`);
  const f = main.querySelector('form');
  const baca = () => { Object.assign(form, Object.fromEntries(new FormData(f))); form.berkas = { ...form.berkas, ...ambilBerkas() }; };
  f.onchange = (e) => { if (e.target.name === 'unit') { baca(); daftar(); } };
  if ($('#mundur')) $('#mundur').onclick = () => { baca(); langkah--; daftar(); };
  if ($('#contoh')) $('#contoh').onclick = () => {
    const k = form.unit || 'SMK';
    const lahir = { PG: '2024-03-10', TK: '2022-03-10', SD: '2020-03-10', SMP: '2014-03-10', SMA: '2011-03-10', SMK: '2011-03-10' }[k];
    Object.assign(form, { unit: k, jalur: form.jalur || 'reguler', nama: 'Rani Contoh', tempat: 'Bandung', lahir, jk: 'P', nisn: '0000000001', asal: 'Sekolah Contoh', jurusan: UNIT[k].jurusan?.[0] || '', wali: 'Dewi Contoh', wa: '080000000000', alamat: 'Jalan Contoh No. 1' });
    form.berkas = Object.fromEntries(berkasWajib(k, form.jalur).map((n) => [n, { nama: 'contoh.pdf', ukuran: 1000 }]));
    daftar();
  };
  f.onsubmit = coba(async () => {
    baca();
    if (langkah < 4) { langkah++; return daftar(); }
    const r = await panggil('daftar', form);
    akun = { no: r.no, pin: r.pin }; form = {}; langkah = 1;
    location.hash = '#/status';
  });
}

async function status() {
  if (!akun) {
    tampil(`<h2>Cek status pendaftaran</h2><form class="card"><div class="grid"><label>Nomor pendaftaran<input name="no" required placeholder="YCI-SD-0001"></label><label>PIN<input name="pin" required autocomplete="off"></label></div><div class="aksi"><button class="btn">Cek</button></div></form>`);
    main.querySelector('form').onsubmit = coba(async (e) => { const d = Object.fromEntries(new FormData(e.target)); await panggil('status', d); akun = d; await status(); });
    return;
  }
  const r = await panggil('status', akun);
  const u = UNIT[r.unit];
  const tes = !perluTes(r) ? (u.tes ? 'Tidak perlu' : 'Observasi & wawancara, jadwal dikirim panitia') : r.tes?.nilai !== undefined ? `Nilai ${r.tes.nilai}` : 'Belum dikerjakan';
  form = {};
  tampil(`<div class="card"><span class="tag ${r.status}">${STATUS[r.status]}</span>
  <p class="m" style="margin-top:12px">Nomor pendaftaran · PIN (simpan keduanya)</p><div class="angka">${r.no} · ${r.pin}</div>
  ${r.catatan ? `<p><b>Catatan panitia:</b> ${esc(r.catatan)}</p>` : ''}
  ${baris([['Nama', esc(r.nama)], ['Jenjang', `${u.nama} ${esc(r.jurusan)}`], ['Jalur', JALUR[r.jalur]], ['Biaya formulir', r.bayar.formulir ? 'Lunas' : rp(u.formulir)], ['Tes', tes], ['Uang pangkal', r.bayar.pangkal ? 'Lunas' : r.status === 'diterima' ? rp(u.pangkal) : 'Setelah diterima']])}
  <div class="aksi"><button class="btn g" id="cetak">Cetak / simpan PDF</button>
  ${!r.bayar.formulir ? `<button class="btn" data-bayar="formulir">Bayar ${rp(u.formulir)}</button>` : ''}
  ${r.status === 'diterima' && !r.bayar.pangkal ? `<button class="btn" data-bayar="pangkal">Bayar uang pangkal</button>` : ''}
  ${perluTes(r) && r.bayar.formulir && r.tes?.nilai === undefined ? '<a class="btn" href="#/tes">Kerjakan tes</a>' : ''}
  <button class="btn g" id="keluar">Keluar</button></div>
  ${!API_URL ? '<p class="m">Pembayaran di demo ini simulasi: tombol bayar langsung menandai lunas.</p>' : ''}</div>
  ${r.status === 'perlu_perbaikan' ? `<h2>Unggah ulang berkas</h2><form class="card" id="ulang"><div class="grid">${Object.keys(r.berkas).map((n) => inputBerkas(n, false)).join('')}</div><div class="aksi"><button class="btn">Kirim perbaikan</button></div></form>` : ''}`);
  $('#cetak').onclick = () => print();
  $('#keluar').onclick = coba(async () => { akun = null; await status(); });
  main.querySelectorAll('[data-bayar]').forEach((b) => (b.onclick = coba(async () => {
    const h = await panggil('bayar', { ...akun, jenis: b.dataset.bayar });
    if (h.url) location.href = h.url; else await status();
  })));
  if ($('#ulang')) $('#ulang').onsubmit = coba(async () => { await panggil('perbaiki', { ...akun, berkas: ambilBerkas() }); await status(); });
}

async function tes() {
  if (!akun) { location.hash = '#/status'; return; }
  const { soal, sampai } = await panggil('soal', akun);
  tampil(`<h2>Tes online</h2><p class="m">Sisa waktu <b id="jam" role="timer"></b>. Jawaban terkumpul otomatis saat waktu habis.</p><form>${soal.map((s, i) => `<fieldset class="card" style="margin-bottom:12px"><legend class="m">Soal ${i + 1}</legend><b>${esc(s.t)}</b>${s.o.map((o, j) => `<label class="opsi"><input type="radio" name="s${i}" value="${j}">${esc(o)}</label>`).join('')}</fieldset>`).join('')}<button class="btn">Kumpulkan</button></form>`);
  const f = main.querySelector('form');
  const kumpul = coba(async () => {
    clearInterval(timer);
    const fd = new FormData(f);
    await panggil('jawab', { ...akun, jawaban: soal.map((_, i) => (fd.has('s' + i) ? Number(fd.get('s' + i)) : null)) });
    location.hash = '#/status';
  });
  f.onsubmit = kumpul;
  const detak = () => {
    const s = Math.max(0, Math.round((sampai - Date.now()) / 1000));
    $('#jam').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (!s) kumpul();
  };
  timer = setInterval(detak, 1000); detak();
}

async function admin(no) {
  if (!kunci) {
    tampil(`<h2>Panel panitia</h2><form class="card"><label>Kunci panitia<input name="key" type="password" required></label>${API_URL ? '' : '<p class="m">Demo: kuncinya <b>demo</b>. Ini bukan pengaman sungguhan.</p>'}<div class="aksi"><button class="btn">Masuk</button></div></form>`);
    main.querySelector('form').onsubmit = coba(async (e) => { const k = new FormData(e.target).get('key'); await panggil('admin_list', { key: k }); kunci = k; await admin(no); });
    return;
  }
  const { data } = await panggil('admin_list', { key: kunci });
  const r = data.find((x) => x.no === no);
  if (r) {
    const wa = `https://wa.me/62${r.wa.replace(/\D/g, '').slice(1)}?text=${encodeURIComponent(`Halo, status pendaftaran ${r.no}: ${STATUS[r.status]}. ${r.catatan}`)}`;
    tampil(`<p><a href="#/admin">← Daftar pendaftar</a></p><h2>${r.no} · ${esc(r.nama)}</h2><div class="grid">
    <div class="card">${baris([['Jenjang', `${r.unit} ${esc(r.jurusan)}`], ['Jalur', JALUR[r.jalur]], ['Lahir', `${esc(r.tempat)}, ${r.lahir}`], ['Asal', esc(r.asal || '-')], ['Wali', esc(r.wali)], ['WA', esc(r.wa)], ['Alamat', esc(r.alamat)], ['Formulir', r.bayar.formulir ? 'Lunas' : 'Belum'], ['Nilai tes', r.tes?.nilai ?? '-'], ...Object.entries(r.berkas).map(([n, b]) => [n, esc(b.nama)])])}</div>
    <form class="card">${(form = { status: r.status, catatan: r.catatan }, pilih('status', 'Status', STATUS))}<label style="margin-top:12px">Catatan untuk pendaftar<textarea name="catatan" rows="3">${esc(r.catatan)}</textarea></label><div class="aksi"><a class="btn g" href="${wa}" target="_blank" rel="noopener">Kabari via WhatsApp</a><button class="btn">Simpan keputusan</button></div></form></div>`);
    main.querySelector('form').onsubmit = coba(async (e) => { await panggil('admin_putus', { key: kunci, no: r.no, ...Object.fromEntries(new FormData(e.target)) }); await admin(no); });
    return;
  }
  form = {};
  tampil(`<h2>Panel panitia</h2><div class="grid">${[['Pendaftar', data.length], ['Perlu diperiksa', data.filter((x) => x.status === 'diperiksa').length], ['Diterima', data.filter((x) => x.status === 'diterima').length]].map(([a, b]) => `<div class="card"><p class="m">${a}</p><div class="angka">${b}</div></div>`).join('')}</div>
  <div class="card" style="margin-top:14px"><div class="grid"><label>Cari nama / nomor<input id="cari" type="search"></label>${pilih('funit', 'Jenjang', Object.fromEntries(Object.keys(UNIT).map((k) => [k, k])), '', 'Semua')}${pilih('fstatus', 'Status', STATUS, '', 'Semua')}</div><div class="tabel"><table><thead><tr><th>Nomor</th><th>Nama</th><th>Jenjang</th><th>Jalur</th><th>Tes</th><th>Status</th></tr></thead><tbody></tbody></table></div>
  <div class="aksi"><button class="btn g" id="csv">Ekspor CSV</button>${API_URL ? '' : '<button class="btn g" id="reset">Hapus data demo</button>'}</div></div>`);
  let hasil = data;
  const saring = () => {
    const q = $('#cari').value.toLowerCase(), u = main.querySelector('[name=funit]').value, s = main.querySelector('[name=fstatus]').value;
    hasil = data.filter((x) => (x.nama + x.no).toLowerCase().includes(q) && (!u || x.unit === u) && (!s || x.status === s));
    main.querySelector('tbody').innerHTML = hasil.map((x) => `<tr><td><a href="#/admin/${x.no}">${x.no}</a></td><td>${esc(x.nama)}</td><td>${x.unit}</td><td>${JALUR[x.jalur]}</td><td>${x.tes?.nilai ?? '-'}</td><td><span class="tag ${x.status}">${STATUS[x.status]}</span></td></tr>`).join('') || '<tr><td colspan="6">Belum ada pendaftar. Coba daftar dulu lewat menu Daftar.</td></tr>';
  };
  main.querySelector('.card:last-child').oninput = saring; saring();
  $('#csv').onclick = () => {
    // awalan ' mencegah Excel menjalankan isian sebagai rumus
    const sel = (v) => `"${String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
    const kol = ['no', 'nama', 'unit', 'jurusan', 'jalur', 'lahir', 'wali', 'wa', 'status'];
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob(['\ufeff' + [kol, ...hasil.map((x) => kol.map((k) => x[k]))].map((b) => b.map(sel).join(',')).join('\n')], { type: 'text/csv' })), download: 'pendaftar.csv' });
    a.click(); URL.revokeObjectURL(a.href);
  };
  if ($('#reset')) $('#reset').onclick = coba(async () => { if (confirm('Hapus semua data demo di browser ini?')) { memori = []; simpan.taruh('data', []); akun = null; await admin(); } });
}

const rute = coba(async () => {
  clearInterval(timer);
  const [, hal = '', arg] = location.hash.split('/');
  if (hal === 'daftar') { if (arg && UNIT[arg]) { form.unit = arg; langkah = 1; } daftar(); }
  else if (hal === 'status') await status();
  else if (hal === 'tes') await tes();
  else if (hal === 'admin') await admin(arg);
  else await beranda();
  scrollTo(0, 0);
});
$('#pita').textContent = API_URL ? 'Demo: yayasan fiktif. Jangan isi data asli.' : 'MODE DEMO: yayasan fiktif, jangan isi data asli. Data hanya tersimpan di browser ini.';
addEventListener('hashchange', rute);
rute();
