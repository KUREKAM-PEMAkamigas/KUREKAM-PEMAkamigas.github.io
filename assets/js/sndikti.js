/* KUREKAM · Master unsur SN Dikti (S, P, KU, KK) dan pemeriksaannya.
   Fungsi murni: hanya membaca S. Perubahan disimpan pemanggil di S.settings.sndikti, bentuknya:
     { bersama: { S: { S11: 'teks' }, KU: { ... } }, prodi: { TP: { P: { P06: 'teks', P01: 'teks diubah' }, KK: { ... } } } }
   Nilai teks menimpa bunyi bawaan; kode baru (di luar bawaan) ditambahkan; nilai null pada kode baru berarti dihapus.
   Rumusan bawaan bersumber dari dokumen institusi (lihat sndikti-data.js), bukan salinan lampiran regulasi:
   Permendiktisaintek 39/2025 hanya menetapkan empat kompetensi CPL (Pasal 7) dan tidak memuat daftar berkode.
   Prodi tanpa rumusan bawaan (prodi usulan) mengisi sendiri; sampai terisi, formulir CPL memakai P01-P05 dan KK01-KK05 tanpa bunyi. */
import { byProdi, param } from './rules.js';
import { SND_BAKU_BERSAMA, SND_BAKU_PRODI } from './sndikti-data.js';
import { snDari } from './obe.js';

export const SND_RANAH = ['S', 'P', 'KU', 'KK'];
export const SND_NAMA = { S: 'Sikap', P: 'Pengetahuan', KU: 'Keterampilan Umum', KK: 'Keterampilan Khusus' };
/** Ranah yang dipakai bersama semua prodi (diubah admin); P dan KK khusus tiap prodi (diubah prodi). */
export const SND_BERSAMA_RANAH = ['S', 'KU'];
export const SND_CADANGAN = { S: 10, P: 5, KU: 9, KK: 5 };

/** Ranah dari kode unsur: 'KU01' menjadi 'KU'. Kosong bila bukan kode unsur. */
export const ranahSnd = (kode) => { const m = /^(S|P|KU|KK)\d+$/.exec(String(kode || '').trim().toUpperCase()); return m ? m[1] : ''; };
const noSnd = (k) => +String(k).replace(/\D+/g, '') || 0;
const urut = (a, b) => noSnd(a.kode) - noSnd(b.kode);
export const kodeSnd = (r, n) => `${r}${String(n).padStart(2, '0')}`;

export const cfgSnd = (S, pid) => ({ maksUnsur: 2, ranahBebas: ['S'], ...((param(S, pid) || {}).sndikti || {}) });

/** Master unsur untuk satu prodi: { S:[{kode,teks,baku,diubah}], P, KU, KK, perProdi }. perProdi false = prodi belum punya rumusan P dan KK. */
export function masterSnd(S, pid) {
  const st = (S.settings && S.settings.sndikti) || {}, out = { perProdi: false };
  SND_RANAH.forEach(r => {
    const bersama = SND_BERSAMA_RANAH.includes(r);
    const baku = bersama ? (SND_BAKU_BERSAMA[r] || {}) : ((SND_BAKU_PRODI[pid] || {})[r] || {});
    const ubah = bersama ? ((st.bersama || {})[r] || {}) : ((((st.prodi || {})[pid]) || {})[r] || {});
    const kode = new Set([...Object.keys(baku), ...Object.keys(ubah).filter(k => ubah[k] != null || k in baku)]);
    out[r] = [...kode].filter(k => !(ubah[k] === null && !(k in baku))).map(k => ({ kode: k, teks: ubah[k] != null ? ubah[k] : baku[k], baku: k in baku, diubah: k in baku && ubah[k] != null && ubah[k] !== baku[k] })).sort(urut);
    if (!bersama && out[r].length) out.perProdi = true;
  });
  return out;
}
/** Peta kode -> teks untuk satu prodi. */
export function teksSndPeta(S, pid) { const m = masterSnd(S, pid), o = {}; SND_RANAH.forEach(r => m[r].forEach(x => { o[x.kode] = x.teks; })); return o; }

