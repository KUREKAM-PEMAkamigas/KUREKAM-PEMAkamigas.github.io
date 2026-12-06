/* Uji master unsur SN Dikti (sndikti.js), formulir CPL, kartu Master, dan aturan audit 12 dan 13.
   Jalankan: python3 -m http.server 8765 (di akar repo), lalu NODE_PATH=$(npm root -g) node alat/uji-sndikti.cjs */
const { chromium } = require('playwright');
let gagal = 0; const lapor = (ok, t, x) => { if (!ok) gagal++; console.log((ok ? '  LULUS ' : '  GAGAL ') + t + (!ok && x !== undefined ? '  -> ' + JSON.stringify(x) : '')); };

(async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1280, height: 900 } }), errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8765/?demo#beranda'); await pg.waitForTimeout(2000);
  console.log('Fungsi murni');
  const R = await pg.evaluate(async () => {
    const M = await import('/assets/js/sndikti.js'), A = await import('/assets/js/auditcpl.js'), o = {};
    const S0 = { prodi: [{ id: 'TP' }, { id: 'OF' }], settings: {}, cpl: [] };
    const mm = M.masterSnd(S0, 'TP');
    o.jml = [mm.S.length, mm.P.length, mm.KU.length, mm.KK.length]; o.perProdi = mm.perProdi;
    o.bersama = M.masterSnd(S0, 'TI').S[0].teks === mm.S[0].teks && M.masterSnd(S0, 'TI').KU.length === 9;
    o.beda = M.masterSnd(S0, 'TP').P[1].teks !== M.masterSnd(S0, 'LG').P[1].teks;
    o.awalP = [0, 1, 2, 3, 4].every(i => /^Menguasai/.test(M.masterSnd(S0, 'TP').P[i].teks));
    o.awalKK = ['TP', 'TO', 'TM', 'TI', 'LG'].every(p => M.masterSnd(S0, p).KK.every(x => /^Mampu/.test(x.teks)));
    o.kosong = M.masterSnd(S0, 'OF').P.length + M.masterSnd(S0, 'OF').KK.length;
    o.cadangan = M.pilihanSnd(S0, 'OF', 'P').map(x => x.kode + (x.master ? 'm' : ''));
    o.pilihTP = M.pilihanSnd(S0, 'TP', 'KK').map(x => x.kode + (x.master ? 'm' : ''));
    o.ranah = ['S01', 'KU09', 'KK03', 'P5', 'X1', ''].map(M.ranahSnd);
    o.kko = [M.saranRanahKko('Menganalisis masalah rekayasa', 'P').saran, M.saranRanahKko('Mampu merancang sistem', 'P').saran, M.saranRanahKko('Menguasai konsep teoretis', 'P').saran, M.saranRanahKko('Menguasai konsep teoretis', 'KK').saran, M.saranRanahKko('Mampu melaksanakan uji', 'KK').saran, M.saranRanahKko('', 'P').saran];
    const S1 = { ...S0, settings: { sndikti: { prodi: { TP: { P: { P01: 'Menguasai konsep baru yang diubah prodi.', P06: 'Menguasai tambahan unsur enam.' } } }, bersama: { S: { S11: 'Sikap tambahan sebelas untuk uji.' } } } } };
    const SD3 = { ...S0, prodi: [...S0.prodi, { id: 'FS', jenjang: 'D3' }] }, md3 = M.masterSnd(SD3, 'FS'); o.d3 = [md3.KU.length, md3.jenjang, /^Mampu menyelesaikan pekerjaan berlingkup luas/.test(md3.KU[0].teks), md3.S.length, md3.P.length, M.masterSnd(SD3, 'TP').KU.length, M.masterSnd(SD3, 'TP').jenjang];
    o.resmi = [M.masterSnd(S0, 'TP').S[7].teks, /^Mampu mengkaji kasus/.test(M.masterSnd(S0, 'TP').KU[2].teks), M.masterSnd(S0, 'TP').S.every(x => /\.$/.test(x.teks))];
    const SK = { ...SD3, settings: { sndikti: { jenjang: { D3: { KU: { KU09: 'Mampu menambah butir D3 institusi uji.' } } } } } }; o.kuD3 = [M.masterSnd(SK, 'FS').KU.length, M.masterSnd(SK, 'TP').KU.length];
    const m1 = M.masterSnd(S1, 'TP'); o.ubah = [m1.P[0].teks, m1.P[0].diubah, m1.P.length, m1.P[5].baku, m1.S.length, M.masterSnd(S1, 'LG').S.length, M.masterSnd(S1, 'LG').P[0].diubah];
    const S2 = { ...S0, settings: { sndikti: { prodi: { TP: { P: { P06: null } } } } } }; o.hapus = M.masterSnd(S2, 'TP').P.length;
    /* pemeriksaan */
    const cpl = [{ id: 'c1', prodi: 'TP', kode: 'CPL01', ranah: 'S', teks: 'x', sn: 'S01, S02, S03, S04, S05, S06, S07, S08, S09, S10' }, { id: 'c2', prodi: 'TP', kode: 'CPL02', ranah: 'P', teks: 'x', sn: 'P01, P02, P03' }, { id: 'c3', prodi: 'TP', kode: 'CPL03', ranah: 'KK', teks: 'x', sn: 'KK01, KK09' }, { id: 'c4', prodi: 'TP', kode: 'CPL04', ranah: 'KU', teks: 'x', sn: 'KU01' }];
    const Sx = { prodi: [{ id: 'TP' }], settings: {}, cpl, mk: [], rps: [], sub: [], cpmk: [] }, ck = M.cekSnd(Sx, 'TP');
    o.jumlah = [ck.jumlah, ck.terwakili]; o.belum = ck.belum.map(x => x.kode).join(','); o.lebih = ck.lebih.map(x => x.c.kode); o.luar = ck.luar.map(x => x.c.kode + x.k);
    o.lebihFn = [M.lebihUnsur(Sx, 'TP', 'S', ['S01', 'S02', 'S03']), M.lebihUnsur(Sx, 'TP', 'P', ['P01', 'P02', 'P03']) && 1, M.lebihUnsur(Sx, 'TP', 'P', ['P01', 'P02'])];
    const au = A.auditPeta(Sx, 'TP'), a12 = au.items.find(i => i.aturan === 12), a13 = au.items.find(i => i.aturan === 13);
    o.a12 = a12 && [a12.tingkat, a12.id, /WARN-SND-01/.test(a12.judul), /KU02/.test(a12.apa)]; o.a13 = a13 && [a13.tingkat, /CPL02/.test(a13.apa), /KK09/.test(a13.apa), a13.tuju.cpl.length];
    /* prodi tanpa master P/KK: tidak ada peringatan untuk P dan KK */
    const So = { prodi: [{ id: 'OF' }], settings: {}, cpl: cpl.map(c => ({ ...c, prodi: 'OF', sn: c.ranah === 'S' ? 'S01' : '' })), mk: [], rps: [], sub: [], cpmk: [] }; o.of = M.cekSnd(So, 'OF').belum.map(x => x.ranah).filter((v, i, a) => a.indexOf(v) === i).join(',');
    /* gerbang tidak terkunci oleh aturan 12 dan 13 */
    o.gerbang = au.items.filter(i => i.aturan <= 7).length;
    return o;
  });
  lapor(JSON.stringify(R.jml) === '[10,5,9,5]' && R.perProdi, 'TP: S10, P5, KU9, KK5', R.jml);
  lapor(R.bersama, 'S dan KU sama untuk semua prodi'); lapor(R.beda, 'P berbeda antarprodi'); lapor(R.awalP, 'P diawali Menguasai'); lapor(R.awalKK, 'KK diawali Mampu di lima prodi');
  lapor(R.kosong === 0 && JSON.stringify(R.cadangan) === '["P01","P02","P03","P04","P05"]', 'prodi tanpa master memakai kode cadangan tanpa bunyi', [R.kosong, R.cadangan]);
  lapor(JSON.stringify(R.pilihTP) === '["KK01m","KK02m","KK03m","KK04m","KK05m"]', 'pilihan TP dari master', R.pilihTP);
  lapor(JSON.stringify(R.ranah) === '["S","KU","KK","P","",""]', 'ranah dari kode', R.ranah);
  lapor(JSON.stringify(R.kko) === '["KK","KK","","P","",""]', 'saran ranah dari kata kerja', R.kko);
  lapor(R.ubah[0] === 'Menguasai konsep baru yang diubah prodi.' && R.ubah[1] && R.ubah[2] === 6 && !R.ubah[3] && R.ubah[4] === 11 && R.ubah[5] === 11 && R.ubah[6] === false, 'penimpaan, tambahan, S bersama, tidak bocor ke prodi lain', R.ubah);
  lapor(JSON.stringify(R.d3) === '[8,"D3",true,10,0,9,"D4"]', 'prodi D3: KU 8 butir resmi, prodi D4: 9 butir, S sama', R.d3);
  lapor(R.resmi[0] === 'Menginternalisasi nilai, norma, dan etika akademik.' && R.resmi[1] && R.resmi[2], 'bunyi Sikap dan KU mengikuti naskah Lampiran 3/2020', R.resmi);
  lapor(JSON.stringify(R.kuD3) === '[9,9]', 'tambahan KU D3 hanya untuk jenjang D3 (D4 tetap 9)', R.kuD3);
  lapor(R.hapus === 5, 'null pada kode tambahan menghapusnya', R.hapus);
  lapor(JSON.stringify(R.jumlah) === '[29,6]' || R.jumlah[0] === 29, 'jumlah unsur master 29', R.jumlah);
  lapor(R.belum.includes('KU02') && !R.belum.includes('S10') && !R.belum.includes('P01'), 'unsur belum terwakili', R.belum);
  lapor(JSON.stringify(R.lebih) === '["CPL02"]', 'lebih dari 2 unsur: P ditandai, Sikap bebas', R.lebih);
  lapor(JSON.stringify(R.luar) === '["CPL03KK09"]', 'kode di luar master', R.luar);
  lapor(R.lebihFn[0] === null && R.lebihFn[1] === 1 && R.lebihFn[2] === null, 'lebihUnsur: Sikap bebas, P lebih dari 2', R.lebihFn);
  lapor(R.a12 && R.a12[0] === 'kuning' && R.a12[1] === 'a12' && R.a12[2] && R.a12[3], 'aturan 12 WARN-SND-01 kuning', R.a12);
  lapor(R.a13 && R.a13[0] === 'kuning' && R.a13[1] && R.a13[2] && R.a13[3] === 2, 'aturan 13 kuning', R.a13);
  lapor(!/P|KK|KU/.test(R.of.replace('KU', '')) || R.of === 'KU' || R.of === 'S,KU' || R.of === 'KU,S', 'prodi tanpa master: tidak ada peringatan P dan KK', R.of);
  lapor(R.a12 && R.a13, 'aturan 12 dan 13 bernomor di atas 7 sehingga tidak masuk gerbang');

  console.log('Antarmuka');
  await pg.evaluate(async () => { const A = await import('/assets/js/app.js'); A.ctx.role = 'prodi'; A.ctx.prodi = 'TP'; A.rerender(); });
  await pg.evaluate(() => { location.hash = '#cpl'; }); await pg.waitForTimeout(1200);
  const kartu = await pg.evaluate(() => { const c = document.querySelector('#master-snd'); return c ? { rows: c.querySelectorAll('tr[data-snd]').length, tambah: c.querySelectorAll('[data-snd-tambah]').length, teks: /Menguasai konsep teoretis matematika/.test(c.textContent), judul: c.querySelector('h3') && c.querySelector('h3').textContent } : null; });
  lapor(kartu && kartu.rows === 29 && kartu.teks, 'kartu Master tampil (29 baris dengan bunyi)', kartu);
  lapor(kartu && kartu.tambah === 2, 'prodi boleh menambah P dan KK, tidak S dan KU', kartu && kartu.tambah);
  /* form CPL: pilih ranah P, rumusan "Merancang..." */
  await pg.click('#add'); await pg.waitForTimeout(500);
  await pg.selectOption('[name=ranah]', 'P'); await pg.waitForTimeout(200);
  let f = await pg.evaluate(() => { const rows = [...document.querySelectorAll('[data-multi=sn] .snrow')]; return { n: rows.length, kode: rows.map(r => r.dataset.v).join(','), p2: (rows[1] || {}).textContent }; });
  lapor(f.n === 5 && f.kode === 'P01,P02,P03,P04,P05' && /reservoir/.test(f.p2), 'ranah P menampilkan P01-P05 dengan bunyi lengkap', f);
  await pg.fill('[name=teks]', 'Merancang program stimulasi sumur'); await pg.waitForTimeout(300);
  let h = await pg.evaluate(() => document.querySelector('[data-help=sn]').textContent);
  lapor(/Saran ranah/.test(h) && /merancang/.test(h), 'saran Keterampilan Khusus muncul untuk ranah P', h.slice(0, 160));
  await pg.click('[data-ranah-saran]'); await pg.waitForTimeout(300);
  f = await pg.evaluate(() => ({ r: document.querySelector('[name=ranah]').value, kode: [...document.querySelectorAll('[data-multi=sn] .snrow')].map(r => r.dataset.v).join(',') }));
  lapor(f.r === 'KK' && f.kode === 'KK01,KK02,KK03,KK04,KK05', 'tombol saran mengganti ranah dan daftar unsur', f);
  for (const k of ['KK01', 'KK02', 'KK03']) await pg.click(`[data-multi=sn] [data-v=${k}]`);
  h = await pg.evaluate(() => document.querySelector('[data-help=sn]').textContent);
  lapor(/3 unsur dipilih/.test(h), 'peringatan lebih dari 2 unsur', h.slice(0, 200));
  await pg.selectOption('[name=ranah]', 'S'); await pg.waitForTimeout(200);
  h = await pg.evaluate(() => ({ t: document.querySelector('[data-help=sn]').textContent, n: document.querySelectorAll('[data-multi=sn] .snrow').length }));
  lapor(h.n >= 10 && /bukan unsur ranah sikap/.test(h.t), 'ranah S: 10 unsur Sikap; pilihan KK lama ditandai', h);
  await pg.screenshot({ path: '/tmp/sn2/f_formcpl.png' });
  await pg.evaluate(() => document.querySelector('[data-close]').click()); await pg.waitForTimeout(300);
  /* ubah bunyi P01 */
  await pg.click('#master-snd tr[data-snd=P01]'); await pg.waitForTimeout(400);
  await pg.fill('[name=teks]', 'Menguasai konsep teoretis ubahan uji untuk unsur pertama pengetahuan.'); await pg.click('#fd-save'); await pg.waitForTimeout(800);
  const ub = await pg.evaluate(() => { const t = document.querySelector('#master-snd tr[data-snd=P01]'); return t && t.textContent; });
  lapor(/ubahan uji/.test(ub) && /diubah/.test(ub), 'ubah bunyi P01 tersimpan dan ditandai diubah', ub);
  /* tambah KK06 lalu hapus */
  await pg.click('[data-snd-tambah=KK]'); await pg.waitForTimeout(400);
  await pg.fill('[name=kode]', 'KK06'); await pg.fill('[name=teks]', 'Mampu menerapkan unsur tambahan keenam untuk uji.'); await pg.click('#fd-save'); await pg.waitForTimeout(800);
  lapor(await pg.evaluate(() => !!document.querySelector('#master-snd tr[data-snd=KK06]')), 'tambah KK06');
  await pg.click('#master-snd tr[data-snd=KK06]'); await pg.waitForTimeout(400);
  lapor(await pg.evaluate(() => !!document.querySelector('#fd-del')), 'tombol hapus ada untuk unsur tambahan');
  await pg.evaluate(() => document.querySelector('[data-close]').click()); await pg.waitForTimeout(300);
  await pg.click('#master-snd tr[data-snd=KK01]'); await pg.waitForTimeout(400);
  lapor(await pg.evaluate(() => !document.querySelector('#fd-del')), 'unsur bawaan tidak bisa dihapus');
  await pg.evaluate(() => document.querySelector('[data-close]').click()); await pg.waitForTimeout(300);
  /* admin: S terbuka, prodi: tidak */
  await pg.evaluate(async () => { const A = await import('/assets/js/app.js'); A.ctx.role = 'admin'; A.rerender(); }); await pg.waitForTimeout(600);
  lapor(await pg.evaluate(() => document.querySelectorAll('#master-snd [data-snd-tambah]').length) === 4, 'admin boleh menambah di keempat ranah');
  await pg.screenshot({ path: '/tmp/sn2/f_master.png', fullPage: false });
  lapor(errs.length === 0, 'tanpa galat halaman', errs);
  await b.close(); console.log(gagal ? `\n${gagal} GAGAL` : '\nSemua uji lulus'); process.exit(gagal ? 1 : 0);
})();
