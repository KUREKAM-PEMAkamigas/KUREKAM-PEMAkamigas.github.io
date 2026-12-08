/* KUREKAM · Audit otomatis dan peringatan pemetaan CPL.
   Fungsi murni: hanya membaca S dan tidak mengubah perhitungan bobot (Hamilton, Top-Down, Bottom-Up) di bobotcpl.js.
   Aturan memakai RANAH CPL (S, P, KU, KK), bukan nomor kode, karena nomor kode berurutan otomatis dan berbeda tiap prodi.
   Ambang adalah anjuran kebijakan prodi (param.auditCpl), bukan kutipan standar IABEE atau LAM Teknik.
   Tingkat: hijau (sesuai), kuning (perlu peninjauan, anjuran jam BK), merah (aturan wajib: harus diperbaiki, tidak dapat dilewati dengan penandaan apa pun).
   Satu-satunya cara berbeda: Admin atau Wakil Direktur I mengubah batas prodi di Data Induk (tercatat di log dan tampil di panel audit). */
import { byProdi, param, fmt, sksOf } from './rules.js';
import { bobotAntarCpl, irmOf } from './bobotcpl.js';
import { cekSksBk, cekRambuBk, bkGanda, jamOf } from './jambk.js';
import { cekVisiTujuan } from './visirambu.js';
import { cekSnd, SND_NAMA } from './sndikti.js';

export const NAMA_TINGKAT = { hijau: 'HIJAU · Sesuai standar OBE', kuning: 'KUNING · Perlu peninjauan', merah: 'MERAH · Wajib diperbaiki' };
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

/** Volume bahan kajian = jumlah SKS mata kuliah yang memuatnya (MK yang memuat beberapa BK dibagi rata). BK dan BoK adalah bahan baku (SKS dan pekan), tidak menerima persentase bobot. */
export function volumeBk(S, pid) {
  const mk = byProdi(S.mk, pid), bk = byProdi(S.bk || [], pid), ada = new Set(bk.map(b => b.id));
  return bk.map(b => {
    const pem = mk.filter(m => (m.bk || []).includes(b.id));
    return { b, mk: pem.length, sks: pem.reduce((a, m) => a + sksOf(m) / Math.max(1, (m.bk || []).filter(id => ada.has(id)).length), 0) };
  });
}
/** Dukungan bahan kajian per CPL: SKS BK yang membentuk CPL (dibagi rata ke CPL yang dibentuk BK itu), dan porsinya terhadap seluruh CPL. Hasil { cplId: { sks, porsi } }. */
export function dukunganBkCpl(S, pid) {
  const o = {}; byProdi(S.cpl, pid).forEach(c => { o[c.id] = { sks: 0, porsi: 0 }; });
  volumeBk(S, pid).forEach(v => { const ids = (v.b.cpl || []).filter(id => id in o); ids.forEach(id => { o[id].sks += v.sks / ids.length; }); });
  const tot = Object.values(o).reduce((a, x) => a + x.sks, 0);
  Object.values(o).forEach(x => { x.porsi = tot ? x.sks / tot * 100 : 0; });
  return o;
}

/** Hasil { items, ditinjau, perMk, ringkas, status }.
    items: temuan AKTIF [{ id, aturan, tingkat, judul, apa, kenapa, tindak, pesan, tuju, cpl?, perbaikan?, sidik }].
    ditinjau: selalu kosong (penandaan "sudah ditinjau" dihapus; aturan wajib ditaati). perMk: { idMk: [{ aturan, tingkat, ringkas, pesan, itemId }] }.
    tuju: sasaran tombol Tinjau { cpl: [id], mk: [id], kunci: bool, level: ['idMk|idCpl'] }.
    target: kalimat sasaran angka. sasaranCpl: { idCpl: teks }. sasaranMk: { idMk: [{ teks, aksi?: { cpl, level } }] } = apa yang perlu diubah pada baris itu. */
