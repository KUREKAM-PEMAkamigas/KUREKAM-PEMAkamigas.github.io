/* Uji: (1) usulan bahan kajian RPS dari BK yang dimuat MK di Peta kurikulum; (2) bagi rata nilai gelondongan ke semua Sub-CPMK (distribusi seragam).
   Tanpa data mahasiswa asli. Jalankan: python3 -m http.server 8765 (di akar repo), lalu NODE_PATH=$(npm root -g) node alat/uji-bk-sub.cjs */
const { chromium } = require('playwright');
let gagal = 0; const lapor = (ok, t, x) => { if (!ok) gagal++; console.log((ok ? '  LULUS ' : '  GAGAL ') + t + (!ok && x !== undefined ? '  -> ' + JSON.stringify(x) : '')); };
(async () => {
  const b = await chromium.launch(), pg = await b.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8765/?demo#beranda'); await pg.waitForTimeout(2000);
  const U = await pg.evaluate(async () => {
    const A = await import('/assets/js/app.js'), J = await import('/assets/js/views/ajar.js'), S = A.S, o = {};
    const m = S.mk.find(x => (x.bk || []).length && S.sub.some(s => s.mk === x.id) && S.cpmk.some(c => c.mk === x.id));
    if (!m) return { gagal: 'mk' };
    const subs = S.sub.filter(s => s.mk === m.id), kosong = { bahanList: [{ t: 'Topik lain', sub: [] }] };
    const u = J.usulBkMk(m, kosong, subs); o.n = u.length; o.nBk = (m.bk || []).length; o.nama = u.map(x => x.t);
    o.cocok = u.every(x => (m.bk || []).map(id => S.bk.find(b => b.id === id).nama).includes(x.t)); o.subArray = u.every(x => Array.isArray(x.sub));
    /* BK yang sudah tertulis di RPS tidak diusulkan lagi */
    const nm = S.bk.find(b => b.id === m.bk[0]).nama; o.tanpaDobel = J.usulBkMk(m, { bahanList: [{ t: nm.toUpperCase(), sub: [] }] }, subs).length === u.length - 1;
    return o;
  });
  lapor(U.n > 0 && U.n === U.nBk && U.cocok && U.subArray, 'Usulan bahan kajian RPS memuat BK yang dimuat MK di Peta kurikulum', U);
  lapor(U.tanpaDobel, 'BK yang sudah ada di daftar RPS tidak diusulkan dua kali', U);
  /* bagi rata nilai gelondongan */
  const info = await pg.evaluate(async () => {
    const A = await import('/assets/js/app.js'), S = A.S; A.ctx.role = 'prodi'; A.ctx.prodi = 'TI';
    const m = S.mk.find(x => x.prodi === 'TI' && S.cpmk.some(c => c.mk === x.id && S.sub.filter(s => s.cpmk === c.id).length > 1));
    if (!m) return null; const c = S.cpmk.find(q => q.mk === m.id && S.sub.filter(s => s.cpmk === q.id).length > 1);
    return { id: m.id, cpmk: c.id, nSub: S.sub.filter(s => s.cpmk === c.id).length };
  });
  if (!info) { lapor(false, 'MK uji dengan CPMK berisi lebih dari satu Sub-CPMK tidak ditemukan'); }
  else {
    await pg.goto('http://localhost:8765/?demo#nilai'); await pg.waitForTimeout(900);
    await pg.selectOption('#n-mk', info.id); await pg.waitForTimeout(400);
    const rows = [['No', 'NIM', 'Nama', 'Kelas', 'Nilai Gelondong']]; for (let i = 0; i < 6; i++) rows.push([i + 1, '2401' + (300 + i), 'Mhs ' + i, 'A', 60 + i * 5]);
    await pg.fill('#n-teks', rows.map(r => r.join('\t')).join('\n')); await pg.click('#n-baca'); await pg.waitForTimeout(500);
    await pg.selectOption('[data-k="Nilai Gelondong"]', info.cpmk).catch(() => {}); await pg.waitForTimeout(300);
    const sebelum = await pg.$$eval('[data-sk="Nilai Gelondong"]:checked', x => x.length), ada = !!(await pg.$('[data-sr="Nilai Gelondong"]')), global = !!(await pg.$('#n-sr-semua'));
    lapor(ada || global, 'Tautan "Bagi rata ke semua Sub-CPMK" tampil untuk kolom yang belum dipetakan', { sebelum, ada, global, info });
    if (ada) { await pg.click('[data-sr="Nilai Gelondong"]'); await pg.waitForTimeout(300); }
    else if (global) { await pg.click('#n-sr-semua'); await pg.waitForTimeout(300); }
    const sesudah = await pg.$$eval('[data-sk="Nilai Gelondong"]:checked', x => x.length), total = await pg.$$eval('[data-sk="Nilai Gelondong"]', x => x.length);
    lapor(total >= 2 && sesudah === total, 'Setelah bagi rata, semua Sub-CPMK pada CPMK kolom itu tercentang', { sebelum, sesudah, total });
    await pg.click('#n-hitung'); await pg.waitForTimeout(600);
    const subHasil = await pg.evaluate(() => document.querySelector('#n-hasil, #n-out, #view') ? document.body.innerText.includes('Sub-CPMK') : false);
    lapor(subHasil, 'Hitung capaian tetap berjalan setelah bagi rata');
  }
  lapor(errs.length === 0, 'Tanpa galat skrip', errs);
  await b.close(); console.log(gagal ? gagal + ' GAGAL' : 'Semua lulus'); process.exit(gagal ? 1 : 0);
})();
