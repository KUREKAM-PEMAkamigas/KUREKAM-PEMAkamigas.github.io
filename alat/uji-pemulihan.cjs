/* Uji pengaman data: replaceData sebagian tidak mengosongkan koleksi lain, foto cadangan prodi memuat penugasan dan RPS,
   impor Excel tidak menulis ulang koleksi bersama. Mode demo. Jalankan: python3 -m http.server 8765, lalu NODE_PATH=$(npm root -g) node alat/uji-pemulihan.cjs */
const { chromium } = require('playwright');
let gagal = 0; const lapor = (ok, t) => { if (!ok) gagal++; console.log((ok ? '  LULUS ' : '  GAGAL ') + t); };
(async () => {
  const b = await chromium.launch(), pg = await (await b.newContext()).newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.addInitScript(() => { try { localStorage.setItem('kurekam_kurikulum', '2027'); } catch (e) { } });
  await pg.goto('http://localhost:8765/?demo#beranda'); await pg.waitForTimeout(2500);
  const r = await pg.evaluate(async () => {
    const A = await import('/assets/js/app.js'), P = await import('/assets/js/pulih.js'), S = A.S, o = {};
    const pid = S.mk[0].prodi;
    o.n0 = { dosen: S.dosen.length, tugas: S.tugas.length, rps: S.rps.length, mk: S.mk.length };
    const f = P.fotoProdi(pid);
    o.foto = { tugas: f.tugas.length, rps: f.rps.length, tugasSemua: S.tugas.filter(x => x.prodi === pid).length, kunci: Object.keys(f) };
    await A.replaceData({ mk: S.mk.slice() }, { tanpaBersama: true });
    o.n1 = { dosen: S.dosen.length, tugas: S.tugas.length, rps: S.rps.length, mk: S.mk.length };
    return o;
  });
  console.log(JSON.stringify(r));
  lapor(r.n0.dosen > 0 && r.n0.tugas > 0, 'data demo memuat dosen dan penugasan');
  lapor(r.foto.tugas === r.foto.tugasSemua && r.foto.tugas > 0, 'foto prodi memuat semua penugasan prodi');
  lapor(r.foto.rps > 0 && ['tugas', 'rps', 'capaian', 'tl'].every(k => r.foto.kunci.includes(k)), 'foto prodi memuat RPS dan koleksi capaian');
  lapor(JSON.stringify(r.n0) === JSON.stringify(r.n1), 'replaceData sebagian tidak mengosongkan dosen, penugasan, dan RPS');
  lapor(!errs.length, 'tanpa galat halaman ' + errs.join('|'));
  await b.close(); console.log(gagal ? gagal + ' GAGAL' : 'Semua uji pemulihan lulus'); process.exit(gagal ? 1 : 0);
})();
