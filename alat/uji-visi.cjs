/* Uji rambu visi, tujuan, profil lulusan (visirambu.js), kartu di menu Visi, dan aturan audit 17.
   Jalankan: python3 -m http.server 8765 (di akar repo), lalu NODE_PATH=$(npm root -g) node alat/uji-visi.cjs */
const { chromium } = require('playwright');
let gagal = 0; const lapor = (ok, t, x) => { if (!ok) gagal++; console.log((ok ? '  LULUS ' : '  GAGAL ') + t + (!ok && x !== undefined ? '  -> ' + JSON.stringify(x) : '')); };
(async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1280, height: 900 } }), errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8765/?demo#beranda'); await pg.waitForTimeout(2000);
  const R = await pg.evaluate(async () => {
    const V = await import('/assets/js/visirambu.js'), A = await import('/assets/js/auditcpl.js'), o = {};
    const mk = (visi, tujuan, pl) => ({ prodi: [{ id: 'TP', nama: 'Teknik Produksi Minyak dan Gas', visiKeilmuan: visi, tujuan }], pl: pl || [], cpl: [] });
    const kode = (S) => V.cekVisiTujuan(S, 'TP').map(x => x.kode);
    o.kosong = kode(mk('', []));
    o.tahun = kode(mk('Menjadi program studi unggul di bidang produksi minyak dan gas pada tahun 2035.', [])).includes('VIS-02');
    o.baik = kode(mk('Menjadi program studi unggul dan berstandar internasional di bidang produksi minyak dan gas.', [{ id: 'a', teks: 'x', misiPt: ['1'] }], [{ id: 'p1', prodi: 'TP', kode: 'PL1', tujuan: ['a'] }]));
    o.bidang = kode(mk('Menjadi program studi unggul dan berstandar internasional di bidang pertanian.', [])).includes('VIS-03');
    o.kata = kode(mk('Menjadi program studi di bidang produksi minyak dan gas.', [])).includes('VIS-04');
    o.misi = kode(mk('Menjadi program studi unggul di bidang produksi minyak dan gas.', [{ id: 'a', teks: 'x', misiPt: [] }])).includes('VIS-06');
    o.plTanpa = kode(mk('Menjadi program studi unggul di bidang produksi minyak dan gas.', [{ id: 'a', teks: 'x', misiPt: ['1'] }], [{ id: 'p1', prodi: 'TP', kode: 'PL1', tujuan: [] }])).filter(c => c === 'VIS-07' || c === 'VIS-08').sort();
    o.kataBidang = V.kataBidang('Teknologi Rekayasa Energi Baru Terbarukan');
    o.misiPT = V.MISI_PT.length;
    return o;
  });
  console.log('Fungsi murni');
  lapor(R.kosong.includes('VIS-01') && R.kosong.includes('VIS-05'), 'visi dan tujuan kosong ditandai', R.kosong);
  lapor(R.tahun, 'visi memuat tahun ditandai VIS-02');
  lapor(JSON.stringify(R.baik) === '["VIS-09"]', 'visi, tujuan, PL searah hanya tersisa temuan CPL', R.baik);
  lapor(R.bidang, 'visi tanpa bidang prodi ditandai VIS-03');
  lapor(R.kata, 'visi tanpa kata kunci visi institusi ditandai VIS-04');
  lapor(R.misi, 'tujuan tanpa misi institusi ditandai VIS-06');
  lapor(JSON.stringify(R.plTanpa) === JSON.stringify(['VIS-07', 'VIS-08']), 'tujuan tanpa PL dan PL tanpa tujuan ditandai', R.plTanpa);
  lapor(R.kataBidang.includes('rekayasa') && !R.kataBidang.includes('teknologi'), 'kata bidang tanpa kata umum', R.kataBidang);
  lapor(R.misiPT === 4, 'misi institusi 4 butir');
  console.log('Data contoh dan tampilan');
  const D = await pg.evaluate(async () => { const A = await import('/assets/js/auditcpl.js'), M = await import('/assets/js/app.js'), V = await import('/assets/js/visirambu.js'); const out = {}; for (const p of M.S.prodi) { out[p.id] = V.cekVisiTujuan(M.S, p.id).map(x => x.kode); } out.tahun = M.S.prodi.some(p => /\d/.test(p.visiKeilmuan || '')); return out; });
  lapor(!D.tahun, 'visi contoh tanpa angka dan tahun', D);
  lapor(Object.keys(D).filter(k => k !== 'tahun').every(k => !D[k].some(c => ['VIS-02', 'VIS-03', 'VIS-04', 'VIS-05', 'VIS-06', 'VIS-07', 'VIS-08'].includes(c))), 'data contoh semua prodi lolos rambu visi', D);
  await pg.evaluate(async () => { const A = await import('/assets/js/app.js'); A.ctx.role = 'prodi'; A.ctx.prodi = 'TP'; A.rerender(); });
  await pg.evaluate(() => { location.hash = '#visi'; }); await pg.waitForTimeout(2000);
  const t = await pg.evaluate(() => document.body.innerText);
  lapor(/Tujuan program studi/.test(t) && /Rambu visi dan tujuan/.test(t) && /Misi PEM Akamigas/.test(t), 'kartu tujuan, rambu, misi institusi tampil');
  lapor(!/2035/.test(t), 'halaman visi tidak memuat tahun 2035');
  lapor(errs.length === 0, 'tanpa galat halaman', errs);
  await b.close(); console.log(gagal ? `\n${gagal} GAGAL` : '\nSemua uji lulus'); process.exit(gagal ? 1 : 0);
})();
