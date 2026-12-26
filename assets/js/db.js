/* KUREKAM · Lapisan database
   - Mode "firebase": Cloud Firestore (pola sama dengan SIMANTAP; koleksi berawalan "kur_").
   - Mode "local": localStorage peramban (demo/offline).
   Seluruh data dimuat ke memori saat mulai; setiap perubahan ditulis per dokumen. */
import { FIREBASE_CONFIG } from './config.js';
import { RINGAN_PER_PRODI } from './ringan.js';

export const COLLECTIONS = ['prodi', 'dosen', 'pl', 'cpl', 'pi', 'capaian', 'tl', 'capstone', 'lulusan', 'ab', 'real', 'bok', 'bk', 'mk', 'cpmk', 'sub', 'rps', 'tugas', 'revisi', 'lama', 'ajar', 'jadwal', 'riset', 'minta', 'pengguna', 'log', 'settings'];
const LS = 'kurekam_';
const LS_KUR = 'kurekam_kurikulum';
/* Kurikulum aktif: '2027' (utama) atau '2023' (data terpisah, awalan kur23_). Koleksi bersama dipakai kedua kurikulum. */
export const KUR_BERSAMA = ['prodi', 'dosen', 'riset', 'pengguna', 'log', 'sesi', 'jejak', 'aktivitas'];
let kurAktif = (() => { try { return localStorage.getItem(LS_KUR) === '2023' ? '2023' : '2027'; } catch (e) { return '2027'; } })();
const terpisah = (col) => kurAktif === '2023' && !KUR_BERSAMA.includes(col);
const nm = (col) => (terpisah(col) ? 'kur23_' : 'kur_') + col;
const lk = (col) => (terpisah(col) ? 'kurekam23_' : LS) + col;
const lkx = (col) => (terpisah(col) ? 'kurekam23_' : LS) + 'x_' + col;
const LS_FBCFG = 'kurekam_firebase_config';
const FB_VER = '10.12.2';

let mode = 'local', fs = null, auth = null, user = null, lastError = null;

/* Akun simulasi pimpinan (Kepala Badan): nama pengguna tetap, bukan akun Firebase. Hanya membuka data contoh di memori peramban,
   tidak pernah tersambung ke Firestore, dan tidak menampilkan menu pengguna atau basis data. Sandi disimpan sebagai sidik. */
const SIM_AKUN = { nama: 'ujicoba', sidik: '8e2c9da7832c61177e1343ee759d24db8eb8f8096ceef5f819c0aa9e108458cb' };
const SIM_AKUN_KEY = 'kurekam_akun_simulasi';
let akunSim = false;

