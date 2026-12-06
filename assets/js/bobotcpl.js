/* KUREKAM · Pembobotan OBE dari CPL sampai RPS dan konversi nilai (tiga panduan pembobotan).
   Fungsi murni: menerima S. Tidak memuat data mahasiswa.
   1) Bobot antar-CPL prodi:   K(m,p) = SKS_m × indeks I/R/M;  B_CPL_p = T_p ÷ ΣT × 100.
   2) Porsi CPL dalam MK:      K(m,p) ÷ ΣK(m,q) (top-down), atau dari bobot CPMK di RPS (bottom-up).
   3) Bobot Sub-CPMK:          Rj = Sj × Wj (skor Bloom × minggu efektif), pembulatan Hamilton.
   4) Matriks komponen × Sub-CPMK: bobot baris = bobot Sub-CPMK, bobot kolom = bobot komponen. */
import { byProdi, sksOf, param } from './rules.js';
import { detect } from './bloom.js';
import { jamPerCpl, cfgJam } from './jambk.js';

export const IRM = { I: 1, R: 2, M: 3 };
export const NAMA_IRM = { I: 'Pengenalan (I)', R: 'Penguatan (R)', M: 'Penguasaan (M)' };
/** Level bawaan menurut semester: 1–2 = I, 3–5 = R, 6–8 = M. */
export const irmBawaan = (smt) => (+smt <= 2 ? 'I' : +smt <= 5 ? 'R' : 'M');
export const irmOf = (m, cplId) => { const x = (m.irm || {})[cplId]; return IRM[x] ? x : irmBawaan(m.smt || 1); };
/** Skor kontribusi K = SKS × indeks I/R/M. */
export const skorK = (m, cplId) => sksOf(m) * IRM[irmOf(m, cplId)];

/** Pembulatan Hamilton (sisa terbesar): v dinormalkan ke jumlah total dengan ketelitian dec desimal; jumlah tepat total. */
export function hamilton(v, total = 100, dec = 1) {
  const f = 10 ** dec, T = Math.round(total * f), a = v.map(x => Math.max(0, +x || 0)), s = a.reduce((p, q) => p + q, 0);
  if (!s || !T) return a.map(() => 0);
  const raw = a.map(x => Math.round(x / s * T * 1e9) / 1e9), fl = raw.map(Math.floor);
  const sisa = T - fl.reduce((p, q) => p + q, 0), urut = raw.map((x, i) => [x - fl[i], i]).sort((p, q) => q[0] - p[0] || p[1] - q[1]);
  for (let k = 0; k < sisa; k++) fl[urut[k % urut.length][1]]++;
  return fl.map(x => x / f);
}

/** Skor Sj dari level Bloom: C1,C2,P1,A1 = 1; C3,P2,A2 = 2; C4,P3,A3 = 3; C5,P4,A4 = 4; C6,P5,A5 = 5. */
export const skorBloom = (b) => !b ? 1 : (b.d === 'C' ? (b.n <= 2 ? 1 : b.n - 1) : Math.min(5, Math.max(1, b.n)));
/** Skor Sj satu Sub-CPMK; bila rumusannya memuat beberapa ranah, diambil nilai tertinggi. */
export function skorSub(s, hint = 'C') {
  const t = String(s.teks || ''), ls = ['C', 'P', 'A'].map(h => detect(t, h)).filter(Boolean).map(skorBloom);
  return ls.length ? Math.max(...ls) : (detect(t, hint) ? skorBloom(detect(t, hint)) : 1);
}

/** Mode porsi CPL dalam MK: 'top' (dikunci prodi dari matriks I/R/M, bawaan) atau 'bottom' (dihitung dari bobot CPMK di RPS). Berlaku sama untuk semua kurikulum. */
export const modeCplOf = (S, m) => { const q = param(S, m.prodi).modeCpl; return m.modeCpl === 'top' || m.modeCpl === 'bottom' ? m.modeCpl : (q === 'bottom' ? 'bottom' : 'top'); };
/** Aturan pembobotan wajib untuk SEMUA kurikulum (2023, 2027, prodi baru); hanya admin dapat mematikannya lewat Parameter (bobotWajib = false). */
export const bobotWajib = (S, pid) => param(S, pid).bobotWajib !== false;

