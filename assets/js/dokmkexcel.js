/* KUREKAM · Paket dokumen MK dalam Excel: lembar DESKRIPSI, RPS, dan SAP dalam satu berkas, per prodi atau per MK.
   Templat memuat isian yang sudah ada. Impor memeriksa tiap baris, menampilkan pratinjau, lalu menyimpan.
   Aturan: hanya menambah dan memperbarui sel yang diisi di Excel (sel kosong tidak menghapus isian yang ada);
   RPS yang sudah disahkan tidak dapat ditimpa oleh dosen; MK tanpa CPL terkunci; dosen hanya MK yang diampu. */
import { S, ctx, can, save, saveMany, remove, rerender, toast, uid, bolehHapus } from './app.js';
import { DB } from './db.js';
import { byProdi, mkTanpaCpl, rpsOf, kelasOf, gerbangTerbuka } from './rules.js';
import { cocokkanDosen } from './tugasexcel.js';
import { pratinjauImpor, kosong } from './impor.js';
import { nz, norm, spasi, kolom, hapusContoh, tulisBuku } from './bokexcel.js';
import { pecahPustaka, gabungUtama, gabungPend, pecahBaris, pecahBahan, gabungBahan } from './rpsisi.js';
import { blankRps } from './views/ajar.js';
import { turunkanDok } from './views/dokgen.js';
import { loadXLSX, unduh } from './views/ui.js';

const akad = (m) => !/magang|tugas akhir/i.test(m.kel || '');
const urut = (a, b) => String(a.kode).localeCompare(String(b.kode), 'id', { numeric: true });
/** Isian Tatap muka seperti tertulis di RPS Word: teks tatap muka, atau "Metode: ..." bila hanya metode yang terisi. */
const tatapEfektif = (p) => String(p.tatap || (p.metode ? 'Metode: ' + p.metode : '')).trim();
/** Metode diturunkan dari baris "Bentuk:" dan "Metode:" pada Tatap muka (sama dengan formulir pertemuan); tanpa label, seluruh teks. */
const metodeDari = (t) => { const mt = String(t || '').split('\n').map(l => (l.match(/^(?:bentuk|metode)\s*:\s*(.+)$/i) || [])[1]).filter(Boolean); return mt.length ? mt.join('; ') : String(t || '').split('\n').map(l => l.trim()).filter(Boolean).join('; '); };
/** Bahan kajian seperti tertulis di RPS Word: isian RPS, atau nama BK yang dimuat MK bila RPS belum mengisinya. */
const bahanEfektif = (m, r) => { const b = pecahBahan(r.bahan).map(x => x.t); return b.length ? b : (m.bk || []).map(id => (S.bk.find(x => x.id === id) || {}).nama).filter(Boolean); };
/** Bahan kajian untuk templat: tiap butir diikuti kode Sub-CPMK yang dipetakan dalam kurung siku, mis. "Dioda [SUB-CPMK0101, SUB-CPMK0102]". */
const bahanTemplat = (m, r) => { const bl = (r.bahanList || []).filter(b => b.t); if (!bl.length) return bahanEfektif(m, r); return bl.map(b => { const k = (b.sub || []).map(kodeSubId).filter(Boolean); return k.length ? `${b.t} [${k.join(', ')}]` : b.t; }); };
const kodeSubId = (id) => (S.sub.find(s => s.id === id) || {}).kode || '';
/** Pisahkan "teks [kode, kode]" menjadi { t, kode: [] }. */
const pecahBahanKode = (t) => { const x = String(t).match(/^(.*?)\s*\[([^\]]*)\]\s*$/); return x ? { t: x[1].trim(), kode: x[2].split(/[,;]+/).map(k => k.trim()).filter(Boolean) } : { t: String(t).trim(), kode: [] }; };
/** Hak menugaskan dosen (sama dengan menu Penugasan): prodi untuk prodinya sendiri, Wadir I, akademik, admin. */
const bolehTugasMk = (m) => ['admin', 'developer', 'wadir', 'akademik'].includes(ctx.role) || (ctx.role === 'prodi' && m.prodi === ctx.prodi);
const sks2 = (v) => Math.round((+v || 0) * 100) / 100;
const potong = (t, n = 60) => { t = String(t || ''); return t.length > n ? t.slice(0, n - 1) + '…' : t; };

export const KEPALA_DESK = ['Kode MK', 'Nama MK', 'Deskripsi singkat (3 sampai 5 kalimat)', 'Kata kunci topik (pisah titik koma, minimal 5)', 'Pustaka utama (satu per baris, minimal 1)', 'Pustaka pendukung (satu per baris, boleh kosong)', 'Mata kuliah syarat (kode MK, pisah titik koma)', 'Bahan kajian (satu per baris)'];
export const KEPALA_CPMKSUB = ['Kode MK', 'Nama MK', 'Kode CPMK', 'Rumusan CPMK', 'Kode Sub-CPMK', 'Rumusan Sub-CPMK', 'CPL yang didukung (kode, pisah titik koma)'];
export const KEPALA_RPS = ['Kode MK', 'Nama MK', 'Pertemuan (1-16)', 'Kode Sub-CPMK (pisah koma)', 'Materi atau pokok bahasan', 'Indikator (satu per baris)', 'Bentuk dan metode tatap muka', 'Aktivitas daring', 'Teknik asesmen', 'Bobot penilaian (%)', 'Ujian (UTS atau UAS, isi otomatis)'];
export const KEPALA_PENGAMPU = ['Kode MK', 'Nama MK', 'SKS MK (teori+praktik)', 'Nama dosen', 'NIP atau NIDN', 'Peran (Koordinator atau Anggota)', 'Jumlah kelas', 'SKS teori diampu', 'SKS praktik diampu'];
export const KEPALA_SAP = ['Kode MK', 'Nama MK', 'Pertemuan (1-16)', 'Judul topik', 'Pendahuluan', 'Kegiatan inti', 'Penutup', 'Media dan alat (satu per baris)', 'Butir soal atau penugasan (satu per baris)'];

/** MK yang boleh diisi pengguna ini: tidak terkunci dan sesuai hak mengisi RPS. */
/** Lingkup MK: dosen = semua MK yang diampunya di prodi mana pun (dosen milik UPPS, boleh mengajar lintas prodi); peran lain = MK prodi terpilih. */
const lingkupMk = (pid) => ctx.role === 'dosen' ? S.mk.filter(m => can('rps', { prodi: m.prodi, mk: m.id })) : byProdi(S.mk, pid);
export const mkBolehDok = (pid) => lingkupMk(pid).filter(m => akad(m) && !mkTanpaCpl(m) && can('rps', { prodi: m.prodi, mk: m.id }));
const kodeSub = (id) => (S.sub.find(s => s.id === id) || {}).kode || '';
const idMk = (mk, t) => mk.find(m => norm(m.kode) === norm(t) || (norm(t).length > 3 && norm(m.nama) === norm(t)));

/** Cocokkan kode Sub-CPMK dari Excel: kode penuh, nomor saja (0501, 05.01, 5-1), atau urutan S1. Hasil: id atau ''. */
export function cocokSub(subs, tok) {
  const t = norm(tok); if (!t) return '';
  let s = subs.find(x => norm(x.kode) === t); if (s) return s.id;
  const dig = t.replace(/\D/g, ''); if (!dig) return '';
  s = subs.find(x => String(x.kode).replace(/\D/g, '') === dig); if (s) return s.id;
  if (/^s\d+$/.test(t) || /^\d{1,2}$/.test(t)) { const n = +dig; const urutan = subs.slice().sort(urut); if (urutan[n - 1] && t.length <= 3) return urutan[n - 1].id; }
  return '';
}

