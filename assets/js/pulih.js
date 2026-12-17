/* KUREKAM · Titik pulih (cadangan di dalam basis data)
   Titik pulih = salinan seluruh data kurikulum pada satu saat. Disimpan terkompresi di koleksi terpisah (kur_pulih dan kur_pulihdata)
   sehingga tidak ikut dimuat saat aplikasi dibuka. Pengguna dan log tidak disalin: akun dan kata sandi awal tidak diduplikasi,
   dan pemulihan tidak mengembalikan akun lama. Nilai per mahasiswa tidak pernah ada di data ini. */
import { S, ctx, dalamSimulasi, toast } from './app.js';
import { DB, COLLECTIONS } from './db.js';

const META = 'pulih', DATA = 'pulihdata', UKURAN_POTONG = 700000;
const SERTA = COLLECTIONS.filter(c => c !== 'log' && c !== 'pengguna');
const BATAS = { harian: 14, sebelum: 12, manual: 40 };

const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const dariB64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function lewat(stream, data) { return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer()); }
async function kemas(teks) {
  const mentah = new TextEncoder().encode(teks);
  if (typeof CompressionStream === 'undefined') return { gz: false, s: b64(mentah) };
  return { gz: true, s: b64(await lewat(new CompressionStream('gzip'), mentah)) };
}
async function buka(s, gz) {
  const u8 = dariB64(s);
  return new TextDecoder().decode(gz ? await lewat(new DecompressionStream('gzip'), u8) : u8);
}

/** Isi data saat ini sebagai objek {koleksi: [dokumen]}. */
export function fotoData() {
  const o = {};
  SERTA.forEach(k => { o[k] = k === 'settings' ? [S.settings] : (S[k] || []); });
  return o;
}
const ringkasData = (o) => Object.keys(o).reduce((a, k) => { a[k] = (o[k] || []).length; return a; }, {});

/** Membuat titik pulih. jenis: 'manual' | 'harian' | 'sebelum'. Mengembalikan metadata, atau null bila gagal. */
export async function buatTitikPulih(label, jenis = 'manual') {
  try {
    const foto = fotoData(), teks = JSON.stringify(foto), k = await kemas(teks);
    const id = 'T' + Date.now(), bagian = [];
    for (let i = 0; i < k.s.length; i += UKURAN_POTONG) bagian.push(k.s.slice(i, i + UKURAN_POTONG));
    /* data ditulis lebih dulu, metadata terakhir: titik pulih yang setengah jadi tidak pernah muncul di daftar */
    for (let i = 0; i < bagian.length; i++) await DB.dok.tulis(DATA, { id: id + '_' + i, ref: id, i, d: bagian[i] });
    const meta = { id, t: new Date().toISOString(), label: label || 'Titik pulih', jenis, oleh: (DB.user && DB.user.email) || ctx.role || '-', bagian: bagian.length, gz: k.gz, ukuran: k.s.length, n: ringkasData(foto) };
    await DB.dok.tulis(META, meta);
    pangkas(jenis).catch(() => { });
    return meta;
  } catch (e) {
    console.warn('Titik pulih gagal dibuat:', e.message || e);
    return null;
  }
}

export async function daftarTitikPulih() {
  const a = await DB.dok.daftar(META);
  return a.sort((x, y) => (y.t || '').localeCompare(x.t || ''));
}

export async function hapusTitikPulih(meta) {
  for (let i = 0; i < (meta.bagian || 0); i++) await DB.dok.hapus(DATA, meta.id + '_' + i);
  await DB.dok.hapus(META, meta.id);
}
async function pangkas(jenis) {
  const a = (await daftarTitikPulih()).filter(x => x.jenis === jenis);
  for (const x of a.slice(BATAS[jenis] || 40)) await hapusTitikPulih(x);
}

/** Membaca isi titik pulih menjadi objek data. */
export async function bacaTitikPulih(meta) {
  let s = '';
  for (let i = 0; i < meta.bagian; i++) { const d = await DB.dok.baca(DATA, meta.id + '_' + i); if (!d) throw new Error('Bagian ' + (i + 1) + ' titik pulih hilang. Titik ini tidak dapat dipakai.'); s += d.d; }
  return JSON.parse(await buka(s, meta.gz));
}

