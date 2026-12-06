/* KUREKAM · Jam belajar Bahan Kajian (BK) menjadi kebutuhan SKS mata kuliah (Metode A panduan jam BK).
   Fungsi murni: menerima S. Tidak menyimpan apa pun dan tidak mengubah SKS; hasilnya acuan dan peringatan.
   1) Jam terkoreksi BK b pada MK m:  Jam(m,b) = Jam_dasar(b) × Faktor(level I/R/M pada MK itu)   (bawaan I 1,0 · R 1,5 · M 2,0).
   2) Total jam MK:                    Σ Jam(m,b).
   3) Kebutuhan SKS:                   round(Total ÷ 45), minimal 1 bila ada BK berjam.
   4) Porsi CPL p dalam MK:            Σ Jam(m,b) untuk BK pembentuk CPL p ÷ jumlah semua CPL (Hamilton dilakukan pemanggil).
   Faktor beban ini BERBEDA dari indeks K (I 1 · R 2 · M 3) yang dipakai untuk bobot CPL prodi. */
import { byProdi, sksOf, param } from './rules.js';
import { LEVELS, smtMinCpl } from './bloom.js';

export const FAKTOR_BAWAAN = { I: 1, R: 1.5, M: 2 };
export const PRESET_JAM = [15, 22.5, 30, 45, 60];
/** Level bawaan menurut semester (sama dengan matriks I/R/M): 1–2 I, 3–5 R, 6–8 M. */
export const levelBawaan = (smt) => (+smt <= 2 ? 'I' : +smt <= 5 ? 'R' : 'M');

export function cfgJam(S, pid) {
  const q = param(S, pid) || {};
  return {
    jamSks: +q.jamPerSks > 0 ? +q.jamPerSks : 45,
    pekan: +q.pekanSemester > 0 ? +q.pekanSemester : 16,
    faktor: { ...FAKTOR_BAWAAN, ...(q.faktorBeban || {}) },
    jamBawaan: +q.bkJamBawaan > 0 ? +q.bkJamBawaan : 30,
    selisih: +q.sksBkSelisih > 0 ? +q.sksBkSelisih : 1,
    dasarBk: q.porsiDasarBk !== false,
  };
}

export const jamOf = (b) => (+b.jam > 0 ? +b.jam : 0);
export const levelBkMk = (m, bkId) => (['I', 'R', 'M'].includes((m.bkIrm || {})[bkId]) ? m.bkIrm[bkId] : levelBawaan(m.smt || 1));
/** Ekuivalensi SKS dari jam (satu angka desimal bila perlu). */
export const sksDariJam = (jam, jamSks = 45) => Math.round(jam / jamSks * 100) / 100;

/** Beban BK sebuah MK dari daftar BK terpilih. Hasil { baris: [{b, level, faktor, jam, jamT}], tanpaJam: [b], total, sks, ada, lengkap }. */
export function bebanDari(daftarBk, ids, irm, smt, c) {
  const baris = [], tanpaJam = []; let ada = false;
  (ids || []).forEach(id => {
    const b = (daftarBk || []).find(x => x.id === id); if (!b) return; ada = true;
    const lv = ['I', 'R', 'M'].includes((irm || {})[id]) ? irm[id] : levelBawaan(smt), jam = jamOf(b);
    if (!jam) { tanpaJam.push(b); return; }
    baris.push({ b, level: lv, faktor: c.faktor[lv], jam, jamT: jam * c.faktor[lv] });
  });
  const total = baris.reduce((a, r) => a + r.jamT, 0);
  return { baris, tanpaJam, total, sks: baris.length ? Math.max(1, Math.round(total / c.jamSks)) : 0, ada, lengkap: ada && !tanpaJam.length && baris.length > 0 };
}
export const bebanMk = (S, m) => bebanDari(S.bk, m.bk, m.bkIrm, m.smt, cfgJam(S, m.prodi));

/** Jam terkoreksi per CPL pada MK ini: { cplId: jam } hanya bila semua BK berjam dan setiap CPL MK dibentuk sedikitnya satu BK; selain itu null. */
export function jamPerCpl(S, m) {
  const ids = m.cpl || []; if (!ids.length) return null;
  const b = bebanMk(S, m); if (!b.lengkap) return null;
  const o = {}; for (const id of ids) { const j = b.baris.filter(r => (r.b.cpl || []).includes(id)).reduce((a, r) => a + r.jamT, 0); if (!(j > 0)) return null; o[id] = j; }
  return o;
}

