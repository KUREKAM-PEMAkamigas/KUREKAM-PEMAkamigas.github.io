/* KUREKAM PEM Akamigas · Aplikasi utama: state, peran, router, dan utilitas bersama. */
import { APP, APP_LAIN, PERAN, MENU_PERAN, DEVELOPER_SHA } from './config.js';
import { DB } from './db.js';
import { RUTE_RINGAN, RUTE_RINGAN_PRODI } from './ringan.js';
import { kolomSandi, pasangMata } from './auth-ui.js';
import { buildSeed } from './seed.js';
import { migrasiLG, setKodeBaku } from './kode.js';
import { param, gerbangTerbuka, setProdiAktif, prodiAktif } from './rules.js';
import { bobotRps, bobotWajib } from './bobotcpl.js';
import { jadwalkanUmpan } from './sinkron.js';
import { icon } from './icons.js';
import { disposeAll, tilt } from './charts.js';
import { disposeHero } from './hero3d.js';

import beranda from './views/beranda.js';
import { pimpinan, mutu, akademik } from './views/dasbor.js';
import { visiView, cplView, bkView, mkView } from './views/susun.js';
import { cpmkMatriksView } from './views/matrikscpmk.js';
import { petaView, matriksView } from './views/peta.js';
import { cpmkView, rpsView, deskView } from './views/ajar.js';
import bebanView from './views/beban.js';
import kesesuaianView from './views/kesesuaian.js';
import usulanView from './views/usulan.js';
import { periksaView, bloomView, revisiView, laporanView } from './views/evaluasi.js';
import indukView from './views/induk.js';
import cadanganView from './views/cadangan.js';
import { titikSebelumUbah, siramTitikTertunda } from './pulih.js';
import { lolosKontrol, tandai } from './bentrok.js';
import { ubahKodeProdi } from './migrasi.js';
import nilaiView from './views/nilai.js';
import evalSubView from './views/evalsub.js';
import bebanProdiView from './views/bebanprodi.js';
import sinkronView from './views/sinkron.js';
import asistenView from './views/asisten.js';
import imporView from './views/impor.js';
import { kunciMenu, jagaSimpan, tandaiImpor, bersihkanGerbang, GerbangError, periksaTahap, tahapMerahPertama, gerbangAktif, TAHAP_MENU } from './gerbang.js';
import { piView, kesiapanView } from './views/iabee.js';
import generatorView from './views/generator.js';
import capaianView from './views/capaian.js';
import jadwalView, { bannerPengingat } from './views/jadwal.js';
import risetView from './views/riset.js';
import lulusanView from './views/lulusan.js';
import advisoryView from './views/advisory.js';
import realisasiView from './views/realisasi.js';
import skpiView from './views/skpi.js';
import bahanLedView from './views/bahanled.js';
import obeView from './views/obe.js';
import panduanView from './views/panduan.js';
import rambuView from './views/rambu.js';
import { pantauView, kinerjaView } from './views/pantau.js';
import { pantauRpsView } from './views/pantaurps.js';
import { mulaiJejak, jejakHalaman, catat, jejakKeluar } from './jejak.js';

/* ---------------- state ---------------- */
export const S = { prodi: [], dosen: [], pl: [], cpl: [], pi: [], capaian: [], tl: [], capstone: [], lulusan: [], ab: [], real: [], bok: [], bk: [], mk: [], cpmk: [], sub: [], rps: [], tugas: [], revisi: [], lama: [], ajar: [], jadwal: [], riset: [], minta: [], pengguna: [], log: [], settings: {} };
const CTX_KEY = 'kurekam_ctx';
export const ctx = (() => {
  const d = { role: 'wadir', prodi: 'TP', dosen: 'D-TP-01' };
  try { return Object.assign(d, JSON.parse(localStorage.getItem(CTX_KEY) || '{}')); } catch (e) { return d; }
})();
export function saveCtx() { try { localStorage.setItem(CTX_KEY, JSON.stringify({ role: ctx.penyusun ? 'penyusun' : ctx.role, prodi: ctx.prodi, dosen: ctx.dosen })); } catch (e) { /* abaikan */ } }

export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
export function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }
export const uid = (p) => p + '-' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);

export function userName() {
  if (ctx.role === 'prodi') return 'Tim Kurikulum ' + ctx.prodi;
  if (ctx.role === 'dosen') return (S.dosen.find(d => d.id === ctx.dosen) || {}).nama || 'Dosen';
  return PERAN[ctx.role].nama;
}

/** Menu yang boleh dibuka peran aktif. */
/* Data Induk & Pengaturan tidak tampil pada mode simulasi/demo (bukan sambungan Firestore) agar tidak terlihat saat peragaan. */
export function bolehMenu(id) { if (DB.akunSimulasi && ['induk', 'cadangan', 'pantau', 'impor'].includes(id)) return false; if (id === 'induk' && (dalamSimulasi() || DB.mode !== 'firebase')) return false; const m = MENU_PERAN[ctx.penyusun ? 'penyusun' : ctx.role]; return !m || m.includes(id); }
/** Peran yang boleh dipilih akun ini. Tanpa daftar pengguna (masa penyiapan atau mode demo) semua peran bisa dicoba. */
export function peranAkun() { return ctx.kunci ? (ctx.izin || []) : Object.keys(PERAN).filter(k => k !== 'developer'); }
let sidikDev = false;
const SIM_KEY = 'kurekam_sim';
export const dalamSimulasi = () => { try { return sidikDev && sessionStorage.getItem(SIM_KEY) === '1'; } catch (e) { return false; } };
export const bisaSimulasi = () => sidikDev && DB.tersambung;
async function cekDeveloper() {
  sidikDev = false; const em = DB.user && DB.user.email ? DB.user.email.toLowerCase() : ''; if (!em || !window.crypto || !crypto.subtle) return;
  try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('kurekam:' + em)); sidikDev = DEVELOPER_SHA.includes(Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('')); } catch (e) { /* abaikan */ }
}
/** Prodi usulan yang boleh dibuka peran Penyusun: daftar di akun; tanpa penguncian akun (demo) semua prodi usulan. */
export const prodiPenyusun = () => ctx.kunci ? ((ctx.akun && ctx.akun.prodiUsulan) || []).filter(id => S.prodi.some(p => p.id === id)) : S.prodi.filter(p => p.usulan).map(p => p.id);
/** Peran Penyusun bekerja sebagai peran Prodi yang dibatasi pada prodi usulannya dan tanpa wewenang pengesahan dan penetapan. */
function setPeran(v) {
  if (v === 'penyusun') { ctx.role = 'prodi'; ctx.penyusun = true; const ok = prodiPenyusun(); if (ok.length && !ok.includes(ctx.prodi)) ctx.prodi = ok[0]; }
  else { ctx.role = v; ctx.penyusun = false; }
}
const PERAN_SIMULASI = ['pimpinan', 'wadir', 'prodi', 'dosen', 'akademik']; // akun simulasi: tanpa SPM, admin, dan developer (menu pengelolaan)
let simMulai = false;
function terapkanAkun() {
  ctx.kunci = false; ctx.tanpaPeran = false; ctx.izin = null; ctx.akun = null;
  if (DB.akunSimulasi) { ctx.kunci = true; ctx.izin = PERAN_SIMULASI.slice(); if (!simMulai || !ctx.izin.includes(ctx.role)) setPeran('pimpinan'); simMulai = true; return; }
  const em = DB.user && DB.user.email ? DB.user.email.toLowerCase() : '';
  if (!em) { if (ctx.role === 'developer') ctx.role = 'admin'; return; }
  const u = S.pengguna.find(x => (x.email || '').toLowerCase() === em);
  if (sidikDev || (u && (u.peran || []).includes('developer'))) {
    ctx.kunci = true; ctx.akun = u || null; ctx.izin = Object.keys(PERAN).sort((a, b) => (b === 'developer') - (a === 'developer'));
    if (!ctx.izin.includes(ctx.penyusun ? 'penyusun' : ctx.role) || !ctx.pilihDev) setPeran(ctx.pilihDev || 'developer');
    if (u && u.dosen && !ctx.dosen) ctx.dosen = u.dosen;
    return;
  }
  if (ctx.role === 'developer') ctx.role = 'dosen';
  if (!S.pengguna.length) return;
  ctx.kunci = true;
  if (!u || !(u.peran || []).length) { ctx.tanpaPeran = true; ctx.izin = ['dosen']; ctx.role = 'dosen'; ctx.dosen = ''; return; }
  ctx.akun = u; ctx.izin = u.peran.filter(p => PERAN[p]);
  { const pilih = ctx.role === 'penyusun' || ctx.penyusun ? 'penyusun' : ctx.role; setPeran(ctx.izin.includes(pilih) ? pilih : ctx.izin[0]); }
  if (u.prodi && !ctx.penyusun) ctx.prodi = u.prodi;
  ctx.dosen = u.dosen || '';
}
export function muatUlangAkun() { terapkanAkun(); }

/** Hapus semua, kosongkan, dan timpa semua hanya boleh oleh admin dan developer. */
export const bolehHapus = () => ctx.role === 'admin' || ctx.role === 'developer';
export const PESAN_HAPUS = 'Menghapus semua data dan mengosongkan tahap hanya dapat dilakukan oleh admin. Hubungi admin bila perlu.';

/** Hak akses per peran. */
export function can(action, obj = {}) {
  const r = ctx.role;
  if (r === 'admin' || r === 'developer') return true;
  switch (action) {
    case 'parameter': return ['wadir', 'spm'].includes(r);                                    // admin dan developer sudah lolos di atas
    case 'susun': return r === 'prodi' && (obj.prodi || ctx.prodi) === ctx.prodi;          // visi s.d. CPMK, penugasan
    case 'rps': {                                                                             // Sub-CPMK, RPS, SAP
      if (r === 'prodi') return (obj.prodi || ctx.prodi) === ctx.prodi;
      if (r === 'dosen') return S.tugas.some(t => t.mk === obj.mk && t.dosen === ctx.dosen) && gerbangTerbuka(S, obj.prodi || (S.mk.find(m => m.id === obj.mk) || {}).prodi);
      return false;
    }
    case 'real': {                                                                            // realisasi pembelajaran
      if (r === 'prodi') return (obj.prodi || ctx.prodi) === ctx.prodi;
      if (r === 'dosen') return S.tugas.some(t => t.mk === obj.mk && t.dosen === ctx.dosen) && gerbangTerbuka(S, obj.prodi || (S.mk.find(m => m.id === obj.mk) || {}).prodi);
      return false;
    }
    case 'riset': {                                                                           // daftar penelitian dan PKM dosen
      if (r === 'dosen') return !!obj.dosen && obj.dosen === ctx.dosen;
      if (r === 'prodi') { const d = S.dosen.find(x => x.id === obj.dosen); return !!d && (d.homebase === ctx.prodi || (d.prodiAjar || []).includes(ctx.prodi) || S.tugas.some(t => t.dosen === d.id && (S.mk.find(m => m.id === t.mk) || {}).prodi === ctx.prodi)); }
      return false;
    }
    case 'sahkanRps': return r === 'prodi' && !ctx.penyusun && obj.prodi === ctx.prodi;
    case 'sahkanKurikulum': return r === 'wadir';
    case 'revisi': return r === 'wadir';
    case 'catatanSpm': return r === 'spm';
    case 'induk': return r === 'akademik';
    case 'kodebaku': return ['wadir', 'spm', 'akademik'].includes(r);                        // pengaturan awalan kode baku CPL, CPMK, dan lain-lain
    case 'param': return false;
    default: return false;
  }
}

