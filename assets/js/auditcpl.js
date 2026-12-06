/* KUREKAM · Audit otomatis dan peringatan pemetaan CPL.
   Fungsi murni: hanya membaca S dan tidak mengubah perhitungan bobot (Hamilton, Top-Down, Bottom-Up) di bobotcpl.js.
   Aturan memakai RANAH CPL (S, P, KU, KK), bukan nomor kode, karena nomor kode berurutan otomatis dan berbeda tiap prodi.
   Ambang adalah anjuran kebijakan prodi (param.auditCpl), bukan kutipan standar IABEE atau LAM Teknik.
   Tingkat: hijau (sesuai), kuning (perlu peninjauan), merah (galat validasi). */
import { byProdi, param, fmt } from './rules.js';
import { bobotAntarCpl, irmOf } from './bobotcpl.js';

export const NAMA_TINGKAT = { hijau: 'HIJAU · Sesuai standar OBE', kuning: 'KUNING · Perlu peninjauan', merah: 'MERAH · Error validasi' };
const kd = (c) => c.kode || c.id;
const khusus = (m) => /magang|tugas akhir/i.test(m.kel || '') || /^(tugas akhir|magang|praktik kerja lapangan|pkl)\b/i.test(m.nama || '');

/** MK praktikum: seluruhnya praktik (T = 0, P > 0), selain magang dan tugas akhir. */
export const praktikumMk = (m) => (+m.T || 0) === 0 && (+m.P || 0) > 0 && !khusus(m);
/** CPL komunikasi: ditandai prodi (c.komunikasi) atau, bila belum ditandai, ranah KU yang rumusannya memuat kata komunikasi. */
export const cplKomunikasi = (c) => c.komunikasi === true || (c.komunikasi == null && c.ranah === 'KU' && /komunikasi|berkomunikasi/i.test(c.teks || ''));

/** Apakah RPS suatu MK sudah memuat penilaian berbobot yang mengukur CPL ini? null = RPS belum ada atau belum punya penilaian berbobot. */
export function diukurRps(S, m, cplId) {
  const r = (S.rps || []).find(x => x.mk === m.id), ps = ((r && r.pertemuan) || []).filter(p => +p.bobot > 0);
  if (!ps.length) return null;
  const subs = new Set(); ps.forEach(p => (p.sub || []).forEach(id => subs.add(id)));
  return [...subs].some(id => { const s = (S.sub || []).find(x => x.id === id), c = s && (S.cpmk || []).find(x => x.id === s.cpmk); return !!c && (c.cpl || []).includes(cplId); });
}

/** Pasangan (MK praktikum, CPL) berlevel I pada semester minimal batas prodi: bahan peringatan aturan 4 dan perbaikan cepat. */
export function pasanganPraktikI(S, pid) {
  const Q = param(S, pid).auditCpl || {}, batas = +Q.praktikRSmt || 3, out = [];
  byProdi(S.mk, pid).filter(m => praktikumMk(m) && (+m.smt || 0) >= batas).forEach(m => (m.cpl || []).forEach(id => { if (irmOf(m, id) === 'I') out.push({ m, id }); }));
  return out;
}