/** Bobot antar-CPL satu prodi: [{c, T, bobot, manual, mk}]. CPL dengan c.bobotProdi terisi dikunci; sisanya dibagi menurut T. Jumlah tepat 100. */
export function bobotAntarCpl(S, pid) {
  const cpl = byProdi(S.cpl, pid), mk = byProdi(S.mk, pid), T = {}, jm = {};
  cpl.forEach(c => { T[c.id] = 0; jm[c.id] = 0; });
  mk.forEach(m => (m.cpl || []).forEach(id => { if (id in T) { T[id] += skorK(m, id); jm[id]++; } }));
  const man = cpl.filter(c => +c.bobotProdi > 0), bebas = cpl.filter(c => !(+c.bobotProdi > 0));
  const sisa = Math.max(0, 100 - man.reduce((a, c) => a + +c.bobotProdi, 0)), hb = hamilton(bebas.map(c => T[c.id]), bebas.length ? sisa : 0, 2), peta = {};
  bebas.forEach((c, i) => { peta[c.id] = hb[i]; }); man.forEach(c => { peta[c.id] = +c.bobotProdi; });
  return cpl.map(c => ({ c, T: T[c.id], bobot: peta[c.id], manual: +c.bobotProdi > 0, mk: jm[c.id] }));
}

/** Porsi default CPL di dalam satu MK (jumlah 100): {cplId: persen}. Memakai m.porsiCpl bila mode top dan terisi lengkap berjumlah 100. */
export function porsiCplMk(S, m) {
  const ids = m.cpl || []; if (!ids.length) return {};
  const man = m.porsiCpl || {};
  if (modeCplOf(S, m) === 'top' && ids.every(id => +man[id] > 0) && Math.abs(ids.reduce((a, id) => a + +man[id], 0) - 100) < 0.5) { const o = {}; ids.forEach(id => { o[id] = +man[id]; }); return o; }
  const jb = cfgJam(S, m.prodi).dasarBk ? jamPerCpl(S, m) : null;   /* panduan jam BK: porsi dari jam terkoreksi BK pembentuk tiap CPL, bila datanya lengkap */
  const h = hamilton(ids.map(id => jb ? jb[id] : skorK(m, id)), 100, 1), o = {}; ids.forEach((id, i) => { o[id] = h[i]; }); return o;
}
/** Dasar porsi CPL pada MK ini: 'kunci' (diketik prodi), 'bk' (jam Bahan Kajian), atau 'irm' (level I/R/M). */
export function dasarPorsi(S, m) {
  const ids = m.cpl || [], man = m.porsiCpl || {};
  if (modeCplOf(S, m) === 'top' && ids.length && ids.every(id => +man[id] > 0) && Math.abs(ids.reduce((a, id) => a + +man[id], 0) - 100) < 0.5) return 'kunci';
  return cfgJam(S, m.prodi).dasarBk && jamPerCpl(S, m) ? 'bk' : 'irm';
}

/** Minggu efektif Wj tiap Sub-CPMK: pertemuan non-ujian yang memuat Sub-CPMK itu (satu pertemuan dibagi rata ke Sub-CPMK di dalamnya). */
export function mingguEfektif(r) {
  const W = {}; ((r && r.pertemuan) || []).filter(p => !p.ujian).forEach(p => { const ss = p.sub || []; ss.forEach(id => { W[id] = (W[id] || 0) + 1 / ss.length; }); });
  return W;
}