/* ---------------- persistensi ---------------- */
/* Umpan balik penyimpanan: penanda "Menyimpan..." selama ada penulisan, lalu satu notifikasi ringkas setelah semuanya selesai. */
const kerja = { n: 0, jenis: 'simpan', gagal: false, timer: null, ada: false };
function kerjaMulai(jenis) {
  if (!kerja.ada) kerja.jenis = jenis; kerja.n++; kerja.ada = true;
  clearTimeout(kerja.timer);
  let el = document.getElementById('kerja'); if (!el) { el = document.createElement('div'); el.id = 'kerja'; el.className = 'kerja'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.innerHTML = '<span class="spin"></span> Menyimpan…';
}
function kerjaSelesai(gagal) {
  if (gagal) kerja.gagal = true; kerja.n = Math.max(0, kerja.n - 1);
  if (kerja.n > 0) return;
  clearTimeout(kerja.timer);
  kerja.timer = setTimeout(() => {
    if (kerja.n > 0 || !kerja.ada) return;
    const el = document.getElementById('kerja'); if (el) el.remove();
    if (!kerja.gagal) toast(kerja.jenis === 'hapus' ? 'Berhasil dihapus.' : 'Berhasil disimpan.');
    kerja.ada = false; kerja.gagal = false; kerja.jenis = 'simpan';
  }, 450);
}
/* Bobot Sub-CPMK mengikuti panduan (Sj × Wj, Hamilton, porsi CPL): dihitung ulang otomatis setiap RPS, Sub-CPMK, CPMK, atau MK berubah. */
let selaras = false;
const KOL_BOBOT = ['rps', 'sub', 'cpmk', 'mk'];
async function selarasBobotMk(ids) {
  if (selaras) return; selaras = true;
  try {
    const ubah = [];
    for (const id of new Set(ids.filter(Boolean))) {
      const m = S.mk.find(x => x.id === id); if (!m || !bobotWajib(S, m.prodi)) continue;
      const w = bobotRps(S, m);
      S.sub.filter(x => x.mk === m.id && w.sub[x.id] != null && Math.abs((+x.bobot || 0) - w.sub[x.id]) > 1e-9).forEach(x => ubah.push({ ...x, bobot: w.sub[x.id] }));
    }
    if (!ubah.length) return;
    ubah.forEach(doc => { const i = S.sub.findIndex(x => x.id === doc.id); if (i >= 0) S.sub[i] = doc; });
    if (DB.mode === 'firebase') { for (let i = 0; i < ubah.length; i += 20) await Promise.all(ubah.slice(i, i + 20).map(d => DB.put('sub', d, S.sub))); } else await DB.put('sub', ubah[0], S.sub);
  } catch (e) { /* diabaikan: pemeriksa RPS menampilkan selisih bobot bila penyelarasan gagal */ } finally { selaras = false; }
}
const titikPra = (col, docs, aksi) => titikSebelumUbah(col, docs, aksi); /* sinkron: foto diambil sebelum data berubah */
export async function save(col, doc, aksi) {
  if (lean) await muatPenuh();
  if (!dalamSimulasi()) jagaSimpan(S, col, [doc]);
  if (!(await lolosKontrol(col, [doc]))) return;
  titikPra(col, [doc], aksi);
  bersihkanGerbang();
  if (doc && doc.contoh) delete doc.contoh;
  tandai(col, doc);
  const arr = S[col]; const i = arr.findIndex(x => x.id === doc.id), lama = i >= 0 ? arr[i] : null;
  if (i >= 0) arr[i] = doc; else arr.push(doc);
  kerjaMulai('simpan');
  try { await DB.put(col, doc, arr); } catch (e) { toast('Gagal menyimpan: ' + e.message); if (lama) arr[i] = lama; else { const j = arr.indexOf(doc); if (j >= 0) arr.splice(j, 1); } kerjaSelesai(true); return; }
  try { if (col !== 'log') jadwalkanUmpan(); if (aksi) addLog(aksi); } finally { kerjaSelesai(false); }
  if (KOL_BOBOT.includes(col)) await selarasBobotMk([col === 'mk' ? doc.id : doc.mk]);
  if (col === 'rps') import('./kirimemail.js').then(m => m.jadwalkanKirimRps(doc)).catch(() => {});
}
export async function saveMany(col, docs, aksi) {
  if (lean) await muatPenuh();
  if (!dalamSimulasi()) jagaSimpan(S, col, docs);
  if (!(await lolosKontrol(col, docs))) return;
  titikPra(col, docs, aksi);
  bersihkanGerbang();
  docs.forEach(x => { if (x && x.contoh) delete x.contoh; tandai(col, x); });
  docs.forEach(doc => { const i = S[col].findIndex(x => x.id === doc.id); if (i >= 0) S[col][i] = doc; else S[col].push(doc); });
  kerjaMulai('simpan'); let gagal = false;
  try { if (DB.mode === 'firebase') { for (let i = 0; i < docs.length; i += 20) await Promise.all(docs.slice(i, i + 20).map(d => DB.put(col, d, S[col]))); } else await DB.put(col, docs[0] || {}, S[col]); } catch (e) { gagal = true; toast('Gagal menyimpan: ' + e.message); }
  try { jadwalkanUmpan(); if (aksi) addLog(aksi); } finally { kerjaSelesai(gagal); }
  if (!gagal && KOL_BOBOT.includes(col)) await selarasBobotMk(docs.map(d => col === 'mk' ? d.id : d.mk));
}
const KOL_PEKA = { tugas: 'penugasan', rps: 'RPS', dosen: 'dosen', mk: 'mata kuliah', cpmk: 'CPMK', sub: 'Sub-CPMK', cpl: 'CPL', capaian: 'capaian', prodi: 'prodi' };
function labelDok(col, x) { if (!x) return ''; if (col === 'tugas') { const m = (S.mk || []).find(k => k.id === x.mk), d = (S.dosen || []).find(k => k.id === x.dosen); return (m ? m.nama : x.mk) + (d ? ' / ' + d.nama : ''); } if (col === 'rps') { const m = (S.mk || []).find(k => k.id === x.mk || k.id === x.id); return m ? m.nama : (x.id || ''); } return x.nama || x.kode || x.id || ''; }
function catatHapus(col, docs, hasil) { if (!KOL_PEKA[col] || !docs.length) return; addLog(`${hasil}: hapus ${KOL_PEKA[col]} (${docs.length}) ${docs.slice(0, 3).map(x => labelDok(col, x)).join('; ')}${docs.length > 3 ? '; dan lainnya' : ''}`, 'hapus'); }
export async function remove(col, id, aksi) {
  if (lean) await muatPenuh();
  const sasaran = (S[col] || []).filter(x => x.id === id);
  if (!(await lolosKontrol(col, sasaran))) { catatHapus(col, sasaran, 'DITOLAK'); return; }
  titikPra(col, sasaran, aksi || 'hapus');
  bersihkanGerbang();
  S[col] = S[col].filter(x => x.id !== id);
  kerjaMulai('hapus'); let gagal = false;
  try { await DB.del(col, id, S[col]); } catch (e) { gagal = true; toast('Gagal menghapus: ' + e.message); }
  try { jadwalkanUmpan(); if (aksi) addLog(aksi, 'hapus'); else catatHapus(col, sasaran, gagal ? 'GAGAL' : 'Dihapus'); } finally { kerjaSelesai(gagal); }
}
export async function saveSettings() { if (lean) await muatPenuh(); setKodeBaku(param(S).kodeBaku); const doc = Object.assign({ id: 'app' }, S.settings); kerjaMulai('simpan'); let gagal = false; try { await DB.put('settings', doc, [doc]); } catch (e) { gagal = true; toast('Gagal menyimpan pengaturan: ' + e.message); } kerjaSelesai(gagal); }
export async function addLog(aksi, jenis = 'simpan') {
  catat(jenis, aksi);
  const doc = { id: 'LOG' + Date.now() + Math.floor(Math.random() * 1000), t: new Date().toISOString(), user: userName() + (DB.user && DB.user.email ? ' · ' + DB.user.email : ''), aksi };
  S.log.unshift(doc); if (S.log.length > 400) S.log.length = 400;
  try { await DB.put('log', doc, S.log); } catch (e) { /* abaikan */ }
}
export async function resetData() { const d = buildSeed(); for (const c of Object.keys(d)) await DB.replaceAll(c, d[c]); load(d); }
/** opsi.tanpaBersama: jangan menulis ulang koleksi yang dipakai bersama (dosen, prodi, riset, pengguna) dari salinan memori peramban,
    supaya impor satu prodi tidak menimpa data dosen atau prodi lain bila salinan memori itu usang atau tidak lengkap. */
export async function replaceData(d, opsi = {}) {
  if (!opsi.tanpaSandi) { const { tanyaSandi } = await import('./views/ui.js'); if (!(await tanyaSandi('Penggantian data massal (impor "ganti semua" atau pemulihan titik pulih) akan mengganti data yang ada.', 'Lanjutkan'))) throw new Error('Dibatalkan: kata sandi tidak dimasukkan atau tidak cocok.'); }
  const BERSAMA = ['prodi', 'dosen', 'riset', 'pengguna'];
  bersihkanGerbang();
  const ringkasGanti = Object.keys(d).filter(c => KOL_PEKA[c] && Array.isArray(d[c]) && Array.isArray(S[c]) && !(opsi.tanpaBersama && BERSAMA.includes(c))).map(c => `${KOL_PEKA[c]} ${S[c].length} menjadi ${d[c].length}`);
  if (ringkasGanti.length) addLog('Ganti data massal: ' + ringkasGanti.join(', ') + (d.tugas && S.tugas && d.tugas.length < S.tugas.length ? ' (JUMLAH PENUGASAN BERKURANG)' : ''), 'hapus');
  /* d boleh berisi sebagian koleksi saja: koleksi yang tidak disebut dipertahankan apa adanya (di basis data dan di memori). */
  const penuh = {}; Object.keys(S).forEach(k => { penuh[k] = k === 'settings' ? [S.settings] : S[k]; }); Object.assign(penuh, d);
  for (const c of Object.keys(d)) {
    if (opsi.tanpaBersama && BERSAMA.includes(c)) continue;
    if (S[c] === undefined && c !== 'settings') continue;
    if (opsi.tanpaBersama && c !== 'settings') {
      /* mode selisih: hanya dokumen yang berubah ditulis dan hanya dokumen yang dikenal peramban ini yang dihapus; unggahan orang lain tidak ikut terhapus */
      const lama = new Map((S[c] || []).map(x => [String(x.id), JSON.stringify(x)])), baru = new Set((d[c] || []).map(x => String(x.id)));
      const tulis = (d[c] || []).filter(x => lama.get(String(x.id)) !== JSON.stringify(x)), hapus = [...lama.keys()].filter(id => !baru.has(id));
      if (tulis.length || hapus.length) await DB.terapkanSelisih(c, tulis, hapus, d[c]);
    } else await DB.replaceAll(c, d[c]);
  }
  load(penuh); }
function load(d) {
  Object.keys(S).forEach(k => { if (k === 'pengguna' && !d[k]) return; if (k !== 'settings') S[k] = d[k] || []; });
  S.settings = (d.settings && d.settings[0]) || { id: 'app', paritas: 'ganjil', param: {} };
  S.log.sort((a, b) => (b.t || '').localeCompare(a.t || ''));
  setKodeBaku(param(S).kodeBaku);
}

/* ---------------- drawer ---------------- */
export function openDrawer(html, onMount, wide) {
  const lama = document.querySelector('#drawer .drawer'); if (lama && lama.__flush) lama.__flush();
  closeDrawer();
  const bg = document.createElement('div'); bg.className = 'drawer-bg' + (wide === 'full' ? ' nobg' : ''); bg.id = 'drawer';
  bg.innerHTML = `<div class="drawer ${wide === 'full' ? 'full' : wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  bg.addEventListener('click', e => { if (e.target === bg) closeDrawer(); });
  document.body.appendChild(bg);
  bg.querySelectorAll('[data-close]').forEach(x => { x.onclick = closeDrawer; });
  if (onMount) onMount(bg.querySelector('.drawer'));
}
export function closeDrawer() { const d = document.getElementById('drawer'); if (d) d.remove(); }
/* klik di luar panel lebar: panel ditutup (bila ada perubahan, bertanya dulu dan klik tidak diteruskan) */
document.addEventListener('click', (e) => {
  const d = document.querySelector('#drawer.nobg .drawer'); if (!d || !d.__tutup || d.contains(e.target) || e.target.closest('.modal-bg, .toast, #toast')) return;
  if (d.__kotor && d.__kotor()) { e.stopPropagation(); e.preventDefault(); d.__tutup(); } else closeDrawer();
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') { const d = document.querySelector('#drawer .drawer'); if (d && d.__tutup) d.__tutup(); else closeDrawer(); } });

/* ---------------- navigasi ---------------- */
export const ROUTES = [
  { id: 'beranda', t: 'Beranda', ic: 'home', c: '#10b981', sec: 'Ringkasan', v: beranda },
  { id: 'jadwal', t: 'Jadwal & Pemantauan', sub: 'Tahapan evaluasi dan progres', ic: 'calendar', c: '#8b5cf6', sec: 'Ringkasan', v: jadwalView },
  { id: 'pimpinan', t: 'Dasbor Pimpinan', sub: 'Wakil Direktur I dan Pimpinan', ic: 'dash', c: '#8b5cf6', sec: 'Ringkasan', v: pimpinan },
  { id: 'pantau', t: 'Ruang Pantau', sub: 'Aktivitas dan kinerja pengguna', ic: 'eye', c: '#8b5cf6', sec: 'Ringkasan', v: pantauView },
  { id: 'pantaurps', t: 'Pantauan RPS', sub: 'Status dan kelengkapan RPS semua prodi', ic: 'audit', c: '#10b981', sec: 'Ringkasan', v: pantauRpsView },
  { id: 'kinerja', t: 'Kinerja Saya', sub: 'Kemajuan kerja dan skor', ic: 'pulse', c: '#10b981', sec: 'Ringkasan', v: kinerjaView },
  { id: 'mutu', t: 'Dasbor Mutu', sub: 'SPM', ic: 'medal', c: '#f0616d', sec: 'Ringkasan', v: mutu },
  { id: 'akademik', t: 'Dasbor Akademik', sub: 'Kasubbag AK', ic: 'calendar', c: '#f5a524', sec: 'Ringkasan', v: akademik },
  { id: 'asisten', t: 'Asisten Kurikulum', sub: 'Pemandu dan generator', ic: 'spark', c: '#f5a524', sec: 'Penyusunan Kurikulum', prodi: true, v: asistenView },
  { id: 'impor', t: 'Impor & Ekspor', sub: 'Jalur templat Excel bertahap', ic: 'upload', c: '#6366f1', sec: 'Penyusunan Kurikulum', prodi: true, v: imporView },
  { id: 'visi', t: 'Visi & Profil Lulusan', ic: 'flag', c: '#10b981', sec: 'Penyusunan Kurikulum', prodi: true, v: visiView },
  { id: 'cpl', t: 'Capaian Pembelajaran Lulusan', ic: 'target', c: '#0ea5e9', sec: 'Penyusunan Kurikulum', prodi: true, v: cplView },
  { id: 'pi', t: 'Indikator Kinerja (PI)', sub: 'Pemecah CPL untuk asesmen', ic: 'pulse', c: '#6366f1', sec: 'Penyusunan Kurikulum', prodi: true, v: piView },
  { id: 'bk', t: 'BoK & Bahan Kajian', ic: 'layers', c: '#8b5cf6', sec: 'Penyusunan Kurikulum', prodi: true, v: bkView },
  { id: 'mk', t: 'Mata Kuliah & SKS', ic: 'book', c: '#14b8a6', sec: 'Penyusunan Kurikulum', prodi: true, v: mkView },
  { id: 'cpmkprodi', t: 'CPMK Prodi', sub: 'CPMK turunan CPL dan MK pemuatnya', ic: 'link', c: '#0ea5e9', sec: 'Penyusunan Kurikulum', prodi: true, v: cpmkMatriksView },
  { id: 'peta', t: 'Peta Kurikulum', ic: 'grid4', c: '#6366f1', sec: 'Penyusunan Kurikulum', prodi: true, v: petaView },
  { id: 'matriks', t: 'Matriks Keterlacakan', ic: 'link', c: '#f472b6', sec: 'Penyusunan Kurikulum', prodi: true, v: matriksView },
  { id: 'obe', t: 'Tabel OBE', sub: 'Pemetaan sesuai templat + IABEE', ic: 'layers', c: '#f472b6', sec: 'Penyusunan Kurikulum', prodi: true, v: obeView },
  { id: 'deskmk', t: 'Deskripsi Singkat MK', sub: 'Substansi MK: kata kunci, pustaka', ic: 'book', c: '#10b981', sec: 'Pembelajaran', prodi: true, v: deskView },
  { id: 'cpmk', t: 'CPMK & Sub-CPMK per MK', ic: 'spark', c: '#0ea5e9', sec: 'Pembelajaran', prodi: true, v: cpmkView },
  { id: 'realisasi', t: 'Realisasi Pembelajaran', sub: 'Hasil, bukti, dan tindak lanjut per MK', ic: 'check', c: '#10b981', sec: 'Pembelajaran', prodi: true, v: realisasiView },
  { id: 'rps', t: 'RPS & SAP', ic: 'audit', c: '#10b981', sec: 'Pembelajaran', prodi: true, v: rpsView },
  { id: 'riset', t: 'Penelitian & PKM Dosen', sub: 'Daftar untuk integrasi di RPS', ic: 'book', c: '#14b8a6', sec: 'Pembelajaran', v: risetView },
  { id: 'beban', t: 'Beban & Penugasan', ic: 'user', c: '#f5a524', sec: 'Beban Dosen & Prodi', v: bebanView },
  { id: 'sinkron', t: 'Sinkronisasi Beban Dosen', sub: 'Beban lintas prodi dan permintaan dosen', ic: 'link', c: '#8b5cf6', sec: 'Beban Dosen & Prodi', v: sinkronView },
  { id: 'bebanprodi', t: 'Beban Prodi & Kapasitas JP', ic: 'pulse', c: '#0ea5e9', sec: 'Beban Dosen & Prodi', v: bebanProdiView },
  { id: 'usulan', t: 'Prodi Usulan', sub: 'Kemajuan kurikulum prodi baru', ic: 'flag', c: '#8b5cf6', sec: 'Ringkasan', v: usulanView },
  { id: 'kesesuaian', t: 'Kesesuaian Pedoman', sub: 'Pedoman vs desain dan target', ic: 'target', c: '#10b981', sec: 'Ringkasan', v: kesesuaianView },
  { id: 'periksa', t: 'Pemeriksa Kurikulum', ic: 'check', c: '#10b981', sec: 'Evaluasi & Kawal Mutu', prodi: true, v: periksaView },
  { id: 'iabee', t: 'Kesiapan IABEE', sub: '10 indikator per prodi', ic: 'medal', c: '#8b5cf6', sec: 'Evaluasi & Kawal Mutu', prodi: true, v: kesiapanView },
  { id: 'bahanled', t: 'Bahan LED IABEE', sub: 'Tabel suplemen A1–C2', ic: 'book', c: '#0ea5e9', sec: 'Evaluasi & Kawal Mutu', prodi: true, v: bahanLedView },
  { id: 'generator', t: 'Generator Usulan', sub: 'MK inti, PI, tindak lanjut', ic: 'spark', c: '#10b981', sec: 'Evaluasi & Kawal Mutu', prodi: true, v: generatorView },
  { id: 'rambu', t: 'Rambu Pengisian', sub: 'Semester, level Bloom, RPS', ic: 'audit', c: '#f5a524', sec: 'Ringkasan', prodi: true, v: rambuView },
  { id: 'panduan', t: 'Panduan 10 Indikator', sub: 'Cara mengisi dan contoh', ic: 'audit', c: '#8b5cf6', sec: 'Evaluasi & Kawal Mutu', prodi: true, v: panduanView },
  { id: 'capaian', t: 'Capaian CPL & Tindak Lanjut', sub: 'Rekap agregat per angkatan', ic: 'target', c: '#0ea5e9', sec: 'Evaluasi & Kawal Mutu', prodi: true, v: capaianView },
  { id: 'lulusan', t: 'Capstone, Lulusan & Tracer', sub: 'Data agregat prodi', ic: 'medal', c: '#14b8a6', sec: 'Evaluasi & Kawal Mutu', prodi: true, v: lulusanView },
  { id: 'skpi', t: 'SKPI Lulusan', sub: 'Surat pendamping ijazah dwibahasa', ic: 'medal', c: '#8b5cf6', sec: 'Evaluasi & Kawal Mutu', prodi: true, v: skpiView },
  { id: 'advisory', t: 'Masukan Industri', sub: 'Dewan penasihat dan bukti pelibatan praktisi', ic: 'link', c: '#6366f1', sec: 'Evaluasi & Kawal Mutu', prodi: true, v: advisoryView },
  { id: 'bloom', t: 'Taksonomi Bloom', ic: 'sim', c: '#8b5cf6', sec: 'Evaluasi & Kawal Mutu', prodi: true, v: bloomView },
  { id: 'revisi', t: 'Revisi & Pengesahan', ic: 'loop', c: '#6366f1', sec: 'Evaluasi & Kawal Mutu', v: revisiView },
  { id: 'laporan', t: 'Laporan & Cetak', ic: 'download', c: '#14b8a6', sec: 'Evaluasi & Kawal Mutu', prodi: true, v: laporanView },
  { id: 'nilai', t: 'Nilai per Mata Kuliah', sub: 'Tempel nilai, hitung capaian CPL', ic: 'pulse', c: '#0ea5e9', sec: 'Evaluasi & Kawal Mutu', v: nilaiView },
  { id: 'evalsub', t: 'Evaluasi Sub-CPMK', sub: 'Kuat atau lemah per pertemuan, bahan evaluasi', ic: 'pulse', c: '#0ea5e9', sec: 'Evaluasi & Kawal Mutu', v: evalSubView },
  { id: 'cadangan', t: 'Cadangan & Keamanan', sub: 'Titik pulih dan pemeriksaan keamanan', ic: 'db', c: '#0ea5e9', sec: 'Sistem', v: cadanganView },
  { id: 'induk', t: 'Data Induk & Pengaturan', ic: 'db', c: '#64748b', sec: 'Sistem', v: indukView }
];

/* Susunan menu samping menurut alur kerja. Tiap butir memuat satu atau beberapa halaman (tab). Alamat lama tetap berfungsi:
   halaman yang digabung tampil sebagai tab di bawah menu induknya. Nomor langkah hanya untuk alur penyusunan sampai capaian. */
const NAV = [
  ['Mulai', [
    { tabs: ['beranda'] },
    { tabs: ['rambu', 'bloom'], t: 'Rambu & Panduan', sub: 'Semester, level Bloom, kata kerja, RPS', lbl: ['Rambu pengisian', 'Taksonomi Bloom'] },
    { tabs: ['asisten', 'generator', 'impor'], sub: 'Pemandu, generator usulan, impor Excel', lbl: ['Pemandu dan validasi', 'Generator usulan', 'Impor dan ekspor'] }]],
  ['Pantau', [
    { tabs: ['usulan'] }, { tabs: ['pimpinan'] }, { tabs: ['pantaurps'] }, { tabs: ['mutu'] }, { tabs: ['akademik'] },
    { tabs: ['jadwal', 'pantau'], t: 'Jadwal & Pemantauan', sub: 'Tahapan, progres, dan aktivitas', lbl: ['Jadwal dan progres', 'Aktivitas pengguna'] },
    { tabs: ['kinerja'] }]],
  ['A · Landasan', [
    { tabs: ['visi'], step: 1 }, { tabs: ['cpl'], step: 2 }, { tabs: ['advisory'], step: 3 }]],
  ['B · Rancangan kurikulum', [
    { tabs: ['bk'], step: 4 }, { tabs: ['mk'], step: 5 }, { tabs: ['cpmkprodi', 'cpmk'], step: 6, t: 'CPMK & Sub-CPMK', sub: 'CPMK prodi, lalu Sub-CPMK per mata kuliah', lbl: ['CPMK prodi', 'Sub-CPMK per mata kuliah'] }, { tabs: ['pi'], step: 7 },
    { tabs: ['beban', 'sinkron', 'bebanprodi'], step: 8, t: 'Beban & Penugasan', sub: 'Dosen pengampu, beban, kapasitas JP', lbl: ['Penugasan dan beban dosen', 'Sinkronisasi beban dosen lintas prodi', 'Beban prodi dan kapasitas JP'] }]],
  ['C · Penyusunan pembelajaran', [
    { tabs: ['deskmk'], step: 9 }, { tabs: ['riset'], step: 10 }, { tabs: ['rps'], step: 11 }]],
  ['D · Pengendalian mutu', [
    { tabs: ['periksa', 'kesesuaian'], step: 12, t: 'Pemeriksa & Kesesuaian', sub: 'Temuan per tahap, Bloom, dan kesesuaian Pedoman', lbl: ['Pemeriksa kurikulum', 'Kesesuaian Pedoman'] }, { tabs: ['revisi'], step: 13 }]],
  ['E · Realisasi dan capaian', [
    { tabs: ['realisasi'], step: 14 }, { tabs: ['nilai', 'capaian'], step: 15, t: 'Capaian CPL & Tindak Lanjut', sub: 'Nilai per MK, rekap angkatan, tindak lanjut', lbl: ['Nilai per mata kuliah', 'Rekap dan tindak lanjut'] },
    { tabs: ['lulusan', 'skpi'], step: 16, t: 'Capstone, Lulusan & Tracer', sub: 'Data agregat prodi dan SKPI', lbl: ['Capstone, lulusan, tracer', 'SKPI lulusan'] }]],
  ['F · Peta dan luaran', [
    { tabs: ['peta', 'matriks', 'obe'], t: 'Peta Kurikulum', sub: 'Peta, keterlacakan, dan tabel OBE', lbl: ['Peta kurikulum', 'Matriks keterlacakan', 'Tabel OBE'] },
    { tabs: ['laporan'] }]],
  ['G · Akreditasi', [
    { tabs: ['iabee', 'bahanled', 'panduan'], t: 'Kesiapan IABEE', sub: '10 indikator, bahan LED, panduan', lbl: ['Kesiapan 10 indikator', 'Bahan LED', 'Panduan 10 indikator'] }]],
  ['Sistem', [{ tabs: ['induk'] }, { tabs: ['cadangan'] }]]
];
const entriNav = (e, grup) => { const r0 = ROUTES.find(x => x.id === e.tabs[0]) || {}; return { ...e, grup, t: e.t || r0.t, sub: e.sub !== undefined ? e.sub : r0.sub, ic: r0.ic, c: r0.c }; };
const NAV_DATA = (() => {
  const d = NAV.map(([g, items]) => [g, items.map(e => entriNav(e, g))]), dipakai = new Set(d.flatMap(([, it]) => it.flatMap(e => e.tabs)));
  const sisa = ROUTES.filter(r => !dipakai.has(r.id)).map(r => entriNav({ tabs: [r.id] }, 'Lainnya')); if (sisa.length) d.push(['Lainnya', sisa]);
  return d;
})();
const navKe = (id) => { for (const [, it] of NAV_DATA) { const e = it.find(x => x.tabs.includes(id)); if (e) return e; } return null; };

/* Menu samping lipat: otomatis pada halaman yang butuh ruang lebar, bisa diatur manual, dan mengintip saat disentuh atau didekati. */
const PREF_SIDE = 'kurekam_side', HALAMAN_LEBAR = new Set(['rps', 'deskmk', 'cpmk', 'peta', 'matriks', 'bebanprodi']);
const lebar = () => window.innerWidth > 900;
function tutupSide() { const s = $('#side'); if (!s) return; s.classList.remove('open', 'peek'); document.body.classList.remove('side-open'); const a = document.querySelector('.app'); if (a) a.classList.remove('peeking'); }
function terapkanSide(id) {
  const a = document.querySelector('.app'); if (!a) return; let pref = null; try { pref = localStorage.getItem(PREF_SIDE); } catch (e) { /* abaikan */ }
  a.classList.toggle('min', lebar() && (pref ? pref === 'min' : HALAMAN_LEBAR.has(id)));
  const s = $('#side'); if (s) s.classList.remove('peek');
}
let sideSiap = false;
function pasangSide() {
  if (sideSiap) return; sideSiap = true; const s = $('#side'), a = document.querySelector('.app');
  if (!document.getElementById('sideBg')) { const bg = document.createElement('div'); bg.id = 'sideBg'; bg.onclick = tutupSide; document.body.appendChild(bg); }
  const hover = () => window.matchMedia('(hover: hover)').matches;
  const intip = (on) => { if (!a.classList.contains('min')) return; s.classList.toggle('peek', on); a.classList.toggle('peeking', on); document.body.classList.toggle('side-open', on && !hover());
    if (on) s.querySelectorAll('.nav a').forEach((x, i) => { x.style.animationDelay = (i * 22) + 'ms'; }); };
  s.addEventListener('mouseenter', () => { if (hover()) intip(true); });
  s.addEventListener('mouseleave', () => { if (hover()) intip(false); });
  s.addEventListener('click', (e) => { if (a.classList.contains('min') && !s.classList.contains('peek') && !e.target.closest('a')) intip(true); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') tutupSide(); });
  window.addEventListener('resize', () => { const h = (location.hash || '#beranda').slice(1).split('/')[0]; terapkanSide(h); if (lebar()) tutupSide(); });
}
/** Penanda merah pada menu yang terkunci oleh gerbang tahap. */
function penandaKunci(e) {
  if (dalamSimulasi() || !ctx.prodi || ctx.role === 'dosen') return '';
  const m = e.tabs.find(t => TAHAP_MENU[t]); if (!m) return '';
  const k = kunciMenu(S, ctx.prodi, m);
  return k ? `<i class="stp" style="background:#b42335;color:#fff" title="${esc(k.pesan)}">Kunci</i>` : '';
}
/* Tautan Perbaiki di pita gerbang: pendengar di dokumen, dipasang sekali, supaya tetap bekerja walau isi halaman dirender ulang. */
document.addEventListener('click', (e) => {
  const f = e.target.closest && e.target.closest('[data-perbaiki]');
  if (f) {
    e.preventDefault(); const h = f.dataset.perbaiki || '';
    if (h && h !== location.hash) { location.hash = h; return; }
    /* sudah di halaman yang benar: gulir ke daftar isian dan beri petunjuk, supaya tombol tidak terasa mati */
    const tujuan = document.querySelector('#view .tbl-wrap, #view table, #view form, #view .card:not(.ribbon)') || document.querySelector('#view');
    if (tujuan) { tujuan.scrollIntoView({ behavior: 'smooth', block: 'start' }); tujuan.classList.add('sorot'); setTimeout(() => tujuan.classList.remove('sorot'), 2200); }
    toast('Perbaiki butir ini di daftar di bawah pita (ubah atau lengkapi isian yang ditandai).');
  }
});
/** Pengingat untuk pengelola di Beranda bila cadangan harian ke Drive (di luar Firebase) belum ada atau terlambat lebih dari 2 hari. */
async function pengingatCadangan(view) {
  try {
    if (DB.mode !== 'firebase' || dalamSimulasi() || !bolehMigrasi()) return;
    let d = null; try { d = await DB.dok.baca('status', 'drive'); } catch (e) { return; }
    const umur = d && d.t ? (Date.now() - new Date(d.t).getTime()) / 864e5 : null;
    if (d && d.ok !== false && umur != null && umur <= 2) return;
    if (!document.body.contains(view) || (location.hash.replace(/^#\/?/, '').split('?')[0] || 'beranda') !== 'beranda') return;
    const pesan = !d ? 'Cadangan harian ke Google Drive belum pernah berjalan.' : d.ok === false ? 'Cadangan harian ke Google Drive terakhir GAGAL.' : `Cadangan harian ke Google Drive terakhir ${Math.floor(umur)} hari lalu.`;
    view.insertAdjacentHTML('afterbegin', `<div class="ribbon bad" style="margin:0 0 12px">${icon('alert')} <span><b>${pesan}</b> Salinan di luar Firebase penting bila basis data bermasalah. <a href="#cadangan">Lihat Cadangan &amp; Keamanan</a>, panduan pemasangan ada di alat/KEAMANAN-DAN-CADANGAN.md.</span></div>`);
  } catch (e) { /* abaikan */ }
}
/** Pita gerbang di atas menu tahap: terkunci, atau daftar butir merah pada tahap ini. */
function bannerGerbang(id) {
  const n = TAHAP_MENU[id]; if (!n || dalamSimulasi() || !ctx.prodi || ctx.role === 'dosen' || !gerbangAktif(S)) return '';
  const pid = ctx.prodi, hasil = periksaTahap(S, pid), t = hasil[n - 1], k = kunciMenu(S, pid, id);
  const daftar = t.butir.filter(b => b.k === 'bad').slice(0, 6).map(b => `<li>${esc(b.teks)} <a href="${b.h}" data-perbaiki="${b.h}">Perbaiki</a></li>`).join('');
  if (k) return `<div class="ribbon bad" style="margin:0 0 12px">${icon('alert')} <span><b>Menu ini terkunci.</b> ${esc(k.pesan)} <a href="${k.h}"><b>Buka tahap ${k.tahap}</b></a>. Isi masih bisa dilihat.</span></div>`;
  if (t.merah) return `<div class="ribbon bad" style="margin:0 0 12px">${icon('alert')} <span><b>Tahap ${n}: ${t.merah} butir belum sesuai.</b> Perbaiki dahulu agar tahap berikutnya terbuka.<ul style="margin:6px 0 0 18px">${daftar}</ul></span></div>`;
  return `<div class="ribbon" style="margin:0 0 12px;background:#ecfdf5;border-color:#10b981">${icon('check')} <span><b>Tahap ${n} sesuai Pedoman.</b>${t.kuning ? ` ${t.kuning} peringatan (boleh dilanjutkan).` : ''}</span></div>`;
}
function renderSide(cur) {
  let sec = '', h = `<div class="brand-logos"><img src="assets/img/logo-pem-akamigas.png" alt="PEM Akamigas" class="lg-pem"><img src="assets/img/logo-esdm.png" alt="Kementerian ESDM" class="lg-esdm"></div>
    <div class="brand"><div class="brand-logo k">${icon('layers')}</div><div><b>${APP.nama}</b><small>${APP.panjang}</small></div></div><nav class="nav">`;
  NAV_DATA.forEach(([grup, items]) => {
    const ada = items.filter(e => e.tabs.some(bolehMenu)); if (!ada.length) return;
    h += `<div class="nav-sec">${grup}</div>`;
    ada.forEach(e => {
      const awal = e.tabs.find(bolehMenu);
      h += `<a href="#${awal}" class="${e.tabs.includes(cur) ? 'on' : ''}" style="--c:${e.c}"><span class="chip">${icon(e.ic)}</span><span>${e.t}${e.sub ? `<small class="nsub">${e.sub}</small>` : ''}</span>${e.step ? `<i class="stp">${e.step}</i>` : ''}${penandaKunci(e)}</a>`;
    });
  });
  h += `<div class="nav-sec">Aplikasi lain</div><a href="${APP_LAIN.simantap.url}" target="_blank" rel="noopener" style="--c:#8b5cf6"><span class="chip">${icon('medal')}</span><span>SIMANTAP 2.0<small class="nsub">Pemantauan mutu dan akreditasi</small></span></a>`;
  h += `</nav><div class="side-foot">${APP.institusi}<br>${DB.ukurMuat ? `<span title="Jumlah dokumen yang dibaca dari basis data saat masuk">Muat data ${(DB.ukurMuat.ms / 1000).toFixed(1)} dtk · ${DB.ukurMuat.dok} dokumen</span><br>` : ''}Kurikulum ${DB.kurikulum === '2023' ? '2023 (pendukung PA IABEE)' : APP.tahunKurikulum} · ${dalamSimulasi() ? 'Mode simulasi' : DB.mode === 'firebase' ? 'Firestore' : 'Mode lokal'}</div>`;
  $('#side').innerHTML = h;
  $$('#side a').forEach(a => a.addEventListener('click', () => tutupSide()));
}

function renderTop(route) {
  const prodiOpts = (ctx.penyusun ? S.prodi.filter(p => prodiPenyusun().includes(p.id)) : prodiAktif(S)).map(p => `<option value="${p.id}" ${p.id === ctx.prodi ? 'selected' : ''}>${p.id}</option>`).join('');
  const dosenOpts = S.dosen.map(d => `<option value="${d.id}" ${d.id === ctx.dosen ? 'selected' : ''}>${esc(d.nama)}</option>`).join('');
  $('#top').innerHTML = `
    <button class="btn ghost menu-btn" id="menuBtn" aria-label="Menu">${icon('menu')}</button>
    <div><div class="crumb">${(navKe(route.id) || route).grup || route.sec}</div><h1>${(navKe(route.id) || route).t}${DB.kurikulum === '2023' ? ' <span class="tag" style="--c:#f59e0b;vertical-align:middle">Kurikulum 2023</span>' : ''}</h1></div>
    <div class="sp"></div>
    ${ctx.kunci && ctx.role === 'prodi' && !ctx.penyusun && ctx.akun && ctx.akun.prodi ? `<span class="tag" style="--c:#10b981">Prodi ${esc(ctx.prodi)}</span>` : route.prodi || ctx.role === 'prodi' ? `<div class="role-box"><span class="rl muted small">Prodi</span><select class="inp" id="prodiSel" aria-label="Program studi">${prodiOpts}</select></div>` : ''}
    <div class="role-box"${DB.akunSimulasi ? ' hidden style="display:none"' : ''}><span class="rl muted small">Kurikulum</span><select class="inp" id="kurSel" aria-label="Kurikulum" title="Data Kurikulum 2023 dan 2027 terpisah; menu sama">${['2027', '2023'].map(k => `<option value="${k}" ${k === DB.kurikulum ? 'selected' : ''}>${k}${k === '2023' ? ' (pendukung PA)' : ''}</option>`).join('')}</select></div>
    <div class="role-box">
      <span class="ico-badge" style="--c:${PERAN[ctx.penyusun ? 'penyusun' : ctx.role].c};width:32px;height:32px">${icon('user')}</span>
      <select class="inp" id="roleSel" aria-label="Peran">${peranAkun().map(k => `<option value="${k}" ${k === (ctx.penyusun ? 'penyusun' : ctx.role) ? 'selected' : ''}>${PERAN[k].nama}</option>`).join('')}</select>
      ${ctx.role === 'dosen' && (!ctx.kunci || sidikDev) ? `<select class="inp rl" id="dosenSel" aria-label="Dosen">${dosenOpts}</select>` : ''}
      ${ctx.role === 'dosen' && ctx.kunci && !sidikDev ? `<span class="tag" style="--c:#0ea5e9" title="Dosen yang sedang login">${esc((S.dosen.find(d => d.id === ctx.dosen) || {}).nama || (DB.user && DB.user.email) || 'Dosen')}</span>` : ''}
    </div>
    ${bisaSimulasi() ? `<button class="btn ${dalamSimulasi() ? 'vio' : ''}" id="simBtn" title="Uji coba fitur dengan data contoh tanpa menyentuh Firebase">${icon('play')} ${dalamSimulasi() ? 'Keluar simulasi' : 'Simulasi'}</button>` : ''}
    ${DB.akunSimulasi ? `<span class="tag" style="--c:#f0616d">SIMULASI</span><button class="btn" id="akunSimOff">${icon('logout')} Keluar</button>` : ''}
    ${DB.user ? `<button class="btn" id="sandiBtn" title="${esc(DB.user.email)}">${icon('gear')} Kata sandi</button>` : ''}
    ${DB.user ? `<button class="btn" id="logoutBtn">${icon('logout')} Keluar</button>` : ''}`;
  $('#menuBtn').onclick = () => { if (lebar()) { const min = document.querySelector('.app').classList.contains('min'); try { localStorage.setItem(PREF_SIDE, min ? 'open' : 'min'); } catch (e) { /* abaikan */ } terapkanSide(route.id); tutupSide(); } else { const o = $('#side').classList.toggle('open'); document.body.classList.toggle('side-open', o); } };
  const ks = $('#kurSel'); if (ks) ks.onchange = e => { if (e.target.value === '2023') { const aktif = S.prodi.find(p => p.id === ctx.prodi); if (aktif && aktif.usulan) { const b = S.prodi.find(p => !p.usulan); if (b) { ctx.prodi = b.id; saveCtx(); } } } DB.setKurikulum(e.target.value); location.reload(); };
  $('#roleSel').onchange = e => { setPeran(e.target.value); ctx.pilihDev = e.target.value; saveCtx(); route_(); };
  const gs = $('#sandiBtn'); if (gs) gs.onclick = formSandi;
  const ao = $('#akunSimOff'); if (ao) ao.onclick = () => { DB.keluarSimulasi(); location.reload(); };
  const sm = $('#simBtn'); if (sm) sm.onclick = () => ubahSimulasi(!dalamSimulasi());
  const ps = $('#prodiSel'); if (ps) ps.onchange = e => { ctx.prodi = e.target.value; saveCtx(); route_(); };
  const ds = $('#dosenSel'); if (ds) ds.onchange = e => { ctx.dosen = e.target.value; saveCtx(); route_(); };
  const lo = $('#logoutBtn'); if (lo) lo.onclick = async () => { lo.disabled = true; try { await jejakKeluar(); } catch (e) { /* abaikan */ } closeDrawer(); disposeAll(); disposeHero(); $('#side').innerHTML = ''; $('#top').innerHTML = ''; $('#view').innerHTML = '<div class="empty">Keluar…</div>'; await DB.logout(); try { sessionStorage.removeItem(SIM_KEY); } catch (e) { /* abaikan */ } DB.useFirebase(); Object.keys(S).forEach(k => { S[k] = k === 'settings' ? {} : []; }); ctx.kunci = false; ctx.akun = null; ctx.izin = null; try { history.replaceState(null, '', location.pathname + location.search + '#beranda'); } catch (e) { /* abaikan */ } window.dispatchEvent(new Event('kurekam:keluar')); };
}

export function route_() {
  setProdiAktif(ctx.prodi);
  const id = (location.hash.replace(/^#\/?/, '').split('?')[0]) || 'beranda';
  let r = ROUTES.find(x => x.id === id) || ROUTES[0];
  if (!bolehMenu(r.id)) { r = ROUTES[0]; try { history.replaceState(null, '', location.pathname + location.search + '#beranda'); } catch (e) { /* abaikan */ } }
  if (lean && !(lean === 'prodi' ? RUTE_RINGAN_PRODI : RUTE_RINGAN).includes(r.id)) {
    disposeAll(); disposeHero(); closeDrawer(); renderSide(r.id); renderTop(r); pasangSide(); terapkanSide(r.id);
    $('#view').innerHTML = '<div class="empty">Memuat data lengkap…</div>';
    muatPenuh().then(() => route_()).catch(e => { $('#view').innerHTML = `<div class="card empty">Data lengkap belum dapat dimuat: ${esc(e.message || e)}<br><button class="btn" id="cobaLagi">Coba lagi</button></div>`; const b = document.getElementById('cobaLagi'); if (b) b.onclick = () => route_(); });
    return;
  }
  disposeAll(); disposeHero(); closeDrawer();
  renderSide(r.id); renderTop(r); pasangSide(); terapkanSide(r.id);
  const view = $('#view');
  view.style.animation = 'none'; void view.offsetWidth; view.style.animation = '';
  view.innerHTML = DB.kurikulum === '2023' ? `<div class="ribbon">${icon('info')} Kurikulum 2023: data terpisah dari Kurikulum 2027 dan dimulai kosong. Isi dengan unggah Excel (templat Kurikulum 2023), lalu tata sesuai Pedoman sebagai bahan pendukung PA IABEE 2027. Data asli RPS dan nilai tidak diubah.</div>` : APP.dataContoh && S.settings.demo !== false ? `<div class="ribbon">${icon('info')} Data contoh: struktur semester, MK kunci, dan kelas mengikuti Buku Pedoman 2027 (draf). Nama MK ruang prodi, rumusan CPL/CPMK, RPS, dan nama dosen adalah data contoh sampai prodi mengisi atau mengimpor Excel matriks.</div>` : '';
  if (DB.akunSimulasi) view.innerHTML = `<div class="ribbon info" style="margin:0 0 12px">${icon('info')} <span><b>Akun simulasi pimpinan.</b> Seluruh isian adalah data contoh untuk mencoba aplikasi, bukan data resmi. Peran dapat diganti di kanan atas. Perubahan tidak disimpan dan hilang saat halaman dimuat ulang.</span></div>`;
  if (dalamSimulasi()) view.innerHTML = `<div class="ribbon bad" style="margin:0 0 12px">${icon('alert')} <b>MODE SIMULASI.</b> Data contoh hanya ada di peramban ini. Perubahan di sini tidak disimpan ke Firebase dan tidak terlihat pengguna lain. Klik Keluar simulasi untuk kembali ke data asli.</div>`;
  if (ctx.akun && ctx.akun.sandiAwal && !ctx.akun.sandiDiubah && !sudahSandiSendiri()) view.innerHTML += `<div class="ribbon info">${icon('info')} Anda masih memakai kata sandi awal. Mengganti sandi bersifat pilihan; bila ingin, pakai tombol Kata sandi di kanan atas.</div>`;
  if (ctx.tanpaPeran) view.innerHTML += `<div class="ribbon bad">${icon('alert')} Akun ${esc(DB.user.email)} belum diberi peran di KUREKAM, sehingga hanya dapat melihat. Hubungi admin untuk didaftarkan di Data Induk, tab Pengguna dan peran.</div>`;
  if (r.id === 'beranda' || r.id === 'rps') view.insertAdjacentHTML('beforeend', bannerPengingat());
  if (r.id === 'beranda') pengingatCadangan(view);
  { let g = ''; try { g = bannerGerbang(r.id); } catch (e) { console.warn('Gerbang:', e); } if (g) view.insertAdjacentHTML('beforeend', g); }
  const holder = document.createElement('div'); view.appendChild(holder);
  { const e = navKe(r.id), ok = e ? e.tabs.filter(bolehMenu) : [];
    if (e && ok.length > 1) { const bar = document.createElement('div'); bar.className = 'seg mtabs'; bar.setAttribute('role', 'tablist'); bar.innerHTML = ok.map(t => `<button role="tab" data-go="${t}" class="${t === r.id ? 'on' : ''}">${esc(e.lbl[e.tabs.indexOf(t)])}</button>`).join(''); bar.onclick = ev => { const b = ev.target.closest('button[data-go]'); if (b && b.dataset.go !== r.id) location.hash = '#' + b.dataset.go; }; view.insertBefore(bar, holder); } }
  try { r.v(holder); } catch (e) { console.error(e); holder.innerHTML = `<div class="card empty">Terjadi kesalahan saat memuat halaman: ${esc(e.message)}</div>`; }
  tilt(view);
  pasangTabel(view);
  jejakHalaman(r.id, r.t);
  window.scrollTo({ top: 0 });
}

/* Tabel lebar otomatis berubah menjadi kartu bila tidak muat di layar, sehingga semua kolom terbaca tanpa geser kiri-kanan.
   Label tiap sel diambil dari judul kolomnya. Matriks (.mx) tetap berbentuk tabel. */
let pantauTabel = null, ukurTabel = null, jadwalTabel = 0;
function labelTabel(t) {
  const th = Array.from(t.querySelectorAll('thead tr:last-child th')).map(x => x.textContent.trim());
  if (!th.length) return false;
  t.querySelectorAll('tbody tr').forEach(tr => { let i = 0; Array.from(tr.children).forEach(td => { const span = +td.getAttribute('colspan') || 1; if (!td.hasAttribute('data-l') && span === 1 && th[i]) td.setAttribute('data-l', th[i]); if (span === 1 && td.textContent.trim().length > 22) td.classList.add('lebar'); if (span > 1) tr.classList.add('rentang'); i += span; }); });
  return true;
}
function cekTabel(root) {
  root.querySelectorAll('.tbl-wrap').forEach(w => {
    const t = w.querySelector(':scope > table.tbl'); if (!t || t.classList.contains('mx') || w.closest('.rps-cq')) return;
    if (!labelTabel(t)) return;
    w.classList.remove('kartu');
    if (t.scrollWidth > w.clientWidth + 4 || t.getBoundingClientRect().right > document.documentElement.clientWidth + 2) w.classList.add('kartu');
  });
}
function pasangTabel(view) {
  const jalan = () => { cancelAnimationFrame(jadwalTabel); jadwalTabel = requestAnimationFrame(() => cekTabel(view)); };
  jalan();
  if (!pantauTabel) { pantauTabel = new MutationObserver(jalan); pantauTabel.observe(view, { childList: true, subtree: true }); }
  if (!ukurTabel && 'ResizeObserver' in window) { let w0 = view.clientWidth; ukurTabel = new ResizeObserver(() => { if (Math.abs(view.clientWidth - w0) > 8) { w0 = view.clientWidth; jalan(); } }); ukurTabel.observe(view); }
}
export const rerender = () => route_();

/** Developer: beralih antara data asli (Firebase) dan data contoh di peramban ini, tanpa memuat ulang halaman. */
async function ubahSimulasi(nyala) {
  try {
    if (nyala) sessionStorage.setItem(SIM_KEY, '1'); else { sessionStorage.removeItem(SIM_KEY); DB.useFirebase(); }
    closeDrawer(); disposeAll(); disposeHero();
    $('#view').innerHTML = `<div class="empty"><span class="spin"></span> ${nyala ? 'Menyiapkan data simulasi…' : 'Memuat data asli…'}</div>`;
    await start();
  } catch (e) { console.error(e); toast('Gagal berpindah mode: ' + e.message); }
}

function formSandi() {
  openDrawer(`<div class="card-h"><span class="ico-badge" style="--c:#0ea5e9">${icon('gear')}</span><div><h3>Ganti kata sandi</h3><div class="sub">${esc(DB.user.email)} · alamat email hanya bisa diubah admin</div></div><div class="sp"></div><button class="btn ghost" data-close>${icon('close')}</button></div>
    <form id="gs" style="display:grid;gap:10px;margin-top:12px">${kolomSandi('gs-l', 'Kata sandi sekarang')}${kolomSandi('gs-b', 'Kata sandi baru, minimal 8 karakter')}${kolomSandi('gs-u', 'Ulangi kata sandi baru')}<div class="muted small" id="gs-msg"></div>
    <div class="drawer-act"><div class="sp"></div><button type="button" class="btn ghost" data-close>Batal</button><button class="btn pri" type="submit">${icon('check')} Simpan kata sandi</button></div></form>`, (dr) => {
    pasangMata(dr);
    dr.querySelector('#gs').onsubmit = async ev => {
      ev.preventDefault(); const l = dr.querySelector('#gs-l').value, b = dr.querySelector('#gs-b').value, u = dr.querySelector('#gs-u').value, msg = dr.querySelector('#gs-msg');
      if (b.length < 8) { msg.textContent = 'Kata sandi baru minimal 8 karakter.'; return; }
      if (b !== u) { msg.textContent = 'Ulangan kata sandi baru tidak sama.'; return; }
      if (b === l) { msg.textContent = 'Kata sandi baru harus berbeda dari yang sekarang.'; return; }
      try { await DB.gantiSandi(l, b); } catch (e) { msg.textContent = /wrong-password|invalid-credential|invalid-login/.test(e.code || '') ? 'Kata sandi sekarang tidak cocok.' : 'Gagal mengganti: ' + e.message; return; }
      const em = DB.user.email.toLowerCase(), a = S.pengguna.find(x => (x.email || '').toLowerCase() === em);
      if (a) { a.sandiDiubah = new Date().toISOString(); await save('pengguna', a); }
      await addLog('Mengganti kata sandi akun');
      closeDrawer(); toast('Kata sandi berhasil diganti.'); route_();
    };
  });
}

/* Penanda per perangkat bahwa pengguna sudah punya sandi sendiri; cadangan bila dokumen pengguna tidak bisa ditulis oleh akunnya. */
const kunciSandi = () => 'kurekam_sandi_' + (DB.user ? DB.user.uid : '');
const tandaiSandiSendiri = () => { try { localStorage.setItem(kunciSandi(), '1'); } catch (e) { /* abaikan */ } };
/* Menulis penanda ke dokumen pengguna tanpa pesan galat: akun biasa hanya bisa menulis bila aturan Firestore terbaru sudah dipasang. */
async function catatSandiDiubah() {
  if (!ctx.akun) return; const lama = ctx.akun.sandiDiubah; ctx.akun.sandiDiubah = new Date().toISOString();
  try { await DB.put('pengguna', ctx.akun, S.pengguna); } catch (e) { ctx.akun.sandiDiubah = lama; console.warn('Penanda sandi belum bisa disimpan ke basis data (aturan Firestore belum diperbarui):', e.message || e); }
}
const sudahSandiSendiri = () => { try { return localStorage.getItem(kunciSandi()) === '1'; } catch (e) { return false; } };
/* Pengguna yang masih memakai kata sandi awal (sama dengan email) wajib menggantinya sebelum memakai aplikasi. */
function wajibGantiSandi() {
  return new Promise(resolve => {
    const v = $('#view'), em = DB.user.email.toLowerCase();
    v.innerHTML = `<div class="card" style="max-width:460px;margin:40px auto"><div class="card-h"><span class="ico-badge" style="--c:#f5a524">${icon('gear')}</span><div><h3>Buat kata sandi Anda sendiri</h3><div class="sub">${esc(em)}</div></div></div>
      <p class="small" style="margin:10px 0">Ini pertama kali Anda masuk. Kata sandi awal sama dengan alamat email, jadi harus diganti dulu. Kata sandi baru hanya Anda yang tahu, admin tidak bisa melihatnya.</p>
      <form id="wg" style="display:grid;gap:10px">${kolomSandi('wg-b', 'Kata sandi baru, minimal 8 karakter')}${kolomSandi('wg-u', 'Ulangi kata sandi baru')}<div class="muted small" id="wg-msg"></div><button class="btn pri" type="submit">${icon('check')} Simpan dan lanjutkan</button><button class="btn ghost" type="button" id="wg-keluar">Bukan akun saya, keluar</button></form></div>`;
    pasangMata(v);
    v.querySelector('#wg-keluar').onclick = async () => { try { await DB.logout(); } catch (e) { /* abaikan */ } location.replace(location.pathname + '#beranda'); location.reload(); };
    v.querySelector('#wg').onsubmit = async ev => {
      ev.preventDefault(); const b = v.querySelector('#wg-b').value, u = v.querySelector('#wg-u').value, msg = v.querySelector('#wg-msg');
      if (b.length < 8) { msg.textContent = 'Kata sandi baru minimal 8 karakter.'; return; }
      if (b !== u) { msg.textContent = 'Ulangan kata sandi tidak sama.'; return; }
      if (b.toLowerCase() === em) { msg.textContent = 'Kata sandi baru tidak boleh sama dengan alamat email.'; return; }
      try { await DB.gantiSandi(em, b); } catch (e) {
        /* Kata sandi awal sudah tidak berlaku (pernah diganti, tetapi penandanya tidak sempat tersimpan): anggap sudah punya sandi sendiri. */
        if (/wrong-password|invalid-credential|invalid-login/.test(e.code || '') && DB.masukDenganSandiSendiri == null) { tandaiSandiSendiri(); toast('Kata sandi Anda sudah pernah diganti. Silakan lanjut.'); resolve(); return; }
        msg.textContent = /requires-recent-login|invalid-credential|wrong-password/.test(e.code || '') ? 'Sesi masuk sudah terlalu lama. Tekan Bukan akun saya, keluar, lalu masuk lagi dan ganti kata sandi segera.' : 'Gagal menyimpan: ' + e.message; return; }
      tandaiSandiSendiri(); await catatSandiDiubah(); try { await addLog('Mengganti kata sandi awal'); } catch (e) { /* abaikan */ }
      toast('Kata sandi tersimpan.'); resolve();
    };
  });
}

/** Memuat data lalu menampilkan halaman. Dipanggil boot.js setelah pengguna masuk. */
let pantau = false;
document.addEventListener('change', (ev) => { if (ev.target && ev.target.type === 'file') tandaiImpor(); }, true);
window.addEventListener('unhandledrejection', (ev) => { if (ev.reason instanceof GerbangError) { ev.preventDefault(); toast(ev.reason.message); } });
/* Migrasi data hanya oleh akun pengelola, apa pun peran yang sedang dipilih di layar (pengelola sering berpindah peran untuk menguji). */
const bolehMigrasi = () => (ctx.izin && ctx.izin.length ? ctx.izin : [ctx.role]).some(r => ['admin', 'developer', 'wadir'].includes(r));
/* Mode ringan (akun yang hanya berperan dosen): data lengkap baru dimuat ketika menu di luar RUTE_RINGAN dibuka atau ada penyimpanan,
   agar titik pulih dan cadangan prodi tidak pernah dibuat dari data sebagian. */
let lean = false, penuhP = null, fase2 = Promise.resolve(), fase2Selesai = () => {};
export const modeRingan = () => lean;
function muatPenuh() {
  if (!lean) return Promise.resolve();
  if (!penuhP) penuhP = (async () => {
    await fase2;
    if (!lean) return;
    tampilBannerSegar(true, 'Memuat data lengkap…');
    try { const d = await DB.loadAll(); load(d); lean = false; try { DB.simpanCache(d, null); } catch (x) { /* abaikan */ } }
    finally { tampilBannerSegar(false); }
  })().catch(e => { penuhP = null; throw e; });
  return penuhP;
}
function tampilBannerSegar(nyala, teks) {
  let b = document.getElementById('segar');
  if (!nyala) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'segar'; b.setAttribute('role', 'status'); b.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:9999;background:#0f766e;color:#fff;padding:8px 14px;border-radius:999px;font-size:13px;box-shadow:0 4px 14px rgba(0,0,0,.25)'; document.body.appendChild(b); }
  b.textContent = teks || 'Menyegarkan data dari server. Sementara ini tampilan hanya dapat dibaca.';
}
export async function start() {
  await cekDeveloper();
  if (dalamSimulasi()) DB.useLocal();
  /* Tampil cepat: salinan data terakhir akun ini ditampilkan lebih dulu (hanya baca), lalu data terbaru dibaca dari server dan menggantikannya.
     Selama itu penulisan ke basis data ditolak agar data lama tidak menimpa data baru, dan migrasi tidak berjalan di atas data lama. */
  let d, salinan = null, ringanId = null;
  lean = false; penuhP = null; fase2 = new Promise(r => { fase2Selesai = r; });
  if (!dalamSimulasi() && DB.mode === 'firebase') {
    try { salinan = await DB.bacaCache(); } catch (e) { salinan = null; }
    if (salinan && salinan.mk && salinan.mk.length) {
      try {
        DB.dariCache = true; lean = salinan.__ringan ? String(salinan.__ringan).split(':')[0] : false; load(salinan); terapkanAkun();
        if (!pantau) { pantau = true; window.addEventListener('hashchange', route_); }
        tampilBannerSegar(true); route_();
      } catch (e) { console.warn('Salinan lokal tidak dipakai:', e.message || e); DB.dariCache = false; salinan = null; lean = false; tampilBannerSegar(false); }
    } else salinan = null;
  }
  /* Akun yang hanya berperan dosen: muat ringan (data RPS miliknya); gagal apa pun kembali ke muat lengkap. */
  if (!dalamSimulasi() && DB.mode === 'firebase' && !sidikDev) {
    try { const u = await DB.akunSendiri(); if (u && (u.peran || []).length === 1) { if (u.peran[0] === 'dosen' && u.dosen) ringanId = 'dosen:' + u.dosen; else if (u.peran[0] === 'prodi' && u.prodi) ringanId = 'prodi:' + u.prodi; } } catch (e) { ringanId = null; }
  }
  try {
    if (ringanId) { try { d = await DB.loadRingan(ringanId); lean = ringanId.split(':')[0]; } catch (e) { console.warn('Muat ringan gagal, memakai muat lengkap:', e.message || e); ringanId = null; lean = false; d = null; } }
    if (!d) d = await DB.loadAll();
    lean = ringanId ? ringanId.split(':')[0] : false;
    try { DB.simpanCache(d, ringanId ? ringanId : null); } catch (x) { /* abaikan */ } DB.dariCache = false; tampilBannerSegar(false);
  }
  catch (e) {
    fase2Selesai();
    if (salinan) { tampilBannerSegar(false); toast('Data terbaru belum dapat dibaca dari server. Tampilan masih dari salinan terakhir dan hanya dapat dibaca; muat ulang halaman.'); return; }
    /* Aturan Firestore belum mengizinkan koleksi kur23_: kembali ke Kurikulum 2027 agar aplikasi tetap bisa dipakai. */
    if (DB.kurikulum === '2023' && /permission/i.test(String(e && e.message))) { DB.setKurikulum('2027'); try { localStorage.setItem('kurekam_k23_ditolak', '1'); } catch (x) { /* abaikan */ } location.reload(); return; }
    throw e;
  }
  try { if (localStorage.getItem('kurekam_k23_ditolak')) { localStorage.removeItem('kurekam_k23_ditolak'); setTimeout(() => toast('Kurikulum 2023 belum bisa dibuka: aturan Firestore untuk koleksi kur23_ belum dipasang. Aplikasi kembali ke Kurikulum 2027.'), 800); } } catch (x) { /* abaikan */ }
  const st = d.settings && d.settings[0];
  /* Pengaman data: di Firebase, data contoh hanya boleh ditulis bila basis data benar-benar kosong.
     Data yang sudah diisi pengguna tidak pernah ditimpa otomatis, termasuk saat versi data contoh naik atau saat pemuatan sebagian gagal. */
  const kosong = Object.keys(d).every(c => !(d[c] || []).length || c === 'pengguna' || c === 'log');
  const k23 = DB.kurikulum === '2023';
  /* Firestore: data contoh TIDAK PERNAH ditulis otomatis. Hasil baca yang tampak kosong dapat berasal dari kegagalan baca atau cache, dan penulisan data contoh akan menghapus seluruh data kerja. */
  const bolehSeed = k23 ? false : DB.mode !== 'firebase' ? (!d.mk.length || !st || (st.seedVersi || 0) < APP.seedVersi) : false;
  if (DB.mode === 'firebase' && kosong && !k23) { console.warn('Basis data tampak kosong; data contoh tidak ditulis otomatis.'); try { toast('Basis data tampak kosong. Data tidak diubah. Muat ulang halaman; bila tetap kosong, hubungi pengelola.'); } catch (x) { /* abaikan */ } }
  if (DB.mode === 'firebase' && !kosong && (!st || (st.seedVersi || 0) < APP.seedVersi)) console.warn('Versi data contoh lebih baru, tetapi data Firebase tidak ditimpa.');
  /* Kurikulum 2023 dimulai kosong (tanpa data contoh); hanya koleksi bersama yang diisi bila belum ada sama sekali. */
  if (k23 && DB.mode !== 'firebase' && !(d.prodi || []).length) { const b = buildSeed(); for (const c of ['prodi', 'dosen', 'riset']) { d[c] = b[c] || []; await DB.replaceAll(c, d[c]); } }
  if (bolehSeed) { const simpan = d.pengguna || []; d = buildSeed(); d.pengguna = simpan; for (const c of Object.keys(d)) { if (c !== 'pengguna') await DB.replaceAll(c, d[c]); } }
  /* kode prodi Logistik: LO diganti LG. Penggantian dilakukan di memori setiap kali muat; penulisan ke basis data hanya oleh admin. */
  const migLG = migrasiLG(d);
  if (ctx.prodi === 'LO') ctx.prodi = 'LG';
  if (/-LO-|^LO-/.test(ctx.dosen || '')) ctx.dosen = ctx.dosen.replace(/\bLO\b/, 'LG');
  saveCtx();
  /* migrasi ringan: RPS contoh mendapat isian integrasi penelitian dan PKM tanpa menghapus data pengguna */
  if (!ringanId && st && !st.integ5 && d.rps.length && !d.rps.some(r => (r.pertemuan || []).some(p => p.integ))) {
    const fresh = buildSeed(); let n = 0;
    for (const r of d.rps) { const f = fresh.rps.find(x => x.id === r.id); if (!f || !(f.pertemuan || []).some(p => p.integ)) continue; r.penelitian = r.penelitian || f.penelitian || ''; r.pkm = r.pkm || f.pkm || ''; (r.pertemuan || []).forEach((p, i) => { const q = (f.pertemuan || [])[i]; if (q && q.integ && !p.integ) { p.integ = q.integ; p.integUraian = q.integUraian || ''; } }); n++; }
    if (n) await DB.replaceAll('rps', d.rps);
  }
  if (st && !st.integ5) { st.integ5 = true; await DB.replaceAll('settings', [st]); }
  load(d);
  /* Visi institusi resmi: teks bawaan lama diganti visi PEM Akamigas; visi yang sudah diubah pengguna dipertahankan. */
  { const VISI_LAMA = 'Menjadi pusat pendidikan vokasi energi dan sumber daya mineral yang unggul dan berdaya saing global.', VISI = 'Menjadi Politeknik Energi dan Mineral Terbaik di Indonesia serta Berstandar Internasional.';
    for (const p of S.prodi) if (p.visi === VISI_LAMA) { p.visi = VISI; try { await DB.put('prodi', p, S.prodi); } catch (e) { /* hanya di memori bila tidak berhak menulis */ } } }
  /* Pedoman 2027: nilai bawaan lama yang belum pernah diubah pengguna diganti nilai pedoman; nilai yang sudah diubah dipertahankan. */
  if (S.settings.pedoman !== 2027) {
    const u = S.settings.param || {}, KR = { 6: [16, 6, 7, 9, 10, 7, 10], 7: [20, null, null, null, null, null, null] };
    if (u.kerangka) ['6', '7'].forEach(s => { if (u.kerangka[s] && JSON.stringify(u.kerangka[s]) === JSON.stringify(KR[s])) delete u.kerangka[s]; });
    if (u.kerangka && !Object.keys(u.kerangka).length) delete u.kerangka;
    if (u.piMinNilai === 60) delete u.piMinNilai;
    S.settings.param = u; S.settings.pedoman = 2027; setKodeBaku(param(S).kodeBaku);
    if (['admin', 'developer'].includes(ctx.role) || !DB.tersambung) { try { await DB.replaceAll('settings', [Object.assign({ id: 'app' }, S.settings)]); } catch (e) { /* abaikan */ } }
  }
  terapkanAkun();
  if (migLG.length && ['admin', 'developer'].includes(ctx.role)) {
    try { for (const c of migLG) await DB.replaceAll(c, d[c]); await addLog('Kode prodi Logistik diseragamkan dari LO menjadi LG'); toast('Kode prodi Logistik kini LG di basis data.'); }
    catch (e) { console.warn('Penyeragaman LG ke basis data gagal:', e.message); }
  }
  /* Kode prodi usulan (keputusan 2 Des 2026): Lepas Pantai memakai OF (Offshore), K3 memakai FS (Fire Safety). Kode lama LP dan KS diganti sekali oleh pengelola, semua rujukan ikut pindah. */
  try {
    if (bolehMigrasi() && !dalamSimulasi()) {
      for (const [dari, ke] of [['LP', 'OF'], ['KS', 'FS']]) {
        try { const n = await ubahKodeProdi(dari, ke); if (n != null) toast(`Kode prodi ${dari} diganti menjadi ${ke} (${n} dokumen).`); }
        catch (e) { console.warn('Penggantian kode prodi dilewati:', e.message || e); toast(`Kode prodi ${dari} belum dapat diganti: ` + (e.message || e)); }
      }
    }
  } catch (e) { console.warn('Penggantian kode prodi dilewati:', e.message || e); }
  /* 2 Des 2026: prodi K3 (FS) ternyata D3. Prodi usulan KS yang telanjur dibuat sebagai D4 dijadikan D3 sekali saja (hanya akun pengelola; data lain tidak diubah). */
  try {
    const ks = S.prodi.find(x => x.id === 'FS' && x.usulan && x.jenjang === 'D4' && !x.jenjangDipilih);
    if (ks && bolehMigrasi() && !dalamSimulasi()) {
      ks.jenjang = 'D3'; ks.kelas = { ...(ks.kelas || {}), 4: 0 }; ks.jenjangDipilih = true;
      if (S.settings.paramProdi && S.settings.paramProdi.FS) { delete S.settings.paramProdi.FS; await saveSettings(); }
      await save('prodi', ks, 'Prodi K3 (FS) diubah menjadi D3 (6 semester)');
      toast('Prodi K3 (FS) diubah menjadi D3 (6 semester).');
    }
  } catch (e) { console.warn('Perubahan FS ke D3 dilewati:', e.message || e); }
  /* Nama resmi prodi usulan (surat usulan pembukaan prodi baru, 4 Nov 2026): nama bawaan lama diganti sekali, hanya pada prodi usulan yang namanya belum diubah. */
  try {
    const BARU = { EB: ['Teknologi Rekayasa Energi Baru Terbarukan', ['Teknologi Rekayasa Energi Baru Terbarukan']], FS: ['Keselamatan dan Kesehatan Kerja (K3) Migas', ['Keselamatan dan Kesehatan Kerja']], OF: ['Rekayasa Energi Lepas Pantai', ['Teknik Lepas Pantai (Offshore Engineering)', 'Rekayasa Energi Lepas Pantai']], PM: ['Teknik Pengolahan Migas', ['Teknologi Pengolahan Minyak dan Gas']] };
    if (bolehMigrasi() && !dalamSimulasi()) {
      for (const p of S.prodi.filter(x => x.usulan && BARU[x.id] && BARU[x.id][1].includes(x.nama) && x.nama !== BARU[x.id][0])) { p.nama = BARU[p.id][0]; await save('prodi', p, `Nama prodi usulan ${p.id} disesuaikan dengan surat usulan`); }
    }
  } catch (e) { console.warn('Penyesuaian nama prodi usulan dilewati:', e.message || e); }
  /* 3 Des 2026: tiga usulan revisi contoh (REV-001 sampai REV-003) dan status "diajukan" milik TP adalah data contoh bawaan, bukan isian prodi. Dibersihkan sekali oleh pengelola, hanya bila isinya masih persis contoh. */
  try {
    if (bolehMigrasi() && !dalamSimulasi() && DB.mode === 'firebase') {
      const CONTOH_REV = { 'REV-001': 'Menggabungkan Metode Penelitian ke dalam Capstone Design I', 'REV-002': 'Menambah CPL keterampilan khusus tentang transisi energi dan biorefinery', 'REV-003': 'Memindahkan Pemasaran Digital dari semester 6 ke semester 5' };
      for (const r of S.revisi.filter(x => CONTOH_REV[x.id] === x.uraian && /^Tim Kurikulum /.test(x.oleh || ''))) await remove('revisi', r.id, `Hapus usulan revisi contoh ${r.id}`);
      const tp = S.prodi.find(x => x.id === 'TP');
      if (tp && tp.status === 'diajukan' && !tp.sahTgl && S.cpl.some(c => c.prodi === 'TP' && c.contoh)) { tp.status = 'draf'; await save('prodi', tp, 'Status TP dikembalikan ke Draf (diajukan berasal dari data contoh)'); }
    }
  } catch (e) { console.warn('Pembersihan usulan contoh dilewati:', e.message || e); }
  /* Masuk dengan kata sandi selain sandi awal berarti pengguna sudah punya sandi sendiri (mis. lewat email atur ulang): tidak perlu dipaksa mengganti */
  if (ctx.akun && ctx.akun.sandiAwal && !ctx.akun.sandiDiubah && DB.user && DB.masukDenganSandiSendiri === true) { tandaiSandiSendiri(); await catatSandiDiubah(); }
  /* Ganti sandi bersifat pilihan (keputusan 2 Des 2026): tidak ada layar wajib ganti, jadi refresh tidak pernah meminta sandi. Pengingat tampil sebagai banner. */
  mulaiJejak();
  if (!ringanId) import('./pulih.js').then(m => m.titikHarian()).catch(() => { });
  try { document.addEventListener('visibilitychange', () => { if (document.hidden) siramTitikTertunda(); }); } catch (e) { /* abaikan */ }
  if (!pantau) { pantau = true; window.addEventListener('hashchange', route_); }
  if (ringanId && !(location.hash || '').replace(/^#\/?/, '')) { try { history.replaceState(null, '', location.pathname + location.search + (lean === 'prodi' ? '#mk' : '#rps')); } catch (e) { /* abaikan */ } }
  fase2Selesai();
  route_();
}

export { icon };
