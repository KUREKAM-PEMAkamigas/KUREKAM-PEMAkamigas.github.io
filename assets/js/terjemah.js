/* KUREKAM · Terjemahan otomatis isi RPS ke bahasa Inggris lewat Apps Script (LanguageApp).
   Mati bila TERJEMAH_URL kosong. Hanya teks isian RPS yang dikirim (deskripsi, materi, metode, dan sejenisnya).
   Tidak memuat nama dosen, nama mahasiswa, atau nilai. Hasilnya draf mesin yang wajib dikoreksi dosen. */
import { TERJEMAH_URL, EMAIL_TOKEN } from './config.js';
import { tampakIndonesia } from './bahasa.js';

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

/* Sisa teks Indonesia pada dokumen Word berbahasa Inggris (CPL, CPMK, Sub-CPMK, rubrik) diterjemahkan lewat Apps Script. Hasil disimpan di peramban agar tidak diterjemahkan dua kali. */
const KUNCI = 'kurekam.terj.en';
const baca = () => { try { return JSON.parse(localStorage.getItem(KUNCI) || '{}'); } catch (e) { return {}; } };
const PECAH = /^(\s*(?:\*\*)?(?:\d+\.\s+|–\s+)?(?:[A-Z][A-Z0-9-]*\d+(?: \([^)]*\))?:\s*)?)(.*?)((?:\*\*)?\s*)$/s;
const inti = (l) => { const m = l.match(PECAH); return m ? m : [l, '', l, '']; };
const kandidat = (l) => { const x = inti(l)[2]; return x && tampakIndonesia(x) ? x : null; };
const semuaString = (blocks, f) => blocks.map(b => {
  const n = { ...b };
  if (typeof n.t === 'string') n.t = f(n.t);
  if (n.rows) n.rows = n.rows.map(row => row.map(c => typeof c === 'string' ? f(c) : c && typeof c === 'object' && typeof c.t === 'string' ? { ...c, t: f(c.t) } : c));
  return n;
});
export async function terjemahBlok(blocks, progres = () => {}) {
  if (!adaTerjemah()) return blocks;
  const cache = baca(), butuh = new Set();
  semuaString(blocks, (t) => { t.split('\n').forEach(l => { const k = kandidat(l); if (k && cache[k] == null) butuh.add(k); }); return t; });
  const daftar = Array.from(butuh);
  for (let i = 0; i < daftar.length; i += 20) {
    const bagian = daftar.slice(i, i + 20), out = await kirim(bagian);
    bagian.forEach((t, j) => { cache[t] = out[j]; });
    progres(Math.min(daftar.length, i + 20), daftar.length);
  }
  if (daftar.length) { try { localStorage.setItem(KUNCI, JSON.stringify(cache)); } catch (e) { /* penyimpanan penuh: abaikan */ } }
  return semuaString(blocks, (t) => t.split('\n').map(l => { const m = inti(l), k = kandidat(l); return k && cache[k] ? m[1] + cache[k] + m[3] : l; }).join('\n'));
}

/** Pratinjau di layar: teks Indonesia pada simpul teks diterjemahkan dengan cache yang sama seperti dokumen Word. */
export async function terjemahDom(akar, progres = () => {}) {
  if (!adaTerjemah()) return 0;
  const cache = baca(), simpul = [], butuh = new Set();
  const w = document.createTreeWalker(akar, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = n.nodeValue.trim();
    if (t.length > 3 && tampakIndonesia(t)) { simpul.push(n); if (cache[t] == null) butuh.add(t); }
  }
  const daftar = Array.from(butuh);
  for (let i = 0; i < daftar.length; i += 20) {
    const bagian = daftar.slice(i, i + 20), out = await kirim(bagian);
    bagian.forEach((t, j) => { cache[t] = out[j]; });
    progres(Math.min(daftar.length, i + 20), daftar.length);
  }
  if (daftar.length) { try { localStorage.setItem(KUNCI, JSON.stringify(cache)); } catch (e) { /* abaikan */ } }
  let ubah = 0;
  simpul.forEach(n => { const t = n.nodeValue.trim(), x = cache[t]; if (x) { n.nodeValue = n.nodeValue.replace(t, x); ubah++; } });
  return ubah;
}
