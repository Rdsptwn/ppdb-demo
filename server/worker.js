// Cloudflare Worker + D1. Aturannya sama dengan mode demo (js/core.js).
import { api, lunasi, UNIT, Salah } from '../js/core.js';

const sha512 = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-512', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');

// shortcut: list() membaca seluruh tabel; cukup untuk ratusan-ribuan pendaftar, di atas itu pakai query WHERE.
const d1 = (db) => ({
  list: async () => (await db.prepare('SELECT seq, data FROM pendaftar ORDER BY seq').all()).results.map((x) => ({ ...JSON.parse(x.data), seq: x.seq })),
  insert: async (r) => (await db.prepare('INSERT INTO pendaftar (data) VALUES (?)').bind(JSON.stringify(r)).run()).meta.last_row_id,
  save: (r) => db.prepare('UPDATE pendaftar SET data = ? WHERE seq = ?').bind(JSON.stringify(r), r.seq).run(),
});

export default {
  async fetch(req, env) {
    const cors = { 'Access-Control-Allow-Origin': env.ALLOW_ORIGIN, 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST' };
    const balas = (o, status = 200) => Response.json(o, { status, headers: cors });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST') return balas({ error: 'Pakai POST.' }, 405);
    try {
      const body = await req.json();
      const store = d1(env.DB);

      if (new URL(req.url).pathname === '/midtrans') {
        const { order_id, status_code, gross_amount, signature_key, transaction_status, fraud_status } = body;
        if (!env.MIDTRANS_SERVER_KEY || signature_key !== await sha512(order_id + status_code + gross_amount + env.MIDTRANS_SERVER_KEY)) return balas({ error: 'Tanda tangan salah.' }, 403);
        const [no, jenis] = String(order_id).split('_');
        const r = (await store.list()).find((x) => x.no === no);
        const lunas = transaction_status === 'settlement' || (transaction_status === 'capture' && fraud_status === 'accept');
        if (r && lunas && !r.bayar[jenis] && Number(gross_amount) === UNIT[r.unit][jenis]) { lunasi(r, jenis); await store.save(r); }
        return balas({ ok: true });
      }

      const soal = (await env.DB.prepare('SELECT pertanyaan, opsi, kunci FROM soal ORDER BY id').all()).results.map((s) => ({ t: s.pertanyaan, o: JSON.parse(s.opsi), k: s.kunci }));
      const buatTagihan = env.MIDTRANS_SERVER_KEY && (async (order_id, gross_amount) => {
        const host = env.MIDTRANS_PRODUKSI === '1' ? 'app.midtrans.com' : 'app.sandbox.midtrans.com';
        const res = await fetch(`https://${host}/snap/v1/transactions`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json', authorization: 'Basic ' + btoa(env.MIDTRANS_SERVER_KEY + ':') },
          body: JSON.stringify({ transaction_details: { order_id, gross_amount } }),
        });
        const j = await res.json();
        if (!j.redirect_url) throw new Salah('Gagal membuat tagihan. Coba lagi.');
        return j.redirect_url;
      });
      return balas(await api(String(body.aksi), body, store, { adminKey: env.ADMIN_KEY, soal, simulasi: env.SIMULASI === '1', buatTagihan }));
    } catch (e) {
      if (e instanceof Salah) return balas({ error: e.message }, 400);
      console.error(e);
      return balas({ error: 'Server bermasalah.' }, 500);
    }
  },
};
