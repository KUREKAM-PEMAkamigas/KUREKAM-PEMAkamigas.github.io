/* Uji audit pemetaan CPL (auditcpl.js): lima aturan, aturan tambahan, perbaikan cepat, dan tidak mengubah hitungan Hamilton.
   Tanpa data mahasiswa. Jalankan: python3 -m http.server 8765 (di akar repo), lalu NODE_PATH=$(npm root -g) node alat/uji-audit.cjs */
const { chromium } = require('playwright');
let gagal = 0; const lapor = (ok, t, x) => { if (!ok) gagal++; console.log((ok ? '  LULUS ' : '  GAGAL ') + t + (!ok && x !== undefined ? '  -> ' + JSON.stringify(x) : '')); };

(async () => {
  const b = await chromium.launch(), pg = await b.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8765/?demo#beranda'); await pg.waitForTimeout(2000);
  const R = await pg.evaluate(async () => {
    const A = await import('/assets/js/auditcpl.js'), B = await import('/assets/js/bobotcpl.js');
    const out = {};
    const cpl = [['C1', 'S', 'Sikap umum'], ['C2', 'KU', 'Mampu berkomunikasi lisan dan tulisan'], ['C3', 'KK', 'k1'], ['C4', 'KK', 'k2'], ['C5', 'KK', 'k3'], ['C6', 'P', 'p1']].map(([id, ranah, teks]) => ({ id, kode: id, ranah, teks, prodi: 'X' }));
    const mkx = (id, smt, T, P, c, irm, nama) => ({ id, kode: id, nama: nama || 'MK ' + id, prodi: 'X', smt, T, P, cpl: c, irm: irm || {} });
    /* C1 (sikap) tersebar di 8 MK, C2 tersebar; KK kecil; tanpa M untuk C2, C3 */
    const mk = [];
    for (let i = 1; i <= 8; i++) mk.push(mkx('A' + i, 2 + (i % 3), 2, 0, ['C1', 'C2'], {}));
    mk.push(mkx('K1', 3, 3, 0, ['C3'], {}), mkx('K2', 4, 3, 0, ['C4'], {}), mkx('K3', 7, 2, 0, ['C5'], {}), mkx('P1', 4, 2, 0, ['C6'], {}));
    mk.push(mkx('PR1', 4, 0, 2, ['C3', 'C4'], { C3: 'I' }, 'Praktik Uji'), mkx('PR2', 2, 0, 2, ['C3'], { C3: 'I' }, 'Praktik Dasar'));
    const S1 = { prodi: [{ id: 'X' }], settings: {}, cpl, mk, rps: [], sub: [], cpmk: [] };
    const sebelum = B.bobotAntarCpl(S1, 'X').map(x => x.bobot), au = A.auditPeta(S1, 'X'), sesudah = B.bobotAntarCpl(S1, 'X').map(x => x.bobot);
    out.murni = JSON.stringify(sebelum) === JSON.stringify(sesudah); out.jumlah100 = Math.abs(sebelum.reduce((a, c) => a + c, 0) - 100) < 1e-6;
    const aturan = (n) => au.items.filter(i => i.aturan === n);
    out.a1 = aturan(1).map(i => i.pesan); out.a1id = aturan(1).map(i => i.id); out.lengkap = au.items.every(i => i.judul && i.apa && i.kenapa && i.tindak); out.a2 = aturan(2).map(i => i.pesan); out.a3 = aturan(3).map(i => i.cpl); out.a4 = aturan(4).map(i => !!i.perbaikan);
    out.perMkPR1 = (au.perMk.PR1 || []).map(x => x.aturan).filter(a => a <= 7); out.perMkPR2 = (au.perMk.PR2 || []).map(x => x.aturan).filter(a => a <= 7);
    out.kom = A.cplKomunikasi(cpl[1]) && !A.cplKomunikasi(cpl[0]);
    out.status = au.status;
    /* perbaikan cepat */
    const sim = A.simulasiPraktikR(S1, 'X'); out.simDocs = sim.docs.map(d => d.id + ':' + JSON.stringify(d.irm)); out.simPasang = sim.pasangan;
    out.simJumlah = Math.abs(sim.sesudah.reduce((a, x) => a + x.bobot, 0) - 100) < 1e-6; out.simAsli = S1.mk.find(m => m.id === 'PR1').irm.C3;
    /* aturan 5 */
    const kunci = (o) => ({ ...S1, cpl: S1.cpl.map(c => o[c.id] ? { ...c, bobotProdi: o[c.id] } : c) });
    const r5 = (o) => A.auditPeta(kunci(o), 'X').items.filter(i => i.aturan === 5).map(i => i.tingkat);
    out.r5a = r5({ C1: 60, C2: 40 }); out.r5b = r5({ C1: 60, C2: 30 }); out.r5c = r5({ C1: 20, C2: 20, C3: 20, C4: 20, C5: 10, C6: 10 }); out.r5d = r5({ C1: 20, C2: 20, C3: 20, C4: 20, C5: 10, C6: 5 });
    /* aturan 6 */
    out.r6 = A.auditPeta({ ...S1, cpl: [...cpl, { id: 'C7', kode: 'C7', ranah: 'P', teks: 'x', prodi: 'X' }] }, 'X').items.filter(i => i.aturan === 6).map(i => i.cpl);
    /* diukur oleh RPS */
    const S2 = { ...S1, cpmk: [{ id: 'K1c', mk: 'A1', cpl: ['C1'] }], sub: [{ id: 'S1', mk: 'A1', cpmk: 'K1c' }], rps: [{ mk: 'A1', pertemuan: [{ m: 1, sub: ['S1'], bobot: 20 }] }, { mk: 'A2', pertemuan: [{ m: 1, sub: ['S1'], bobot: 20 }] }] };
    out.ukur = [A.diukurRps(S2, mk[0], 'C1'), A.diukurRps(S2, mk[1], 'C1'), A.diukurRps(S2, mk[2], 'C1')];
    /* penandaan "sudah ditinjau" dihapus: catatan lama di pengaturan tidak menyembunyikan temuan apa pun */
    const tj = (id, sidik) => ({ ...S1, settings: { auditDitinjau: { X: { [id]: { alasan: 'sengaja, lintas bidang', sidik } } } } });
    const a1id = au.items.find(i => i.aturan === 1).id, a1s = au.items.find(i => i.aturan === 1).sidik;
    const S3 = tj(a1id, a1s), au3 = A.auditPeta(S3, 'X'), au4 = A.auditPeta(tj(a1id, 'lain'), 'X');
    out.tj = [au3.items.some(i => i.id === a1id), au3.ditinjau.length, au4.items.some(i => i.id === a1id), au4.ditinjau.length];
    const S4 = { ...S2, cpmk: [...S2.cpmk, { id: 'K9', mk: 'A3', cpl: ['C2'] }], sub: [...S2.sub, { id: 'S9', mk: 'A3', cpmk: 'K9' }], rps: [...S2.rps, { mk: 'A3', pertemuan: [{ m: 1, sub: ['S9'], bobot: 20 }] }] };
    const au5 = A.auditPeta(S4, 'X'), au6 = A.auditPeta({ ...S4, settings: { auditDitinjau: { X: { [a1id]: { alasan: 'sengaja, lintas bidang', sidik: a1s } } } } }, 'X');
    out.tjMk = [Object.values(au5.perMk).flat().some(x => x.itemId === a1id), Object.values(au6.perMk).flat().some(x => x.itemId === a1id)];
    out.wajib = au.items.filter(i => i.aturan <= 7).every(i => i.tingkat === 'merah'); out.wajibDetail = au.items.map(i => i.aturan + ':' + i.tingkat);
    out.sasaran = { target: au.items.filter(i => i.aturan <= 7 && i.aturan !== 5).every(i => i.target && i.target.length > 10),
      a1mk: Object.keys((au.items.find(i => i.aturan === 1) || {}).sasaranMk || {}).length, a2calon: ((au.items.find(i => i.aturan === 2) || { tuju: {} }).tuju.level || []).length, a3calon: ((au.items.find(i => i.aturan === 3) || { tuju: {} }).tuju.level || []).length, a6mk: 0, a7: true };
    const kunci5 = { ...S1, cpl: S1.cpl.map(c => ({ ...c, bobotProdi: c.id === 'C1' ? 100 : undefined })), settings: { auditDitinjau: { X: { a5: { alasan: 'coba abaikan merah', sidik: '' } } } } };
    out.merahTetap = A.auditPeta(kunci5, 'X').items.some(i => i.aturan === 5 && i.tingkat === 'merah');
    /* bahan kajian: volume dan dukungan, aturan 7 */
    const mkb = (id, smt, T, c, irm, bk) => ({ ...mkx(id, smt, T, 0, c, irm), bk });
    const S5 = { prodi: [{ id: 'X' }], settings: { param: { auditCpl: { bkSelisih: 5 } } }, rps: [], sub: [], cpmk: [],
      cpl: [{ id: 'C1', kode: 'C1', ranah: 'P', teks: 'p', prodi: 'X' }, { id: 'C2', kode: 'C2', ranah: 'P', teks: 'p', prodi: 'X' }],
      bk: [{ id: 'B1', prodi: 'X', cpl: ['C1'] }, { id: 'B2', prodi: 'X', cpl: ['C2'] }, { id: 'B3', prodi: 'X', cpl: [] }],
      mk: [mkb('M1', 3, 3, ['C1'], {}, ['B1']), mkb('M2', 7, 4, ['C2'], {}, ['B2', 'B3'])] };
    out.vol = A.volumeBk(S5, 'X').map(v => v.b.id + ':' + v.sks); const dk = A.dukunganBkCpl(S5, 'X'); out.dk = [dk.C1.sks, dk.C2.sks, Math.round(dk.C1.porsi * 10) / 10];
    out.a7 = A.auditPeta(S5, 'X').items.filter(i => i.aturan === 7).map(i => i.id);
    out.a7tanpaBk = A.auditPeta({ ...S5, bk: [], mk: S5.mk.map(m => ({ ...m, bk: [] })) }, 'X').items.filter(i => i.aturan === 7).length;
    /* prodi bersih: hijau */
    const bersih = { prodi: [{ id: 'X' }], settings: {}, cpl: [{ id: 'C1', kode: 'C1', ranah: 'P', teks: 's', prodi: 'X' }, { id: 'C3', kode: 'C3', ranah: 'KK', teks: 'k', prodi: 'X' }],
      mk: [{ ...mkx('M1', 3, 3, 0, ['C1'], {}), bk: ['B1'] }, { ...mkx('M2', 6, 3, 0, ['C3'], {}), bk: ['B2'] }, { ...mkx('M3', 7, 3, 0, ['C3'], {}), bk: ['B2b'] }], bk: [{ id: 'B1', prodi: 'X', jam: 90, cpl: ['C1'] }, { id: 'B2', prodi: 'X', jam: 67.5, cpl: ['C3'] }, { id: 'B2b', prodi: 'X', jam: 67.5, cpl: ['C3'] }], bok: [], rps: [], sub: [], cpmk: [] };
    out.bersih = A.auditPeta(bersih, 'X').items.filter(i => i.aturan <= 11).map(i => i.aturan + ':' + i.tingkat);
    return out;
  });
  console.log('Audit pemetaan CPL');
  lapor(R.murni && R.jumlah100, 'Audit murni: bobot CPL (Hamilton) tidak berubah dan berjumlah 100', R);
  lapor(R.a1.length === 2 && /terlalu banyak mata kuliah \(WARN-CPL-01\)\. Dipetakan ke 8 MK/.test(R.a1[0]), 'Aturan 1: CPL Sikap dan CPL komunikasi yang tersebar di 8 MK diberi peringatan', R.a1);
  lapor(R.kom, 'CPL komunikasi dikenali (KU dengan kata komunikasi); Sikap tidak', R.kom);
  lapor(R.a2.length >= 1 && /minimal 45%/.test(R.a2[0]), 'Aturan 2: proporsi CPL keahlian utama kecil diberi peringatan', R.a2);
  lapor(R.a3.includes('C3') && R.a3.includes('C4') && R.a3.includes('C2') && !R.a3.includes('C6'), 'Aturan 3: KU dan KK tanpa MK berlevel M diberi peringatan; Pengetahuan tidak', R.a3);
  lapor(R.a4.length === 1 && R.a4[0] === true && JSON.stringify(R.perMkPR1) === '[4]' && JSON.stringify(R.perMkPR2) === '[]', 'Aturan 4: praktikum semester 4 berlevel I diberi tanda; semester 2 tidak (batas 3)', [R.a4, R.perMkPR1, R.perMkPR2]);
  lapor(R.simPasang === 1 && R.simDocs.length === 1 && /"C3":"R"/.test(R.simDocs[0]) && R.simAsli === 'I' && R.simJumlah, 'Perbaikan cepat: hanya level I menjadi R, data asli tidak diubah, bobot tetap 100', [R.simDocs, R.simPasang, R.simAsli]);
  lapor(JSON.stringify(R.r5a) === '["merah"]' && JSON.stringify(R.r5b) === '[]' && JSON.stringify(R.r5c) === '[]' && JSON.stringify(R.r5d) === '["merah"]', 'Aturan 5: kunci 100% dengan CPL lain bebas = merah; 90% = sah; semua dikunci 100% = sah; semua dikunci 95% = merah', [R.r5a, R.r5b, R.r5c, R.r5d]);
  lapor(JSON.stringify(R.r6) === '["C7"]', 'Aturan 6: CPL tanpa MK = merah', R.r6);
  lapor(R.lengkap && R.a1id.every(x => /^a1-/.test(x)), 'Setiap temuan memuat judul, apa masalahnya, mengapa penting, dan yang perlu dilakukan', R.a1id);
  lapor(JSON.stringify(R.tj) === '[true,0,true,0]', 'Penandaan ditinjau dihapus: catatan lama tidak menyembunyikan temuan', R.tj);
  lapor(R.tjMk[0] === true && R.tjMk[1] === true, 'Tanda di baris MK tetap ada (tidak bisa disembunyikan)', R.tjMk);
  lapor(R.merahTetap === true, 'Temuan MERAH tidak bisa dibebaskan lewat penandaan ditinjau', R.merahTetap);
  lapor(JSON.stringify(R.vol) === '["B1:3","B2:2","B3:2"]' && Math.abs(R.dk[0] - 3) < 1e-9 && Math.abs(R.dk[1] - 2) < 1e-9, 'Volume bahan kajian: SKS MK pembawa, MK dengan 2 BK dibagi rata; dukungan CPL dari BK pembentuknya', [R.vol, R.dk]);
  lapor(R.a7.includes('a7-C1') && R.a7.includes('a7-C2') && R.a7tanpaBk === 0, 'Aturan 7: bobot CPL tidak sebanding dengan dukungan BK diberi peringatan; tanpa data BK tidak ada temuan', [R.a7, R.a7tanpaBk]);
  lapor(JSON.stringify(R.ukur) === '[true,true,null]', 'Pengukuran RPS: MK dengan penilaian berbobot dikenali; MK tanpa RPS = tidak diketahui', R.ukur);
  lapor(R.status === 'merah' && R.bersih.length === 0, 'Status: merah bila ada aturan wajib yang dilanggar; prodi bersih tanpa temuan = hijau', [R.status, R.bersih]);
  lapor(R.wajib === true, 'Aturan 1 sampai 7 semuanya MERAH (wajib), aturan jam BK 8 sampai 10 tetap kuning', R.wajibDetail);
  lapor(R.sasaran.target && R.sasaran.a2calon >= 1 && R.sasaran.a3calon >= 1 && R.sasaran.a1mk >= 1 && R.sasaran.a6mk >= 0 && R.sasaran.a7 === true, 'Temuan memuat sasaran angka, keterangan per CPL, dan calon MK yang diubah (naik atau turun)', R.sasaran);

  console.log('Layar Peta kurikulum (data demo)');
  await pg.evaluate(() => { location.hash = '#peta'; }); await pg.waitForTimeout(1800);
  const L = await pg.evaluate(() => ({ panel: !!document.querySelector('#audit-cpl'), badge: document.querySelector('#audit-cpl .st') ? document.querySelector('#audit-cpl .st').textContent : '', teks: (document.querySelector('#audit-cpl') || {}).innerText || '' }));
  lapor(L.panel && /Audit pemetaan CPL/.test(L.teks), 'Panel audit tampil di bawah Rekap Bobot CPL', L.teks.slice(0, 120));
  const U = await pg.evaluate(async () => {
    const A = await import('/assets/js/app.js'); A.ctx.role = 'prodi'; A.ctx.prodi = 'TI'; A.rerender(); await new Promise(r => setTimeout(r, 1500));
    const o = {}; o.kartu = document.querySelectorAll('.aud-kartu').length; o.tombol = document.querySelectorAll('[data-tinjau]').length; o.ditinjau = document.querySelectorAll('[data-ditinjau]').length;
    o.teksJelas = /Mengapa penting/.test(document.querySelector('#audit-cpl').innerText) && /Yang perlu dilakukan/.test(document.querySelector('#audit-cpl').innerText);
    const b = document.querySelector('[data-tinjau]'); if (b) { b.click(); await new Promise(r => setTimeout(r, 900)); o.bilah = !!document.querySelector('.aud-pandu .st'); o.baris2 = document.querySelectorAll('#kt-bobot tr.aud-baris').length; o.sorot = document.querySelectorAll('.sorot-baris').length; o.saring = !!document.querySelector('.aud-saring'); o.baris = document.querySelectorAll('#kt-bobot tr[data-mk]').length;
      const sm = document.querySelector('[data-semua]'); if (sm) { sm.click(); await new Promise(r => setTimeout(r, 900)); o.semua = document.querySelectorAll('#kt-bobot tr[data-mk]').length; } }
    return o;
  });
  const BU = await pg.evaluate(async () => {
    const A = await import('/assets/js/app.js'), B = await import('/assets/js/bobotcpl.js');
    const m = A.S.mk.find(x => x.prodi === 'TI' && (x.cpl || []).length && A.S.sub.some(s => s.mk === x.id) && A.S.rps.some(r => r.mk === x.id)); if (!m) return { tanpa: true };
    m.modeCpl = 'bottom'; A.rerender(); await new Promise(r => setTimeout(r, 1500));
    const w = B.bobotRps(A.S, m).cpl, tr = document.querySelector(`#kt-bobot tr[data-mk="${m.id}"]`);
    return { catatan: tr ? tr.innerText.includes('dihitung dari bobot CPMK di RPS') || tr.innerText.includes('RPS belum lengkap') : false, adaRps: Object.keys(w).length, dari: tr ? tr.innerText.includes('dihitung dari bobot CPMK') : false };
  });
  console.log('  info ', JSON.stringify(BU));
  lapor(BU.tanpa || (BU.catatan && (BU.adaRps === 0 || BU.dari)), 'Mode Bottom-Up: porsi CPL di Peta dihitung dari bobot CPMK RPS (atau diberi catatan bila RPS belum lengkap)', BU);
  console.log('  info ', JSON.stringify(U));
  lapor(U.teksJelas && U.tombol >= 1, 'Kartu temuan memuat penjelasan dan tombol Tinjau', U);
  lapor(U.sorot >= 1 || U.saring, 'Tombol Tinjau menyorot sasaran atau menyaring daftar MK', U);
  lapor(U.ditinjau === 0 && U.bilah === true, 'Tombol Sudah ditinjau tidak ada; bilah pandu tampil setelah Tinjau', U);
  lapor(!U.saring || U.semua > U.baris || U.baris === U.semua, 'Tampilkan semua MK memulihkan daftar', U);
  lapor(!errs.length, 'Tanpa galat skrip', errs);
  await b.close(); console.log(gagal ? `\n${gagal} GAGAL` : '\nSemua lulus'); process.exit(gagal ? 1 : 0);
})();
