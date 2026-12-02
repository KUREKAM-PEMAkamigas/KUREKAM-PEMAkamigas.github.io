/* KUREKAM · Penggantian kode prodi pada seluruh data (mis. OF menjadi LP).
   Yang diganti hanya nilai yang jelas merujuk prodi: teks persis sama dengan kode lama, berawalan "KODE-" (id), kode MK "KODE" + 4 angka,
   dan kunci objek (pengaturan per prodi). Teks bebas (rumusan, nama) tidak disentuh. Titik pulih lengkap dibuat lebih dulu.
   Aman diulang: bila tidak ada lagi yang merujuk kode lama, tidak melakukan apa pun. */
import { S, ctx, saveCtx, saveSettings, addLog, toast } from './app.js';
import { DB, COLLECTIONS } from './db.js';
import { buatTitikPulih } from './pulih.js';

function ubah(v, dari, ke, rx) {
  if (typeof v === 'string') {
    if (v === dari) return [ke, true];
    if (v.startsWith(dari + '-')) return [ke + v.slice(dari.length), true];
    if (rx.test(v)) return [ke + v.slice(dari.length), true];
    return [v, false];
  }
  if (Array.isArray(v)) { let ch = false; const o = v.map(x => { const [y, c] = ubah(x, dari, ke, rx); ch = ch || c; return y; }); return [ch ? o : v, ch]; }
  if (v && typeof v === 'object') {
    let ch = false; const o = {};
    for (const k of Object.keys(v)) { const [y, c] = ubah(v[k], dari, ke, rx); const kk = k === dari ? ke : (k.startsWith(dari + '-') ? ke + k.slice(dari.length) : k); ch = ch || c || kk !== k; o[kk] = y; }
    return [ch ? o : v, ch];
  }
  return [v, false];
}

/** Mengganti kode prodi dari -> ke di seluruh koleksi dan pengaturan. Mengembalikan jumlah dokumen berubah, atau null bila tidak ada yang perlu diganti. */
export async function ubahKodeProdi(dari, ke) {
  const rx = new RegExp('^' + dari + '\\d{4}$');
  const cari = (c) => (S[c] || []).some(x => ubah(x, dari, ke, rx)[1]);
  const perlu = COLLECTIONS.some(c => c !== 'log' && c !== 'settings' && cari(c)) || ubah(S.settings || {}, dari, ke, rx)[1];
  if (!perlu) return null;
  if (S.prodi.some(p => p.id === dari) && S.prodi.some(p => p.id === ke)) throw new Error(`Kode prodi ${ke} sudah dipakai prodi lain.`);
  const aman = await buatTitikPulih(`Otomatis sebelum mengganti kode prodi ${dari} menjadi ${ke}`, 'sebelum');
  if (!aman) throw new Error('Titik pengaman gagal dibuat; penggantian kode prodi dibatalkan.');
  let n = 0;
  for (const c of COLLECTIONS) {
    if (c === 'log' || c === 'settings') continue;
    const arr = S[c] || [], baru = [], hapus = [];
    const hasil = arr.map(x => { const [y, ch] = ubah(x, dari, ke, rx); if (ch) { baru.push(y); if (y.id !== x.id) hapus.push(x.id); } return y; });
    if (!baru.length) continue;
    S[c] = hasil;
    try {
      for (const d of baru) await DB.put(c, d, S[c]);
      for (const id of hapus) await DB.del(c, id, S[c]);
      n += baru.length;
    } catch (e) { console.warn('Penggantian kode prodi pada koleksi ' + c + ' gagal:', e.message || e); toast(`Koleksi ${c} belum dapat diubah (${e.message || e}). Minta admin membuka aplikasi sekali lagi.`); }
  }
  const [st, ch] = ubah(S.settings || {}, dari, ke, rx);
  if (ch) { Object.keys(st).forEach(k => { S.settings[k] = st[k]; }); await saveSettings(); }
  if (ctx.prodi === dari) { ctx.prodi = ke; saveCtx(); }
  await addLog(`Kode prodi ${dari} diganti menjadi ${ke} (${n} dokumen)`);
  return n;
}
