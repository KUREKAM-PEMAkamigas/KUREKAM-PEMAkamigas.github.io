/* Uji pembobotan OBE (CPL → MK → CPMK → Sub-CPMK → komponen) dan rantai nilai. Tanpa data mahasiswa asli: semua angka dari contoh di panduan.
   Jalankan: python3 -m http.server 8765 (di akar repo), lalu NODE_PATH=$(npm root -g) node alat/uji-bobot.cjs */
const { chromium } = require('playwright');
let gagal = 0; const lapor = (ok, t, x) => { if (!ok) gagal++; console.log((ok ? '  LULUS ' : '  GAGAL ') + t + (!ok && x !== undefined ? '  -> ' + JSON.stringify(x) : '')); };
const dekat = (a, b, e = 0.01) => a != null && Math.abs(a - b) <= e;

(async () => {
  const b = await chromium.launch(), pg = await b.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8765/?demo#beranda'); await pg.waitForTimeout(2000);
  const R = await pg.evaluate(async () => {
    const B = await import('/assets/js/bobotcpl.js'), N = await import('/assets/js/nilaicpl.js'), RN = await import('/assets/js/rpsnilai.js');
    const out = {};
    /* 1. Hamilton */
    out.h1 = B.hamilton([1, 1, 1], 100, 1); out.h2 = B.hamilton([33.333, 33.333, 33.334], 100, 2); out.h3 = B.hamilton([9, 17, 20, 21], 100, 2);
    /* 2. Matriks mini panduan ketiga: 4 CPL dan 5 MK */
    const cpl = ['C1', 'C2', 'C3', 'C4'].map(id => ({ id, kode: id, prodi: 'X' }));
    const mkx = (id, smt, T, c, irm) => ({ id, prodi: 'X', smt, T, P: 0, cpl: c, irm });
    const S1 = { cpl, mk: [mkx('M1', 1, 3, ['C1'], { C1: 'I' }), mkx('M2', 3, 3, ['C1', 'C2'], { C1: 'R', C2: 'I' }), mkx('M3', 4, 4, ['C2', 'C3'], { C2: 'R', C3: 'R' }), mkx('M4', 5, 3, ['C2', 'C4'], { C2: 'R', C4: 'M' }), mkx('M5', 8, 4, ['C3', 'C4'], { C3: 'M', C4: 'M' })], rps: [], cpmk: [], sub: [], settings: {} };
    out.antar = B.bobotAntarCpl(S1, 'X').map(x => ({ T: x.T, b: x.bobot }));
    out.porsi = { M2: B.porsiCplMk(S1, S1.mk[1]), M4: B.porsiCplMk(S1, S1.mk[3]), M1: B.porsiCplMk(S1, S1.mk[0]) };
    out.bawaan = [1, 2, 3, 5, 6, 8].map(B.irmBawaan);
    /* 3. Contoh Budi (panduan kedua): matriks komponen × Sub-CPMK dari pertemuan RPS; bobot Sub 10/20/15/20/35 */
    const sub = [['1.1', 'K1', 10], ['1.2', 'K1', 20], ['2.1', 'K2', 15], ['2.2', 'K2', 20], ['3.1', 'K3', 35]].map(([k, c, bo]) => ({ id: 'S' + k, mk: 'MK', cpmk: c, kode: k, teks: 'Mampu menerapkan sesuatu', bobot: bo }));
    const cell = (asesmen, sb, bo, ujian) => ({ m: 1, sub: ['S' + sb], bobot: bo, asesmen, ...(ujian ? { ujian } : {}) });
    const pertemuan = [cell('Partisipasi', '1.1', 5), cell('Partisipasi', '2.1', 5), cell('Tugas', '1.1', 5), cell('Tugas', '1.2', 5), cell('Tugas', '2.1', 5), cell('Tugas', '3.1', 5), cell('Praktikum', '2.2', 20), cell('', '1.2', 15, 'UTS'), cell('', '2.1', 5, 'UTS'), cell('', '3.1', 30, 'UAS')];
    const S2 = { cpl: [{ id: 'P2', prodi: 'X' }, { id: 'P5', prodi: 'X' }], mk: [{ id: 'MK', prodi: 'X', smt: 4, T: 3, P: 0, cpl: ['P2', 'P5'], modeCpl: 'top', porsiCpl: { P2: 30, P5: 70 } }], settings: {},
      cpmk: [{ id: 'K1', mk: 'MK', kode: 'CPMK-1', cpl: ['P2'] }, { id: 'K2', mk: 'MK', kode: 'CPMK-2', cpl: ['P5'] }, { id: 'K3', mk: 'MK', kode: 'CPMK-3', cpl: ['P5'] }], sub, rps: [{ mk: 'MK', pertemuan }] };
    const bs = {}; sub.forEach(s => { bs[s.id] = s.bobot; });
    const mat = B.matriksKomponen(S2, 'MK', bs);
    out.mat = { galat: mat.galat, UTS12: mat.w['S1.2'].UTS, UTS21: mat.w['S2.1'].UTS, T11: mat.w['S1.1'].Tugas, kol: mat.kol };
    const komp = RN.komponenRps(S2, 'MK'); out.komp = komp.map(c => ({ n: c.nama, b: c.bobot, matriks: !!c.matriks, bagi: c.bagi }));
    /* nilai Budi dengan nilai gelondongan (aturan seragam): Partisipasi 83, Tugas 77, Praktikum 82, UTS 70, UAS 88 */
    const kolom = ['Partisipasi', 'Tugas', 'Praktikum', 'UTS', 'UAS'].map((nama, i) => ({ i, nama })), v = [83, 77, 82, 70, 88];
    const peta = RN.petaDariRps(S2, 'MK', kolom);
    const hs = N.hitungCpl({ tabel: { kolom, mhs: [{ nim: '2300001', nama: 'Uji', kelas: 'A', v }] }, cpmk: S2.cpmk, bobotCpmk: { K1: 30, K2: 35, K3: 35 }, peta, ambang: 65, nimPos: 1, nimLen: 2 });
    const m0 = hs.mahasiswa[0]; out.nilai = { cpmk: m0.cpmk, cpl: m0.cpl, na: m0.na, tradisional: (83 * 10 + 77 * 20 + 82 * 20 + 70 * 20 + 88 * 30) / 100, peta: Object.keys(peta).length };
    const sb = N.hitungSub({ tabel: { kolom, mhs: [{ v }] }, peta, sub }); out.sub = sb.skor[0];
    /* 3b. Contoh Budi per sel (panduan kedua, tabel 3.3): setiap sel satu kolom bernilai */
    const sel = [['1.1', 'K1', 5, 85], ['1.1', 'K1', 5, 80], ['1.2', 'K1', 5, 76], ['1.2', 'K1', 15, 72], ['2.1', 'K2', 5, 80], ['2.1', 'K2', 5, 70], ['2.1', 'K2', 5, 64], ['2.2', 'K2', 20, 82], ['3.1', 'K3', 5, 84], ['3.1', 'K3', 30, 88]];
    const kol2 = sel.map((x, i) => ({ i, nama: 'c' + i })), peta2 = {}; sel.forEach((x, i) => { peta2['c' + i] = { cpmk: x[1], bobot: x[2], sub: ['S' + x[0]], w: { ['S' + x[0]]: x[2] } }; });
    const tb2 = { kolom: kol2, mhs: [{ nim: '2300001', nama: 'Budi', kelas: 'A', v: sel.map(x => x[3]) }] };
    const h2 = N.hitungCpl({ tabel: tb2, cpmk: S2.cpmk, bobotCpmk: { K1: 30, K2: 35, K3: 35 }, peta: peta2, ambang: 65, nimPos: 1, nimLen: 2 }), s2 = N.hitungSub({ tabel: tb2, peta: peta2, sub });
    out.budi = { sub: s2.skor[0], cpmk: h2.mahasiswa[0].cpmk, cpl: h2.mahasiswa[0].cpl, na: h2.mahasiswa[0].na };
    /* 4. Sj × Wj dan mode top/bottom */
    const mkS = (mode) => ({ cpl: [{ id: 'A', prodi: 'X' }, { id: 'B', prodi: 'X' }], settings: {}, cpmk: [{ id: 'k1', mk: 'M', kode: 'CPMK-1', cpl: ['A'] }, { id: 'k2', mk: 'M', kode: 'CPMK-2', cpl: ['B'] }],
      mk: [{ id: 'M', prodi: 'X', smt: 4, T: 3, P: 0, cpl: ['A', 'B'], modeCpl: mode, irm: { A: 'R', B: 'M' } }],
      sub: [{ id: 's1', mk: 'M', cpmk: 'k1', teks: 'Mampu menjelaskan prinsip kerja alat' }, { id: 's2', mk: 'M', cpmk: 'k2', teks: 'Mampu menganalisis kegagalan sistem' }],
      rps: [{ mk: 'M', pertemuan: [1, 2, 3, 4].map(m => ({ m, sub: ['s1'], bobot: 5 })).concat([5, 6, 7, 8].map(m => ({ m, sub: ['s2'], bobot: 5 }))).concat([{ m: 9, ujian: 'UTS', sub: ['s1', 's2'], bobot: 20 }, { m: 10, ujian: 'UAS', sub: ['s1', 's2'], bobot: 40 }]) }] });
    const Sb = mkS('bottom'), St = mkS('top');
    out.bottom = B.bobotRps(Sb, Sb.mk[0]); out.top = B.bobotRps(St, St.mk[0]);
    out.wajib = { semua: B.bobotWajib(Sb, 'X') };
    /* 5. Nilai CPL lulusan berbobot K */
    const Sc = { capaian: [{ prodi: 'X', mk: 'a', cpl: 'A', angkatan: '23', rata: 80, n: 10, k: 6 }, { prodi: 'X', mk: 'a', cpl: 'A', angkatan: '23', rata: 60, n: 10, k: 6 }, { prodi: 'X', mk: 'b', cpl: 'A', angkatan: '23', rata: 90, n: 10, k: 12 }] };
    out.lulusan = B.nilaiCplLulusan(Sc, 'X');
    return out;
  });
  console.log('Hamilton / matriks mini / porsi');
  lapor(dekat(R.h1.reduce((a, c) => a + c, 0), 100, 1e-9) && R.h1.every(x => x === 33.3 || x === 33.4), 'Hamilton 3 bagian sama jumlah tepat 100', R.h1);
  lapor(dekat(R.h2.reduce((a, c) => a + c, 0), 100, 1e-9), 'Hamilton 2 desimal jumlah tepat 100', R.h2);
  lapor(JSON.stringify(R.antar.map(x => x.T)) === '[9,17,20,21]', 'T_p = 9, 17, 20, 21 (panduan ketiga)', R.antar);
  lapor(JSON.stringify(R.antar.map(x => x.b)) === '[13.43,25.37,29.85,31.35]', 'Bobot antar-CPL 13,43 / 25,37 / 29,85 / 31,35 (Hamilton; pembulatan biasa hanya 99,99)', R.antar.map(x => x.b));
  lapor(R.porsi.M4.C2 === 40 && R.porsi.M4.C4 === 60, 'Porsi MK-4: CPL-02 40% dan CPL-04 60%', R.porsi.M4);
  lapor(R.porsi.M1.C1 === 100, 'Porsi MK-1: CPL-01 100%', R.porsi.M1);
  lapor(dekat(R.porsi.M2.C1 + R.porsi.M2.C2, 100, 1e-6) && dekat(R.porsi.M2.C1, 66.7, 0.051), 'Porsi MK-2 67 : 33 dan jumlah tepat 100', R.porsi.M2);
  lapor(R.bawaan.join('') === 'IIRRMM', 'Level bawaan menurut semester (I,I,R,R,M,M)', R.bawaan);
  console.log('Matriks komponen × Sub-CPMK (panduan kedua)');
  lapor(R.mat.galat < 1e-6 && dekat(R.mat.UTS12, 15) && dekat(R.mat.UTS21, 5) && dekat(R.mat.T11, 5), 'Matriks dari RPS seimbang: baris = bobot Sub, kolom = bobot komponen', R.mat);
  lapor(R.komp.length === 5 && R.komp.every(c => c.matriks), 'Lima komponen terbaca dari RPS dan memakai matriks', R.komp);
  lapor(R.nilai.peta === 5, 'Lima kolom nilai terpetakan otomatis dari RPS', R.nilai.peta);
  lapor(dekat(R.nilai.na, R.nilai.tradisional, 0.01), `NA jalur OBE sama dengan hitungan tradisional (${R.nilai.tradisional})`, R.nilai);
  lapor(dekat(R.sub['S1.1'], (83 * 5 + 77 * 5) / 10) && dekat(R.sub['S1.2'], (77 * 5 + 70 * 15) / 20) && dekat(R.sub['S3.1'], (77 * 5 + 88 * 30) / 35), 'Nilai Sub-CPMK nilai gelondongan (aturan seragam)', R.sub);
  console.log('Contoh Budi (tabel 3.3 panduan kedua)');
  const bd = R.budi;
  lapor(dekat(bd.sub['S1.1'], 82.5) && dekat(bd.sub['S1.2'], 73) && dekat(bd.sub['S2.1'], 71.33) && dekat(bd.sub['S2.2'], 82) && dekat(bd.sub['S3.1'], 87.43), 'Sub-CPMK 82,50 / 73,00 / 71,33 / 82,00 / 87,43', bd.sub);
  lapor(dekat(bd.cpmk.K1, 76.17) && dekat(bd.cpmk.K2, 77.43) && dekat(bd.cpmk.K3, 87.43), 'CPMK 76,17 / 77,43 / 87,43', bd.cpmk);
  lapor(dekat(bd.cpl.P2, 76.17) && dekat(bd.cpl.P5, 82.43), 'CPL-02 76,17 dan CPL-05 82,43', bd.cpl);
  lapor(dekat(bd.na, 80.55), 'Nilai akhir 80,55', bd.na);
  console.log('Bobot Sub-CPMK = Sj × Wj, Hamilton');
  const bo = R.bottom;
  lapor(bo.Sj.s1 === 1 && bo.Sj.s2 === 3, 'Sj: C2 = 1, C4 = 3', bo.Sj);
  lapor(dekat(bo.sub.s1 + bo.sub.s2, 100, 1e-6) && dekat(bo.sub.s1, 25, 0.11), 'Bottom-up: bobot 25 : 75 (bukan dibagi rata)', bo.sub);
  lapor(dekat(bo.cpmk.k1, bo.sub.s1, 1e-6) && dekat(bo.cpl.A + bo.cpl.B, 100, 0.11), 'CPMK = jumlah Sub-CPMK; porsi CPL turunan berjumlah 100', bo);
  const tp = R.top;
  lapor(dekat(tp.cpl.A, 40, 0.11) && dekat(tp.cpl.B, 60, 0.11) && dekat(tp.sub.s1 + tp.sub.s2, 100, 1e-6), 'Top-down: porsi CPL dikunci 40 : 60 dari matriks I/R/M (R=2, M=3)', tp);
  console.log('Capaian CPL lulusan');
  lapor(dekat(R.lulusan.A, (70 * 6 + 90 * 12) / 18, 0.01), 'Nilai CPL lulusan = Σ(nilai × K) ÷ ΣK, kelas sama MK digabung dulu', R.lulusan);
  console.log('Layar dan penyelarasan otomatis (data demo)');
  await pg.selectOption('#roleSel', 'prodi'); await pg.waitForTimeout(500);
  if (await pg.$('#prodiSel')) { await pg.selectOption('#prodiSel', 'TI'); await pg.waitForTimeout(400); }
  await pg.evaluate(() => { location.hash = '#peta'; }); await pg.waitForTimeout(1500);
  const kt = await pg.evaluate(() => { const c = document.querySelector('#kt-bobot'); if (!c) return null; const jml = c.querySelector('tbody').lastElementChild; return { baris: c.querySelectorAll('tbody tr').length, irm: c.querySelectorAll('[data-irm]').length, mode: c.querySelectorAll('[data-mode]').length, jumlah: jml ? jml.textContent : '' }; });
  lapor(!!kt && kt.irm > 0 && kt.mode > 0, 'Kartu Bobot CPL dengan pilihan level I/R/M dan mode tampil di Peta kurikulum', kt);
  lapor(!!kt && /100[,.]00/.test(kt.jumlah), 'Jumlah bobot CPL prodi = 100,00', kt && kt.jumlah);
  const au = await pg.evaluate(async () => {
    const A = await import('/assets/js/app.js'), B = await import('/assets/js/bobotcpl.js'), { S, save } = A;
    const m = S.mk.find(x => x.prodi === 'TI' && S.sub.some(s => s.mk === x.id) && (S.rps || []).some(r => r.mk === x.id && (r.pertemuan || []).length) && (x.cpl || []).length);
    if (!m) return { tanpa: true };
    const s0 = S.sub.filter(s => s.mk === m.id), awal = s0.map(s => s.bobot);
    await save('mk', { ...m, modeCpl: 'bottom' }, 'uji');
    const w1 = B.bobotRps(S, S.mk.find(x => x.id === m.id)), t1 = S.sub.filter(s => s.mk === m.id).reduce((a, s) => a + (+s.bobot || 0), 0), cocok1 = S.sub.filter(s => s.mk === m.id).every(s => Math.abs(s.bobot - w1.sub[s.id]) < 1e-9);
    await save('mk', { ...S.mk.find(x => x.id === m.id), modeCpl: 'top' }, 'uji');
    const w2 = B.bobotRps(S, S.mk.find(x => x.id === m.id)), t2 = S.sub.filter(s => s.mk === m.id).reduce((a, s) => a + (+s.bobot || 0), 0), cocok2 = S.sub.filter(s => s.mk === m.id).every(s => Math.abs(s.bobot - w2.sub[s.id]) < 1e-9);
    return { mk: m.kode, n: s0.length, t1, t2, cocok1, cocok2, pesan: w2.pesan };
  });
  lapor(au.tanpa || (Math.abs(au.t1 - 100) < 0.06 && Math.abs(au.t2 - 100) < 0.06 && au.cocok1 && au.cocok2), 'Mengubah mode MK otomatis menyelaraskan bobot Sub-CPMK (jumlah 100, sama dengan hitungan panduan)', au);
  console.log('  info ', JSON.stringify(au)); lapor(!errs.length, 'Tanpa galat skrip', errs);
  await b.close(); console.log(gagal ? `\n${gagal} GAGAL` : '\nSemua lulus'); process.exit(gagal ? 1 : 0);
})();
