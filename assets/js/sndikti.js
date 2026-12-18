/* KUREKAM · Master unsur SN Dikti (S, P, KU, KK) dan pemeriksaannya.
   Fungsi murni: hanya membaca S. Perubahan disimpan pemanggil di S.settings.sndikti, bentuknya:
     { bersama: { S: { S11: 'teks' } }, jenjang: { D4: { KU: { KU10: 'teks' } } }, prodi: { TP: { P: { P06: 'teks', P01: 'teks diubah' }, KK: { ... } } } }
   Nilai teks menimpa bunyi bawaan; kode baru (di luar bawaan) ditambahkan; nilai null pada kode baru berarti dihapus.
   Sikap dan KU bawaan mengikuti naskah Lampiran Permendikbud 3/2020; P dan KK adalah rumusan institusi (lihat sndikti-data.js).
   Permendiktisaintek 39/2025 sendiri tidak memuat daftar berkode.
   Prodi tanpa rumusan bawaan (prodi usulan) mengisi sendiri; sampai terisi, formulir CPL memakai P01-P05 dan KK01-KK05 tanpa bunyi. */
import { byProdi, param } from './rules.js';
import { SND_BAKU_SIKAP, SND_BAKU_KU, SND_BAKU_PRODI, SND_CONTOH_PRODI } from './sndikti-data.js';
/** Kode unsur pada CPL (salinan murni dari obe.js agar modul ini tidak saling mengimpor). */
const snDari = (c) => String(c.sn || '').split(/[,;\n]+/).map(x => x.trim().toUpperCase().replace(/^CPL-?/, '')).filter(Boolean);

export const SND_RANAH = ['S', 'P', 'KU', 'KK'];
export const SND_NAMA = { S: 'Sikap', P: 'Pengetahuan', KU: 'Keterampilan Umum', KK: 'Keterampilan Khusus' };
/** Ranah yang ditetapkan nasional dan diubah admin (S bersama semua prodi, KU menurut jenjang); P dan KK khusus tiap prodi (diubah prodi). */
export const SND_BERSAMA_RANAH = ['S', 'KU'];
export const SND_CADANGAN = { S: 10, P: 5, KU: 9, KK: 5 };

/** Ranah dari kode unsur: 'KU01' menjadi 'KU'. Kosong bila bukan kode unsur. */
export const ranahSnd = (kode) => { const m = /^(S|P|KU|KK)\d+$/.exec(String(kode || '').trim().toUpperCase()); return m ? m[1] : ''; };
const noSnd = (k) => +String(k).replace(/\D+/g, '') || 0;
const urut = (a, b) => noSnd(a.kode) - noSnd(b.kode);
export const kodeSnd = (r, n) => `${r}${String(n).padStart(2, '0')}`;

export const cfgSnd = (S, pid) => ({ maksUnsur: 2, ranahBebas: ['S', 'KU'], ...((param(S, pid) || {}).sndikti || {}) });

/** Jenjang prodi: D3 bila ditandai D3, selain itu D4 (Sarjana Terapan). */
export const jenjangSnd = (S, pid) => { const p = (S.prodi || []).find(x => x.id === pid); return p && p.jenjang === 'D3' ? 'D3' : 'D4'; };

/** Master unsur untuk satu prodi: { S:[{kode,teks,baku,diubah}], P, KU, KK, perProdi, jenjang }.
    S berlaku untuk semua prodi; KU menurut jenjang prodi (D3 8 butir, D4 9 butir); P dan KK khusus prodi.
    perProdi false = prodi belum punya rumusan P dan KK. */