/** Ringkasan per rumpun BoK: [{bok, n, jam, sks, persen, tanpaJam}]. Jam dasar (belum dikali faktor), satu BK dihitung sekali. */
export function ringkasBok(S, pid) {
  const bok = byProdi(S.bok || [], pid), bk = byProdi(S.bk || [], pid), c = cfgJam(S, pid);
  const baris = bok.map(x => { const b = bk.filter(y => y.bok === x.id); const jam = b.reduce((a, y) => a + jamOf(y), 0); return { bok: x, n: b.length, jam, sks: sksDariJam(jam, c.jamSks), tanpaJam: b.filter(y => !jamOf(y)).length }; });
  const tot = baris.reduce((a, r) => a + r.jam, 0);
  return { baris: baris.map(r => ({ ...r, persen: tot ? r.jam / tot * 100 : 0 })), jam: tot, sks: sksDariJam(tot, c.jamSks) };
}

const isAkad = (m) => !/magang|tugas akhir/i.test(m.kel || '');
/** Peringatan SKS dan bahan kajian. Hasil { sks01: [mk], sks02: [{m, beban, selisih}], bk03: [cpl] } (semuanya anjuran, tingkat kuning). */
export function cekSksBk(S, pid) {
  const mk = byProdi(S.mk || [], pid).filter(isAkad), cpl = byProdi(S.cpl || [], pid), bk = byProdi(S.bk || [], pid), c = cfgJam(S, pid);
  const sks01 = mk.filter(m => !(m.bk || []).some(id => bk.some(b => b.id === id)));
  const sks02 = mk.map(m => ({ m, beban: bebanMk(S, m) })).filter(x => x.beban.lengkap).map(x => ({ ...x, selisih: sksOf(x.m) - x.beban.sks })).filter(x => Math.abs(x.selisih) >= c.selisih);
  const bk03 = cpl.filter(p => !bk.some(b => (b.cpl || []).includes(p.id)));
  return { sks01, sks02, bk03, cfg: c };
}

/* ---------- Rambu jam dan level bahan kajian (kunci isian) ---------- */
/** Batas isian: jam per BK kelipatan "langkah" dan paling banyak "jamMaks"; level BK di MK paling jauh "tingkatMaks" tingkat dari level bawaan semester. */
export function cfgRambu(S, pid) {
  const q = (param(S, pid) || {}).rambuJamBk || {};
  return { jamMaks: +q.jamMaks > 0 ? +q.jamMaks : 135, langkah: +q.langkah > 0 ? +q.langkah : 7.5, tingkatMaks: q.tingkatMaks != null && +q.tingkatMaks >= 0 ? +q.tingkatMaks : 1 };
}
const koma = (v) => String(v).replace('.', ',');
/** Level yang boleh dipilih untuk BK pada MK semester smt: level bawaan dan tetangganya (tidak lompat dua tingkat). */
export function levelBoleh(smt, r) { const u = ['I', 'R', 'M'], b = u.indexOf(levelBawaan(smt)); return u.filter((_, i) => Math.abs(i - b) <= r.tingkatMaks); }
/** Pesan galat bila jam tidak sah menurut rambu, atau null bila sah (kosong dianggap sah). */
export function jamSah(v, r, jamSks = 45) {
  if (v == null || v === '') return null; const x = +v;
  if (!(x > 0)) return 'Jam belajar harus lebih dari 0.';
  if (x > r.jamMaks) return `Jam belajar satu bahan kajian paling banyak ${koma(r.jamMaks)} jam (setara ${koma(Math.round(r.jamMaks / jamSks * 100) / 100)} SKS). Bahan kajian yang lebih luas sebaiknya dipecah menjadi dua.`;
  const k = x / r.langkah; if (Math.abs(k - Math.round(k)) > 1e-9) return `Jam belajar diisi dalam kelipatan ${koma(r.langkah)} jam, misalnya 15; 22,5; 30; 45; 60; 90.`;
  return null;
}
/** Semester paling awal yang boleh memuat bahan kajian berkedalaman tertentu (memakai batas CPL per semester pada Rambu pengisian). */
export const smtMinBk = (b) => { const L = b && LEVELS[b.kedalaman]; return L ? smtMinCpl(L) : 1; };
/** Pelanggaran rambu pada MK akademik prodi: { level: [{m,b,lv,boleh}], dalam: [{m,b,min}], jam: [b] }. Hanya bahan peringatan; isian baru dikunci di formulir. */
export function cekRambuBk(S, pid) {
  const mk = byProdi(S.mk || [], pid).filter(isAkad), bk = byProdi(S.bk || [], pid), r = cfgRambu(S, pid), o = { level: [], dalam: [], jam: [] };
  mk.forEach(m => (m.bk || []).forEach(id => { const b = bk.find(x => x.id === id); if (!b) return; const lv = levelBkMk(m, id), boleh = levelBoleh(m.smt || 1, r);
    if (!boleh.includes(lv)) o.level.push({ m, b, lv, boleh }); const mn = smtMinBk(b); if (mn > (m.smt || 1)) o.dalam.push({ m, b, min: mn }); }));
  bk.forEach(b => { if (jamOf(b) && jamSah(jamOf(b), r)) o.jam.push(b); });
  return o;
}