/** Bobot RPS satu MK menurut panduan. Hasil { sub, cpmk, cpl, Sj, Wj, mode, pesan }. Jumlah Sub-CPMK tepat 100 dan CPMK = jumlah Sub-CPMK-nya. */
export function bobotRps(S, m) {
  const cp = S.cpmk.filter(c => c.mk === m.id), subs = S.sub.filter(s => s.mk === m.id), r = (S.rps || []).find(x => x.mk === m.id), pesan = [];
  const hint = (+m.P || 0) > (+m.T || 0) ? 'P' : 'C', W = mingguEfektif(r), Sj = {}, Wj = {}, R = {}, mode = modeCplOf(S, m), ids = m.cpl || [];
  if (!subs.length || !cp.length) return { sub: {}, cpmk: {}, cpl: {}, Sj, Wj, mode, pesan: ['Belum ada CPMK atau Sub-CPMK.'] };
  subs.forEach(s => { Sj[s.id] = skorSub(s, hint); Wj[s.id] = Math.round((W[s.id] || 0) * 100) / 100; R[s.id] = Sj[s.id] * (W[s.id] || 0); });
  const Rc = {}; cp.forEach(c => { const ss = subs.filter(s => s.cpmk === c.id); Rc[c.id] = ss.reduce((a, s) => a + R[s.id], 0); if (ss.length && !Rc[c.id]) { pesan.push(`Sub-CPMK pada ${c.kode || c.id} belum muncul di pertemuan; dibagi rata.`); ss.forEach(s => { R[s.id] = 1; }); Rc[c.id] = ss.length; } });
  const Bc = {}; cp.forEach(c => { Bc[c.id] = 0; });
  const sumR = cp.reduce((a, c) => a + Rc[c.id], 0);
  if (mode === 'top' && ids.length) {
    const porsi = porsiCplMk(S, m);
    ids.forEach(p => {
      const mem = cp.filter(c => (c.cpl || []).includes(p) && subs.some(s => s.cpmk === c.id)), bagi = (c) => Rc[c.id] / Math.max(1, (c.cpl || []).filter(x => ids.includes(x)).length), tot = mem.reduce((a, c) => a + bagi(c), 0);
      if (!mem.length) { pesan.push(`CPL ${(S.cpl.find(x => x.id === p) || {}).kode || p} belum punya CPMK ber-Sub-CPMK; porsinya dialihkan ke CPMK lain.`); return; }
      mem.forEach(c => { Bc[c.id] += porsi[p] * bagi(c) / tot; });
    });
    cp.filter(c => !(c.cpl || []).some(x => ids.includes(x))).forEach(c => pesan.push(`${c.kode || c.id} terhubung ke CPL yang tidak dibebankan pada MK ini.`));
  } else cp.forEach(c => { Bc[c.id] = sumR ? 100 * Rc[c.id] / sumR : 0; });
  const mentah = [], urut = [];
  cp.forEach(c => { const ss = subs.filter(s => s.cpmk === c.id); ss.forEach(s => { urut.push(s.id); mentah.push(Rc[c.id] ? Bc[c.id] * R[s.id] / Rc[c.id] : 0); }); });
  const h = hamilton(mentah, 100, 1), sub = {}, cpmk = {}, cpl = {};
  urut.forEach((id, i) => { sub[id] = h[i]; });
  cp.forEach(c => { cpmk[c.id] = Math.round(subs.filter(s => s.cpmk === c.id).reduce((a, s) => a + (sub[s.id] || 0), 0) * 10) / 10; });
  cp.forEach(c => { const l = (c.cpl || []).filter(x => ids.includes(x)); l.forEach(p => { cpl[p] = Math.round(((cpl[p] || 0) + cpmk[c.id] / l.length) * 10) / 10; }); });
  return { sub, cpmk, cpl, Sj, Wj, mode, pesan };
}