/** Memulihkan data dari titik pulih. Titik pulih baru dibuat lebih dulu agar pemulihan sendiri bisa dibatalkan. Mengembalikan jumlah koleksi yang dipulihkan. */
export async function pulihkan(meta) {
  const d = await bacaTitikPulih(meta);
  if (!Array.isArray(d.mk) || !Array.isArray(d.prodi)) throw new Error('Isi titik pulih tidak sah.');
  const aman = await buatTitikPulih('Otomatis sebelum memulihkan ' + new Date(meta.t).toLocaleString('id-ID'), 'sebelum');
  if (!aman) throw new Error('Titik pengaman gagal dibuat, pemulihan dibatalkan agar data sekarang tidak hilang.');
  let n = 0;
  for (const c of SERTA) { if (Array.isArray(d[c])) { await DB.replaceAll(c, d[c]); n++; } }
  return n;
}

/** Unduh isi titik pulih sebagai berkas JSON (sama bentuknya dengan Unduh cadangan di Data Induk). */
export async function berkasTitikPulih(meta) { return new Blob([JSON.stringify(await bacaTitikPulih(meta))], { type: 'application/json' }); }

/** Titik pulih otomatis sebelum tindakan yang menimpa banyak data. Bila gagal ditulis ke basis data, berkas JSON diunduh sebagai gantinya. */
export async function titikOtomatis(alasan) {
  if (dalamSimulasi()) return null;
  const m = await buatTitikPulih(alasan, 'sebelum');
  if (m) return m;
  try {
    const { unduh } = await import('./views/ui.js');
    unduh(new Blob([JSON.stringify(fotoData())], { type: 'application/json' }), `kurekam-pengaman-${new Date().toISOString().slice(0, 10)}.json`);
    toast('Titik pulih tidak dapat disimpan di basis data. Salinan pengaman diunduh sebagai berkas.');
  } catch (e) { /* abaikan */ }
  return null;
}

/** Sekali sehari saat aplikasi dibuka oleh admin, developer, atau Wadir I, hanya pada basis data nyata. */
export async function titikHarian() {
  if (DB.mode !== 'firebase' || dalamSimulasi() || !['admin', 'developer', 'wadir'].includes(ctx.role)) return null;
  try {
    const hari = new Date().toISOString().slice(0, 10);
    const a = await daftarTitikPulih();
    if (a.some(x => x.jenis === 'harian' && (x.t || '').slice(0, 10) === hari)) return null;
    if (!S.mk.length) return null; /* jangan menyimpan titik dari data kosong */
    return await buatTitikPulih('Otomatis harian', 'harian');
  } catch (e) { console.warn('Titik harian dilewati:', e.message || e); return null; }
}

/* ================= Titik pulih per prodi (otomatis) =================
   Salinan rancangan SATU prodi (PL, BoK, BK, CPL, PI, MK, CPMK, Sub-CPMK) di koleksi kur_pulihprodi dan kur_pulihproddata.
   Dibuat otomatis: (1) sebelum perubahan pertama setelah jeda 10 menit, (2) 5 menit setelah perubahan terakhir, (3) sebelum hapus atau simpan massal.
   Tiap prodi punya daftar sendiri sehingga pemulihan satu prodi tidak menyentuh prodi lain. RPS dan nilai tidak disalin. */
const META_P = 'pulihprodi', DATA_P = 'pulihproddata', KOL_P = ['pl', 'bok', 'bk', 'cpl', 'pi', 'mk', 'cpmk', 'sub'];
const JEDA_PRA = 10 * 60 * 1000, JEDA_AKHIR = 5 * 60 * 1000, BATAS_P = { pra: 30, akhir: 30, sebelum: 15, manual: 20 };
const terakhir = {}, kotor = {}, penunda = {};
export const KOLEKSI_TITIK_PRODI = KOL_P;

/* Isi foto: rancangan prodi ditambah penugasan dosen (tugas) dan RPS mata kuliah prodi. Nilai mahasiswa tidak ikut. */
const KOL_FOTO = [...KOL_P, 'tugas', 'rps', 'capaian', 'tl', 'capstone', 'lulusan', 'ab', 'real'];
export function fotoProdi(pid) {
  const d = {}, mkId = new Set((S.mk || []).filter(x => x.prodi === pid).map(x => x.id));
  KOL_FOTO.forEach(c => { d[c] = JSON.parse(JSON.stringify((S[c] || []).filter(x => c === 'rps' ? mkId.has(x.mk) : x.prodi === pid))); });
  return d;
}
const jumlahProdi = (d) => KOL_P.reduce((a, c) => a + (d[c] || []).length, 0);
const ringkas = (d) => KOL_FOTO.reduce((a, c) => { a[c] = (d[c] || []).length; return a; }, {});