/** Pilihan kode untuk formulir CPL pada ranah r: kode master berikut bunyinya; bila master kosong, kode cadangan tanpa bunyi. */
export function pilihanSnd(S, pid, r) {
  const m = masterSnd(S, pid)[r] || [];
  if (m.length) return m.map(x => ({ kode: x.kode, teks: x.teks, master: true }));
  return Array.from({ length: SND_CADANGAN[r] || 5 }, (_, i) => ({ kode: kodeSnd(r, i + 1), teks: '', master: false }));
}

/** Kata kerja pertama rumusan (tanpa "mampu"), huruf kecil. */
export function kataKerjaPertama(teks) {
  const w = String(teks || '').toLowerCase().replace(/[^a-zà-ÿ\s]/g, ' ').split(/\s+/).filter(Boolean);
  return w.find(x => x !== 'mampu' && x !== 'dapat' && x !== 'secara') || '';
}
const KKO_KHUSUS = /^(menganalisis|merancang|mendesain|melaksanakan|mengoperasikan|mengoptimalkan|mensupervisi|mengendalikan|mengkalibrasi|memecahkan|melakukan|memasang|memelihara|menyusun|mengelola)$/;
const KKO_PENGETAHUAN = /^(menguasai|memahami|mengetahui|menjelaskan|mendefinisikan)$/;
/** Saran ranah dari kata kerja rumusan CPL. Hasil { saran: 'KK'|'P'|'', alasan }. Hanya menyarankan, tidak memaksa. */
export function saranRanahKko(teks, ranah) {
  const v = kataKerjaPertama(teks);
  if (!v) return { saran: '', alasan: '' };
  if (ranah === 'P' && KKO_KHUSUS.test(v)) return { saran: 'KK', alasan: `Rumusan diawali kata kerja “${v}”, yang menandakan kemampuan kerja. Kata kerja itu lazim untuk Keterampilan Khusus; ranah Pengetahuan lazimnya diawali “menguasai” atau “memahami”.` };
  if (ranah === 'KK' && KKO_PENGETAHUAN.test(v)) return { saran: 'P', alasan: `Rumusan diawali kata kerja “${v}”, yang menandakan penguasaan konsep. Itu lazim untuk Pengetahuan; Keterampilan Khusus lazimnya diawali “mampu” disusul kata kerja kerja (menganalisis, melaksanakan, merancang).` };
  return { saran: '', alasan: '' };
}

/** Peringatan batas jumlah unsur untuk satu CPL (kode terpilih, ranah). Ranah bebas (bawaan Sikap) tidak dibatasi. */
export function lebihUnsur(S, pid, ranah, kodes) {
  const q = cfgSnd(S, pid); if ((q.ranahBebas || []).includes(ranah)) return null;
  const n = (kodes || []).length; return n > q.maksUnsur ? { n, maks: q.maksUnsur } : null;
}

/** Pemeriksaan: unsur master yang belum terwakili CPL mana pun, CPL dengan unsur terlalu banyak, dan kode di luar master. */
export function cekSnd(S, pid) {
  const cpl = byProdi(S.cpl, pid), m = masterSnd(S, pid), q = cfgSnd(S, pid), peta = {};
  SND_RANAH.forEach(r => m[r].forEach(x => { peta[x.kode] = { ...x, ranah: r, oleh: [] }; }));
  const luar = [], lebih = [];
  cpl.forEach(c => {
    const ks = snDari(c); ks.forEach(k => { if (peta[k]) peta[k].oleh.push(c); else if (ranahSnd(k) && (m[ranahSnd(k)] || []).length) luar.push({ c, k }); });
    if (!(q.ranahBebas || []).includes(c.ranah) && ks.length > q.maksUnsur) lebih.push({ c, n: ks.length, kodes: ks });
  });
  const belum = Object.values(peta).filter(x => !x.oleh.length).sort((a, b) => SND_RANAH.indexOf(a.ranah) - SND_RANAH.indexOf(b.ranah) || urut(a, b));
  return { peta, belum, luar, lebih, cfg: q, master: m, jumlah: Object.keys(peta).length, terwakili: Object.values(peta).filter(x => x.oleh.length).length };
}