const pertamaKata = (t) => String(t || '').split(/[;\n,]/)[0].trim().slice(0, 32);
/** Matriks komponen × Sub-CPMK. Bibit dari pertemuan RPS, lalu disesuaikan (IPF) agar jumlah baris = bobot Sub-CPMK dan jumlah kolom = bobot komponen.
    Hasil { komp: [nama], sub: [id], w: {idSub: {komp: bobot}}, kol: {komp: bobot}, galat }. galat = selisih margin terbesar (poin). */
export function matriksKomponen(S, mkId, bobotSub) {
  const r = (S.rps || []).find(x => x.mk === mkId); if (!r || !r.pertemuan) return null;
  const komp = [], kol = {}, bibit = {};
  r.pertemuan.filter(p => +p.bobot > 0).forEach(p => {
    const k = p.ujian || pertamaKata(p.asesmen) || `Penilaian P${p.m}`; if (!(k in kol)) { kol[k] = 0; komp.push(k); }
    kol[k] += +p.bobot; const ss = p.sub || []; ss.forEach(id => { (bibit[id] = bibit[id] || {})[k] = ((bibit[id] || {})[k] || 0) + (+p.bobot) / ss.length; });
  });
  const tk = komp.reduce((a, k) => a + kol[k], 0); if (!tk) return null;
  komp.forEach(k => { kol[k] = kol[k] / tk * 100; });
  const sub = Object.keys(bobotSub).filter(id => (+bobotSub[id] || 0) > 0 && bibit[id]);
  const w = {}; sub.forEach(id => { w[id] = { ...bibit[id] }; komp.forEach(k => { if (w[id][k] == null) w[id][k] = 0; }); });
  for (let it = 0; it < 400; it++) {
    sub.forEach(id => { const s = komp.reduce((a, k) => a + w[id][k], 0); if (s > 0) komp.forEach(k => { w[id][k] *= bobotSub[id] / s; }); });
    komp.forEach(k => { const s = sub.reduce((a, id) => a + w[id][k], 0); if (s > 0) sub.forEach(id => { w[id][k] *= kol[k] / s; }); });
  }
  let galat = 0;
  sub.forEach(id => { galat = Math.max(galat, Math.abs(komp.reduce((a, k) => a + w[id][k], 0) - bobotSub[id])); });
  komp.forEach(k => { galat = Math.max(galat, Math.abs(sub.reduce((a, id) => a + w[id][k], 0) - kol[k])); });
  return { komp, sub, w, kol, galat };
}

/** Nilai CPL lulusan (transkrip ketercapaian): Σ(N_CPL(MK) × K) ÷ ΣK pada MK pendukung, dari rekap capaian bermatra mk (rata, k). Hasil {cplId: nilai}. */
export function nilaiCplLulusan(S, pid, angkatan) {
  const o = {}, a = {}, mkCpl = {};
  /* beberapa kelas satu MK digabung dahulu (rata-rata tertimbang jumlah mahasiswa), baru ditimbang K satu kali per MK */
  byProdi(S.capaian || [], pid).filter(r => r.mk && r.rata != null && +r.n > 0 && (angkatan == null || String(r.angkatan) === String(angkatan))).forEach(r => {
    const m = (S.mk || []).find(x => x.id === r.mk), k = m && (m.cpl || []).includes(r.cpl) ? skorK(m, r.cpl) : +r.k; if (!(k > 0)) return;
    const g = mkCpl[r.mk + '|' + r.cpl + '|' + r.angkatan] || (mkCpl[r.mk + '|' + r.cpl + '|' + r.angkatan] = { cpl: r.cpl, k, s: 0, n: 0 }); g.s += +r.rata * +r.n; g.n += +r.n;
  });
  Object.values(mkCpl).forEach(g => { const x = a[g.cpl] || (a[g.cpl] = { s: 0, b: 0 }); x.s += (g.s / g.n) * g.k; x.b += g.k; });
  Object.keys(a).forEach(id => { o[id] = a[id].s / a[id].b; });
  return o;
}