function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.async = false; s.src = src; s.onload = res; s.onerror = () => rej(new Error('Gagal memuat ' + src));
    document.head.appendChild(s);
  });
}
/* Penyimpanan peramban diganti memori selama akun simulasi dipakai, sehingga data contoh tidak tercampur dan hilang saat keluar. */
const memori = {};
function lsGet(k) { if (akunSim) return k in memori ? memori[k] : null; try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { if (akunSim) { memori[k] = v; return true; } try { localStorage.setItem(k, v); return true; } catch (e) { lastError = 'Penyimpanan lokal penuh atau terblokir'; return false; } }
/* ---- Salinan data di peramban (IndexedDB) agar masuk terasa cepat: ditampilkan lebih dulu, lalu disegarkan dari server. Hanya untuk Firestore, per akun dan per kurikulum; dihapus saat keluar. ---- */
const CACHE_DB = 'kurekam_salinan', CACHE_TTL = 3 * 24 * 3600 * 1000;
let cacheAktif = false;
const tulisOk = () => { if (cacheAktif) throw new Error('Data sedang disegarkan dari server. Tunggu beberapa detik lalu coba lagi.'); };
const idbBuka = () => new Promise((res, rej) => { try { const r = indexedDB.open(CACHE_DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } });
const idbOp = async (mode, fn) => { const db = await idbBuka(); try { return await new Promise((res, rej) => { const tx = db.transaction('s', mode), st = tx.objectStore('s'), rq = fn(st); tx.oncomplete = () => res(rq ? rq.result : undefined); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); }); } finally { db.close(); } };
const kunciCache = () => kurAktif + ':' + (user ? user.uid : '');

export function getFirebaseConfig() {
  try { const c = JSON.parse(lsGet(LS_FBCFG) || 'null'); if (c && c.projectId) return c; } catch (e) { /* abaikan */ }
  return FIREBASE_CONFIG.projectId ? FIREBASE_CONFIG : null;
}
export function saveFirebaseConfig(cfg) {
  try { cfg ? localStorage.setItem(LS_FBCFG, JSON.stringify(cfg)) : localStorage.removeItem(LS_FBCFG); } catch (e) { /* abaikan */ }
}

/** Tautan pengaturan untuk perangkat lain: ?fb=<konfigurasi>. Disimpan di peramban lalu dihapus dari alamat. */
export function buatTautanFirebase() {
  const c = getFirebaseConfig(); if (!c) return '';
  const b = btoa(unescape(encodeURIComponent(JSON.stringify(c))));
  return `${location.origin}${location.pathname}?fb=${encodeURIComponent(b)}#beranda`;
}
export function terimaTautanFirebase() {
  try {
    const q = new URLSearchParams(location.search), v = q.get('fb'); if (!v) return false;
    const c = JSON.parse(decodeURIComponent(escape(atob(v))));
    if (c && c.projectId && c.apiKey) { saveFirebaseConfig(c); q.delete('fb'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); return true; }
  } catch (e) { console.warn('Tautan pengaturan tidak valid'); }
  return false;
}

async function initFirebase(cfg) {
  const base = `https://www.gstatic.com/firebasejs/${FB_VER}/`;
  /* diunduh bersamaan; async=false menjaga urutan eksekusi (app lebih dulu) */
  await Promise.all(['firebase-app-compat.js', 'firebase-firestore-compat.js', 'firebase-auth-compat.js'].map(f => loadScript(base + f)));
  const app = window.firebase.apps.length ? window.firebase.app() : window.firebase.initializeApp(cfg);
  fs = app.firestore(); auth = app.auth();
  /* Sesi masuk harus bertahan saat halaman di-refresh: paksa penyimpanan permanen, bila terblokir (peramban dalam aplikasi, mode privat) turun ke sesi tab. */
  const P = window.firebase.auth.Auth.Persistence;
  try { await auth.setPersistence(P.LOCAL); } catch (e) { try { await auth.setPersistence(P.SESSION); } catch (x) { /* abaikan */ } }
  /* Status awal bisa null sebentar sebelum sesi tersimpan selesai dipulihkan: tunggu sampai ada pengguna atau sampai batas waktu. */
  user = await new Promise(res => {
    let selesai = false; const akhir = u => { if (selesai) return; selesai = true; try { off(); } catch (e) { /* abaikan */ } clearTimeout(t); res(u); };
    const off = auth.onAuthStateChanged(u => { if (u) akhir(u); });
    const t = setTimeout(() => akhir(auth.currentUser || null), 700);
    if (auth.currentUser) akhir(auth.currentUser);
  });
}

let sandiPakai = null;
export const DB = {
  get mode() { return mode; },
  get user() { return user; },
  get error() { return lastError; },
  get needLogin() { return mode === 'firebase' && !user; },
  /** Akun simulasi: true bila nama pengguna dan sandi cocok; data contoh dibuka di memori saja. */
  get akunSimulasi() { return akunSim; },
  async masukSimulasi(nama, sandi) {
    if (String(nama || '').trim().toLowerCase() !== SIM_AKUN.nama) return false;
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(SIM_AKUN.nama + ':' + String(sandi || '').trim().toLowerCase()));
    if (Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('') !== SIM_AKUN.sidik) throw Object.assign(new Error('Sandi akun simulasi tidak cocok'), { code: 'auth/wrong-password' });
    try { sessionStorage.setItem(SIM_AKUN_KEY, '1'); } catch (e) { /* abaikan */ }
    this.bukaSimulasi(); return true;
  },
  /** Halaman dimuat ulang pada tab yang sama: tetap di akun simulasi (data contoh dimulai dari awal). */
  lanjutSimulasi() { let ada = false; try { ada = sessionStorage.getItem(SIM_AKUN_KEY) === '1'; } catch (e) { /* abaikan */ } if (ada) this.bukaSimulasi(); return ada; },
  bukaSimulasi() { akunSim = true; mode = 'local'; user = null; kurAktif = '2027'; },
  keluarSimulasi() { try { sessionStorage.removeItem(SIM_AKUN_KEY); } catch (e) { /* abaikan */ } },
  /** Kata sandi awal = email huruf kecil. Bila gagal karena huruf besar otomatis atau spasi dari papan ketik HP, dicoba sekali lagi dalam bentuk rapi. */
  async login(email, pass) {
    email = String(email || '').trim().toLowerCase();
    try { const r = await auth.signInWithEmailAndPassword(email, pass); user = r.user; sandiPakai = pass; return user; }
    catch (e) {
      const rapi = String(pass || '').trim().toLowerCase();
      if (rapi && rapi !== pass && /wrong-password|invalid-credential|invalid-login/.test(e.code || '')) { const r = await auth.signInWithEmailAndPassword(email, rapi); user = r.user; sandiPakai = rapi; return user; }
      throw e;
    }
  },
  /** true bila sesi ini masuk dengan kata sandi yang BUKAN kata sandi awal (berarti pengguna sudah punya kata sandi sendiri, misalnya lewat email atur ulang); null bila tidak diketahui (sesi tersimpan). */
  get masukDenganSandiSendiri() { return user && sandiPakai != null ? String(sandiPakai).trim().toLowerCase() !== String(user.email || '').toLowerCase() : null; },
  async logout() { await this.hapusCache(); if (auth) await auth.signOut(); user = null; sandiPakai = null; },
  /** Periksa kata sandi akun yang sedang masuk (untuk tindakan berisiko). Di luar Firestore selalu true. */
  async verifikasiSandi(pass) {
    if (mode !== 'firebase') return true;
    if (!user || !pass) return false;
    try { await user.reauthenticateWithCredential(window.firebase.auth.EmailAuthProvider.credential(user.email, String(pass))); return true; }
    catch (e) { return false; }
  },
  /** Ganti kata sandi akun yang sedang masuk. Kata sandi lama diminta ulang demi keamanan. */
  async gantiSandi(lama, baru) {
    /* Sesi yang baru masuk boleh langsung mengganti sandi. Verifikasi ulang hanya bila Firebase memintanya. */
    try { await user.updatePassword(baru); return; }
    catch (e) { if (e.code !== 'auth/requires-recent-login') throw e; }
    const cred = window.firebase.auth.EmailAuthProvider.credential(user.email, sandiPakai || lama);
    await user.reauthenticateWithCredential(cred); await user.updatePassword(baru);
  },
  /** Firebase mengirim email berisi tautan untuk membuat kata sandi baru. */
  async kirimReset(email) {
    /* Setelah mengatur sandi baru, tombol lanjut di halaman Firebase kembali ke aplikasi. Bila domain belum diizinkan Firebase, kirim tanpa tautan lanjut. */
    try { await auth.sendPasswordResetEmail(email, { url: location.origin + location.pathname }); }
    catch (e) { if (/unauthorized-continue-uri|invalid-continue-uri|missing-continue-uri/.test(e.code || '')) await auth.sendPasswordResetEmail(email); else throw e; }
  },
  /** Membuat akun masuk baru lewat aplikasi kedua agar sesi admin tidak tergantikan. */
  async buatAkun(email, sandi) {
    const fb = window.firebase, nama = 'kurekam-daftar';
    const app2 = fb.apps.find(a => a.name === nama) || fb.initializeApp(fb.app().options, nama);
    try { await app2.auth().createUserWithEmailAndPassword(email, sandi); return 'baru'; }
    catch (e) { if (e.code === 'auth/email-already-in-use') return 'ada'; throw e; }
    finally { try { await app2.auth().signOut(); } catch (e) { /* abaikan */ } }
  },
  useLocal() { mode = 'local'; },
  /** Kembali ke Firestore setelah mode simulasi developer. Hanya bila Firebase sudah terhubung. */
  useFirebase() { if (fs && auth) mode = 'firebase'; return mode; },
  get kurikulum() { return kurAktif; },
  /** Ganti kurikulum aktif lalu muat ulang halaman (data tiap kurikulum terpisah). */
  setKurikulum(k) { try { localStorage.setItem(LS_KUR, k === '2023' ? '2023' : '2027'); } catch (e) { /* abaikan */ } },
  get tersambung() { return !!(fs && auth); },
  async init() {
    const cfg = getFirebaseConfig();
    if (cfg) {
      try { await initFirebase(cfg); mode = 'firebase'; }
      catch (e) { lastError = e.message || String(e); mode = 'local'; console.warn('Firestore tidak tersedia, memakai database lokal:', lastError); }
    }
    return mode;
  },
  get dariCache() { return cacheAktif; },
  set dariCache(v) { cacheAktif = !!v; },
  /** Salinan data terakhir akun ini (null bila tidak ada, kedaluwarsa, atau bukan mode Firestore). Akun pengguna hanya memuat milik sendiri. */
  async bacaCache() {
    if (mode !== 'firebase' || !user) return null;
    try { const r = await idbOp('readonly', st => st.get(kunciCache())); if (!r || !r.d || Date.now() - r.t > CACHE_TTL) return null; return Object.assign({}, r.d, { __ringan: r.ringan || null }); } catch (e) { return null; }
  },
  async simpanCache(d, ringan) {
    if (mode !== 'firebase' || !user) return;
    try { const o = {}; Object.keys(d).forEach(c => { if (c === 'log') return; o[c] = c === 'pengguna' ? (d[c] || []).filter(x => (x.email || '').toLowerCase() === (user.email || '').toLowerCase()) : d[c]; }); await idbOp('readwrite', st => st.put({ t: Date.now(), d: o, ringan: ringan || null }, kunciCache())); } catch (e) { /* abaikan: salinan hanya pemercepat */ }
  },
  async hapusCache() { try { await new Promise(res => { const r = indexedDB.deleteDatabase(CACHE_DB); r.onsuccess = r.onerror = r.onblocked = () => res(); }); } catch (e) { /* abaikan */ } },
  /** Dokumen akun milik pengguna yang sedang masuk (untuk memilih mode muat), atau null. */
  async akunSendiri() {
    if (mode !== 'firebase' || !user || !user.email) return null;
    try { const sn = await fs.collection('kur_pengguna').doc('U-' + user.email.toLowerCase().replace(/[^a-z0-9]/g, '_')).get(); return sn.exists ? sn.data() : null; } catch (e) { return null; }
  },
  /** Mode ringan. spek = 'dosen:<id dosen>' (data RPS miliknya) atau 'prodi:<kode prodi>' (data kurikulum prodinya). Koleksi lain dikembalikan kosong (lihat ringan.js). */
  async loadRingan(spek) {
    const [jenis, id] = String(spek).split(':');
    const out = {}, per = {}, t0 = Date.now(), ref = (c) => fs.collection(nm(c));
    COLLECTIONS.forEach(c => { out[c] = []; });
    const baca = async (c, q) => { const tc = Date.now(), sn = await (q || ref(c)).get({ source: 'server' }), a = sn.docs.map(d => d.data()); out[c] = (out[c] || []).concat(a); per[c] = { n: out[c].length, ms: Date.now() - tc }; };
    const potong = (a, n) => { const r = []; for (let i = 0; i < a.length; i += n) r.push(a.slice(i, i + n)); return r; };
    const dedup = (c) => { const lihat = new Set(); out[c] = out[c].filter(t => { if (lihat.has(t.id)) return false; lihat.add(t.id); return true; }); };
    let prodis;
    if (jenis === 'prodi') {
      await Promise.all([baca('prodi'), baca('dosen'), baca('settings'), baca('riset'), baca('tugas', ref('tugas').where('prodi', '==', id))]);
      prodis = [id];
      await Promise.all(RINGAN_PER_PRODI.map(c => baca(c, ref(c).where('prodi', 'in', prodis))));
      await Promise.all(potong(out.mk.map(m => m.id), 10).map(g => baca('rps', ref('rps').where('mk', 'in', g))));
    } else {
      await Promise.all([baca('prodi'), baca('dosen'), baca('settings'), baca('tugas', ref('tugas').where('dosen', '==', id)), baca('riset', ref('riset').where('dosen', '==', id))]);
      if (out.tugas.some(t => !t.prodi)) throw new Error('Penugasan tanpa prodi: memakai muat lengkap.');
      prodis = Array.from(new Set(out.tugas.map(t => t.prodi).filter(Boolean)));
      const mkIds = Array.from(new Set(out.tugas.map(t => t.mk).filter(Boolean))), kerja = [];
      potong(prodis, 10).forEach(g => RINGAN_PER_PRODI.forEach(c => kerja.push(baca(c, ref(c).where('prodi', 'in', g)))));
      potong(mkIds, 10).forEach(g => { kerja.push(baca('rps', ref('rps').where('mk', 'in', g))); kerja.push(baca('tugas', ref('tugas').where('mk', 'in', g))); });
      await Promise.all(kerja); dedup('tugas');
    }
    const akun = await this.akunSendiri(); out.pengguna = akun ? [akun] : [];
    this.ukurMuat = { ms: Date.now() - t0, dok: Object.values(out).reduce((a, x) => a + x.length, 0), per, ringan: true };
    try { console.info('KUREKAM muat data ringan:', this.ukurMuat.ms + ' ms,', this.ukurMuat.dok + ' dokumen'); } catch (e) { /* abaikan */ }
    return out;
  },
  /** Ukuran dan lama muat terakhir (untuk memantau pembacaan Firestore): { ms, dok, per: { koleksi: { n, ms } } }. */
  ukurMuat: null,
  async loadAll() {
    const out = {}, per = {}, t0 = Date.now();
    await Promise.all(COLLECTIONS.map(async (c) => {
      const tc = Date.now();
      try {
      if (mode === 'firebase') {
        /* Log aktivitas terus bertambah: cukup 400 terbaru (yang dipakai aplikasi), supaya masuk tidak makin lambat. */
        let snap; if (c === 'log') { try { snap = await fs.collection(nm(c)).orderBy('t', 'desc').limit(400).get(); } catch (e) { snap = await fs.collection(nm(c)).get({ source: 'server' }); } } else if (c === 'minta') { try { snap = await fs.collection(nm(c)).get({ source: 'server' }); } catch (e) { console.warn('Koleksi permintaan dosen belum dapat dibaca (aturan Firestore belum memuat kur_minta):', e.message); out[c] = []; return; } } else snap = await fs.collection(nm(c)).get({ source: 'server' });
        out[c] = snap.docs.map(d => d.data());
      }
      else { try { out[c] = JSON.parse(lsGet(lk(c)) || '[]'); } catch (e) { out[c] = []; } }
      } finally { per[c] = { n: (out[c] || []).length, ms: Date.now() - tc }; }
    }));
    this.ukurMuat = { ms: Date.now() - t0, dok: Object.values(per).reduce((a, x) => a + x.n, 0), per };
    try { console.info('KUREKAM muat data:', this.ukurMuat.ms + ' ms,', this.ukurMuat.dok + ' dokumen', Object.entries(per).sort((a, b) => b[1].n - a[1].n).slice(0, 8).map(([k, v]) => k + '=' + v.n + '/' + v.ms + 'ms').join(' ')); } catch (e) { /* abaikan */ }
    return out;
  },
  async put(col, doc, all) {
    tulisOk();
    if (mode === 'firebase') await fs.collection(nm(col)).doc(String(doc.id)).set(JSON.parse(JSON.stringify(doc)));
    else lsSet(lk(col), JSON.stringify(all));
  },
  /** Koleksi lintas aplikasi (SIMANTAP): nama koleksi lengkap, tanpa awalan otomatis. Hanya aktif di mode Firestore. */
  async tulisLuar(col, doc) { tulisOk(); if (mode !== 'firebase') return false; await fs.collection(col).doc(String(doc.id)).set(JSON.parse(JSON.stringify(doc))); return true; },
  async bacaLuar(col) { if (mode !== 'firebase') return []; try { const snap = await fs.collection(col).get(); return snap.docs.map(d => d.data()); } catch (e) { console.warn('Koleksi ' + col + ' tidak terbaca:', e.message); return []; } },
  async del(col, id, all) {
    tulisOk();
    if (mode === 'firebase') await fs.collection(nm(col)).doc(String(id)).delete();
    else lsSet(lk(col), JSON.stringify(all));
  },
  /** Ganti isi satu koleksi. Aman terhadap putus jaringan: dokumen baru ditulis lebih dulu, baru dokumen lama yang tidak dipakai lagi dihapus. */
  async replaceAll(col, arr) {
    tulisOk();
    if (mode === 'firebase') {
      const ref = fs.collection(nm(col)), old = await ref.get(), baru = new Set(arr.map(d => String(d.id)));
      let batch = fs.batch(), n = 0;
      const flush = async () => { await batch.commit(); batch = fs.batch(); n = 0; };
      for (const doc of arr) { batch.set(ref.doc(String(doc.id)), JSON.parse(JSON.stringify(doc))); if (++n >= 400) await flush(); }
      if (n) await flush();
      for (const d of old.docs) { if (baru.has(d.id)) continue; batch.delete(d.ref); if (++n >= 400) await flush(); }
      if (n) await batch.commit();
    } else lsSet(lk(col), JSON.stringify(arr));
  },
  /** Terapkan hanya selisih: tulis dokumen tertentu dan hapus id tertentu. Dokumen lain di koleksi (mis. unggahan orang lain yang belum termuat di peramban ini) tidak disentuh. */
  async terapkanSelisih(col, tulis, hapus, arr) {
    tulisOk();
    if (mode === 'firebase') {
      const ref = fs.collection(nm(col)); let batch = fs.batch(), n = 0;
      const flush = async () => { await batch.commit(); batch = fs.batch(); n = 0; };
      for (const doc of tulis) { batch.set(ref.doc(String(doc.id)), JSON.parse(JSON.stringify(doc))); if (++n >= 400) await flush(); }
      for (const id of hapus) { batch.delete(ref.doc(String(id))); if (++n >= 400) await flush(); }
      if (n) await batch.commit();
    } else lsSet(lk(col), JSON.stringify(arr));
  },
  /* ---- jejak aktivitas dan sesi (koleksi terpisah, tidak dimuat semua pengguna) ---- */
  async tulisJejak(col, doc) { if (mode !== 'firebase') return false; try { await fs.collection(nm(col)).doc(String(doc.id)).set(JSON.parse(JSON.stringify(doc))); return true; } catch (e) { return false; } },
  async ambilSejak(col, sejak, batas = 5000) { batas = Math.min(batas, 10000); if (mode !== 'firebase') return []; const s = await fs.collection(nm(col)).where('t', '>=', sejak).orderBy('t', 'desc').limit(batas).get(); return s.docs.map(d => d.data()); },
  async ambilSemua(col) { if (mode !== 'firebase') return []; const s = await fs.collection(nm(col)).get(); return s.docs.map(d => d.data()); },
  /** Mendengarkan dokumen baru sejak waktu tertentu (tanpa membaca ulang semuanya). Mengembalikan fungsi berhenti. */
  dengar(col, sejak, cb) { if (mode !== 'firebase') return () => {}; return fs.collection(nm(col)).where('t', '>=', sejak).onSnapshot(s => cb(s.docChanges().filter(c => c.type !== 'removed').map(c => c.doc.data())), e => console.warn('Pantau ' + col + ':', e.message)); },
  async hapusSebelum(col, sebelum, batas = 400) { if (mode !== 'firebase') return 0; const s = await fs.collection(nm(col)).where('t', '<', sebelum).limit(batas).get(); if (!s.size) return 0; const b = fs.batch(); s.docs.forEach(d => b.delete(d.ref)); await b.commit(); return s.size; },
  /* Dokumen umum untuk koleksi di luar data kurikulum (titik pulih, status cadangan). Mode lokal memakai localStorage. */
  dok: {
    async tulis(col, doc) {
      if (mode === 'firebase') { await fs.collection(nm(col)).doc(String(doc.id)).set(JSON.parse(JSON.stringify(doc))); return; }
      let m = {}; try { m = JSON.parse(lsGet(lkx(col)) || '{}'); } catch (e) { m = {}; }
      m[doc.id] = doc;
      if (!lsSet(lkx(col), JSON.stringify(m))) throw new Error(lastError);
    },
    async baca(col, id) {
      if (mode === 'firebase') { const d = await fs.collection(nm(col)).doc(String(id)).get(); return d.exists ? d.data() : null; }
      try { return (JSON.parse(lsGet(lkx(col)) || '{}'))[id] || null; } catch (e) { return null; }
    },
    async daftar(col) {
      if (mode === 'firebase') { const s = await fs.collection(nm(col)).get(); return s.docs.map(d => d.data()); }
      try { return Object.values(JSON.parse(lsGet(lkx(col)) || '{}')); } catch (e) { return []; }
    },
    async hapus(col, id) {
      if (mode === 'firebase') { await fs.collection(nm(col)).doc(String(id)).delete(); return; }
      let m = {}; try { m = JSON.parse(lsGet(lkx(col)) || '{}'); } catch (e) { m = {}; }
      delete m[id]; lsSet(lkx(col), JSON.stringify(m));
    }
  },
  clearLocal() { COLLECTIONS.forEach(c => { try { localStorage.removeItem(lk(c)); } catch (e) { /* abaikan */ } }); }
};
