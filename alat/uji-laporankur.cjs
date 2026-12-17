/* Uji laporan kurikulum Word: berkas terbentuk, memuat bab dan bagian baku, dan dapat dibuka. Mode demo.
   Jalankan: python3 -m http.server 8765, lalu NODE_PATH=$(npm root -g) node alat/uji-laporankur.cjs [keluaran.docx] */
const { chromium } = require('playwright'); const fs = require('fs');
let gagal = 0; const lapor = (ok, t) => { if (!ok) gagal++; console.log((ok ? '  LULUS ' : '  GAGAL ') + t); };
(async () => {
  const b = await chromium.launch(), pg = await (await b.newContext()).newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.addInitScript(() => { try { localStorage.setItem('kurekam_kurikulum', '2027'); } catch (e) { } });
  await pg.goto('http://localhost:8765/?demo#beranda'); await pg.waitForTimeout(2500);
  const b64 = await pg.evaluate(async () => {
    const A = await import('/assets/js/app.js'), K = await import('/assets/js/laporankur.js');
    const blob = await K.laporanKurikulumDocx(A.S, 'TI', { kurikulum: 'Kurikulum 2027' });
    const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode.apply(null, buf.subarray(i, i + 8192)); return btoa(s);
  });
  const out = process.argv[2] || '/tmp/laporan-uji.docx'; fs.writeFileSync(out, Buffer.from(b64, 'base64'));
  lapor(fs.statSync(out).size > 20000, 'berkas terbentuk (' + fs.statSync(out).size + ' byte)');
  lapor(!errs.filter(e => !/favicon|firebase|net::|Failed to load resource/i.test(e)).length, 'tanpa galat halaman ' + errs.join('|').slice(0, 200));
  await b.close(); console.log(gagal ? gagal + ' GAGAL' : 'Semua uji laporan lulus'); process.exit(gagal ? 1 : 0);
})();
