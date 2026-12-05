/* Uji penentuan Ketua Program Studi dari menu Pengguna (centang Kaprodi): urutan pengguna, isian RPS, data prodi; dipakai RPS, SAP, ACP, dan laporan.
   Jalankan: python3 -m http.server 8765, lalu NODE_PATH=$(npm root -g) node alat/uji-kaprodi.cjs. Mode demo, data rekaan. */
const { chromium } = require('playwright');
let gagal = 0; const lapor = (ok, t) => { if (!ok) gagal++; console.log((ok ? '  LULUS ' : '  GAGAL ') + t); };
(async () => {
  const b = await chromium.launch(), pg = await (await b.newContext()).newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.addInitScript(() => { try { localStorage.setItem('kurekam_kurikulum', '2027'); } catch (e) { } });
  await pg.goto('http://localhost:8765/?demo#beranda'); await pg.waitForTimeout(2200);
  const h = await pg.evaluate(async () => {
    const A = await import('/assets/js/app.js'), R = await import('/assets/js/rules.js'), K = await import('/assets/js/dokbantu.js'), D = await import('/assets/js/rpsdok.js'), Sp = await import('/assets/js/sapdok.js'), Ac = await import('/assets/js/acpdok.js');
    const S = A.S, o = {};
    const m = S.mk.find(x => x.prodi === 'TI' && S.rps.some(r => r.mk === x.id)), r = S.rps.find(x => x.mk === m.id), dsn = S.dosen[0];
    const p = S.prodi.find(x => x.id === 'TI'); const semula = p.kaprodi;
    p.kaprodi = 'Nama Cadangan Prodi'; r.kaprodi = 'Nama Dari RPS Word';
    o.prodiSaja = R.kaprodiDari(S, 'TI').nama; o.rps = R.kaprodiDari(S, 'TI', r.kaprodi).nama;
    dsn.nip = '198001012005011001';
    S.pengguna.push({ id: 'U-a', email: 'a@x.id', nama: 'Nama Akun A', peran: ['prodi'], prodi: 'TI', dosen: dsn.id, jabatanProdi: ['kaprodi'] }, { id: 'U-b', email: 'b@x.id', nama: 'Sekretaris B', peran: ['prodi'], prodi: 'TI', jabatanProdi: ['sekprodi'] }, { id: 'U-c', email: 'c@x.id', nama: 'Kaprodi Prodi Lain', peran: ['prodi'], prodi: 'TO', jabatanProdi: ['kaprodi'] });
    const k = R.kaprodiDari(S, 'TI', r.kaprodi); o.pengguna = k; o.dosenNama = dsn.nama;
    o.prodiLain = R.kaprodiDari(S, 'TO').nama; o.konteks = K.konteksMk(m, r).kaprodi;
    o.rpsDok = JSON.stringify(D.modelRps(m, r)).includes(dsn.nama); o.sapDok = JSON.stringify(Sp.modelSap(m, r)).includes(dsn.nama); o.acpDok = JSON.stringify(Ac.modelAcp(m, r)).includes(dsn.nama);
    S.pengguna.forEach(x => { if (x.id === 'U-b') x.jabatanProdi = ['kaprodi']; }); S.pengguna.find(x => x.id === 'U-a').jabatanProdi = [];
    o.sekretarisBukan = R.kaprodiDari(S, 'TI').nama; /* U-b bertanda Kaprodi tanpa data dosen: pakai nama akun */
    S.pengguna.splice(0, S.pengguna.length); p.kaprodi = semula; delete r.kaprodi;
    return o;
  });
  lapor(h.prodiSaja === 'Nama Cadangan Prodi', 'tanpa pengguna bertanda: pakai nama pada data prodi');
  lapor(h.rps === 'Nama Dari RPS Word', 'tanpa pengguna bertanda: isian RPS (Word) didahulukan atas data prodi');
  lapor(h.pengguna.nama === h.dosenNama && h.pengguna.sumber === 'pengguna', `pengguna bertanda Kaprodi menang atas RPS dan prodi, nama asli dari data dosen (${h.pengguna.nama})`);
  lapor(h.pengguna.nip === '198001012005011001', 'NIP diambil dari data dosen');
  lapor(h.prodiLain === 'Kaprodi Prodi Lain', 'Kaprodi prodi lain tidak tercampur');
  lapor(h.konteks === h.dosenNama && h.rpsDok && h.sapDok && h.acpDok, 'RPS, SAP, dan ACP memuat nama Kaprodi dari Pengguna');
  lapor(h.sekretarisBukan === 'Sekretaris B', 'pengguna tanpa data dosen: nama akun dipakai; Sekprodi tidak dianggap Kaprodi sebelum dicentang');
  lapor(!errs.length, 'tanpa galat halaman' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); console.log(gagal ? `\n${gagal} GAGAL` : '\nSemua uji Kaprodi lulus'); process.exit(gagal ? 1 : 0);
})();
