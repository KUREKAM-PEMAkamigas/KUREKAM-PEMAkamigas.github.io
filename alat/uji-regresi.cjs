/* Uji regresi cepat KUREKAM. Jalankan sebelum push ke main:
     python3 -m http.server 8765 &   (di folder repo)
     NODE_PATH=$(npm root -g) node alat/uji-regresi.cjs
   Memeriksa: (1) id CPL baru tidak menimpa CPL lama setelah kode dirapikan, (2) pola kode baku K3 tidak terlalu longgar,
   (3) titik pulih per prodi dibuat sebelum perubahan dan pemulihan tidak menyentuh prodi lain. Keluar dengan kode 1 bila ada yang gagal. */
const { chromium } = require('playwright');
const gagal = [];
const cek = (nama, ok, info) => { console.log((ok ? 'LULUS  ' : 'GAGAL  ') + nama + (ok ? '' : '  ' + JSON.stringify(info))); if (!ok) gagal.push(nama); };
(async () => {
  const b = await chromium.launch(), pg = await b.newPage(), err = [];
  pg.on('pageerror', e => err.push(e.message));
  await pg.goto('http://localhost:8765/?demo#beranda'); await pg.waitForTimeout(1800);
  await pg.selectOption('#roleSel', { label: 'Prodi' });
  const r = await pg.evaluate(async () => {
    const { DB } = await import('/assets/js/db.js'), A = await import('/assets/js/app.js'), R = await import('/assets/js/rules.js'), K = await import('/assets/js/kode.js'), P = await import('/assets/js/pulih.js');
    const o = {};
    /* 1. bentrok id CPL pada prodi baru (kode dirapikan, id tetap) */
    const S = { cpl: [{ id: 'OF-CPL02', prodi: 'OF', kode: 'CPL01' }, { id: 'OF-CPL03', prodi: 'OF', kode: 'CPL02' }], mk: [], cpmk: [], bk: [], pi: [] };
    const k = R.kodeBerikut(S, 'cpl', 'OF'); o.idBaru = R.idCplBaru(S, 'OF', k); o.idAda = S.cpl.some(c => c.id === o.idBaru);
    /* 2. kode baku K3 */
    o.k3 = ['K3 Konstruksi', 'Manajemen K3', 'Keselamatan dan Kesehatan Kerja Industri'].map(n => K.kodeBaku(n));
    o.k3bersama = [K.kodeBaku('Keselamatan dan Kesehatan Kerja (K3)'), K.kodeBaku('Praktik K3')];
    /* 3. titik pulih per prodi */
    Object.defineProperty(DB, 'mode', { get: () => 'firebase' });
    const to0 = A.S.cpl.filter(c => c.prodi === 'TO').length, tp0 = A.S.cpl.filter(c => c.prodi === 'TP').length;
    await A.save('cpl', { id: 'TP-UJI1', prodi: 'TP', kode: 'CPL99', ranah: 'KK', teks: 'uji', pl: [] }, 'uji');
    await new Promise(r => setTimeout(r, 700));
    const d = await P.daftarTitikProdi('TP'), pra = d.find(x => x.jenis === 'pra');
    o.praAda = !!pra; o.praCpl = pra && (await P.bacaTitikProdi(pra)).data.cpl.length; o.tp0 = tp0;
    o.prodiLainTerbawa = d.some(x => x.prodi !== 'TP');
    return o;
  });
  cek('id CPL baru unik', !r.idAda && r.idBaru !== 'OF-CPL03', r);
  cek('K3 turunan tidak dipaksa kode bersama', r.k3.every(x => x == null), r.k3);
  cek('K3 bersama tetap AK1007 dan AK1008', r.k3bersama[0] === 'AK1007' && r.k3bersama[1] === 'AK1008', r.k3bersama);
  cek('titik pulih sebelum perubahan pertama dibuat', r.praAda, r);
  cek('titik pulih memuat keadaan sebelum perubahan', r.praCpl === r.tp0, r);
  cek('titik pulih hanya milik satu prodi', !r.prodiLainTerbawa, r);
  cek('tanpa galat halaman', !err.length, err);
  await b.close();
  console.log(gagal.length ? `\n${gagal.length} uji GAGAL` : '\nSemua uji lulus'); process.exit(gagal.length ? 1 : 0);
})();