/* ---------- templat ---------- */
/** Templat kosong (tanpa data MK): untuk dosen atau prodi yang belum punya MK di aplikasi, agar format dan cara mengisinya tetap dapat dilihat. */
export async function templatDokKosong() {
  const X = await loadXLSX(), wb = X.utils.book_new();
  const tambah = (aoa, nama, lebar) => { const ws = X.utils.aoa_to_sheet(aoa); ws['!cols'] = lebar.map(w => ({ wch: w })); ws['!freeze'] = { xSplit: 0, ySplit: 1 }; X.utils.book_append_sheet(wb, ws, nama); };
  const bar = (n) => Array.from({ length: 16 }, (_, i) => [n === 'rps' ? '(isi kode MK)' : '(isi kode MK)', '(isi nama MK)', i + 1]);
  tambah([KEPALA_DESK, ['(isi kode MK)', '(isi nama MK)']], 'DESKRIPSI', [10, 36, 70, 40, 60, 50, 24, 60]);
  tambah([KEPALA_CPMKSUB, ['(isi kode MK)', '(isi nama MK)', 'CPMK05', '(rumusan CPMK)', 'SUB-CPMK0501', '(rumusan Sub-CPMK)', 'CPL02-P01']], 'CPMK_SUB', [10, 30, 12, 60, 16, 60, 30]);
  tambah([KEPALA_RPS, ...bar('rps').map(r => [...r, '', '', '', '', '', '', ''].slice(0, KEPALA_RPS.length))], 'RPS', [10, 30, 8, 24, 50, 50, 40, 36, 24, 10, 10]);
  tambah([KEPALA_SAP, ...bar('sap').map(r => [...r, '', '', '', '', '', ''].slice(0, KEPALA_SAP.length))], 'SAP', [10, 30, 8, 36, 50, 60, 40, 36, 44]);
  tambah([KEPALA_PENGAMPU, ['(isi kode MK)', '(isi nama MK)', '', '(nama dosen)', '', 'Koordinator', 1, '', '']], 'PENGAMPU', [10, 30, 12, 34, 20, 16, 10, 12, 12]);
  const pet = ['Templat KOSONG paket dokumen MK (Deskripsi, RPS, SAP)', '',
    'Berkas ini dibuat karena belum ada mata kuliah yang dapat diisi di KUREKAM. Isinya hanya contoh format dan kolom.',
    '1. Supaya unggahan berhasil, mata kuliahnya harus sudah ada di KUREKAM. Prodi menyiapkannya lebih dulu (Data Induk, Impor, Impor Tabel OBE; untuk Kurikulum 2023 pakai Templat Excel Kurikulum 2023), lalu menugaskan dosen di menu Beban & Penugasan.',
    '2. Setelah itu unduh lagi templat dari menu RPS & SAP: tombol Templat Excel MK ini atau MK saya. Templat itu sudah memuat Kode MK, Nama MK, dan daftar Sub-CPMK yang benar.',
    '3. Bila Bapak atau Ibu sudah punya RPS dalam Word, tidak perlu Excel: pakai Unggah RPS (Word) di menu RPS & SAP. Aplikasi mengenali tabel RPS baku maupun RPS lama.',
    '4. Empat lembar: DESKRIPSI (satu baris per MK, termasuk Bahan kajian), CPMK_SUB (CPMK dan Sub-CPMK, satu baris per Sub-CPMK), RPS (16 baris per MK, satu per pertemuan), SAP (16 baris per MK). Kolom Kode MK, Nama MK, dan Pertemuan jangan diubah.',
    '5. Indikator, pustaka, media, dan butir soal: satu butir per baris di dalam sel (Alt+Enter). Bobot penilaian dalam persen; jumlah satu MK sebaiknya 100.'];
  const wp = X.utils.aoa_to_sheet(pet.map(t => [t])); wp['!cols'] = [{ wch: 140 }]; X.utils.book_append_sheet(wb, wp, 'PETUNJUK');
  unduh(new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/octet-stream' }), 'Template_DokumenMK_kosong.xlsx');
}

export async function templatDokMk(pid, mkIds, awal = 'Template', namaTunggal = '', kembali = false) {
  const semua = lingkupMk(pid).filter(m => akad(m) && !mkTanpaCpl(m) && (!mkIds || mkIds.includes(m.id))).sort((a, b) => a.smt - b.smt || urut(a, b));
  if (!semua.length) { if (kembali) return null; toast('Belum ada MK yang dapat diisi, jadi yang diunduh templat kosong beserta petunjuknya.'); return templatDokKosong(); }
  const X = await loadXLSX(), wb = X.utils.book_new();
  const dD = [], dR = [], dS = [], dC = [], dP = [], ref = [];
  semua.forEach(m => {
    const r = rpsOf(S, m.id) || blankRps(m), subs = S.sub.filter(s => s.mk === m.id).sort(urut), pu = pecahPustaka(r.pustaka, r.pustakaPendukung);
    const syar = (r.syaratIds || []).map(id => (S.mk.find(x => x.id === id) || {}).kode).filter(Boolean).join('; ') || '';
    dD.push([m.kode, m.nama, r.deskripsi || '', (r.kataKunci || []).join('; '), pu.utama.join('\n'), pu.pend.join('\n'), syar, bahanTemplat(m, r).join('\n')]);
    const tg = S.tugas.filter(t => t.mk === m.id).sort((a, b) => (b.koordinator ? 1 : 0) - (a.koordinator ? 1 : 0));
    tg.forEach(t => { const d = S.dosen.find(x => x.id === t.dosen) || {}; dP.push([m.kode, m.nama, `${m.T}+${m.P}`, d.nama || '', d.nip || d.nidn || '', t.koordinator ? 'Koordinator' : 'Anggota', t.kelas || '', sks2((t.porsiT || 0) * m.T), sks2((t.porsiP || 0) * m.P)]); });
    if (!tg.length) dP.push([m.kode, m.nama, `${m.T}+${m.P}`, '', '', '', kelasOf(S, m.prodi, m.smt) || '', '', '']);
    const cpm = S.cpmk.filter(c => c.mk === m.id).sort(urut);
    subs.forEach(sb => { const c = cpm.find(x => x.id === sb.cpmk) || {}; dC.push([m.kode, m.nama, c.kode || '', c.teks || '', sb.kode, sb.teks, (c.cpl || []).map(id => (S.cpl.find(x => x.id === id) || {}).kode).filter(Boolean).join('; ')]); });
    cpm.filter(c => !subs.some(sb => sb.cpmk === c.id)).forEach(c => dC.push([m.kode, m.nama, c.kode, c.teks, '', '', (c.cpl || []).map(id => (S.cpl.find(x => x.id === id) || {}).kode).filter(Boolean).join('; ')]));
    /* Kurikulum 2023, CPMK belum ada: baris isian agar dosen dapat mengusulkan (baris "(rumusan ...)" dilewati saat unggah) */
    if (!cpm.length && !subs.length && DB.kurikulum === '2023') { const cplK = (m.cpl || []).map(id => (S.cpl.find(x => x.id === id) || {}).kode).filter(Boolean).join('; '); [['CPMK01', 'SUB-CPMK0101'], ['CPMK01', 'SUB-CPMK0102']].forEach(([kc, ks]) => dC.push([m.kode, m.nama, kc, '(rumusan CPMK)', ks, '(rumusan Sub-CPMK)', cplK])); }
    subs.forEach(s => ref.push([`${m.kode} · ${s.kode}`, s.teks]));
    (r.pertemuan || []).forEach(p => {
      dR.push([m.kode, m.nama, p.m, p.ujian ? '' : (p.sub || []).map(kodeSub).filter(Boolean).join(', '), p.materi || '', p.indikator || '', tatapEfektif(p), p.daring || '', p.asesmen || '', p.bobot || '', p.ujian || '']);
      const sp = p.sap || {};
      dS.push([m.kode, m.nama, p.m, p.judul || '', sp.pendahuluan || '', p.ujian ? '' : (sp.inti || ''), sp.penutup || '', sp.media || '', sp.soal || '']);
    });
  });
  const tambah = (aoa, nama, lebar) => { const ws = X.utils.aoa_to_sheet(aoa); ws['!cols'] = lebar.map(w => ({ wch: w })); ws['!freeze'] = { xSplit: 0, ySplit: 1 }; X.utils.book_append_sheet(wb, ws, nama); };
  tambah([KEPALA_DESK, ...dD], 'DESKRIPSI', [10, 36, 70, 40, 60, 50, 24, 60]);
  tambah([KEPALA_CPMKSUB, ...dC], 'CPMK_SUB', [10, 30, 12, 60, 16, 60, 30]);
  tambah([KEPALA_RPS, ...dR], 'RPS', [10, 30, 8, 24, 50, 50, 40, 36, 24, 10, 10]);
  tambah([KEPALA_SAP, ...dS], 'SAP', [10, 30, 8, 36, 50, 60, 40, 36, 44]);
  tambah([KEPALA_PENGAMPU, ...dP], 'PENGAMPU', [10, 30, 12, 34, 20, 16, 10, 12, 12]);
  const pet = ['Petunjuk pengisian paket dokumen MK (Deskripsi, CPMK dan Sub-CPMK, RPS, SAP, Pengampu)', '',
    `1. Lima lembar: DESKRIPSI (satu baris per MK, termasuk Bahan kajian), CPMK_SUB (satu baris per Sub-CPMK), RPS (16 baris per MK), SAP (16 baris per MK), PENGAMPU (dosen dan beban SKS). Kolom Kode MK, Nama MK, dan Pertemuan jangan diubah. ${DB.kurikulum === '2023' ? 'Kurikulum 2023: bila prodi belum menetapkan CPMK dan Sub-CPMK MK itu, isi lembar CPMK_SUB sebagai usulan (ganti teks dalam kurung). Saat prodi kemudian mengunggah kurikulumnya, Sub-CPMK dosen yang rumusan atau kodenya sama otomatis diganti Sub-CPMK prodi dan RPS ikut diperbarui; sisanya ditinjau prodi.' : 'Kurikulum 2027: lembar CPMK_SUB hanya rujukan; CPMK dan Sub-CPMK diubah prodi di menu CPMK & Sub-CPMK.'}`,
    '2. Isi bertahap boleh. Lembar atau sel yang kosong dilewati: isian yang sudah ada di aplikasi TIDAK dihapus. Untuk mengosongkan isian, ubah di aplikasi.',
    '3. Kode Sub-CPMK pada lembar RPS: tulis lengkap (misalnya SUB-CPMK0501) atau nomornya saja (0501). Beberapa Sub-CPMK dipisah koma. Daftar Sub-CPMK tiap MK ada di lembar DAFTAR. Pertemuan 8 (UTS) dan 16 (UAS) otomatis memuat semua Sub-CPMK.',
    '4. Indikator, pustaka, media, dan butir soal: satu butir per baris di dalam sel (Alt+Enter). Kata kunci dipisah titik koma.',
    '5. Bobot penilaian dalam persen; jumlah semua pertemuan satu MK sebaiknya 100. Bila tidak 100, tetap disimpan dengan peringatan.',
    '6. Deskripsi singkat, minimal 5 kata kunci, dan minimal 1 pustaka utama adalah isian wajib. Bila kurang, tetap disimpan dengan catatan.',
    '7. MK yang belum dibebani CPL tidak ada di berkas ini. RPS yang sudah disahkan tidak dapat diubah dosen lewat impor. Dosen hanya memperoleh MK yang diampu.',
    '8. Setelah unggah ada pratinjau per MK (baru, diperbarui, dilewati) dan baru disimpan setelah disetujui. RPS yang sudah diajukan atau disahkan akan kembali berstatus draf dan SAP perlu disetujui ulang.',
    '9. Bahan kajian: satu butir per baris. Tulis kode Sub-CPMK yang didukung dalam kurung siku di akhir butir, misalnya: Dioda dan penyearah [SUB-CPMK0101, SUB-CPMK0102]. Setiap Sub-CPMK sebaiknya punya paling sedikit satu bahan kajian.',
    '10. PENGAMPU: satu baris per dosen per MK. Nama dosen harus sudah ada di Data Induk (NIP atau NIDN membantu pencocokan). Peran Koordinator hanya satu per MK; koordinator mengunggah RPS Word. SKS diampu tidak boleh melebihi SKS MK; bila dikosongkan dianggap mengampu seluruh SKS. Lembar ini hanya diproses untuk akun prodi, Wadir I, akademik, dan admin; penugasan yang tidak tercantum tidak dihapus (cabut lewat menu Penugasan).'];
  const wp = X.utils.aoa_to_sheet(pet.map(t => [t])); wp['!cols'] = [{ wch: 140 }]; X.utils.book_append_sheet(wb, wp, 'PETUNJUK');
  const wd = X.utils.aoa_to_sheet([['Kode MK · Kode Sub-CPMK', 'Rumusan Sub-CPMK'], ...ref]); wd['!cols'] = [{ wch: 28 }, { wch: 110 }]; X.utils.book_append_sheet(wb, wd, 'DAFTAR');
  const nama = namaTunggal ? `${awal}_DokumenMK_${namaTunggal}.xlsx` : `${awal}_DokumenMK_${pid}.xlsx`;
  const blobX = new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/octet-stream' });
  if (kembali) return { nama, blob: blobX };
  unduh(blobX, nama);
}

/* ---------- impor ---------- */
/** Cari lembar menurut nama (DESKRIPSI, RPS, SAP) atau menurut kepala kolom; kembalikan {h, rows, mulai} atau null. */
function cariLembar(X, wb, nama, cocok) {
  const urutan = [...wb.SheetNames.filter(n => norm(n) === nama), ...wb.SheetNames.filter(n => norm(n) !== nama)];
  for (const n of urutan) {
    const r = X.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' });
    const i = r.findIndex(x => cocok(x.map(norm)));
    if (i >= 0) return { rows: r, h: r[i].map(norm), mulai: i + 1, nama: n };
  }
  return null;
}
const angka = (v) => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(',', '.').replace('%', '')); return Number.isFinite(n) ? n : NaN; };

