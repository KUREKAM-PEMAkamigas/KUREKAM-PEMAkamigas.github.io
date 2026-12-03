/* Uji regresi cepat KUREKAM. Jalankan sebelum push ke main:
     python3 -m http.server 8765 &   (di folder repo)
     NODE_PATH=$(npm root -g) node alat/uji-regresi.cjs
   Memeriksa: (1) id CPL baru tidak menimpa CPL lama setelah kode dirapikan, (2) pola kode baku K3 tidak terlalu longgar,
   (3) titik pulih per prodi dibuat sebelum perubahan dan pemulihan tidak menyentuh prodi lain, (4) bentrok dengan rekan ditolak, (5) peringatan pembagian PIC. Keluar dengan kode 1 bila ada yang gagal. */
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
  /* 4. bentrok dengan rekan: dokumen baru yang id-nya sudah dibuat rekan, dan dokumen lama yang sudah diubah rekan */
  const jawab = async (label) => { await pg.waitForSelector('.modal-bg', { timeout: 3000 }); const teks = await pg.$eval('.modal-bg p', e => e.textContent); await pg.click(label); await pg.waitForTimeout(150); return teks; };
  await pg.evaluate(async () => { const { DB } = await import('/assets/js/db.js'), A = await import('/assets/js/app.js'); const lama = A.S.cpl.find(c => c.prodi === 'TP'); window.__lama = lama.id; window.__teksLama = lama.teks;
    await DB.dok.tulis('cpl', { id: 'TP-BNT', prodi: 'TP', ubahT: '2099-01-01T00:00:00.000Z', ubahOleh: 'rekan@x' });
    await DB.dok.tulis('cpl', { ...lama, ubahT: '2099-01-01T00:00:00.000Z', ubahOleh: 'rekan@x' });
    window.__p1 = A.save('cpl', { id: 'TP-BNT', prodi: 'TP', kode: 'CPL97', ranah: 'KK', teks: 'tabrakan', pl: [] }, 'uji'); });
  const t1 = await jawab('[data-n]');
  const r2 = await pg.evaluate(async () => { const A = await import('/assets/js/app.js'); await window.__p1; const ada = A.S.cpl.some(c => c.id === 'TP-BNT');
    window.__p2 = A.save('cpl', { ...A.S.cpl.find(c => c.id === window.__lama), teks: 'ubahan saya' }, 'uji'); return ada; });
  const t2 = await jawab('[data-n]');
  const r3 = await pg.evaluate(async () => { const A = await import('/assets/js/app.js'); await window.__p2; return A.S.cpl.find(c => c.id === window.__lama).teks === window.__teksLama; });
  cek('bentrok: dokumen baru yang sudah ada di basis data ditolak', r2 === false && /sudah dibuat rekan/.test(t1), [r2, t1]);
  cek('bentrok: dokumen lama yang diubah rekan ditolak dan data lokal utuh', r3 && /sudah diubah rekan/.test(t2), [r3, t2]);
  /* 5. pembagian PIC: peringatan bila mengubah tahap yang dipegang rekan */
  await pg.evaluate(async () => { const A = await import('/assets/js/app.js'); A.S.settings.pembagian = { TP: { 1: { email: 'lain@x', nama: 'Rekan Uji' } } };
    window.__p3 = A.save('cpl', { id: 'TP-PIC1', prodi: 'TP', kode: 'CPL96', ranah: 'KK', teks: 'pic', pl: [] }, 'uji'); });
  const t3 = await jawab('[data-n]');
  const r4 = await pg.evaluate(async () => { const A = await import('/assets/js/app.js'); await window.__p3; const batal = !A.S.cpl.some(c => c.id === 'TP-PIC1');
    window.__p4 = A.save('cpl', { id: 'TP-PIC1', prodi: 'TP', kode: 'CPL96', ranah: 'KK', teks: 'pic', pl: [] }, 'uji'); return batal; });
  await jawab('[data-y]');
  const r5 = await pg.evaluate(async () => { const A = await import('/assets/js/app.js'); await window.__p4; return A.S.cpl.some(c => c.id === 'TP-PIC1'); });
  cek('PIC: peringatan tahap dipegang rekan, batal tidak menyimpan, setuju menyimpan', /dipegang Rekan Uji/.test(t3) && r4 && r5, [t3, r4, r5]);
  /* 6. penggantian kode prodi LP -> OF */
  const m = await pg.evaluate(async () => { const A = await import('/assets/js/app.js'), M = await import('/assets/js/migrasi.js');
    A.S.prodi.push({ id: 'LP', nama: 'Uji', usulan: true, jenjang: 'D4', kelas: {} });
    A.S.cpl.push({ id: 'LP-CPL01', prodi: 'LP', kode: 'CPL01', teks: 'Mampu merancang sistem LP-tidak-diubah', pl: ['LP-PL1'] });
    A.S.mk.push({ id: 'LP-MK-1', prodi: 'LP', kode: 'LP3001', nama: 'Uji', cpl: ['LP-CPL01'], bk: [] });
    A.S.settings.paramProdi = { LP: { jumlahSemester: 8 } }; A.S.settings.pembagian = { LP: { 1: { email: 'a@x', nama: 'A' } } };
    const n = await M.ubahKodeProdi('LP', 'OF'), n2 = await M.ubahKodeProdi('LP', 'OF');
    const dump = JSON.stringify([A.S.prodi, A.S.cpl, A.S.mk, A.S.settings]);
    return { n, n2, sisa: /"LP"|"LP-|"LP\d{4}"/.test(dump), ada: A.S.mk.some(x => x.id === 'OF-MK-1' && x.kode === 'OF3001' && x.cpl[0] === 'OF-CPL01'), teks: A.S.cpl.some(c => c.teks.includes('LP-tidak-diubah')), param: !!A.S.settings.paramProdi.OF, pic: !!A.S.settings.pembagian.OF }; });
  cek('ganti kode prodi LP ke OF: semua rujukan pindah, teks bebas utuh, aman diulang', m.n >= 3 && m.n2 === null && !m.sisa && m.ada && m.teks && m.param && m.pic, m);
  /* 7. impor Excel ganti semua: CPL yang sudah dipakai CPMK ikut diganti */
  const g = await pg.evaluate(async () => { const A = await import('/assets/js/app.js'), I = await import('/assets/js/impor.js');
    A.S.cpl.push({ id: 'ZZ-CPL01', prodi: 'ZZ', kode: 'CPL01', teks: 'a', pl: [] }, { id: 'ZZ-CPL02', prodi: 'ZZ', kode: 'CPL02', teks: 'b', pl: [] });
    A.S.mk.push({ id: 'ZZ-MK1', prodi: 'ZZ', kode: 'ZZ1', nama: 'x', cpl: ['ZZ-CPL02'], bk: [] });
    A.S.cpmk.push({ id: 'ZZ-C1', prodi: 'ZZ', mk: 'ZZ-MK1', kode: 'CPMK01', teks: 't', cpl: ['ZZ-CPL02'] });
    A.S.sub.push({ id: 'ZZ-S1', prodi: 'ZZ', cpmk: 'ZZ-C1', mk: 'ZZ-MK1', kode: 'SUB-CPMK0101', teks: 's' });
    const hp = I.rencanaHapus('cpl', A.S.cpl.filter(c => c.id === 'ZZ-CPL02'));
    await hp.jalan('ZZ');
    return { tahan: hp.tahan.length, cpl: A.S.cpl.some(c => c.id === 'ZZ-CPL02'), cpmk: A.S.cpmk.some(c => c.id === 'ZZ-C1'), sub: A.S.sub.some(c => c.id === 'ZZ-S1'), mkcpl: A.S.mk.find(m => m.id === 'ZZ-MK1').cpl.length }; });
  cek('impor ganti semua: CPL terpakai CPMK ikut terganti bersama turunannya', g.tahan === 0 && !g.cpl && !g.cpmk && !g.sub && g.mkcpl === 0, g);
  /* 8. evaluasi Sub-CPMK: skor per Sub-CPMK dari kolom nilai yang cocok dengan komponen RPS */
  const es = await pg.evaluate(async () => { const E = await import('/assets/js/evalsub.js');
    const S = { rps: [{ mk: 'M1', pertemuan: [{ m: 4, bobot: 50, asesmen: 'Tugas 1', sub: ['SA'] }, { m: 8, bobot: 50, ujian: 'UTS', sub: ['SA', 'SB'] }] }], sub: [{ id: 'SA', cpmk: 'C1', bobot: 1 }, { id: 'SB', cpmk: 'C1', bobot: 1 }] };
    const docs = [{ kolom: ['Tugas 1', 'UTS', 'Lain'], mhs: [{ nim: '1', v: [90, 80, 10] }, { nim: '2', v: [50, 40, 10] }] }];
    const h = E.hitungSub(S, 'M1', docs, 60); const a = h.sub.find(x => x.id === 'SA'), b = h.sub.find(x => x.id === 'SB');
    return { a: a && Math.round(a.rata), b: b && Math.round(b.rata), pa: a && a.persen, tak: h.kolomTakTerkait }; });
  cek('evaluasi Sub-CPMK: skor berbobot per Sub-CPMK, kolom asing dilaporkan', es.a === 67 && es.b === 60 && es.pa === 50 && es.tak.join() === 'Lain', es);
  cek('tanpa galat halaman', !err.length, err);
  await b.close();
  console.log(gagal.length ? `\n${gagal.length} uji GAGAL` : '\nSemua uji lulus'); process.exit(gagal.length ? 1 : 0);
})();
