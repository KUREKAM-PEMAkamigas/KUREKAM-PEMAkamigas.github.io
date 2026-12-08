/* Uji jam belajar Bahan Kajian (jambk.js): jam terkoreksi, kebutuhan SKS, porsi CPL dari jam BK (Hamilton 100), peringatan SKS-01/02 dan BK-03, ringkasan BoK, dan formulir.
   Tanpa data mahasiswa. Jalankan: python3 -m http.server 8765 (di akar repo), lalu NODE_PATH=$(npm root -g) node alat/uji-jambk.cjs */
const { chromium } = require('playwright');
let gagal = 0; const lapor = (ok, t, x) => { if (!ok) gagal++; console.log((ok ? '  LULUS ' : '  GAGAL ') + t + (!ok && x !== undefined ? '  -> ' + JSON.stringify(x) : '')); };

(async () => {
  const b = await chromium.launch(), pg = await b.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8765/?demo#beranda'); await pg.waitForTimeout(2000);
  const R = await pg.evaluate(async () => {
    const J = await import('/assets/js/jambk.js'), B = await import('/assets/js/bobotcpl.js'), A = await import('/assets/js/auditcpl.js');
    const o = {};
    const cpl = ['C2', 'C3', 'C8'].map(id => ({ id, kode: id, ranah: 'KK', teks: id, prodi: 'X' }));
    /* contoh panduan: MK-1 sem 2 (I,R) = 90 jam = 2 SKS, CPL 50:50; MK-2 sem 4 (R,R) = 135 jam = 3 SKS, CPL 33,3:66,7 */
    const bk = [{ id: 'B3', prodi: 'X', bok: 'K1', jam: 45, cpl: ['C2'] }, { id: 'B4', prodi: 'X', bok: 'K1', jam: 30, cpl: ['C3'] }, { id: 'B6', prodi: 'X', bok: 'K2', jam: 30, cpl: ['C3'] }, { id: 'B8', prodi: 'X', bok: 'K2', jam: 60, cpl: ['C8'] }, { id: 'B9', prodi: 'X', bok: 'K2', cpl: ['C8'] }];
    const mk1 = { id: 'M1', prodi: 'X', nama: 'Elektronika', smt: 2, T: 2, P: 0, cpl: ['C2', 'C3'], bk: ['B3', 'B4'], bkIrm: { B3: 'I', B4: 'R' } };
    const mk2 = { id: 'M2', prodi: 'X', nama: 'Kendali', smt: 4, T: 3, P: 0, cpl: ['C3', 'C8'], bk: ['B6', 'B8'], bkIrm: { B6: 'R', B8: 'R' } };
    const S = { prodi: [{ id: 'X' }], settings: {}, cpl, bk, bok: [{ id: 'K1', prodi: 'X', kode: 'BOK1', nama: 'A' }, { id: 'K2', prodi: 'X', kode: 'BOK2', nama: 'B' }], mk: [mk1, mk2], rps: [], sub: [], cpmk: [] };
    const b1 = J.bebanMk(S, mk1), b2 = J.bebanMk(S, mk2);
    o.b1 = [b1.total, b1.sks, b1.lengkap]; o.b2 = [b2.total, b2.sks, b2.lengkap];
    o.mk2sks = b2.sks; /* 135 / 45 = 3 */
    const p1 = B.porsiCplMk(S, mk1), p2 = B.porsiCplMk(S, mk2);
    o.p1 = p1; o.p2 = p2; o.p1jml = Object.values(p1).reduce((a, x) => a + x, 0); o.p2jml = Object.values(p2).reduce((a, x) => a + x, 0);
    o.dasar = [B.dasarPorsi(S, mk1), B.dasarPorsi(S, mk2)];
    /* K tidak berubah: tetap SKS x indeks I/R/M */
    o.k = [B.skorK(mk1, 'C2'), B.skorK(mk2, 'C8')];
    /* faktor level bawaan menurut semester bila bkIrm kosong */
    const mk3 = { id: 'M3', prodi: 'X', nama: 'Akhir', smt: 7, T: 4, P: 0, cpl: ['C8'], bk: ['B8'] }; o.lv3 = J.levelBkMk(mk3, 'B8'); o.b3 = J.bebanMk({ ...S, mk: [mk3] }, mk3).sks; /* 60 x 2 = 120 -> 2,67 -> 3 */
    /* BK dimuat di dua MK: jam dibagi sebanding SKS (BK B8 60 jam; M2 3 SKS dan M5 1 SKS -> 75% dan 25%), manual dapat dikunci */
    const mkg5 = { id: 'MG5', prodi: 'X', nama: 'Kendali lanjut', smt: 4, T: 1, P: 0, cpl: ['C8'], bk: ['B8'], bkIrm: { B8: 'R' } };
    const Sg5 = { ...S, mk: [mk1, mk2, mkg5] }, gg2 = J.bebanMk(Sg5, mk2), gg5 = J.bebanMk(Sg5, mkg5);
    o.bagi = [J.bagianBk(Sg5, 'B8', 'M2', 'X', 3), J.bagianBk(Sg5, 'B8', 'MG5', 'X', 1), J.bagianBk(Sg5, 'B6', 'M2', 'X', 3), Math.round(gg2.baris.find(r => r.b.id === 'B8').jamT * 100) / 100, Math.round(gg5.baris[0].jamT * 100) / 100, Math.round((gg2.baris.find(r => r.b.id === 'B8').jamT + gg5.baris[0].jamT) * 100) / 100];
    const mkg5m = { ...mkg5, bkPorsi: { B8: 50 } }, Sg5m = { ...S, mk: [mk1, mk2, mkg5m] }; o.bagiManual = [J.bagianBk(Sg5m, 'B8', 'MG5', 'X', 1, 50), J.bkGanda(Sg5m, 'X')[0].tidakPas, J.bkGanda(Sg5, 'X')[0].tidakPas, J.bkGanda(Sg5, 'X').length];
    /* BK tanpa jam: rekomendasi tidak lengkap, porsi jatuh ke level I/R/M, SKS-02 tidak dihitung */
    const mk4 = { id: 'M4', prodi: 'X', nama: 'Campur', smt: 4, T: 2, P: 0, cpl: ['C8'], bk: ['B8', 'B9'] }; const b4 = J.bebanMk(S, mk4);
    o.b4 = [b4.lengkap, b4.tanpaJam.length, b4.sks]; o.dasar4 = B.dasarPorsi(S, mk4);
    /* satu CPL MK tidak dibentuk BK mana pun: porsi jatuh ke level I/R/M */
    const mk5 = { ...mk2, id: 'M5', cpl: ['C3', 'C8', 'C2'] }; o.dasar5 = B.dasarPorsi({ ...S, mk: [mk5] }, mk5);
    /* kunci porsi manual tetap menang */
    const mk6 = { ...mk2, id: 'M6', porsiCpl: { C3: 70, C8: 30 }, modeCpl: 'top' }; o.dasar6 = B.dasarPorsi(S, mk6); o.p6 = B.porsiCplMk(S, mk6);
    /* tanpa BK sama sekali: perilaku lama (Hamilton dari K) */
    const mk7 = { id: 'M7', prodi: 'X', nama: 'Lama', smt: 4, T: 3, P: 0, cpl: ['C3', 'C8'], irm: { C3: 'M' } }; o.p7 = B.porsiCplMk(S, mk7); o.min1 = J.bebanMk(S, { ...mk7, bk: ['B9'] }).sks;
    /* minimal 1 SKS */
    o.min1b = J.bebanDari(S.bk, ['B4'], { B4: 'I' }, 1, J.cfgJam(S, 'X')).sks; /* 30 jam -> 0,67 -> 1 */
    /* peringatan */
    const mkx = { id: 'M8', prodi: 'X', nama: 'Tanpa BK', smt: 3, T: 2, P: 0, cpl: ['C2'], bk: [] }, mkb = { id: 'M9', prodi: 'X', nama: 'Salah SKS', smt: 4, T: 4, P: 0, cpl: ['C2', 'C3'], bk: ['B3b', 'B4b'], bkIrm: { B3b: 'I', B4b: 'R' } };
    const S2 = { ...S, bk: [...bk, { id: 'B3b', prodi: 'X', bok: 'K1', jam: 45, cpl: ['C2'] }, { id: 'B4b', prodi: 'X', bok: 'K1', jam: 30, cpl: ['C3'] }], mk: [mk1, mk2, mkx, mkb], cpl: [...cpl, { id: 'C9', kode: 'C9', ranah: 'P', teks: 'p', prodi: 'X' }] };
    const c = J.cekSksBk(S2, 'X'); o.sks01 = c.sks01.map(m => m.id); o.sks02 = c.sks02.map(x => x.m.id + ':' + x.selisih); o.bk03 = c.bk03.map(x => x.id);
    const Sg = { ...Sg5m, cpl: S2.cpl }, a16 = A.auditPeta(Sg, 'X').items.find(i => i.aturan === 16), a16b = A.auditPeta({ ...Sg5, cpl: S2.cpl }, 'X').items.find(i => i.aturan === 16); o.a16 = [!!a16, a16 && a16.tingkat, a16 && /WARN-BK-04/.test(a16.judul), !!a16b];
    const au = A.auditPeta(S2, 'X'); o.aud = au.items.filter(i => i.aturan >= 8).map(i => i.aturan + ':' + i.tingkat); o.audMk = (au.perMk.M9 || []).filter(x => x.aturan === 9).map(x => x.ringkas);
    o.gerbang = au.items.filter(i => i.aturan >= 8 && i.tingkat !== 'kuning').length;
    /* ringkasan per BoK */
    const rb = J.ringkasBok(S, 'X'); o.rb = rb.baris.map(r => [r.bok.kode, r.n, r.jam, r.sks, r.tanpaJam]); o.rbPersen = Math.round(rb.baris.reduce((a, r) => a + r.persen, 0) * 100) / 100; o.rbJam = rb.jam;
    /* tidak mengubah data */
    o.murni = JSON.stringify(mk1) === JSON.stringify({ id: 'M1', prodi: 'X', nama: 'Elektronika', smt: 2, T: 2, P: 0, cpl: ['C2', 'C3'], bk: ['B3', 'B4'], bkIrm: { B3: 'I', B4: 'R' } });
    return o;
  });
  console.log('  info', JSON.stringify({ b1: R.b1, b2: R.b2, p1: R.p1, p2: R.p2 }));
  lapor(R.b1[0] === 90 && R.b1[1] === 2 && R.b1[2] === true, 'Contoh panduan MK-1: 45 jam (I) + 30 x 1,5 (R) = 90 jam = 2 SKS', R.b1);
  lapor(R.b2[0] === 135 && R.b2[1] === 3, 'Contoh panduan MK-2: 30 x 1,5 + 60 x 1,5 = 135 jam = 3 SKS', R.b2);
  lapor(R.p1.C2 === 50 && R.p1.C3 === 50 && Math.abs(R.p1jml - 100) < 1e-9, 'Porsi CPL MK-1 dari jam BK = 50% : 50%, jumlah 100,0', R.p1);
  lapor(Math.abs(R.p2.C3 - 33.3) < 0.051 && Math.abs(R.p2.C8 - 66.7) < 0.051 && Math.abs(R.p2jml - 100) < 1e-9, 'Porsi CPL MK-2 = 33,3% : 66,7% (Hamilton tepat 100,0)', R.p2);
  lapor(R.dasar[0] === 'bk' && R.dasar[1] === 'bk', 'Dasar porsi bila data lengkap: bahan kajian', R.dasar);
  lapor(R.k[0] === 2 * 1 && R.k[1] === 3 * 2, 'Skor K tetap SKS x indeks I/R/M (tidak ikut faktor beban)', R.k);
  lapor(R.lv3 === 'M' && R.b3 === 3, 'Level bawaan menurut semester (7 = M); 60 x 2 = 120 jam menjadi 3 SKS', [R.lv3, R.b3]);
  lapor(R.a16 && R.a16[0] && R.a16[1] === 'kuning' && R.a16[2] && R.a16[3] === false, 'audit 16 (WARN-BK-04) menyala kuning hanya bila bagian manual tidak berjumlah 100%', R.a16);
  lapor(JSON.stringify(R.bagi) === '[0.75,0.25,1,67.5,22.5,90]', 'BK di dua MK dibagi sebanding SKS (75% dan 25%); BK di satu MK tetap penuh; total jam terkoreksi 90 = 60 x 1,5, tidak dihitung dua kali', R.bagi);
  lapor(R.bagiManual[0] === 0.5 && R.bagiManual[1] === true && R.bagiManual[2] === false && R.bagiManual[3] === 1, 'penguncian manual 50% (+75% otomatis lain = 125%): bagian mengikuti angka, ditandai tidak pas; daftar BK ganda memuat 1 BK', R.bagiManual);
  lapor(R.b4[0] === false && R.b4[1] === 1 && R.dasar4 === 'irm', 'BK tanpa jam: rekomendasi tidak lengkap dan porsi kembali ke level I/R/M', [R.b4, R.dasar4]);
  lapor(R.dasar5 === 'irm', 'CPL yang tidak dibentuk BK mana pun pada MK itu: porsi kembali ke level I/R/M', R.dasar5);
  lapor(R.dasar6 === 'kunci' && R.p6.C3 === 70 && R.p6.C8 === 30, 'Porsi yang dikunci prodi tetap menang atas jam BK', [R.dasar6, R.p6]);
  lapor(R.p7.C3 === 60 && R.p7.C8 === 40, 'MK tanpa BK: perhitungan lama (K = SKS x indeks) tidak berubah', R.p7);
  lapor(R.min1b === 1, 'Minimal 1 SKS bila ada BK berjam', R.min1b);
  lapor(JSON.stringify(R.sks01) === '["M8"]' && JSON.stringify(R.sks02) === '["M9:2"]' && JSON.stringify(R.bk03) === '["C9"]', 'WARN-SKS-01, WARN-SKS-02 (SKS 4 vs kebutuhan 2), WARN-BK-03', [R.sks01, R.sks02, R.bk03]);
  lapor(['8:kuning', '9:kuning', '10:kuning'].every(x => R.aud.includes(x)) && R.aud.every(x => /:kuning$/.test(x)) && R.gerbang === 0, 'Aturan 8–10 (dan 11) tampil di audit Peta sebagai kuning (tidak mengunci gerbang)', R.aud);
  lapor(R.audMk.length === 1 && /SKS MK \(4 SKS\) tidak sebanding dengan beban jam Bahan Kajian \(90 jam ≈ 2 SKS\)\./.test(R.audMk[0]), 'Pesan WARN-SKS-02 memakai kalimat panduan', R.audMk);
  lapor(JSON.stringify(R.rb) === '[["BOK1",2,75,1.67,0],["BOK2",3,90,2,1]]' && R.rbPersen === 100 && R.rbJam === 165, 'Ringkasan jam dan SKS per BoK, proporsi 100%', [R.rb, R.rbPersen, R.rbJam]);
  lapor(R.murni, 'Perhitungan murni: data MK tidak berubah', R.murni);

  /* Layar: formulir BK dan MK (data demo) */
  const L = await pg.evaluate(async () => {
    const app = await import('/assets/js/app.js'); const ctx = app.ctx; ctx.role = 'prodi'; ctx.prodi = 'TI'; app.rerender();
    const tunggu = (ms) => new Promise(r => setTimeout(r, ms)); const o = {};
    location.hash = '#bk'; await tunggu(900);
    o.ringkas = !!document.querySelector('#view .tbl') && /Jam belajar per rumpun BoK/.test(document.querySelector('#view').innerText);
    o.kolom = /Jam/.test(document.querySelector('#view').innerText) && /≈ SKS/.test(document.querySelector('#view').innerText);
    const baris = document.querySelector('#view tr.click[data-id]'); if (baris) { baris.click(); await tunggu(400); }
    const dr = document.querySelector('#fd'); o.formBk = !!dr && !!dr.querySelector('[name=jam]') && dr.querySelectorAll('[data-jam]').length === 5;
    if (dr) { const pre = dr.querySelector('[data-jam="22.5"]'); pre.click(); o.preset = dr.querySelector('[name=jam]').value; o.ekv = /setara 0[.,]50? SKS/.test(dr.querySelector('[data-help=jam]').innerText); }
    app.closeDrawer && app.closeDrawer();
    location.hash = '#mk'; await tunggu(900);
    o.badge = (document.querySelector('#t-mk').innerText.match(/Tanpa BK|BK belum berjam|BK ≈/g) || []).length;
    const r2 = document.querySelector('#t-mk tr.click'); if (r2) { r2.click(); await tunggu(500); }
    const d2 = document.querySelector('#fd'); o.formMk = !!d2 && !!d2.querySelector('#bkcalc');
    if (d2) {
      const cb = d2.querySelectorAll('[data-multi=bk] input'); cb.forEach(i => { if (i.checked) i.click(); });
      if (cb.length) { cb[0].click(); await tunggu(150); }
      o.panel = d2.querySelector('#bkcalc').innerText.slice(0, 160); o.pilihLevel = d2.querySelectorAll('[data-bkirm]').length;
    }
    return o;
  });
  console.log('  info', JSON.stringify(L));
  lapor(L.ringkas && L.kolom, 'Menu Bahan kajian: ringkasan jam per BoK dan kolom Jam dan ≈ SKS', [L.ringkas, L.kolom]);
  lapor(L.formBk && L.preset === '22.5' && L.ekv, 'Formulir BK: isian jam, lima tombol preset, ekuivalensi SKS', [L.formBk, L.preset, L.ekv]);
  lapor(L.badge > 0 && L.formMk && L.pilihLevel >= 1, 'Menu Mata Kuliah: badge BK dan panel kalkulator di formulir (pilih level I/R/M per BK)', [L.badge, L.formMk, L.pilihLevel]);
  /* Evaluasi bahan kajian dan pilihan MK pembawa (data demo) */
  const E = await pg.evaluate(async () => {
    const app = await import('/assets/js/app.js'), tunggu = (ms) => new Promise(r => setTimeout(r, ms)), o = {};
    document.querySelectorAll('[data-close]').forEach(b => b.click()); await tunggu(400);
    app.ctx.role = 'prodi'; app.ctx.prodi = 'TI'; location.hash = '#bk'; app.rerender(); await tunggu(900);
    o.chip = document.querySelectorAll('#view a.mkchip').length; o.tanda = document.querySelectorAll('#view .st.bad, #view .st.near').length;
    const tr = document.querySelector('#view tr.click[data-id]'); if (!tr) return { gagal: 'tr', hash: location.hash, n: document.querySelectorAll('#view tr').length }; const id = tr.dataset.id; tr.click(); await tunggu(500);
    const dr = document.querySelector('#fd'); o.ada = !!dr.querySelector('[data-multi=mkIds]') && !!dr.querySelector('#bkeval');
    await tunggu(100); o.teks1 = dr.querySelector('#bkeval').innerText.slice(0, 120);
    const sebelum = new Set(app.S.mk.filter(m => (m.bk || []).includes(id)).map(m => m.id));
    const calon = [...dr.querySelectorAll('[data-multi=mkIds] input')].find(i => !i.checked && !i.disabled); if (!calon) return { gagal: 'calon', n: dr.querySelectorAll('[data-multi=mkIds] input').length, adaFd: document.querySelectorAll('#fd').length }; calon.click(); await tunggu(200);
    o.teks2 = dr.querySelector('#bkeval').innerText.slice(0, 120); o.berubah = o.teks1 !== o.teks2;
    document.querySelector('#fd-save').click(); await tunggu(900);
    const sesudah = new Set(app.S.mk.filter(m => (m.bk || []).includes(id)).map(m => m.id));
    o.tersimpan = sesudah.size === sebelum.size + 1 && sesudah.has(calon.value); o.bkBersih = app.S.bk.find(b => b.id === id).mkIds === undefined;
    return o;
  });
  console.log('  info', JSON.stringify(E));
  lapor(E.chip > 0 && E.tanda >= 0, 'Daftar bahan kajian: kode MK pembawa bisa diketuk (tautan ke menu MK)', [E.chip]);
  lapor(E.ada && E.teks1.length > 10 && E.berubah, 'Form BK: panel Evaluasi dan pilihan MK pembawa; evaluasi berubah langsung saat MK dicentang', [E.ada, E.teks1, E.teks2]);
  lapor(E.tersimpan && E.bkBersih, 'Menyimpan BK ikut memperbarui MK pembawa (dan tidak menyimpan bidang bantu mkIds)', E);
  /* Ringkasan jam per rumpun BoK: baris bisa diketuk, jam bahan kajian diisi di tempat */
  const G = await pg.evaluate(async () => {
    const app = await import('/assets/js/app.js'), tunggu = (ms) => new Promise(r => setTimeout(r, ms)), o = {};
    app.ctx.role = 'prodi'; app.ctx.prodi = 'TI'; location.hash = '#bk'; app.rerender(); await tunggu(900);
    const baris = document.querySelector('#view tr.bokrow'); if (!baris) return { gagal: 'bokrow' };
    const id = baris.dataset.bokjam, det = () => document.querySelector(`#view tr.bokjam-det[data-det="${id}"]`);
    o.awalTutup = det().hidden; baris.click(); o.buka = !det().hidden;
    const inp = det().querySelector('[data-bkjam]'); if (!inp) return { gagal: 'input', ...o };
    const idBk = inp.dataset.bkjam, lama = +(app.S.bk.find(b => b.id === idBk).jam || 0);
    det().querySelector(`[data-set="${idBk}"][data-j="60"]`).click(); o.terisi = inp.value;
    det().querySelector('[data-simpan-jam]').click(); await tunggu(900);
    o.jamBaru = +app.S.bk.find(b => b.id === idBk).jam; o.lama = lama; o.tetapBuka = !document.querySelector(`#view tr.bokjam-det[data-det="${id}"]`).hidden;
    return o;
  });
  console.log('  info', JSON.stringify(G));
  lapor(G.awalTutup && G.buka, 'Ringkasan BoK: ketuk baris rumpun membuka isian jam bahan kajian', G);
  lapor(G.terisi === '60' && G.jamBaru === 60, 'Tombol jam cepat mengisi kolom dan Simpan menyimpan jam bahan kajian', G);
  lapor(G.tetapBuka, 'Rumpun yang baru diisi tetap terbuka setelah simpan', G);
  /* Narasi jam belajar: kalimat hidup di form, baris per pekan di daftar, kotak Cara membaca */
  const N = await pg.evaluate(async () => {
    const app = await import('/assets/js/app.js'), tunggu = (ms) => new Promise(r => setTimeout(r, ms)), o = {};
    app.ctx.role = 'prodi'; app.ctx.prodi = 'TI'; location.hash = '#bk'; app.rerender(); await tunggu(900);
    o.kotak = !!document.querySelector('#view details'); const d = document.querySelector('#view details'); if (d) { d.open = true; o.teksKotak = d.innerText; }
    o.perPekan = (document.querySelector('#view').innerText.match(/jam\/pekan/g) || []).length;
    document.querySelector('#view tr.click[data-id]').click(); await tunggu(500);
    const dr = document.querySelector('#fd'), inp = dr.querySelector('[name=jam]'); inp.value = '45'; inp.dispatchEvent(new Event('input', { bubbles: true })); await tunggu(150);
    o.bantu = dr.querySelector('[data-help=jam]').innerText; o.label = dr.innerText.includes('Total jam belajar mahasiswa untuk bahan kajian ini');
    return o;
  });
  console.log('  info', JSON.stringify(N).slice(0, 700));
  lapor(N.kotak && /Cara membaca/.test(N.teksKotak || '') && /1\. Jam bahan kajian/.test(N.teksKotak || ''), 'Kotak "Cara membaca jam belajar" tampil di menu Bahan Kajian', N.teksKotak);
  lapor(N.perPekan > 0, 'Daftar bahan kajian menampilkan jam per pekan di bawah angka jam', N.perPekan);
  lapor(/45 jam belajar/.test(N.bantu) && /1 SKS/.test(N.bantu) && /2,8 jam per pekan selama 16 pekan/.test(N.bantu) && N.label, 'Form BK: kalimat narasi hidup (45 jam = 1 SKS, 2,8 jam per pekan, 16 pekan) dan label baru', N.bantu);
  /* Rambu jam dan level bahan kajian: kunci isian, level per semester, kedalaman BK per semester, menu Rambu */
  const K = await pg.evaluate(async () => {
    const A = await import('/assets/js/app.js'), J = await import('/assets/js/jambk.js'), tunggu = (ms) => new Promise(r => setTimeout(r, ms)), o = {};
    const r = J.cfgRambu({ settings: {}, paramProdi: {} }, 'X');
    o.cfg = [r.jamMaks, r.langkah, r.tingkatMaks];
    o.sah = [J.jamSah(22.5, r), J.jamSah(45, r), J.jamSah(135, r)].every(x => x === null);
    o.tolak = [J.jamSah(20, r), J.jamSah(140, r), J.jamSah(-5, r)].every(x => typeof x === 'string' && x.length > 10); o.kosong = J.jamSah('', r) === null;
    o.lv1 = J.levelBoleh(1, r).join(''); o.lv4 = J.levelBoleh(4, r).join(''); o.lv7 = J.levelBoleh(7, r).join('');
    document.querySelectorAll('[data-close]').forEach(b => b.click()); await tunggu(300);
    A.ctx.role = 'prodi'; A.ctx.prodi = 'TI'; location.hash = '#bk'; A.rerender(); await tunggu(900);
    const barisBk = document.querySelector('#view tr.click[data-id]'), idBk = barisBk.dataset.id; barisBk.click(); await tunggu(500);
    let dr = document.querySelector('#fd'), inp = dr.querySelector('[name=jam]');
    const lama = A.S.bk.find(b => b.id === idBk).jam; inp.value = '20'; inp.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('#fd-save').click(); await tunggu(600);
    o.tolakForm = (A.S.bk.find(b => b.id === idBk).jam || 0) === (lama || 0) && !!document.querySelector('#fd'); o.pesan = (document.querySelector('#fd .err, #fd [data-err], #fd .ribbon.bad, .toast') || {}).innerText || '';
    inp.value = '22.5'; inp.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('#fd-save').click(); await tunggu(800);
    o.simpanSah = A.S.bk.find(b => b.id === idBk).jam === 22.5;
    /* MK semester 1: pilihan level tidak memuat M; BK dalam tidak aktif */
    document.querySelectorAll('[data-close]').forEach(b => b.click()); await tunggu(300);
    location.hash = '#mk'; A.rerender(); await tunggu(900);
    const idTampil = new Set([...document.querySelectorAll('#view tr.click[data-id]')].map(x => x.dataset.id));
    const m = A.S.mk.find(x => x.prodi === 'TI' && x.smt === 1 && (x.bk || []).length && idTampil.has(x.id)); if (!m) return { ...o, gagalMk: true, tampil: idTampil.size };
    const baris = document.querySelector('#view tr.click[data-id="' + m.id + '"]'); baris.click(); await tunggu(800);
    dr = document.querySelector('#fd'); if (!dr) return { ...o, gagalMk: true, tanpaFd: true }; const opsiLv = [...dr.querySelectorAll('[data-bkirm] option')].map(x => x.value); o.opsiLv = [...new Set(opsiLv)].join('');
    const smtEl = dr.querySelector('[name=smt]'); smtEl.value = '7'; smtEl.dispatchEvent(new Event('change', { bubbles: true })); await tunggu(300);
    o.opsiLv7 = [...new Set([...dr.querySelectorAll('[data-bkirm] option')].map(x => x.value))].join('');
    smtEl.value = '1'; smtEl.dispatchEvent(new Event('change', { bubbles: true })); await tunggu(200);
    o.blk = dr.querySelectorAll('[data-multi=bk] .cp.blk').length;
    document.querySelectorAll('[data-close]').forEach(b => b.click()); await tunggu(300);
    location.hash = '#rambu'; A.rerender(); await tunggu(700);
    o.menu = /Rambu jam belajar dan level bahan kajian/.test(document.querySelector('#view').innerText) && /Dikunci: jam/.test(document.querySelector('#view').innerText);
    return o;
  });
  console.log('  info', JSON.stringify(K).slice(0, 600));
  lapor(K.cfg && K.cfg[0] === 135 && K.cfg[1] === 7.5 && K.cfg[2] === 1 && K.sah && K.tolak && K.kosong, 'Kunci jam: kelipatan 7,5 dan maksimum 135 (sah 22,5/45/135; tolak 20/140/-5; kosong boleh)', K);
  lapor(K.lv1 === 'IR' && K.lv4 === 'IRM' && K.lv7 === 'RM', 'Level yang boleh per semester: S1 I/R, S4 I/R/M, S7 R/M', [K.lv1, K.lv4, K.lv7]);
  lapor(K.tolakForm && K.simpanSah, 'Form BK menolak jam 20 dan menyimpan jam 22,5', K);
  lapor(!K.gagalMk && !/M/.test(K.opsiLv || '') && /R/.test(K.opsiLv7 || '') && !/I/.test(K.opsiLv7 || ''), 'Form MK: semester 1 tanpa pilihan M, semester 7 tanpa pilihan I', [K.opsiLv, K.opsiLv7]);
  lapor(K.blk >= 0 && K.menu, 'Menu Rambu memuat kartu rambu jam dan level bahan kajian', K);
  lapor(errs.length === 0, 'Tanpa galat skrip', errs);
  await b.close(); console.log(gagal ? gagal + ' GAGAL' : 'Semua lulus'); process.exit(gagal ? 1 : 0);
})();