/** Baca berkas menjadi data mentah per MK, tanpa menyimpan. Hasil: {desk, rps, sap, lewat, catatan, adaLembar}. */
/** ID baru yang belum dipakai: awalan + nomor urut. */
const idBebas = (ada, awal, baru) => { let i = baru.length + 1; while (ada.some(x => x.id === awal + i) || baru.some(x => x.id === awal + i)) i++; return awal + i; };

export async function bacaDokMk(file, pid) {
  const X = await loadXLSX(), wb = X.read(await file.arrayBuffer(), { type: 'array' });
  const mkPid = lingkupMk(pid), boleh = new Set(mkBolehDok(pid).map(m => m.id)), lewat = [], catatan = [];
  const o = { desk: new Map(), rps: new Map(), sap: new Map(), tugas: new Map(), lewat, catatan, adaLembar: [], mkBaru: new Map(), cpmkSub: new Map() };
  let h0 = [];
  const mkSah = (row, kMk, no, lembar) => {
    let m = idMk(mkPid, row[kMk]);
    /* MK usulan (Kurikulum 2023) yang sudah dibuat sebelumnya, mis. dari unggahan RPS Word, dipakai lagi walau prodinya berbeda */
    if (!m && DB.kurikulum === '2023' && nz(row[kMk])) m = S.mk.find(x => x.usulanDosen && norm(x.kode) === norm(row[kMk]) && (x.dosenBuat === ctx.dosen || can('rps', { mk: x.id, prodi: x.prodi }))) || null;
    /* MK sudah ada di prodi tetapi bukan lingkup pengguna (dosen belum ditugaskan): tidak dibuat ganda */
    if (!m && nz(row[kMk])) { const ada = S.mk.find(x => !x.usulanDosen && norm(x.kode) === norm(row[kMk])); if (ada) { lewat.push(`${lembar} baris ${no} (${ada.kode}): MK ini milik prodi ${ada.prodi} dan Anda belum ditugaskan; minta prodi menugaskan Anda di menu Penugasan`); return null; } }
    /* Kurikulum 2023 (longgar): kode MK yang belum ada dibuat sebagai MK usulan dari berkas ini; dosen pengunggah tercatat sebagai pengampu. */
    if (!m && DB.kurikulum === '2023' && ['dosen', 'prodi', 'admin', 'developer'].includes(ctx.role) && nz(row[kMk]) && /^[A-Za-z]{2,4}\s?\d{3,5}$/.test(nz(row[kMk]).trim())) {
      const kd = nz(row[kMk]).replace(/\s/g, '').toUpperCase(), kN = kolom(h0, /^namamk/);
      if (!o.mkBaru.has(kd)) o.mkBaru.set(kd, { id: uid(pid + '-MK'), usulanDosen: true, prodi: ((S.prodi || []).find(p => kd.startsWith(p.id)) || {}).id || pid, kode: kd, nama: kN >= 0 ? nz(row[kN]) : kd, smt: 1, T: 0, P: 0, kel: '', cpl: [], bk: [], dosenBuat: ctx.dosen || '' });
      return o.mkBaru.get(kd);
    }
    if (!m) { lewat.push(`${lembar} baris ${no}: MK "${nz(row[kMk])}" tidak ada di prodi ini`); return null; }
    if (m.usulanDosen && !S.mk.some(x => x.id === m.id)) return m;
    if (mkTanpaCpl(m)) { lewat.push(`${lembar} baris ${no} (${m.kode}): MK belum dibebani CPL, belum dapat diisi`); return null; }
    if (!boleh.has(m.id) && !(m.usulanDosen && can('rps', { mk: m.id, prodi: m.prodi }))) { lewat.push(`${lembar} baris ${no} (${m.kode}): di luar MK yang boleh Anda isi`); return null; }
    return m;
  };
  const d = cariLembar(X, wb, 'deskripsi', (h) => h.some(c => /^deskripsisingkat/.test(c)) && h.some(c => /^kodemk|^namamk/.test(c)));
  if (d) {
    o.adaLembar.push('DESKRIPSI'); h0 = d.h;
    const k = { mk: kolom(d.h, /^kodemk/, /^namamk/), desk: kolom(d.h, /^deskripsi/), kunci: kolom(d.h, /^katakunci/), pu: kolom(d.h, /^pustakautama/), pp: kolom(d.h, /^pustakapendukung/), sy: kolom(d.h, /^matakuliahsyarat|^syarat/), bk: kolom(d.h, /^bahankajian/) };
    for (let i = d.mulai; i < d.rows.length; i++) {
      const row = d.rows[i]; if (hapusContoh(row)) continue; const no = i + 1, m = mkSah(row, k.mk, no, 'DESKRIPSI'); if (!m) continue;
      /* sel kosong dicatat sebagai kosong ('' atau []): mode Timpa semua memakainya untuk mengosongkan, mode lain melewatinya */
      const x = {};
      if (k.desk >= 0) x.deskripsi = nz(row[k.desk]) ? spasi(row[k.desk]) : '';
      if (k.kunci >= 0) x.kataKunci = nz(row[k.kunci]).split(/[;\n]+/).map(t => t.trim()).filter(Boolean);
      if (k.pu >= 0) x.pustakaU = nz(row[k.pu]) ? pecahBaris(row[k.pu]).map(t => t.replace(/^\(?\d+\)\s*/, '')) : [];
      if (k.pp >= 0) x.pustakaP = nz(row[k.pp]) ? pecahBaris(row[k.pp]).map(t => t.replace(/^\(?S\d+\)\s*/i, '')) : [];
      if (k.sy >= 0) x.syarat = nz(row[k.sy]).split(/[;\n,]+/).map(t => t.trim()).filter(Boolean);
      if (k.bk >= 0) x.bahan = nz(row[k.bk]) ? pecahBaris(row[k.bk]).map(t => t.replace(/^\d+\s*[.)]\s*/, '')) : [];
      o.desk.set(m.id, x);
    }
  }
  const cs = cariLembar(X, wb, 'cpmksub', (h) => h.some(c => /^rumusancpmk|^rumusansub/.test(c)) && h.some(c => /^kodemk|^namamk/.test(c)));
  if (cs) {
    o.adaLembar.push('CPMK_SUB'); h0 = cs.h;
    const k = { mk: kolom(cs.h, /^kodemk/, /^namamk/), kc: kolom(cs.h, /^kodecpmk/), tc: kolom(cs.h, /^rumusancpmk/), ks: kolom(cs.h, /^kodesub/), ts: kolom(cs.h, /^rumusansub/), cpl: kolom(cs.h, /^cpl/) };
    for (let i = cs.mulai; i < cs.rows.length; i++) {
      const row = cs.rows[i]; if (hapusContoh(row)) continue; const no = i + 1, m = mkSah(row, k.mk, no, 'CPMK_SUB'); if (!m) continue;
      if (/^\(isi/i.test(nz(row[k.tc])) || /^\(rumusan/i.test(nz(row[k.ts]))) continue;
      /* Kurikulum 2027: CPMK dan Sub-CPMK milik prodi dan diubah di menu CPMK & Sub-CPMK; lembar ini hanya rujukan.
         Kurikulum 2023: diisi sebagai usulan bila prodi belum menetapkan CPMK dan Sub-CPMK MK itu. */
      const kb = S.cpmk.filter(c => c.mk === m.id && !c.dosenIsi).length || S.sub.filter(x => x.mk === m.id && !x.dosenIsi).length;
      if (DB.kurikulum !== '2023' || kb) { if (!o._skipCs) o._skipCs = new Set(); if (!o._skipCs.has(m.id)) { o._skipCs.add(m.id); if (DB.kurikulum === '2023') catatan.push(`${m.kode}: CPMK dan Sub-CPMK sudah ditetapkan prodi, lembar CPMK_SUB dilewati`); } continue; }
      if (!o.cpmkSub.has(m.id)) o.cpmkSub.set(m.id, []);
      o.cpmkSub.get(m.id).push({ kc: nz(row[k.kc]), tc: spasi(row[k.tc]), ks: nz(row[k.ks]), ts: spasi(row[k.ts]), cpl: nz(row[k.cpl]).split(/[;\n,]+/).map(t => t.trim()).filter(Boolean) });
    }
    /* bangun objek CPMK dan Sub-CPMK usulan (belum disimpan) */
    o.cpmkBaru = new Map(); o.subBaru = new Map();
    o.cpmkSub.forEach((baris, mid) => {
      const m = S.mk.find(x => x.id === mid) || [...o.mkBaru.values()].find(x => x.id === mid), cplP = S.cpl.filter(c => c.prodi === m.prodi), cp = [], sb = [];
      const cplId = (t) => { const n = norm(t); const x = cplP.find(c => norm(c.kode) === n) || cplP.find(c => norm(c.kode).startsWith(n.slice(0, 5)) && n.length >= 5); return x ? x.id : null; };
      baris.forEach(b => {
        if (!b.tc && !b.ts) return;
        let c = cp.find(x => (b.kc && norm(x.kode) === norm(b.kc)) || (!b.kc && norm(x.teks) === norm(b.tc)));
        if (!c && b.tc) { const ex = S.cpmk.find(x => x.mk === m.id && norm(x.teks) === norm(b.tc)); c = { id: ex ? ex.id : idBebas(S.cpmk, `${m.id}-C`, cp), mk: m.id, prodi: m.prodi, kode: b.kc || `CPMK${String(cp.length + 1).padStart(2, '0')}`, teks: b.tc, cpl: [], dosenIsi: true }; cp.push(c); }
        if (c) b.cpl.forEach(t => { const id = cplId(t); if (id && !c.cpl.includes(id)) c.cpl.push(id); else if (!id) catatan.push(`${m.kode}: CPL "${t}" tidak ditemukan pada prodi ${m.prodi}, hubungkan manual di menu CPMK`); });
        if (b.ts) sb.push({ id: (S.sub.find(x => x.mk === m.id && norm(x.teks) === norm(b.ts)) || {}).id || idBebas(S.sub, `${m.id}-S`, sb), mk: m.id, prodi: m.prodi, kode: b.ks || `SUB-CPMK${String(sb.length + 1).padStart(2, '0')}`, teks: b.ts, cpmk: c ? c.id : '', bobot: 0, dosenIsi: true });
      });
      if (sb.length) { const bt = Math.round(100 / sb.length * 10) / 10; sb.forEach(x => { x.bobot = bt; }); sb[sb.length - 1].bobot = Math.round((100 - bt * (sb.length - 1)) * 10) / 10; }
      /* sama persis dengan usulan yang sudah tersimpan: tidak ada perubahan */
      const sig = (arr, f) => arr.map(x => norm(x.kode) + '|' + norm(x.teks) + '|' + (f ? f(x) : '')).sort().join('#');
      const cpL = S.cpmk.filter(x => x.mk === m.id), sbL = S.sub.filter(x => x.mk === m.id), kodeCp = (arr) => (x) => norm((arr.find(c => c.id === x.cpmk) || {}).kode);
      if (cpL.length && sig(cpL, x => (x.cpl || []).slice().sort().join(',')) === sig(cp, x => x.cpl.slice().sort().join(',')) && sig(sbL, kodeCp(cpL)) === sig(sb, kodeCp(cp))) return;
      o.cpmkBaru.set(m.id, cp); o.subBaru.set(m.id, sb);
    });
  }
  const rp = cariLembar(X, wb, 'rps', (h) => h.some(c => /^pertemuan/.test(c)) && h.some(c => /^materi|^kodesub/.test(c)) && h.some(c => /^indikator/.test(c)));
  if (rp) {
    o.adaLembar.push('RPS'); h0 = rp.h;
    const k = { mk: kolom(rp.h, /^kodemk/, /^namamk/), m: kolom(rp.h, /^pertemuan/), sub: kolom(rp.h, /^kodesub/), mat: kolom(rp.h, /^materi/), ind: kolom(rp.h, /^indikator/), tat: kolom(rp.h, /^bentuk|^metode|^tatapmuka/), dar: kolom(rp.h, /^aktivitasdaring|^daring/), asm: kolom(rp.h, /^teknikasesmen|^asesmen/), bob: kolom(rp.h, /^bobot/) };
    for (let i = rp.mulai; i < rp.rows.length; i++) {
      const row = rp.rows[i]; if (hapusContoh(row)) continue; const no = i + 1, m = mkSah(row, k.mk, no, 'RPS'); if (!m) continue;
      const w = angka(row[k.m]); if (!Number.isInteger(w) || w < 1 || w > 16) { lewat.push(`RPS baris ${no} (${m.kode}): nomor pertemuan harus 1 sampai 16`); continue; }
      const x = { m: w };
      if (k.sub >= 0) x.sub = nz(row[k.sub]).split(/[,;\n]+/).map(t => t.trim()).filter(Boolean);
      if (k.mat >= 0) x.materi = nz(row[k.mat]);
      if (k.ind >= 0) x.indikator = nz(row[k.ind]) ? pecahBaris(row[k.ind]).join('\n') : '';
      if (k.tat >= 0) x.tatap = nz(row[k.tat]) ? pecahBaris(row[k.tat]).join('\n') : '';
      if (k.dar >= 0) x.daring = nz(row[k.dar]) ? pecahBaris(row[k.dar]).join('\n') : '';
      if (k.asm >= 0) x.asesmen = nz(row[k.asm]) ? spasi(row[k.asm]) : '';
      if (k.bob >= 0) { x.bobot = null; if (nz(row[k.bob])) { const b = angka(row[k.bob]); if (Number.isNaN(b) || b < 0 || b > 100) { lewat.push(`RPS baris ${no} (${m.kode}) pertemuan ${w}: bobot harus angka 0 sampai 100`); delete x.bobot; } else x.bobot = b; } }
      if (!o.rps.has(m.id)) o.rps.set(m.id, new Map()); o.rps.get(m.id).set(w, x);
    }
  }
  const sp = cariLembar(X, wb, 'sap', (h) => h.some(c => /^pertemuan/.test(c)) && h.some(c => /^kegiatan|^pendahuluan|^judul/.test(c)) && !h.some(c => /^indikator/.test(c)));
  if (sp) {
    o.adaLembar.push('SAP'); h0 = sp.h;
    const k = { mk: kolom(sp.h, /^kodemk/, /^namamk/), m: kolom(sp.h, /^pertemuan/), jd: kolom(sp.h, /^judul/), pen: kolom(sp.h, /^pendahuluan/), int: kolom(sp.h, /^kegiatan|^inti/), tup: kolom(sp.h, /^penutup/), med: kolom(sp.h, /^media/), soal: kolom(sp.h, /^butirsoal|^soal/) };
    for (let i = sp.mulai; i < sp.rows.length; i++) {
      const row = sp.rows[i]; if (hapusContoh(row)) continue; const no = i + 1, m = mkSah(row, k.mk, no, 'SAP'); if (!m) continue;
      const w = angka(row[k.m]); if (!Number.isInteger(w) || w < 1 || w > 16) { lewat.push(`SAP baris ${no} (${m.kode}): nomor pertemuan harus 1 sampai 16`); continue; }
      const x = { m: w }, s = {};
      if (k.jd >= 0) x.judul = nz(row[k.jd]) ? spasi(row[k.jd]) : '';
      [['pendahuluan', k.pen], ['inti', k.int], ['penutup', k.tup], ['media', k.med], ['soal', k.soal]].forEach(([f, c]) => { if (c >= 0) s[f] = nz(row[c]) ? pecahBaris(row[c]).join('\n') : ''; });
      x.sap = s;
      if (!o.sap.has(m.id)) o.sap.set(m.id, new Map()); o.sap.get(m.id).set(w, x);
    }
  }
  const pg = cariLembar(X, wb, 'pengampu', (h) => h.some(c => /^namadosen/.test(c)) && h.some(c => /^kodemk|^namamk/.test(c)));
  if (pg) {
    o.adaLembar.push('PENGAMPU'); h0 = pg.h;
    const k = { mk: kolom(pg.h, /^kodemk/, /^namamk/), dn: kolom(pg.h, /^namadosen/), nip: kolom(pg.h, /^nip|^nidn/), per: kolom(pg.h, /^peran|^koordinator/), kls: kolom(pg.h, /^jumlahkelas|^kelas/), st: kolom(pg.h, /^skst/), sp: kolom(pg.h, /^sksp/) };
    let diLewati = false;
    for (let i = pg.mulai; i < pg.rows.length; i++) {
      const row = pg.rows[i]; if (hapusContoh(row)) continue; const no = i + 1, nama = nz(row[k.dn]); if (!nama || /^\(nama/i.test(nama)) continue;
      const m = mkSah(row, k.mk, no, 'PENGAMPU'); if (!m) continue;
      const nomor = k.nip >= 0 ? String(row[k.nip] || '').replace(/\D/g, '') : '', cm = cocokkanDosen(S.dosen, nama, nomor, nomor);
      const st = k.st >= 0 ? angka(row[k.st]) : null, sp = k.sp >= 0 ? angka(row[k.sp]) : null;
      const penuh = st == null && sp == null, tot = (+m.T || 0) + (+m.P || 0), sT = penuh ? +m.T || 0 : st || 0, sP = penuh ? +m.P || 0 : sp || 0;
      /* baris yang sama dengan penugasan di aplikasi dilewati diam-diam (templat memuat penugasan yang sudah ada) */
      const lamaT = cm && cm.d ? S.tugas.find(t => t.mk === m.id && t.dosen === cm.d.id) : null;
      const samaT = !!lamaT && Math.abs((lamaT.porsiT || 0) * m.T - sT) < 1e-6 && Math.abs((lamaT.porsiP || 0) * m.P - sP) < 1e-6 && (!nz(row[k.kls]) || +lamaT.kelas === parseInt(row[k.kls], 10)) && (!nz(row[k.per]) || !!lamaT.koordinator === /^(koor|ya$|y$|1$|x$)/i.test(nz(row[k.per])));
      if (!bolehTugasMk(m)) { if (!samaT) diLewati = true; continue; }
      if (DB.kurikulum !== '2023' && !['admin', 'developer'].includes(ctx.role) && !gerbangTerbuka(S, m.prodi)) { if (!samaT) lewat.push(`PENGAMPU baris ${no} (${m.kode}): kurikulum prodi belum ditetapkan, penugasan belum dapat diisi`); continue; }
      if (samaT) { if (!o.tugas.has(m.id)) o.tugas.set(m.id, []); o.tugas.get(m.id).push({ dosen: lamaT.dosen, kelas: lamaT.kelas, porsiT: lamaT.porsiT, porsiP: lamaT.porsiP, koordinator: !!lamaT.koordinator, sama: true }); continue; }
      if (!cm) { lewat.push(`PENGAMPU baris ${no} (${m.kode}): dosen "${nama}" belum terdaftar; tambahkan di Data Induk, tab Dosen`); continue; }
      if (cm.ambigu) { lewat.push(`PENGAMPU baris ${no} (${m.kode}): "${nama}" cocok dengan lebih dari satu dosen (${cm.ambigu.slice(0, 3).map(x => x.nama).join(' / ')}); tulis nama lengkap atau NIP`); continue; }
      if (Number.isNaN(st) || Number.isNaN(sp)) { lewat.push(`PENGAMPU baris ${no} (${m.kode}): SKS diampu harus angka`); continue; }
      if (tot && (sT > m.T + 1e-9 || sP > m.P + 1e-9)) { lewat.push(`PENGAMPU baris ${no} (${m.kode}): SKS diampu melebihi SKS MK (teori ${m.T}, praktik ${m.P})`); continue; }
      if (tot && !sT && !sP) { lewat.push(`PENGAMPU baris ${no} (${m.kode}): isi SKS teori atau praktik yang diampu`); continue; }
      const kelas = parseInt(row[k.kls], 10) || kelasOf(S, m.prodi, m.smt) || 1;
      if (!o.tugas.has(m.id)) o.tugas.set(m.id, []);
      const daf = o.tugas.get(m.id), x = { dosen: cm.d.id, kelas, porsiT: tot ? (m.T ? sT / m.T : 0) : 1, porsiP: tot ? (m.P ? sP / m.P : 0) : 1, koordinator: /^(koor|ya$|y$|1$|x$)/i.test(nz(row[k.per])) };
      const j = daf.findIndex(q => q.dosen === x.dosen); if (j >= 0) daf[j] = x; else daf.push(x);
    }
    if (diLewati) catatan.push('Lembar PENGAMPU tidak diproses dari akun ini: penugasan dosen diatur prodi di menu Penugasan dan Beban Dosen.');
  }
  if (!o.adaLembar.length) throw new Error('Lembar DESKRIPSI, RPS, atau SAP tidak ditemukan. Gunakan templat dari tombol Templat.');
  return o;
}

/** Terapkan data mentah ke salinan RPS. Hasil: {r, ubah:[ringkas], peringatan:[]} tanpa menyimpan. */
/** CPMK_SUB berlaku untuk MK ini pada mode tertentu: "Isi yang kosong saja" hanya bila MK belum punya CPMK maupun Sub-CPMK. */
const csAktif = (m, o, mode) => !!(o.subBaru && (o.subBaru.has(m.id) || o.cpmkBaru.has(m.id))) && !(mode === 'lengkapi' && (S.cpmk.some(c => c.mk === m.id) || S.sub.some(x => x.mk === m.id)));

/**
 * Terapkan data mentah ke salinan RPS. mode: 'tambah' (Perbarui: sel terisi menggantikan), 'lengkapi' (Isi yang kosong saja),
 * 'timpa' (Timpa semua: sama persis dengan berkas, sel kosong mengosongkan). Hasil: {r, ubah:[ringkas], peringatan:[]} tanpa menyimpan.
 */
export function terapkanDokMk(m, o, mode = 'tambah') {
  const tm = mode === 'timpa', lk = mode === 'lengkapi', cs = csAktif(m, o, mode);
  const lama = rpsOf(S, m.id), r = lama ? JSON.parse(JSON.stringify(lama)) : blankRps(m), sbB = cs ? o.subBaru.get(m.id) : null, subs = sbB ? S.sub.filter(s => s.mk === m.id && !s.dosenIsi).concat(sbB) : S.sub.filter(s => s.mk === m.id), ubah = new Set(), peringatan = [];
  if (cs && ((o.subBaru.get(m.id) || []).length || (o.cpmkBaru.get(m.id) || []).length)) ubah.add('CPMK dan Sub-CPMK usulan');
  /* kosong ('' , [], tidak ada) dianggap sama; bobot dibandingkan sebagai angka */
  const sama = (a, b) => (kosong(a) && kosong(b)) || JSON.stringify(a == null ? '' : a) === JSON.stringify(b == null ? '' : b);
  const atur = (obj, key, val, label) => { if (key === 'bobot' ? (+obj[key] || 0) !== (+val || 0) : !sama(obj[key], val)) { obj[key] = val; ubah.add(label); } };
  /** Nilai v dari berkas dipakai? undefined = kolom tidak ada di berkas. */
  const pakai = (v, kini) => v === undefined ? false : tm ? true : lk ? !kosong(v) && kosong(kini) : !kosong(v);
  const d = o.desk.get(m.id);
  if (d) {
    const deskKini = /^diisi dosen/i.test(r.deskripsi || '') ? '' : r.deskripsi;
    if (pakai(d.deskripsi, deskKini)) atur(r, 'deskripsi', d.deskripsi || '', 'deskripsi');
    if (pakai(d.kataKunci, r.kataKunci)) atur(r, 'kataKunci', d.kataKunci || [], 'kata kunci');
    /* pustaka dan bahan kajian dibandingkan per butir (penomoran tidak dihitung sebagai perubahan) */
    const pu0 = pecahPustaka(r.pustaka, r.pustakaPendukung), samaDaftar = (a, b) => a.map(norm).join('|') === b.map(norm).join('|');
    if (pakai(d.pustakaU, pu0.utama) && !samaDaftar(pu0.utama, d.pustakaU)) atur(r, 'pustaka', d.pustakaU.length ? gabungUtama(d.pustakaU) : '', 'pustaka utama');
    if (pakai(d.pustakaP, pu0.pend) && !samaDaftar(pu0.pend, d.pustakaP)) atur(r, 'pustakaPendukung', d.pustakaP.length ? gabungPend(d.pustakaP) : '', 'pustaka pendukung');
    const lamaBl = r.bahanList || [], bahanKini = String(r.bahan || '').trim() || lamaBl.length ? (lamaBl.length ? lamaBl : pecahBahan(r.bahan)) : [];
    if (pakai(d.bahan, bahanKini)) {
      /* butir boleh diakhiri kode Sub-CPMK dalam kurung siku; tanpa kode, pemetaan lama dipertahankan */
      const bl = (d.bahan || []).map(pecahBahanKode).filter(b => b.t).map(b => {
        if (!b.kode.length) return { t: b.t, sub: ((lamaBl.find(x => norm(x.t) === norm(b.t)) || {}).sub || []).slice() };
        const ids = []; b.kode.forEach(kd => { const id = cocokSub(subs, kd); if (id) { if (!ids.includes(id)) ids.push(id); } else peringatan.push(`bahan kajian "${potong(b.t, 40)}": Sub-CPMK "${kd}" tidak dikenali`); });
        return { t: b.t, sub: ids };
      });
      const sig = (arr) => arr.map(x => norm(x.t) + ':' + (x.sub || []).slice().sort().join(',')).join('|');
      const pembanding = lamaBl.length ? lamaBl : bahanEfektif(m, r).map(t => ({ t, sub: [] }));
      if (!(bl.length === 0 && !bahanKini.length) && sig(bl) !== sig(pembanding)) { r.bahan = gabungBahan(bl); r.bahanList = bl; ubah.add('bahan kajian'); }
    }
    if (pakai(d.syarat, r.syaratIds)) {
      const kand = S.mk.filter(x => x.id !== m.id && x.prodi === m.prodi), ids = [];
      (d.syarat || []).forEach(t => { const x = idMk(kand, t); if (x) ids.push(x.id); else peringatan.push(`MK syarat "${t}" tidak ditemukan`); });
      if (ids.length || tm) { atur(r, 'syaratIds', ids, 'MK syarat'); r.syarat = ids.map(id => (kand.find(x => x.id === id) || {}).nama).filter(Boolean).join('; '); }
    }
  }
  const pr = o.rps.get(m.id), ps = o.sap.get(m.id);
  (r.pertemuan || []).forEach(p => {
    /* Timpa semua: pertemuan yang barisnya tidak ada di berkas ikut dikosongkan */
    const x = (pr && pr.get(p.m)) || (pr && tm && !p.ujian ? { m: p.m, sub: [], materi: '', indikator: '', tatap: '', daring: '', asesmen: '', bobot: null } : null);
    if (x) {
      ['materi', 'indikator', 'daring'].forEach(f => { if (!p.ujian && pakai(x[f], p[f])) atur(p, f, x[f] || '', 'pertemuan'); });
      if (pakai(x.asesmen, p.asesmen)) atur(p, 'asesmen', x.asesmen || '', 'pertemuan');
      /* Tatap muka: sama dengan isian yang tampil di RPS (termasuk "Metode: ..." bila hanya metode terisi) tidak dihitung berubah; metode ikut diturunkan */
      const tk = tatapEfektif(p);
      if (!p.ujian && pakai(x.tatap, tk) && norm(x.tatap || '') !== norm(tk)) { atur(p, 'tatap', x.tatap || '', 'pertemuan'); p.metode = metodeDari(x.tatap); }
      if (x.bobot !== undefined && (tm || (lk ? x.bobot != null && !(+p.bobot) : x.bobot != null))) atur(p, 'bobot', x.bobot == null ? 0 : x.bobot, 'bobot');
      if (!p.ujian && pakai(x.sub, p.sub)) { const ids = [], tak = []; (x.sub || []).forEach(t => { const id = cocokSub(subs, t); if (id) { if (!ids.includes(id)) ids.push(id); } else tak.push(t); }); if (tak.length) peringatan.push(`pertemuan ${p.m}: Sub-CPMK "${tak.join(', ')}" tidak dikenali`); if (ids.length || tm) atur(p, 'sub', ids, 'Sub-CPMK pertemuan'); }
    }
    const y = (ps && ps.get(p.m)) || (ps && tm ? { judul: '', sap: { pendahuluan: '', inti: '', penutup: '', media: '', soal: '' } } : null);
    if (y) {
      if (pakai(y.judul, p.judul)) atur(p, 'judul', y.judul || '', 'SAP');
      if (y.sap) { const sap = { ...(p.sap || {}) }; let b = false; Object.keys(y.sap).forEach(f => { if (p.ujian && f === 'inti') return; if (pakai(y.sap[f], sap[f]) && !sama(sap[f], y.sap[f])) { sap[f] = y.sap[f]; b = true; } }); if (b) { p.sap = sap; ubah.add('SAP'); } }
    }
  });
  if (pr) pr.forEach((x, w) => { if (!(r.pertemuan || []).some(p => p.m === w)) peringatan.push(`pertemuan ${w} tidak ada di RPS`); });
  /* UTS dan UAS memuat semua Sub-CPMK MK (Petunjuk butir 3) bila belum ada isinya */
  if (subs.length) (r.pertemuan || []).filter(p => p.ujian && !(p.sub || []).length).forEach(p => { p.sub = subs.map(x => x.id); if (ubah.size) ubah.add('Sub-CPMK pertemuan'); });
  /* Bobot Sub-CPMK usulan mengikuti bobot penilaian pertemuan yang memuatnya (UTS/UAS dibagi ke semua Sub-CPMK), dijumlah 100 */
  if (sbB && sbB.length) {
    const w = new Map(sbB.map(x => [x.id, 0]));
    (r.pertemuan || []).forEach(p => { const ids = (p.sub || []).filter(id => w.has(id)); if (ids.length && +p.bobot) ids.forEach(id => w.set(id, w.get(id) + (+p.bobot) / ids.length)); });
    const tot = [...w.values()].reduce((a, b) => a + b, 0);
    if (tot > 0) { let acc = 0; sbB.forEach((x, i) => { x.bobot = i === sbB.length - 1 ? Math.round((100 - acc) * 10) / 10 : Math.round(w.get(x.id) / tot * 1000) / 10; acc += x.bobot; }); }
  }
  /* pemeriksaan isi */
  const pu = pecahPustaka(r.pustaka, r.pustakaPendukung);
  if (d) {
    if (!String(r.deskripsi || '').trim()) peringatan.push('deskripsi singkat masih kosong');
    if ((r.kataKunci || []).length < 5) peringatan.push(`kata kunci ${(r.kataKunci || []).length} dari minimal 5`);
    if (!pu.utama.filter(Boolean).length) peringatan.push('pustaka utama belum ada');
  }
  if (pr) {
    const tot = (r.pertemuan || []).reduce((a, p) => a + (+p.bobot || 0), 0);
    if (tot && Math.abs(tot - 100) > 0.5) peringatan.push(`jumlah bobot ${Math.round(tot * 10) / 10}% (seharusnya 100%)`);
    const kos = (r.pertemuan || []).filter(p => !p.ujian && !String(p.materi || '').trim()).map(p => p.m);
    if (kos.length) peringatan.push(`materi pertemuan ${kos.join(', ')} masih kosong`);
  }
  if (ubah.size && r.status && r.status !== 'draf') { r.status = 'draf'; ubah.add('status kembali draf'); }
  if (ubah.size) { try { turunkanDok(r); } catch (e) { /* abaikan */ } }
  return { r, ubah: [...ubah], peringatan, baru: !lama };
}

/** Rencana penugasan dari lembar PENGAMPU: {docs: baris baru atau berubah, hapus: id penugasan yang dicabut (hanya Timpa semua)}; koordinator satu per MK. */
function rencanaTugas(m, daf, mode = 'tambah') {
  if (!daf || !daf.length) return { docs: [], hapus: [] };
  const lk = mode === 'lengkapi', out = [], beda = (a, b) => Math.abs((+a || 0) - (+b || 0)) > 1e-6;
  const adaKoord = !lk && daf.some(x => x.koordinator), koordAkhir = adaKoord ? daf.filter(x => x.koordinator).pop().dosen : null, punyaKoord = S.tugas.some(t => t.mk === m.id && t.koordinator);
  daf.forEach(x => {
    const old = S.tugas.find(t => t.mk === m.id && t.dosen === x.dosen); if (lk && old) return;
    const koord = lk ? !!x.koordinator && !punyaKoord && !out.some(d => d.koordinator) : adaKoord ? x.dosen === koordAkhir : !!(old && old.koordinator);
    const doc = { ...(old || { id: uid('T-' + m.id) + out.length }), mk: m.id, prodi: m.prodi, dosen: x.dosen, kelas: x.kelas, porsiT: x.porsiT, porsiP: x.porsiP, koordinator: koord };
    if (!old || old.kelas !== doc.kelas || beda(old.porsiT, doc.porsiT) || beda(old.porsiP, doc.porsiP) || !!old.koordinator !== koord) out.push(doc);
  });
  if (adaKoord) S.tugas.filter(t => t.mk === m.id && t.koordinator && t.dosen !== koordAkhir && !out.some(d => d.id === t.id)).forEach(t => out.push({ ...t, koordinator: false }));
  const hapus = mode === 'timpa' ? S.tugas.filter(t => t.mk === m.id && !daf.some(x => x.dosen === t.dosen)).map(t => t.id) : [];
  return { docs: out.filter(d => !hapus.includes(d.id)), hapus };
}

/** Rencana simpan untuk satu mode: daftar pratinjau dan apa yang akan disimpan. */
function rencanaDok(o, mode) {
  const semuaMk = new Set([...o.desk.keys(), ...o.rps.keys(), ...o.sap.keys(), ...o.cpmkSub.keys(), ...o.tugas.keys()]);
  const R = { baru: [], ubah: [], hapus: [], lewat: [], catatan: [], simpan: [], tugas: [], tugasHapus: [], tetap: 0, cs: new Set() };
  const lbl = (m) => `${m.kode} ${potong(m.nama, 50)}`;
  [...semuaMk].map(id => S.mk.find(x => x.id === id) || [...o.mkBaru.values()].find(x => x.id === id)).filter(Boolean).sort((a, b) => a.smt - b.smt || urut(a, b)).forEach(m => {
    const lama = rpsOf(S, m.id);
    if (lama && lama.status === 'disahkan' && ctx.role === 'dosen') { R.lewat.push(`${m.kode} ${m.nama}: RPS sudah disahkan, hubungi Kaprodi untuk membukanya`); return; }
    const h = terapkanDokMk(m, o, mode), tg = S.mk.some(x => x.id === m.id) ? rencanaTugas(m, o.tugas.get(m.id), mode) : { docs: [], hapus: [] };
    if (m.usulanDosen && !S.mk.some(x => x.id === m.id) && !String(h.r.deskripsi || '').trim() && !(h.r.pertemuan || []).some(p => !p.ujian && String(p.materi || '').trim())) { R.lewat.push(`${m.kode} ${m.nama}: belum ada deskripsi maupun materi pertemuan, MK usulan tidak dibuat`); return; }
    h.peringatan.forEach(t => R.catatan.push(`${m.kode}: ${t}`));
    const nT = tg.docs.length + tg.hapus.length;
    if (!h.ubah.length && !nT) { R.tetap++; return; }
    R.tugas.push(...tg.docs); R.tugasHapus.push(...tg.hapus);
    tg.hapus.forEach(id => { const t = S.tugas.find(x => x.id === id), d = S.dosen.find(x => x.id === (t || {}).dosen) || {}; R.hapus.push({ label: lbl(m), detail: `penugasan ${d.nama || ''} dicabut (tidak ada di lembar PENGAMPU)` }); });
    const det = [...h.ubah, ...(tg.docs.length ? [`pengampu (${tg.docs.length} baris)`] : [])].join(', ');
    if (!h.ubah.length) { if (tg.docs.length) R.ubah.push({ label: lbl(m), detail: det }); return; }
    R.simpan.push(h.r); if (csAktif(m, o, mode)) R.cs.add(m.id);
    if (h.baru) R.baru.push(`${lbl(m)} (${det})`); else R.ubah.push({ label: lbl(m), detail: det });
  });
  return R;
}

export const PILIHAN_DOKMK = [
  { v: 'lengkapi', judul: 'Isi yang kosong saja', ket: 'hanya bagian yang masih kosong di aplikasi yang diisi dari berkas; isian yang sudah ada tidak diubah.' },
  { v: 'tambah', judul: 'Perbarui', ket: 'sel yang terisi di berkas menggantikan isian di aplikasi; sel kosong di berkas tidak menghapus apa pun.' },
  { v: 'timpa', judul: 'Timpa semua', ket: 'isi MK yang ada di berkas dibuat sama persis dengan berkas: sel kosong ikut mengosongkan isian, serta usulan CPMK/Sub-CPMK dan penugasan yang tidak ada di berkas dihapus.', kata: 'TIMPA', bahaya: true }];

export async function imporDokMk(file, pid, modePaksa = null) {
  const o = await bacaDokMk(file, pid), plan = {};
  ['lengkapi', 'tambah', 'timpa'].forEach(md => { plan[md] = rencanaDok(o, md); });
  const kos = (R) => !R.baru.length && !R.ubah.length && !R.hapus.length, lewat = o.lewat.concat(plan.tambah.lewat), catatan = o.catatan.concat(plan.tambah.catatan);
  if (kos(plan.tambah) && kos(plan.timpa) && kos(plan.lengkapi)) { const tetap = plan.tambah.tetap; toast(tetap ? `Tidak ada perubahan: isi ${tetap} MK sama dengan data di aplikasi.${lewat.length ? ` ${lewat.length} baris dilewati: ${lewat.slice(0, 2).join('; ')}` : ''}` : lewat.length ? 'Tidak ada baris yang valid. ' + lewat.slice(0, 2).join('; ') : 'Tidak ada isian terbaca.'); return; }
  const mode = modePaksa || await pratinjauImpor({ jenis: `dokumen MK (${o.adaLembar.join(', ')})`, baru: plan.tambah.baru, ubah: plan.tambah.ubah, tetap: plan.tambah.tetap, lewat, catatan, pilihan: bolehHapus() ? PILIHAN_DOKMK : PILIHAN_DOKMK.filter(p => p.v !== 'timpa'), rencana: (md) => plan[md] });
  if (!mode) return;
  const R = plan[mode], { simpan } = R;
  if (mode === 'timpa' || R.tugasHapus.length || R.hapus.length) { const { tanyaSandi } = await import('./views/ui.js'); if (!(await tanyaSandi('Impor Excel mode ini dapat mengosongkan isian dan mencabut penugasan pada mata kuliah di berkas.', 'Lanjutkan'))) { toast('Impor dibatalkan.'); return; } }
  for (const mk of o.mkBaru.values()) {
    if (!simpan.some(r => r.mk === mk.id)) continue;
    await save('mk', mk, `MK usulan dari Excel dokumen MK: ${mk.nama} (${mk.prodi})`);
    if (ctx.role === 'dosen' && ctx.dosen) await save('tugas', { id: uid('T-' + mk.id), mk: mk.id, prodi: mk.prodi, dosen: ctx.dosen, kelas: 1, porsiT: 1, porsiP: 1, sksT: mk.T, sksP: mk.P, koordinator: false, usulanDosen: true }, `Penugasan otomatis dosen pengunggah: ${mk.nama}`);
  }
  { const cps = [], sbs = []; simpan.filter(r => R.cs.has(r.mk)).forEach(r => { cps.push(...(o.cpmkBaru.get(r.mk) || [])); sbs.push(...(o.subBaru.get(r.mk) || [])); });
    /* usulan lama yang tidak ada lagi di berkas dihapus agar tidak berlipat */
    const mkCs = new Set(simpan.map(r => r.mk).filter(id => R.cs.has(id))), jadiProdi = (c) => can('susun', S.mk.find(m => m.id === c.mk) || { prodi: c.prodi }) ? undefined : true;
    for (const x of S.sub.filter(x => mkCs.has(x.mk) && x.dosenIsi && !sbs.some(y => y.id === x.id))) await remove('sub', x.id);
    for (const x of S.cpmk.filter(x => mkCs.has(x.mk) && x.dosenIsi && !cps.some(y => y.id === x.id))) await remove('cpmk', x.id);
    if (cps.length) await saveMany('cpmk', cps.map(c => ({ ...c, dosenIsi: jadiProdi(c) })), 'CPMK dari Excel dokumen MK');
    if (sbs.length) await saveMany('sub', sbs.map(c => ({ ...c, dosenIsi: jadiProdi(c) })), 'Sub-CPMK dari Excel dokumen MK'); }
  if (simpan.length) await saveMany('rps', simpan, `Impor Excel dokumen MK (${PILIHAN_DOKMK.find(p => p.v === mode).judul}): ${R.baru.length} baru, ${R.ubah.length} diperbarui (${pid})`);
  for (const id of R.tugasHapus) await remove('tugas', id, `Cabut penugasan (Timpa semua, Excel dokumen MK)`);
  if (R.tugas.length) await saveMany('tugas', R.tugas, `Penugasan dari Excel dokumen MK: ${R.tugas.length} baris (${pid})`);
  toast(`Dokumen MK tersimpan (${PILIHAN_DOKMK.find(p => p.v === mode).judul}): ${R.baru.length} baru, ${R.ubah.length} diperbarui${R.hapus.length ? `, ${R.hapus.length} dicabut` : ''}${lewat.length ? `, ${lewat.length} dilewati` : ''}.${catatan.length ? ' Lihat catatan di pratinjau sebelumnya atau Pemeriksa.' : ''}`);
  rerender();
}

/** Tahap untuk halaman Impor dan ekspor: satu entri paket dokumen MK. */
export function LANGKAH_DOKMK(pid, n) {
  const mk = byProdi(S.mk, pid).filter(m => akad(m) && !mkTanpaCpl(m)), r = byProdi(S.rps || [], pid);
  const syarat = mk.length ? '' : 'Bebankan CPL pada mata kuliah lebih dulu.';
  return [
    { id: 'dokmk', no: 7, nama: 'Dokumen MK: Deskripsi, RPS, dan SAP', ket: 'Tiga lembar dalam satu berkas: deskripsi singkat, 16 pertemuan RPS, dan SAP. Dapat diisi bertahap; sel kosong tidak menghapus isian.', hitung: r.length, satuan: 'RPS', syarat, tpl: () => templatDokMk(pid, mkBolehDok(pid).map(m => m.id)), imp: (f) => imporDokMk(f, pid), buka: '#rps' }
  ];
}