export function auditPeta(S, pid) {
  const Q = { ...(param(S, pid).auditCpl || {}) }, A = bobotAntarCpl(S, pid), mk = byProdi(S.mk, pid), cpl = byProdi(S.cpl, pid);
  const semua = [], perMkSemua = [];
  const add = (id, aturan, tingkat, judul, apa, kenapa, tindak, x = {}) => semua.push({ id, aturan, tingkat, judul, apa, kenapa, tindak, pesan: `${judul}. ${apa}`, tuju: {}, sidik: '', ...x });
  const addMk = (itemId, mkId, aturan, tingkat, ringkas, pesan) => perMkSemua.push({ itemId, mkId, aturan, tingkat, ringkas, pesan });
  const pecah = (v) => Array.isArray(v) ? v : [];
  const NEXT = { I: 'R', R: 'M' }, PREV = { M: 'R', R: 'I' }, KV = { I: 1, R: 2, M: 3 };
  const bawaCpl = (cid) => mk.filter(m => (m.cpl || []).includes(cid));
  /* calon MK yang levelnya dinaikkan (urut: tambahan K terbesar, lalu semester lebih tinggi) */
  const calonNaik = (cid, n = 3, urut = 'gain') => bawaCpl(cid).filter(m => irmOf(m, cid) !== 'M').map(m => { const lv = irmOf(m, cid), nx = NEXT[lv]; return { m, cid, lv, nx, gain: sksOf(m) * (KV[nx] - KV[lv]) }; })
    .sort((a, b) => urut === 'smt' ? (b.m.smt - a.m.smt || b.gain - a.gain) : (b.gain - a.gain || b.m.smt - a.m.smt)).slice(0, n);
  const calonTurun = (cid, n = 3) => bawaCpl(cid).filter(m => irmOf(m, cid) !== 'I').map(m => { const lv = irmOf(m, cid), pv = PREV[lv]; return { m, cid, lv, nx: pv, gain: sksOf(m) * (KV[lv] - KV[pv]) }; }).sort((a, b) => b.gain - a.gain || a.m.smt - b.m.smt).slice(0, n);
  const susunSasaran = (x, calon, jenis) => {
    const sm = { ...(x.sasaranMk || {}) }, lv = [...((x.tuju || {}).level || [])];
    calon.forEach(c => { (sm[c.m.id] = sm[c.m.id] || []).push({ teks: `${jenis === 'turun' ? 'Calon diturunkan' : 'Calon dinaikkan'}: ${kd(S.cpl.find(q => q.id === c.cid) || { id: c.cid })} level ${c.lv} menjadi ${c.nx} (${jenis === 'turun' ? 'mengurangi' : 'menambah'} ${c.gain} poin K).`, aksi: { cpl: c.cid, level: c.nx } }); lv.push(`${c.m.id}|${c.cid}`); });
    return { ...x, sasaranMk: sm, tuju: { ...(x.tuju || {}), level: lv } };
  };
  const sebarRanah = pecah(Q.sebarRanah), intiRanah = pecah(Q.intiRanah), masteryRanah = pecah(Q.masteryRanah);

  /* Aturan 1: CPL Sikap dan CPL komunikasi dipakai di terlalu banyak MK */
  A.filter(x => sebarRanah.includes(x.c.ranah) || cplKomunikasi(x.c)).forEach(x => {
    if (!(x.mk > Q.sebarMaxMk || x.bobot > Q.sebarMaxBobot)) return;
    const mkc = mk.filter(m => (m.cpl || []).includes(x.c.id)), tahu = mkc.map(m => ({ m, ok: diukurRps(S, m, x.c.id) })).filter(t => t.ok !== null);
    const catatan = tahu.length ? ` Dari ${mkc.length} MK, ${tahu.filter(t => t.ok).length} sudah punya penilaian yang mengukurnya di RPS dan ${tahu.filter(t => !t.ok).length} belum.` : '';
    const id = `a1-${x.c.id}`;
    add(id, 1, 'merah', `${kd(x.c)} dipakai di terlalu banyak mata kuliah (WARN-CPL-01)`,
      `Dipetakan ke ${x.mk} MK dengan bobot ${fmt(x.bobot, 2)}% (batas prodi: ${Q.sebarMaxMk} MK atau ${Q.sebarMaxBobot}%).${catatan}`,
      'CPL yang tersebar di banyak MK sulit dibuktikan ketercapaiannya, karena tiap MK hanya menyumbang sedikit. Asesor biasanya meminta penilaian yang benar-benar mengukur CPL itu.',
      'Pilih MK yang memang menilai CPL ini secara langsung, lalu lepas pemetaan di MK lain (menu Mata Kuliah dan SKS, kolom CPL).',
      { cpl: x.c.id, sidik: String(x.mk), tuju: { cpl: [x.c.id], mk: mkc.map(m => m.id) },
        target: `Kurangi pemetaan ${kd(x.c)} sampai paling banyak ${Q.sebarMaxMk} MK (lepas sedikitnya ${Math.max(0, x.mk - Q.sebarMaxMk)} MK) dan bobot di bawah ${Q.sebarMaxBobot}%.`,
        sasaranCpl: { [x.c.id]: `Sekarang ${x.mk} MK dan bobot ${fmt(x.bobot, 2)}%. Batas: ${Q.sebarMaxMk} MK atau ${Q.sebarMaxBobot}%.` },
        sasaranMk: Object.fromEntries(mkc.map(m => { const ok = diukurRps(S, m, x.c.id); return [m.id, [{ teks: ok === false ? 'Calon dilepas: RPS belum memuat penilaian yang mengukur CPL ini.' : ok ? 'Sebaiknya dipertahankan: RPS sudah menilai CPL ini.' : 'Periksa dulu: RPS belum ada, belum diketahui apakah CPL ini dinilai.' }]]; })) });
    tahu.filter(t => !t.ok).forEach(t => addMk(id, t.m.id, 1, 'merah', `Belum ada penilaian di RPS yang mengukur ${kd(x.c)}; pertimbangkan melepas pemetaannya.`, `RPS belum memuat penilaian berbobot yang mengukur ${kd(x.c)}, padahal CPL ini dipakai di terlalu banyak MK.`));
  });

  /* Aturan 2: bobot CPL inti keahlian terlalu kecil */
  const inti = A.filter(x => intiRanah.includes(x.c.ranah));
  if (inti.length) {
    const jml = inti.reduce((a, x) => a + x.bobot, 0), ids = inti.map(x => x.c.id);
    if (jml < Q.intiMinTotal) add('a2-total', 2, 'merah', 'Bobot CPL keahlian utama masih kecil (WARN-CPL-02)',
      `Total bobot CPL keahlian khusus baru ${fmt(jml, 2)}%; batas prodi minimal ${Q.intiMinTotal}%.`,
      'Lulusan vokasi seharusnya terutama dinilai dari keahlian utamanya. Bobot kecil berarti kurikulum didominasi CPL lain.',
      'Naikkan level pemetaan (I ke R, atau R ke M) pada MK inti keahlian, atau kunci bobot CPL keahlian di kolom Kunci bobot.',
      (() => { const c = ids.flatMap(id => calonNaik(id, 3)).sort((a, b) => b.gain - a.gain || b.m.smt - a.m.smt).slice(0, 5);
        return susunSasaran({ tuju: { cpl: ids, mk: [...new Set(ids.flatMap(id => bawaCpl(id).map(m => m.id)))] }, target: `Naikkan total bobot CPL keahlian utama dari ${fmt(jml, 2)}% ke minimal ${Q.intiMinTotal}% (kurang ${fmt(Q.intiMinTotal - jml, 2)} poin).`,
          sasaranCpl: Object.fromEntries(inti.map(x => [x.c.id, `Bobot ${fmt(x.bobot, 2)}%. Bagian dari total keahlian utama ${fmt(jml, 2)}% (perlu minimal ${Q.intiMinTotal}%).`])) }, c, 'naik'); })());
    inti.filter(x => x.mk > 0 && x.bobot < Q.intiMinTiap).forEach(x => add(`a2-${x.c.id}`, 2, 'merah', `Bobot ${kd(x.c)} hanya ${fmt(x.bobot, 2)}%`,
      `Batas prodi minimal ${Q.intiMinTiap}% untuk setiap CPL keahlian utama.`,
      'CPL dengan bobot sangat kecil nyaris tidak berpengaruh pada nilai lulusan.',
      'Naikkan level pemetaan pada MK yang menilai CPL ini, atau kunci bobotnya di kolom Kunci bobot.',
      susunSasaran({ cpl: x.c.id, tuju: { cpl: [x.c.id], mk: bawaCpl(x.c.id).map(m => m.id) }, target: `Naikkan bobot ${kd(x.c)} dari ${fmt(x.bobot, 2)}% ke minimal ${Q.intiMinTiap}% (kurang ${fmt(Q.intiMinTiap - x.bobot, 2)} poin).`,
        sasaranCpl: { [x.c.id]: `Bobot ${fmt(x.bobot, 2)}%, perlu minimal ${Q.intiMinTiap}% (kurang ${fmt(Q.intiMinTiap - x.bobot, 2)} poin).` } }, calonNaik(x.c.id, 3), 'naik')));
  }

  /* Aturan 3: belum ada MK berlevel M */
  A.filter(x => masteryRanah.includes(x.c.ranah) && x.mk > 0).forEach(x => {
    if (mk.some(m => (m.cpl || []).includes(x.c.id) && irmOf(m, x.c.id) === 'M')) return;
    add(`a3-${x.c.id}`, 3, 'merah', `${kd(x.c)} belum punya mata kuliah berlevel Penguasaan (M)`,
      'Belum ada MK yang menjadi titik evaluasi capaian akhir CPL ini.',
      'Level M menandai MK tempat mahasiswa diuji sampai menguasai CPL. Tanpa itu, capaian akhir CPL sulit dibuktikan.',
      'Pilih MK semester atas (umumnya semester 6 ke atas) yang menilai CPL ini, lalu ubah levelnya menjadi M di daftar MK di bawah.',
      susunSasaran({ cpl: x.c.id, tuju: { cpl: [x.c.id], mk: bawaCpl(x.c.id).map(m => m.id) }, target: `Jadikan sedikitnya satu MK berlevel M untuk ${kd(x.c)}.`,
        sasaranCpl: { [x.c.id]: `Dimuat ${x.mk} MK, belum ada yang berlevel M.` } }, calonNaik(x.c.id, 2, 'smt'), 'naik'));
  });

  /* Aturan 4: praktikum semester lanjut masih berlevel I */
  const batas = +Q.praktikRSmt || 3, p4 = pasanganPraktikI(S, pid);
  if (p4.length) {
    const nm = new Set(p4.map(t => t.m.id));
    add('a4', 4, 'merah', `Praktikum semester ${batas} ke atas masih berlevel Pengenalan (I) (WARN-MK-01)`,
      `${nm.size} MK praktikum pada ${p4.length} pemetaan CPL masih berlevel I; harus minimal Penguatan (R).`,
      'Praktikum adalah tempat latihan langsung. Pada semester lanjut levelnya seharusnya sudah Penguatan (R) atau lebih.',
      'Tekan "Terapkan Level Praktikum R" (ada pratinjaunya), atau ubah level satu per satu pada daftar MK di bawah.',
      { perbaikan: 'praktikR', sidik: String(p4.length), tuju: { mk: [...nm], level: p4.map(t => `${t.m.id}|${t.id}`) }, target: `Naikkan ${p4.length} pemetaan praktikum dari level I ke R (satu tombol, atau satu per satu).`,
        sasaranMk: Object.fromEntries([...nm].map(id => [id, p4.filter(t => t.m.id === id).map(t => ({ teks: `Naikkan ${kd(cpl.find(c => c.id === t.id) || { id: t.id })} dari I ke R.`, aksi: { cpl: t.id, level: 'R' } }))])) });
    p4.forEach(({ m, id }) => addMk('a4', m.id, 4, 'merah', `Praktikum semester ${m.smt}: ${kd(cpl.find(c => c.id === id) || { id })} masih level I, disarankan R.`, `MK Praktikum di Semester >= ${batas} disarankan minimal berlevel R (Reinforce).`));
  }

  /* Aturan 5: kunci bobot tidak sah (merah) */
  const kunci = cpl.filter(c => +c.bobotProdi > 0), bebas = cpl.filter(c => !(+c.bobotProdi > 0)), jk = kunci.reduce((a, c) => a + +c.bobotProdi, 0);
  const sasaranKunci = { cpl: kunci.map(c => c.id), kunci: true };
  if (kunci.length && bebas.length && jk >= 100 - 1e-9) add('a5', 5, 'merah', 'Kunci bobot tidak sah: CPL lain mendapat 0%',
    `Bobot yang dikunci berjumlah ${fmt(jk, 2)}%, sehingga ${bebas.length} CPL lain (${bebas.slice(0, 5).map(kd).join(', ')}${bebas.length > 5 ? ', dan lainnya' : ''}) mendapat 0%.`,
    'CPL dengan bobot 0% tidak ikut dihitung, sehingga nilai CPL lulusan menjadi salah.',
    'Turunkan angka kunci hingga jumlahnya di bawah 100%, atau kunci semua CPL sampai tepat 100%.', { tuju: sasaranKunci, target: `Turunkan jumlah kunci dari ${fmt(jk, 2)}% ke di bawah 100%.`, sasaranCpl: Object.fromEntries(kunci.map(c => [c.id, `Dikunci ${fmt(+c.bobotProdi, 2)}%.`])) });
  else if (kunci.length && !bebas.length && Math.abs(jk - 100) > 0.005) add('a5', 5, 'merah', 'Kunci bobot tidak sah: jumlahnya bukan 100%',
    `Semua CPL dikunci tetapi jumlahnya ${fmt(jk, 2)}%.`, 'Jumlah bobot CPL satu prodi harus tepat 100%.', 'Ubah angka kunci sampai jumlahnya tepat 100%, atau kosongkan sebagian agar dihitung otomatis.', { tuju: sasaranKunci, target: `Ubah jumlah kunci dari ${fmt(jk, 2)}% menjadi tepat 100%.`, sasaranCpl: Object.fromEntries(kunci.map(c => [c.id, `Dikunci ${fmt(+c.bobotProdi, 2)}%.`])) });

  /* Aturan 6: CPL belum dipetakan ke MK mana pun (merah) */
  A.filter(x => x.mk === 0).forEach(x => add(`a6-${x.c.id}`, 6, 'merah', `${kd(x.c)} belum dipetakan ke mata kuliah`,
    'CPL ini belum dimuat oleh mata kuliah mana pun, sehingga bobotnya 0%.', 'CPL tanpa mata kuliah tidak pernah dinilai.', 'Tambahkan CPL ini pada MK yang menilainya (menu Mata Kuliah dan SKS, kolom CPL).',
    (() => { const bkc = new Set((S.bk || []).filter(b => (b.cpl || []).includes(x.c.id)).map(b => b.id)), calon = mk.filter(m => (m.bk || []).some(id => bkc.has(id)));
      return { cpl: x.c.id, tuju: { cpl: [x.c.id], mk: calon.map(m => m.id) }, target: `Tambahkan ${kd(x.c)} pada sedikitnya satu mata kuliah.`, sasaranCpl: { [x.c.id]: 'Belum dimuat MK mana pun (bobot 0%).' },
        sasaranMk: Object.fromEntries(calon.map(m => [m.id, [{ teks: `Calon: MK ini memuat bahan kajian pembentuk ${kd(x.c)}. Buka Mata Kuliah dan SKS, lalu centang ${kd(x.c)}.` }]])) }; })()));

  /* Aturan 7: bobot CPL tidak sebanding dengan dukungan bahan kajiannya (BK = bahan baku, CPL = wadah ukur) */
  const dk = dukunganBkCpl(S, pid), totBk = Object.values(dk).reduce((a, x) => a + x.sks, 0), selBk = +Q.bkSelisih || 10;
  if (totBk > 0) A.filter(x => x.mk > 0).forEach(x => {
    const d = dk[x.c.id]; if (!d) return; const sel = x.bobot - d.porsi;
    if (Math.abs(sel) <= selBk) return;
    add(`a7-${x.c.id}`, 7, 'merah', `Bobot ${kd(x.c)} tidak sebanding dengan bahan kajiannya`,
      `Bobot CPL ${fmt(x.bobot, 2)}%, sedangkan dukungan bahan kajian ${fmt(d.porsi, 1)}% dari seluruh bahan kajian (${fmt(d.sks, 1)} SKS). Selisih ${fmt(Math.abs(sel), 1)} poin; batas prodi ${selBk} poin.`,
      'Bahan kajian adalah bahan baku pembentuk SKS dan pekan, sedangkan CPL adalah wadah ukur yang menerima bobot. Selisih besar berarti pemetaan CPL, bahan kajian, dan mata kuliah atau level I/R/M belum konsisten.',
      sel > 0 ? 'Periksa apakah CPL ini sudah dibentuk cukup bahan kajian (menu Bahan Kajian), atau turunkan level pemetaannya pada MK yang kurang mendukung.' : 'Periksa apakah bahan kajian pembentuk CPL ini sudah dimuat mata kuliah dengan level R atau M yang cukup.',
      susunSasaran({ cpl: x.c.id, sidik: '', tuju: { cpl: [x.c.id], mk: bawaCpl(x.c.id).map(m => m.id) }, tautan: { teks: 'Buka Bahan Kajian', hash: '#bk' },
        target: sel > 0 ? `Turunkan bobot ${kd(x.c)} (sekarang ${fmt(x.bobot, 2)}%) mendekati dukungan bahan kajian ${fmt(d.porsi, 1)}%, atau tambah bahan kajian pembentuknya.` : `Naikkan bobot ${kd(x.c)} (sekarang ${fmt(x.bobot, 2)}%) mendekati dukungan bahan kajian ${fmt(d.porsi, 1)}%, atau kurangi bahan kajian pembentuknya.`,
        sasaranCpl: { [x.c.id]: `Bobot ${fmt(x.bobot, 2)}% dibanding dukungan bahan kajian ${fmt(d.porsi, 1)}% (selisih ${fmt(Math.abs(sel), 1)} poin, batas ${selBk}).` } }, sel > 0 ? calonTurun(x.c.id, 3) : calonNaik(x.c.id, 3), sel > 0 ? 'turun' : 'naik'));
  });

  /* Aturan 8 sampai 10: SKS dan bahan kajian (panduan jam BK). Anjuran kuning; SKS tidak diubah otomatis. */
  const sb = cekSksBk(S, pid), nm = (m) => `${m.nama}${m.smt ? ` (S${m.smt})` : ''}`, daftar = (a, f = (x) => x) => a.slice(0, 4).map(f).join('; ') + (a.length > 4 ? `; dan ${a.length - 4} lainnya` : '');
  const hashMk = { teks: 'Buka Mata Kuliah dan SKS', hash: '#mk' }, hashBk = { teks: 'Buka Bahan Kajian', hash: '#bk' };
  if (sb.sks01.length) {
    add('a8', 8, 'kuning', 'Ada mata kuliah tanpa bahan kajian (WARN-SKS-01)', `${sb.sks01.length} MK belum memuat satu bahan kajian pun: ${daftar(sb.sks01, nm)}.`,
      'SKS sebuah mata kuliah seharusnya berasal dari beban belajar bahan kajiannya. Tanpa bahan kajian, SKS-nya belum punya dasar.',
      'Buka tiap MK tersebut (menu Mata Kuliah dan SKS) lalu centang bahan kajian yang diajarkan di dalamnya.', { sidik: sb.sks01.map(m => m.id).join(','), tuju: { mk: sb.sks01.map(m => m.id) }, tautan: hashMk });
    sb.sks01.forEach(m => addMk('a8', m.id, 8, 'kuning', 'Belum memuat bahan kajian; SKS belum punya dasar.', 'Mata kuliah ini belum memuat bahan kajian.'));
  }
  if (sb.sks02.length) {
    const ps = (x) => `SKS MK (${sksOf(x.m)} SKS) tidak sebanding dengan beban jam Bahan Kajian (${fmt(Math.round(x.beban.total * 100) / 100, x.beban.total % 1 ? 1 : 0)} jam ≈ ${x.beban.sks} SKS)`;
    add('a9', 9, 'kuning', 'SKS tidak sebanding dengan beban jam bahan kajian (WARN-SKS-02)', `${sb.sks02.length} MK berselisih ${sb.cfg.selisih} SKS atau lebih dari kebutuhan: ${daftar(sb.sks02, x => `${nm(x.m)} ${sksOf(x.m)} SKS, kebutuhan ${x.beban.sks}`)}.`,
      '1 SKS setara 45 jam belajar per semester. Selisih besar berarti SKS terlalu longgar atau terlalu sesak untuk bahan kajiannya.',
      'Buka MK itu: tekan "Gunakan SKS Rekomendasi", atau sesuaikan jam bahan kajian dan level I/R/M-nya bila taksirannya keliru. Bila SKS memang kebijakan prodi, jelaskan di rapat prodi.', { sidik: sb.sks02.map(x => `${x.m.id}:${sksOf(x.m)}:${x.beban.sks}`).join(','), tuju: { mk: sb.sks02.map(x => x.m.id) }, tautan: hashMk });
    sb.sks02.forEach(x => addMk('a9', x.m.id, 9, 'kuning', `${ps(x)}.`, 'SKS tidak sebanding dengan beban jam bahan kajian.'));
  }
  if (sb.bk03.length) add('a10', 10, 'kuning', 'Ada CPL tanpa cakupan bahan kajian (WARN-BK-03)', `${sb.bk03.length} CPL belum dibentuk satu bahan kajian pun: ${daftar(sb.bk03, kd)}.`,
    'CPL adalah wadah ukur; bahan kajian adalah bahan bakunya. CPL tanpa bahan kajian tidak punya materi yang dapat diajarkan dan dinilai.',
    'Buka menu Bahan Kajian, pilih bahan kajian yang membentuk CPL itu, lalu centang CPL tersebut pada kolom "CPL yang dibentuk".', { sidik: sb.bk03.map(c => c.id).join(','), tuju: { cpl: sb.bk03.map(c => c.id) }, tautan: hashBk });

  /* Aturan 11: rambu level dan kedalaman bahan kajian menurut semester (isian baru dikunci di formulir; temuan ini untuk data lama). */
  const rb = cekRambuBk(S, pid);
  if (rb.level.length || rb.dalam.length || rb.jam.length) {
    const bagian = [];
    if (rb.level.length) bagian.push(`${rb.level.length} pemetaan level di luar rambu: ${daftar(rb.level, x => `${x.b.kode} di ${x.m.nama} (S${x.m.smt}) level ${x.lv}, yang boleh ${x.boleh.join('/')}`)}`);
    if (rb.dalam.length) bagian.push(`${rb.dalam.length} bahan kajian terlalu dalam untuk semesternya: ${daftar(rb.dalam, x => `${x.b.kode} (${x.b.kedalaman}) di ${x.m.nama} S${x.m.smt}, paling awal S${x.min}`)}`);
    if (rb.jam.length) bagian.push(`${rb.jam.length} bahan kajian berjam di luar batas: ${daftar(rb.jam, x => `${x.kode} ${fmt(jamOf(x), 1)} jam`)}`);
    const mkIds = [...new Set([...rb.level.map(x => x.m.id), ...rb.dalam.map(x => x.m.id)])];
    add('a11', 11, 'kuning', 'Level atau jam bahan kajian di luar rambu semester', bagian.join('. ') + '.',
      'Level I/R/M mengikuti tingkat semester, dan bahan kajian yang dalam tidak diajarkan di semester awal. Jam dikunci kelipatan tertentu dan tidak melebihi batas agar taksiran tidak asal.',
      'Buka MK terkait lalu sesuaikan level atau pindahkan bahan kajian ke semester yang tepat; untuk jam, buka menu Bahan Kajian dan pilih jam yang sah.', { sidik: bagian.join('|'), tuju: { mk: mkIds }, tautan: rb.jam.length && !mkIds.length ? hashBk : hashMk });
    rb.level.forEach(x => addMk('a11', x.m.id, 11, 'kuning', `Level ${x.lv} untuk ${x.b.kode} di luar rambu semester ${x.m.smt}.`, 'Level bahan kajian di luar rambu semester.'));
    rb.dalam.forEach(x => addMk('a11', x.m.id, 11, 'kuning', `${x.b.kode} (${x.b.kedalaman}) terlalu dalam untuk semester ${x.m.smt}.`, 'Bahan kajian terlalu dalam untuk semester ini.'));
  }

  /* Aturan 16: bahan kajian di beberapa MK dengan bagian manual yang jumlahnya tidak 100% (bawaan dibagi sebanding SKS, jadi hanya terjadi bila ada kunci manual). */
  const bg = bkGanda(S, pid).filter(x => x.tidakPas);
  if (bg.length) {
    add('a16', 16, 'kuning', 'Bagian jam bahan kajian di beberapa MK tidak berjumlah 100% (WARN-BK-04)', `${bg.length} bahan kajian: ${daftar(bg, x => `${x.b.kode} berjumlah ${fmt(x.jumlah * 100, 0)}% (${x.mk.map(r => `${r.m.nama} ${fmt(r.bagian * 100, 0)}%`).join(', ')})`)}.`,
      'Jam satu bahan kajian yang dimuat di beberapa mata kuliah harus terbagi habis, tidak kurang dan tidak lebih, supaya jam tidak hilang atau terhitung dua kali.',
      'Buka MK yang memuat bahan kajian itu, lalu kosongkan kolom Kunci bagian (biarkan otomatis sebanding SKS) atau sesuaikan persennya sampai berjumlah 100%.', { sidik: bg.map(x => x.b.id + x.jumlah.toFixed(2)).join('|'), tuju: { mk: [...new Set(bg.flatMap(x => x.mk.map(r => r.m.id)))] }, tautan: hashMk });
    bg.forEach(x => x.mk.forEach(r => addMk('a16', r.m.id, 16, 'kuning', `${x.b.kode}: bagian ${fmt(r.bagian * 100, 0)}%, total di semua MK ${fmt(x.jumlah * 100, 0)}%.`, 'Bagian jam bahan kajian tidak berjumlah 100%.')));
  }

  /* Aturan 17: keselarasan visi, tujuan, dan profil lulusan prodi dengan nama prodi dan visi misi institusi (anjuran kuning). */
  const vt = cekVisiTujuan(S, pid);
  if (vt.length) add('a17', 17, 'kuning', 'Visi, tujuan, dan profil lulusan belum selaras (WARN-VIS-01)', `${vt.length} temuan: ${daftar(vt, x => x.judul)}.`,
    'Rantai visi dan misi institusi, visi keilmuan prodi, tujuan, profil lulusan, lalu CPL harus nyambung. Visi umum tanpa angka, tujuan memuat target terukur.',
    'Buka menu Visi dan Profil Lulusan, lihat kartu Rambu visi dan tujuan, lalu perbaiki satu per satu.', { sidik: vt.map(x => x.kode + x.judul).join('|'), tautan: { teks: 'Buka Visi dan Profil Lulusan', hash: '#visi' } });

  /* Aturan 12 dan 13: keselarasan CPL dengan master unsur SN Dikti (anjuran kuning; tidak mengunci gerbang). */
  const sn = cekSnd(S, pid), hashCpl = { teks: 'Buka CPL', hash: '#cpl' };
  if (sn.kosongPK.length) add('a14', 14, 'kuning', 'Unsur Pengetahuan dan Keterampilan Khusus prodi belum dirumuskan (WARN-SND-02)', `Prodi ini belum punya rumusan unsur ${sn.kosongPK.map(r => SND_NAMA[r]).join(' dan ')}. CPL hanya dapat mengacu kode tanpa bunyi, sehingga keselarasan dengan SN Dikti belum dapat diperiksa.`,
    'Unsur Pengetahuan dan Keterampilan Khusus adalah penjabaran kedalaman jenjang untuk bidang prodi. Tanpa rumusannya, kode yang dipilih CPL tidak punya makna yang bisa diaudit.',
    'Buka menu CPL, kartu Master unsur SN Dikti: unduh Templat unsur P dan KK, isi bunyinya sesuai aturan awalan, lalu unggah. Bisa juga memakai tombol Tambah unsur.', { sidik: sn.kosongPK.join(','), tuju: {}, tautan: hashCpl });
  if (sn.salinan.length) add('a15', 15, 'kuning', 'Bunyi unsur SN Dikti masih sama persis dengan prodi lain atau contoh ilustrasi (WARN-SND-03)', `${sn.salinan.length} unsur masih draf salinan: ${daftar(sn.salinan, x => `${x.kode} (dari ${x.dari})`)}.`,
    'Unsur Pengetahuan dan Keterampilan Khusus harus menggambarkan bidang prodi ini. Bunyi yang sama persis dengan prodi lain atau dengan contoh ilustrasi berarti belum disesuaikan.',
    'Ketuk tiap unsur di kartu Master unsur SN Dikti (menu CPL) lalu ubah bunyinya sesuai bidang prodi, atau unduh templat, sesuaikan, dan unggah.', { sidik: sn.salinan.map(x => x.kode).join(','), tuju: {}, tautan: hashCpl });
  if (sn.belum.length) {
    const kel = {}; sn.belum.forEach(x => { (kel[x.ranah] = kel[x.ranah] || []).push(x.kode); });
    const rinci = Object.keys(kel).map(r => `${SND_NAMA[r]}: ${kel[r].join(', ')}`).join('; ');
    add('a12', 12, 'kuning', 'Ada unsur SN Dikti yang belum terwakili CPL mana pun (WARN-SND-01)', `${sn.belum.length} dari ${sn.jumlah} unsur belum dikaitkan oleh satu CPL pun. ${rinci}.`,
      'Unsur SN Dikti adalah acuan nasional lulusan. Unsur yang tidak dikaitkan CPL manapun berarti ada kompetensi acuan yang tidak punya wadah ukur di kurikulum prodi.',
      'Buka menu CPL, ubah CPL yang paling relevan dan centang unsur itu (cukup 1 sampai 2 unsur per CPL, kecuali Sikap dan Keterampilan Umum), atau tambah CPL baru bila memang belum ada yang mewakili.',
      { sidik: sn.belum.map(x => x.kode).join(','), tuju: {}, tautan: hashCpl });
  }
  if (sn.lebih.length || sn.luar.length) {
    const b = [];
    if (sn.lebih.length) b.push(`${sn.lebih.length} CPL mengaitkan lebih dari ${sn.cfg.maksUnsur} unsur: ${daftar(sn.lebih, x => `${kd(x.c)} (${x.n} unsur: ${x.kodes.join(', ')})`)}`);
    if (sn.luar.length) b.push(`${sn.luar.length} kode unsur tidak ada di master: ${daftar(sn.luar, x => `${kd(x.c)} ${x.k}`)}`);
    add('a13', 13, 'kuning', 'Pengaitan unsur SN Dikti terlalu lebar atau memakai kode di luar master', b.join('. ') + '.',
      'CPL yang dikaitkan ke terlalu banyak unsur sulit ditelusuri dan diaudit, dan kode di luar master tidak punya bunyi acuan.',
      'Pilih 1 sampai 2 unsur yang paling relevan untuk tiap CPL (Sikap dan Keterampilan Umum boleh lebih banyak). Kode di luar master: pilih kode yang ada, atau tambahkan lewat kartu Master unsur SN Dikti bila memang perlu.',
      { sidik: b.join('|'), tuju: { cpl: [...sn.lebih.map(x => x.c.id), ...sn.luar.map(x => x.c.id)] }, tautan: hashCpl });
  }

  const items = semua, ditinjau = [];
  const perMk = {}; perMkSemua.filter(x => items.some(i => i.id === x.itemId)).forEach(x => { (perMk[x.mkId] = perMk[x.mkId] || []).push(x); });
  const n = (t) => items.filter(i => i.tingkat === t).length;
  const status = n('merah') ? 'merah' : n('kuning') ? 'kuning' : 'hijau';
  return { items, ditinjau, perMk, status, ringkas: { merah: n('merah'), kuning: n('kuning'), ditinjau: ditinjau.length, mkBermasalah: Object.keys(perMk).length } };
}

/** Simulasi perbaikan cepat: naikkan level I menjadi R pada praktikum semester batas ke atas. Hasil { docs, pasangan, sebelum, sesudah }; tidak menyimpan apa pun. */
export function simulasiPraktikR(S, pid) {
  const p = pasanganPraktikI(S, pid), per = new Map();
  p.forEach(({ m, id }) => { const d = per.get(m.id) || { ...m, irm: { ...(m.irm || {}) } }; d.irm[id] = 'R'; per.set(m.id, d); });
  const docs = [...per.values()], S2 = { ...S, mk: S.mk.map(m => per.get(m.id) || m) };
  return { docs, pasangan: p.length, sebelum: bobotAntarCpl(S, pid), sesudah: bobotAntarCpl(S2, pid) };
}