/** Hasil { items, perMk, ringkas, status }. items: [{ aturan, tingkat, cpl?, pesan, perbaikan? }]. perMk: { idMk: [{ aturan, tingkat, pesan }] }. */
export function auditPeta(S, pid) {
  const Q = { ...(param(S, pid).auditCpl || {}) }, A = bobotAntarCpl(S, pid), mk = byProdi(S.mk, pid), cpl = byProdi(S.cpl, pid);
  const items = [], perMk = {};
  const add = (aturan, tingkat, pesan, x = {}) => items.push({ aturan, tingkat, pesan, ...x });
  const addMk = (id, aturan, tingkat, pesan) => { (perMk[id] = perMk[id] || []).push({ aturan, tingkat, pesan }); };
  const pecah = (v) => Array.isArray(v) ? v : [];
  const sebarRanah = pecah(Q.sebarRanah), intiRanah = pecah(Q.intiRanah), masteryRanah = pecah(Q.masteryRanah);

  /* Aturan 1: CPL Sikap dan CPL komunikasi terlalu tersebar */
  A.filter(x => sebarRanah.includes(x.c.ranah) || cplKomunikasi(x.c)).forEach(x => {
    if (!(x.mk > Q.sebarMaxMk || x.bobot > Q.sebarMaxBobot)) return;
    const mkc = mk.filter(m => (m.cpl || []).includes(x.c.id)), tahu = mkc.map(m => ({ m, ok: diukurRps(S, m, x.c.id) })).filter(t => t.ok !== null);
    const catatan = tahu.length ? ` Dari ${mkc.length} MK, ${tahu.filter(t => t.ok).length} sudah terukur langsung di RPS dan ${tahu.filter(t => !t.ok).length} belum.` : '';
    add(1, 'kuning', `Pemetaan ${kd(x.c)} terlalu tersebar (${x.mk} MK, bobot ${fmt(x.bobot, 2)}%). Melampaui batas anjuran prodi (maksimal ${Q.sebarMaxMk} MK atau ${Q.sebarMaxBobot}%). Petakan hanya pada MK yang memiliki rubrik penilaian langsung.${catatan}`, { cpl: x.c.id });
    tahu.filter(t => !t.ok).forEach(t => addMk(t.m.id, 1, 'kuning', `RPS belum memuat penilaian berbobot yang mengukur ${kd(x.c)}, padahal CPL ini terlalu tersebar. Pertimbangkan melepas pemetaannya.`));
  });

  /* Aturan 2: bobot CPL inti keahlian terlalu kecil */
  const inti = A.filter(x => intiRanah.includes(x.c.ranah));
  if (inti.length) {
    const jml = inti.reduce((a, x) => a + x.bobot, 0);
    if (jml < Q.intiMinTotal) add(2, 'kuning', `Proporsi CPL keahlian utama masih di bawah ${Q.intiMinTotal}% (saat ini ${fmt(jml, 2)}%). Perkuat level pemetaan ke R/M pada MK inti atau gunakan fitur Kunci Bobot.`);
    inti.filter(x => x.mk > 0 && x.bobot < Q.intiMinTiap).forEach(x => add(2, 'kuning', `Bobot ${kd(x.c)} hanya ${fmt(x.bobot, 2)}% (batas anjuran minimal ${Q.intiMinTiap}% untuk CPL keahlian utama). Perkuat level pemetaan ke R/M pada MK inti atau gunakan fitur Kunci Bobot.`, { cpl: x.c.id }));
  }

  /* Aturan 3: belum ada MK berlevel M */
  A.filter(x => masteryRanah.includes(x.c.ranah) && x.mk > 0).forEach(x => {
    if (!mk.some(m => (m.cpl || []).includes(x.c.id) && irmOf(m, x.c.id) === 'M')) add(3, 'kuning', `${kd(x.c)} belum memiliki mata kuliah berlevel M (Mastery) sebagai evaluasi capaian akhir.`, { cpl: x.c.id });
  });

  /* Aturan 4: praktikum semester lanjut masih berlevel I */
  const batas = +Q.praktikRSmt || 3, p4 = pasanganPraktikI(S, pid);
  p4.forEach(({ m, id }) => addMk(m.id, 4, 'kuning', `MK Praktikum di Semester >= ${batas} disarankan minimal berlevel R (Reinforce). Saat ini ${kd(cpl.find(c => c.id === id) || { id })} berlevel I.`));
  if (p4.length) add(4, 'kuning', `${new Set(p4.map(t => t.m.id)).size} MK praktikum semester ${batas} ke atas masih berlevel I pada ${p4.length} pemetaan CPL. Disarankan minimal berlevel R (Reinforce).`, { perbaikan: 'praktikR' });

  /* Aturan 5: kunci bobot tidak sah */
  const kunci = cpl.filter(c => +c.bobotProdi > 0), bebas = cpl.filter(c => !(+c.bobotProdi > 0)), jk = kunci.reduce((a, c) => a + +c.bobotProdi, 0);
  if (kunci.length && bebas.length && jk >= 100 - 1e-9) add(5, 'merah', `Bobot yang dikunci berjumlah ${fmt(jk, 2)}% sehingga ${bebas.length} CPL lain (${bebas.slice(0, 5).map(kd).join(', ')}${bebas.length > 5 ? ', dan lainnya' : ''}) mendapat 0%. Turunkan total kunci hingga di bawah 100% atau kunci semua CPL.`);
  else if (kunci.length && !bebas.length && Math.abs(jk - 100) > 0.005) add(5, 'merah', `Semua CPL dikunci tetapi jumlahnya ${fmt(jk, 2)}%. Jumlah bobot harus tepat 100%.`);

  /* Aturan 6: CPL belum dipetakan ke MK mana pun */
  A.filter(x => x.mk === 0).forEach(x => add(6, 'merah', `${kd(x.c)} belum dipetakan ke mata kuliah mana pun, sehingga tidak punya bobot.`, { cpl: x.c.id }));

  const n = (t) => items.filter(i => i.tingkat === t).length;
  const status = n('merah') ? 'merah' : n('kuning') ? 'kuning' : 'hijau';
  return { items, perMk, status, ringkas: { merah: n('merah'), kuning: n('kuning'), mkBermasalah: Object.keys(perMk).length } };
}

/** Simulasi perbaikan cepat: naikkan level I menjadi R pada praktikum semester batas ke atas. Hasil { docs, pasangan, sebelum, sesudah }; tidak menyimpan apa pun. */
export function simulasiPraktikR(S, pid) {
  const p = pasanganPraktikI(S, pid), per = new Map();
  p.forEach(({ m, id }) => { const d = per.get(m.id) || { ...m, irm: { ...(m.irm || {}) } }; d.irm[id] = 'R'; per.set(m.id, d); });
  const docs = [...per.values()], S2 = { ...S, mk: S.mk.map(m => per.get(m.id) || m) };
  return { docs, pasangan: p.length, sebelum: bobotAntarCpl(S, pid), sesudah: bobotAntarCpl(S2, pid) };
}
