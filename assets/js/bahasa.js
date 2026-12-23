/* KUREKAM · Pemeriksa bahasa isi RPS Internasional (heuristik kata penghubung bahasa Indonesia).
   Murni, tanpa jaringan. Teks pendek, angka, dan istilah teknis dilewati. */
const ID = new Set('yang dan dengan untuk pada dalam dari adalah akan dapat mampu mahasiswa mata kuliah ini itu atau serta oleh sebagai tentang melalui secara dasar penerapan pengantar diskusi kelompok kuliah tugas kuis praktikum pembelajaran menjelaskan menganalisis menerapkan merancang menggunakan sistem proses pengertian macam jenis bahan kajian materi metode pertemuan ke para sebuah suatu antara terhadap kemampuan pengetahuan keterampilan sikap mengenai agar bagi juga bila jika sudah belum tidak dapat'.split(' '));
const EN = new Set('the and of to in for with is are will be students course this that by as on from using analyze apply explain design introduction discussion group lecture assignment quiz learning basic principles system process type types material method week able skills knowledge'.split(' '));
export const kata = (t) => String(t || '').toLowerCase().match(/[a-z]+/g) || [];

/** true bila teks tampak berbahasa Indonesia. Teks terlalu pendek dianggap netral (false). */
export function tampakIndonesia(t) {
  const w = kata(t); if (w.length < 4) return false;
  let i = 0, e = 0; w.forEach(x => { if (ID.has(x)) i++; if (EN.has(x)) e++; });
  return (i >= 2 && i > e) || (i >= 1 && e === 0 && /^(mampu|mahasiswa)\b/.test(String(t).trim().toLowerCase()));
}

/** Kolom RPS yang masih berbahasa Indonesia. rekaman = bentuk datar RPS (jalur Internasional). */
export function kolomIndonesia(r) {
  const out = [], cek = (nama, t) => { if (tampakIndonesia(t)) out.push(nama); };
  if (!r) return out;
  cek('deskripsi', r.deskripsi); cek('bahan kajian', r.bahan); cek('penelitian', r.penelitian); cek('PKM', r.pkm);
  const p = (r.pertemuan || []).filter(q => !q.ujian);
  const n = (f) => p.filter(q => tampakIndonesia(q[f])).length;
  [['materi', 'materi pertemuan'], ['metode', 'metode pertemuan']].forEach(([f, lab]) => { const c = n(f); if (c) out.push(`${lab} (${c})`); });
  const cs = p.filter(q => q.sap && typeof q.sap === 'object' && Object.values(q.sap).some(v => typeof v === 'string' && tampakIndonesia(v))).length;
  if (cs) out.push(`SAP (${cs})`);
  return out;
}

/** Porsi kolom isian yang sudah berbahasa Inggris, 0..1. */
export function porsiInggris(r) {
  if (!r) return 0;
  const p = (r.pertemuan || []).filter(q => !q.ujian && String(q.materi || '').trim());
  const total = 4 + 2 * p.length, salah = ['deskripsi', 'bahan', 'penelitian', 'pkm'].filter(f => tampakIndonesia(r[f])).length
    + p.filter(q => tampakIndonesia(q.materi)).length + p.filter(q => tampakIndonesia(q.metode)).length;
  return Math.max(0, 1 - salah / total);
}

/** Porsi SAP per pertemuan yang tidak berbahasa Indonesia, 0..1 (pertemuan ujian dilewati). */
export function porsiSapInggris(r) {
  const p = (r && r.pertemuan || []).filter(q => !q.ujian && q.sap && typeof q.sap === 'object');
  if (!p.length) return 1;
  const salah = p.filter(q => Object.values(q.sap).some(v => typeof v === 'string' && tampakIndonesia(v))).length;
  return 1 - salah / p.length;
}

/** true bila seluruh isian yang dapat dinilai bahasanya (teks 4 kata atau lebih) masih berbahasa Indonesia: angka progres tidak ditampilkan. */
export function semuaIndonesia(r) {
  if (!r) return false;
  const t = [r.deskripsi, r.bahan, r.penelitian, r.pkm];
  (r.pertemuan || []).filter(q => !q.ujian).forEach(q => { t.push(q.materi, q.metode); });
  const nilai = t.filter(x => kata(x).length >= 4);
  return nilai.length > 0 && nilai.every(tampakIndonesia);
}
