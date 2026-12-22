/* KUREKAM · Terjemahan otomatis isi RPS ke bahasa Inggris lewat Apps Script (LanguageApp).
   Mati bila TERJEMAH_URL kosong. Hanya teks isian RPS yang dikirim (deskripsi, materi, metode, dan sejenisnya).
   Tidak memuat nama dosen, nama mahasiswa, atau nilai. Hasilnya draf mesin yang wajib dikoreksi dosen. */
import { TERJEMAH_URL, EMAIL_TOKEN } from './config.js';

export const adaTerjemah = () => !!TERJEMAH_URL;
const TIDAK = ['m', 'ujian', 'sub', 'bobot', 'asesmen', 'rubrik', 'jenis', 'tipe', 'kode', 'status', 'id'];
const layak = (t) => typeof t === 'string' && t.trim().length >= 12 && /\s/.test(t.trim());

async function kirim(teks) {
  const res = await fetch(TERJEMAH_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ token: EMAIL_TOKEN, teks }) });
  const j = await res.json();
  if (!j || !Array.isArray(j.hasil) || j.hasil.length !== teks.length) throw new Error((j && j.error) || 'Terjemahan gagal');
  return j.hasil;
}

/** Salinan rekaman RPS (bentuk datar) dengan teks isiannya diterjemahkan ke bahasa Inggris. Pustaka tidak diterjemahkan. */
export async function terjemahRekaman(rec, progres = () => {}) {
  const salin = JSON.parse(JSON.stringify(rec)), slot = [];
  const ambil = (o, k) => { if (o && layak(o[k])) slot.push({ o, k }); };
  ['deskripsi', 'bahan', 'penelitian', 'pkm'].forEach(k => ambil(salin, k));
  (salin.bahanList || []).forEach(b => ambil(b, 't'));
  (salin.pertemuan || []).forEach(p => Object.keys(p).forEach(k => {
    if (TIDAK.includes(k)) return;
    if (k === 'sap' && p.sap && typeof p.sap === 'object') { Object.keys(p.sap).forEach(f => ambil(p.sap, f)); return; }
    ambil(p, k);
  }));
  const unik = Array.from(new Set(slot.map(s => s.o[s.k]))), hasil = new Map();
  for (let i = 0; i < unik.length; i += 20) {
    const bagian = unik.slice(i, i + 20), out = await kirim(bagian);
    bagian.forEach((t, j) => hasil.set(t, out[j]));
    progres(Math.min(unik.length, i + 20), unik.length);
  }
  slot.forEach(s => { const h = hasil.get(s.o[s.k]); if (h) s.o[s.k] = h; });
  if (salin.bahan && salin.bahanList) salin.bahanList = salin.bahanList.slice();
  return salin;
}
