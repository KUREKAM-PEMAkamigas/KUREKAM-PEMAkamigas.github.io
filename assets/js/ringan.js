/* KUREKAM · Mode ringan untuk akun yang hanya berperan dosen.
   Dosen biasanya hanya membuka RPS mata kuliahnya, sehingga saat masuk cukup dimuat: daftar prodi dan dosen, pengaturan,
   penugasan miliknya, data kurikulum prodi tempat ia mengampu (CPL, bahan kajian, MK, CPMK, Sub-CPMK), RPS miliknya, dan riset miliknya.
   Menu lain yang membutuhkan data lengkap memuat sisanya sekali per sesi. Fungsi di sini murni; db.js memuat himpunan yang sama dari Firestore. */

/** Koleksi yang dimuat penuh dalam mode ringan (kecil, dipakai di mana-mana). */
export const RINGAN_PENUH = ['prodi', 'dosen', 'settings'];
/** Koleksi kurikulum yang dimuat per prodi tempat dosen mengampu. */
export const RINGAN_PER_PRODI = ['pl', 'cpl', 'pi', 'bok', 'bk', 'mk', 'cpmk', 'sub'];
/** Menu yang aman dibuka dengan data ringan (diperiksa dengan membandingkan tampilan data ringan dan data lengkap). */
export const RUTE_RINGAN = ['rps', 'deskmk', 'cpmk', 'cpmkprodi', 'riset', 'rambu'];
/** Menu penyusunan kurikulum yang aman dibuka dengan data ringan akun prodi (hanya membaca data prodinya sendiri). */
export const RUTE_RINGAN_PRODI = ['visi', 'cpl', 'pi', 'bk', 'mk', 'cpmkprodi', 'peta', 'matriks', 'obe', 'deskmk', 'cpmk', 'rps', 'rambu'];

/** Himpunan data ringan dari data lengkap (dipakai uji dan pembanding). */
export function ringanDari(full, dosenId) {
  const tug = (full.tugas || []).filter(t => t.dosen === dosenId), mkIds = new Set(tug.map(t => t.mk));
  const prodis = new Set((full.mk || []).filter(m => mkIds.has(m.id)).map(m => m.prodi));
  const o = {};
  Object.keys(full).forEach(k => { o[k] = []; });
  RINGAN_PENUH.forEach(k => { o[k] = full[k]; });
  RINGAN_PER_PRODI.forEach(k => { o[k] = (full[k] || []).filter(x => prodis.has(x.prodi)); });
  o.tugas = (full.tugas || []).filter(t => mkIds.has(t.mk));
  o.rps = (full.rps || []).filter(r => mkIds.has(r.mk));
  o.riset = (full.riset || []).filter(r => r.dosen === dosenId);
  if (full.pengguna) o.pengguna = full.pengguna;
  return o;
}