/** Menulis titik pulih satu prodi dari foto yang sudah diambil (sinkron) supaya isi mencerminkan keadaan pada saat dipanggil. */
async function tulisTitikProdi(pid, foto, label, jenis) {
  try {
    if (!jumlahProdi(foto)) return null; /* jangan menyimpan titik dari data kosong */
    const teks = JSON.stringify({ prodi: pid, data: foto }), k = await kemas(teks);
    const id = 'P' + pid + '_' + Date.now(), bagian = [];
    for (let i = 0; i < k.s.length; i += UKURAN_POTONG) bagian.push(k.s.slice(i, i + UKURAN_POTONG));
    for (let i = 0; i < bagian.length; i++) await DB.dok.tulis(DATA_P, { id: id + '_' + i, ref: id, i, d: bagian[i] });
    const meta = { id, prodi: pid, t: new Date().toISOString(), label: label || 'Titik pulih prodi', jenis, oleh: (DB.user && DB.user.email) || ctx.role || '-', bagian: bagian.length, gz: k.gz, ukuran: k.s.length, n: ringkas(foto) };
    await DB.dok.tulis(META_P, meta);
    terakhir[pid] = Date.now(); kotor[pid] = false;
    pangkasProdi(pid, jenis).catch(() => { });
    return meta;
  } catch (e) { console.warn('Titik pulih prodi gagal:', e.message || e); return null; }
}
/** Titik pulih prodi dengan isi saat ini. jenis: 'pra' | 'akhir' | 'sebelum' | 'manual'. */
export const buatTitikProdi = (pid, label, jenis = 'manual') => tulisTitikProdi(pid, fotoProdi(pid), label, jenis);

export async function daftarTitikProdi(pid) {
  const a = (await DB.dok.daftar(META_P)).filter(x => !pid || x.prodi === pid);
  return a.sort((x, y) => (y.t || '').localeCompare(x.t || ''));
}
export async function hapusTitikProdi(meta) {
  for (let i = 0; i < (meta.bagian || 0); i++) await DB.dok.hapus(DATA_P, meta.id + '_' + i);
  await DB.dok.hapus(META_P, meta.id);
}
async function pangkasProdi(pid, jenis) {
  const a = (await daftarTitikProdi(pid)).filter(x => x.jenis === jenis);
  for (const x of a.slice(BATAS_P[jenis] || 20)) await hapusTitikProdi(x);
}
export async function bacaTitikProdi(meta) {
  let s = '';
  for (let i = 0; i < meta.bagian; i++) { const d = await DB.dok.baca(DATA_P, meta.id + '_' + i); if (!d) throw new Error('Bagian ' + (i + 1) + ' titik pulih hilang. Titik ini tidak dapat dipakai.'); s += d.d; }
  return JSON.parse(await buka(s, meta.gz));
}
export async function berkasTitikProdi(meta) { return new Blob([JSON.stringify(await bacaTitikProdi(meta))], { type: 'application/json' }); }

const aktif = () => DB.mode === 'firebase' && !dalamSimulasi();
const prodiDari = (docs) => [...new Set((docs || []).map(d => d && d.prodi).filter(Boolean))];

/** Dipanggil SEBELUM data diubah (simpan, simpan massal, hapus). docs = dokumen yang akan diubah. Tidak pernah melempar galat dan tidak menunda penyimpanan. */
export function titikSebelumUbah(col, docs, aksi) {
  try {
    if (!aktif() || !(KOL_P.includes(col) || ['tugas', 'capaian', 'tl', 'capstone', 'lulusan', 'ab', 'real'].includes(col))) return;
    const pids = prodiDari(docs), massal = (docs || []).length >= 5, sekarang = Date.now();
    pids.forEach(pid => {
      kotor[pid] = true;
      const lama = sekarang - (terakhir[pid] || 0) >= JEDA_PRA;
      if (massal) { terakhir[pid] = sekarang; tulisTitikProdi(pid, fotoProdi(pid), 'Sebelum ' + (aksi || 'perubahan massal') + ' (' + col + ')', 'sebelum'); }
      else if (lama) { terakhir[pid] = sekarang; tulisTitikProdi(pid, fotoProdi(pid), 'Sebelum perubahan pertama (' + col + ')', 'pra'); }
      clearTimeout(penunda[pid]);
      penunda[pid] = setTimeout(() => { if (kotor[pid]) tulisTitikProdi(pid, fotoProdi(pid), 'Setelah perubahan selesai', 'akhir'); }, JEDA_AKHIR);
    });
  } catch (e) { console.warn('Titik sebelum ubah dilewati:', e.message || e); }
}
/** Menyimpan titik akhir yang tertunda saat halaman ditutup atau disembunyikan. */
export function siramTitikTertunda() {
  Object.keys(kotor).forEach(pid => { if (kotor[pid] && aktif()) { clearTimeout(penunda[pid]); tulisTitikProdi(pid, fotoProdi(pid), 'Setelah perubahan selesai', 'akhir'); } });
}