export function masterSnd(S, pid) {
  const st = (S.settings && S.settings.sndikti) || {}, jj = jenjangSnd(S, pid), out = { perProdi: false, jenjang: jj };
  SND_RANAH.forEach(r => {
    const baku = r === 'S' ? SND_BAKU_SIKAP : r === 'KU' ? (SND_BAKU_KU[jj] || {}) : ((SND_BAKU_PRODI[pid] || {})[r] || {});
    const khusus = (((st.prodi || {})[pid]) || {})[r] || {}; /* S dan KU juga boleh ditambah atau diubah khusus untuk satu prodi lewat unggah Excel */
    const ubah = r === 'S' ? Object.assign({}, (st.bersama || {}).S || {}, khusus) : r === 'KU' ? Object.assign({}, (((st.jenjang || {})[jj]) || {}).KU || {}, khusus) : khusus;
    const kode = new Set([...Object.keys(baku), ...Object.keys(ubah).filter(k => ubah[k] != null || k in baku)]);
    out[r] = [...kode].filter(k => ubah[k] !== null) /* null = unsur dihapus (unsur bawaan juga dapat dihapus untuk prodi ini) */.map(k => ({ kode: k, teks: ubah[k] != null ? ubah[k] : baku[k], baku: k in baku, diubah: k in baku && ubah[k] != null && ubah[k] !== baku[k] })).sort(urut);
    if (!SND_BERSAMA_RANAH.includes(r) && out[r].length) out.perProdi = true;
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
  /* draf salinan: bunyi P atau KK prodi ini sama persis dengan bunyi bawaan prodi lain atau contoh ilustrasi (prodi yang punya rumusan bawaan sendiri dikecualikan) */
  const salinan = [];
  if (!SND_BAKU_PRODI[pid]) ['P', 'KK'].forEach(r => m[r].forEach(x => { const dari = Object.keys(SND_BAKU_PRODI).find(id => Object.values(SND_BAKU_PRODI[id][r] || {}).includes(x.teks)) || (Object.keys(SND_CONTOH_PRODI).some(id => Object.values(SND_CONTOH_PRODI[id][r] || {}).includes(x.teks)) ? 'contoh ilustrasi' : ''); if (dari) salinan.push({ kode: x.kode, dari }); }));
  return { peta, belum, luar, lebih, cfg: q, master: m, kosongPK: ['P', 'KK'].filter(r => !m[r].length), salinan, jumlah: Object.keys(peta).length, terwakili: Object.values(peta).filter(x => x.oleh.length).length };
}

/* ====== Pengisian P dan KK lewat Excel: pemeriksaan aturan (murni) ====== */
export const AWAL_SND = { P: /^menguasai\b/i, KK: /^mampu\b/i };
export const SND_MIN_PK = 3, SND_MAKS_PK = 10, SND_PANJANG_MIN = 25;
const RANAH_NAMA_PK = { p: 'P', pengetahuan: 'P', kk: 'KK', keterampilankhusus: 'KK', s: 'S', sikap: 'S', ku: 'KU', keterampilanumum: 'KU' };
export const ranahPkDari = (v) => {
  const t = String(v || '').toLowerCase(), a = t.replace(/[^a-z]/g, '');
  if (RANAH_NAMA_PK[a]) return RANAH_NAMA_PK[a];
  const kd = t.match(/\(([a-z]{1,2})\)/); if (kd && RANAH_NAMA_PK[kd[1]]) return RANAH_NAMA_PK[kd[1]];
  if (/^keterampilan\s*khusus/.test(t)) return 'KK'; if (/^keterampilan\s*umum/.test(t)) return 'KU';
  if (/^pengetahuan/.test(t)) return 'P'; if (/^sikap/.test(t)) return 'S';
  return '';
};

/** Periksa baris isian unsur P dan KK dari Excel.
    baris: [{ no, ranah, kode, teks }]; jj: 'D3'|'D4'; ada: { P:[kode], KK:[kode] } (kode yang sudah di aplikasi).
    Hasil { ok:[{no,ranah,kode,teks,baru}], galat:[{no,pesan}], peringatan:[{no,pesan}], catatan:[...] }.
    Galat menahan penyimpanan; peringatan hanya diberitahukan. */
export function periksaUnsurBaris(baris, jj, ada = {}) {
  const ok = [], galat = [], peringatan = [], catatan = [], lihat = new Set(), maks = { P: 0, KK: 0 }; let lewatNas = 0;
  maks.S = 0; maks.KU = 0; const teksAda = ada.teks || {};
  ['P', 'KK', 'S', 'KU'].forEach(r => (ada[r] || []).forEach(k => { maks[r] = Math.max(maks[r], noSnd(k)); }));
  baris.forEach(b => { const r = ranahPkDari(b.ranah); if (r && b.kode) { const k = String(b.kode).trim().toUpperCase(); if (ranahSnd(k) === r) maks[r] = Math.max(maks[r], noSnd(k)); } });
  baris.forEach(b => {
    const r = ranahPkDari(b.ranah), teks = String(b.teks || '').replace(/\s+/g, ' ').trim(), no = b.no;
    if (!r) { galat.push({ no, pesan: `ranah "${b.ranah || ''}" tidak dikenal. Isi P atau KK.` }); return; }
    let kode = String(b.kode || '').trim().toUpperCase(), baru = false;
    if (kode && ranahSnd(kode) !== r) { galat.push({ no, pesan: `kode ${kode} tidak sesuai ranah ${r}. Kode ${r} diawali ${r} disusul nomor, misalnya ${kodeSnd(r, 1)}.` }); return; }
    if (!kode) { maks[r] += 1; kode = kodeSnd(r, maks[r]); baru = true; catatan.push(`baris ${no}: kode kosong, diberi ${kode}.`); }
    if (lihat.has(kode)) { galat.push({ no, pesan: `kode ${kode} muncul lebih dari sekali di Excel.` }); return; }
    lihat.add(kode);
    if (teks.length < SND_PANJANG_MIN) { galat.push({ no, pesan: `bunyi ${kode} terlalu pendek (kurang dari ${SND_PANJANG_MIN} huruf). Tuliskan rumusan lengkap.` }); return; }
    if ((r === 'S' || r === 'KU') && kode && teksAda[kode] === teks) { lewatNas++; return; } /* sama dengan master: tidak diubah */
    if (!AWAL_SND[r] && (r === 'S' || r === 'KU')) { ok.push({ no, ranah: r, kode, teks, baru: !(ada[r] || []).includes(kode) }); return; }
    if (!AWAL_SND[r].test(teks)) { galat.push({ no, pesan: r === 'P' ? `bunyi ${kode} harus diawali "Menguasai" (contoh: Menguasai konsep teoretis … ).` : `bunyi ${kode} harus diawali "Mampu" disusul kata kerja kerja (contoh: Mampu menganalisis … ).` }); return; }
    if (r === 'P') {
      if (jj === 'D4' && !/mendalam|bagian khusus/i.test(teks)) peringatan.push({ no, pesan: `${kode}: untuk D4 lazimnya memuat konsep teoretis umum dan bagian khusus yang mendalam (Pasal 9 ayat 2). Periksa apakah kedalamannya sudah tertulis.` });
      if (jj === 'D3' && /mendalam/i.test(teks)) peringatan.push({ no, pesan: `${kode}: untuk D3 batas kedalamannya konsep teoretis secara umum (Pasal 9 ayat 2); kata "mendalam" lazimnya untuk D4.` });
    }
    if (/\b(menguasai|memahami)\b/i.test(teks.split(/\s+/).slice(0, 3).join(' ')) && r === 'KK') peringatan.push({ no, pesan: `${kode}: Keterampilan Khusus sebaiknya diawali "Mampu"; penguasaan konsep termasuk ranah Pengetahuan.` });
    ok.push({ no, ranah: r, kode, teks, baru: !(ada[r] || []).includes(kode) });
  });
  ['P', 'KK'].forEach(r => { const n = new Set([...(ada[r] || []), ...ok.filter(x => x.ranah === r).map(x => x.kode)]).size; if (ok.some(x => x.ranah === r) && (n < SND_MIN_PK || n > SND_MAKS_PK)) peringatan.push({ no: 0, pesan: `jumlah unsur ${SND_NAMA[r]} menjadi ${n}. Lazimnya ${SND_MIN_PK} sampai ${SND_MAKS_PK} butir per prodi.` }); });
  if (lewatNas) catatan.push(`${lewatNas} baris Sikap dan Keterampilan Umum dilewati karena bunyinya sama dengan master (tidak berubah).`);
  return { ok, galat, peringatan, catatan };
}
