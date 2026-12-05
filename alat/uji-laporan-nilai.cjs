/* Uji laporan Word capaian pembelajaran per MK per kelas (lampiran BKD), lewat layar menu Capaian CPL.
   Jalankan: python3 -m http.server 8765 (di akar repo), lalu NODE_PATH=$(npm root -g) node alat/uji-laporan-nilai.cjs
   Mode demo, tanpa Firebase. Nilai mahasiswa adalah data rekaan; berkas hasil di /tmp/uji-laporan. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const DIR = '/tmp/uji-laporan'; fs.mkdirSync(DIR, { recursive: true });
let gagal = 0; const lapor = (ok, t) => { if (!ok) gagal++; console.log((ok ? '  LULUS ' : '  GAGAL ') + t); };

async function buka(b, kur, peran, prodi) {
  const ctx = await b.newContext(); const pg = await ctx.newPage(); const errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  await pg.addInitScript((k) => {
    try { localStorage.setItem('kurekam_kurikulum', k); } catch (e) { }
    window.__dl = []; const o = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (bl) => { const u = o(bl); window.__dl.push({ u, bl }); return u; };
    const c = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { const x = window.__dl.find(d => d.u === this.href); if (x && this.download) { x.nama = this.download; return; } return c.call(this); };
  }, kur);
  await pg.goto('http://localhost:8765/?demo#beranda'); await pg.waitForTimeout(2200);
  await pg.selectOption('#roleSel', peran); await pg.waitForTimeout(600);
  if (prodi && await pg.$('#prodiSel')) { await pg.selectOption('#prodiSel', prodi); await pg.waitForTimeout(400); }
  pg.errs = errs; return pg;
}
/* unduhan terakhir: nama berkas dan isi word/document.xml (ZIP tanpa kompresi, jadi cukup dicari langsung) */
async function ambilDocx(pg) {
  const r = await pg.evaluate(async () => { const d = window.__dl[window.__dl.length - 1]; if (!d || !d.nama) return null; const b = new Uint8Array(await d.bl.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return { nama: d.nama, b64: btoa(s) }; });
  if (!r) return null; const buf = Buffer.from(r.b64, 'base64'), p = path.join(DIR, r.nama); fs.writeFileSync(p, buf);
  const s = buf.toString('latin1'), i = s.indexOf('word/document.xml'), j = s.indexOf('</w:document>', i);
  const xml = Buffer.from(s.slice(s.indexOf('<?xml', i), j + 13), 'latin1').toString('utf8');
  return { nama: r.nama, p, xml, teks: xml.replace(/<w:br\/>/g, '\n').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, ''), png: new Set(s.match(/word\/media\/img_g\d+\.png/g) || []).size, qr: new Set(s.match(/word\/media\/img_q[kd]\d+\.png/g) || []).size };
}

(async () => {
  const b = await chromium.launch();
  for (const kur of ['2027']) { /* data demo 2023 kosong; jalur 2023 memakai fungsi yang sama */
    console.log(`\n== Kurikulum ${kur} ==`);
    const pg = await buka(b, kur, 'prodi', 'TI');
    /* MK yang punya RPS berbobot dan CPMK */
    const info = await pg.evaluate(async () => {
      const A = await import('/assets/js/app.js'), R = await import('/assets/js/rpsnilai.js'), S = A.S;
      const m = S.mk.find(x => x.prodi === A.ctx.prodi && S.cpmk.some(c => c.mk === x.id) && R.komponenRps(S, x.id).some(k => k.sub.length) && R.komponenRps(S, x.id).length >= 2);
      window.__info = { mk: S.mk.filter(x => x.prodi === A.ctx.prodi).length, cpmk: S.cpmk.length, rps: S.rps.length, prodi: A.ctx.prodi };
      if (!m) return null; const komp = R.komponenRps(S, m.id);
      return { id: m.id, kode: m.kode, komp: komp.map(k => k.nama), subKomp: komp.map(k => k.sub.length) };
    });
    lapor(!!info, `MK uji ditemukan: ${info && info.kode} (${info && info.komp.length} komponen RPS, Sub-CPMK per komponen ${info && info.subKomp.join('/')})`);
    if (!info) { console.log('   ', JSON.stringify(await pg.evaluate(() => window.__info))); await pg.close(); continue; }
    await pg.goto('http://localhost:8765/?demo#nilai'); await pg.waitForTimeout(900);
    await pg.selectOption('#n-mk', info.id); await pg.waitForTimeout(400);
    await pg.fill('#n-smt', 'Ganjil 2026/2027');
    /* 14 mahasiswa, kelas A dan B, nilai rekaan deterministik; dua mahasiswa dibuat rendah agar muncul di daftar tindak lanjut */
    const rows = [['No', 'NIM', 'Nama', 'Kelas', ...info.komp.map((k, i) => i === 0 ? k + ' (25%)' : k)]];
    for (let i = 0; i < 14; i++) rows.push([i + 1, '2401' + String(200 + i), 'Mahasiswa Uji ' + i, i < 8 ? 'A' : 'B', ...info.komp.map((_, j) => i === 2 || i === 9 ? 35 + j : 55 + ((i * 11 + j * 17) % 45))]);
    await pg.fill('#n-teks', rows.map(r => r.join('\t')).join('\n')); await pg.click('#n-baca'); await pg.waitForTimeout(500);
    const subTercentang = await pg.$$eval('[data-sk]:checked', x => x.length);
    lapor(subTercentang > 0, `pemetaan Sub-CPMK terisi otomatis dari RPS (${subTercentang} centang)`);
    await pg.click('#n-hitung'); await pg.waitForTimeout(600);
    lapor(!!(await pg.$('#n-lap')), 'tombol Laporan Word tampil pada hasil');

    /* angka pembanding dari layar: hitungCpl per kelas */
    const acuan = await pg.evaluate(async () => {
      const A = await import('/assets/js/app.js'), C = await import('/assets/js/nilaicpl.js'), Rl = await import('/assets/js/rules.js'), S = A.S;
      const m = S.mk.find(x => x.id === document.querySelector('#n-mk').value), P = Rl.param(S, m.prodi), cp = S.cpmk.filter(c => c.mk === m.id);
      const t = [...document.querySelectorAll('#n-peta tbody tr')].length; return { prodi: m.prodi, nKolom: t, ambang: P.piMinNilai };
    });
    await pg.click('#n-lap'); await pg.waitForTimeout(900);
    const modal = await pg.evaluate(() => ({ an: (document.querySelector('#lp-an') || {}).value || '', tl: (document.querySelector('#lp-tl') || {}).value || '', opsi: [...document.querySelectorAll('#lp-kls option')].map(o => o.value) }));
    lapor(modal.opsi.join(',') === 'A,B,*', `pilihan kelas A, B, dan Semua kelas (${modal.opsi.join(',')})`);
    lapor(/Kelas A berisi 8 mahasiswa/.test(modal.an), 'draf analisis otomatis kelas A');
    lapor(/^1\. /.test(modal.tl) && !/Mahasiswa Uji/.test(modal.an + modal.tl), 'draf tindak lanjut bernomor dan tanpa nama mahasiswa');
    await pg.fill('#lp-tl', modal.tl + '\nTindakan tambahan dari dosen.');
    await pg.evaluate(() => { window.__dl = []; });
    await pg.click('#lp-unduh'); await pg.waitForTimeout(2500);
    const d1 = await ambilDocx(pg);
    lapor(!!d1 && /Kelas_A\.docx$/.test(d1.nama), `berkas Word kelas A diunduh (${d1 && d1.nama})`);
    if (d1) {
      const T = d1.teks;
      ['LAPORAN CAPAIAN PEMBELAJARAN MATA KULIAH', '1. Identitas', '2. Pemetaan CPL, CPMK, Sub-CPMK, dan Penilaian', '3. Rekap Capaian Kelas', '3.1 Capaian CPL', '3.2 Capaian CPMK', '3.3 Capaian Sub-CPMK', '4. Analisis Komponen Penilaian', '5. Performa Mahasiswa', 'Perbandingan Antarkelas', 'Analisis Hasil', 'Rencana Tindak Lanjut', 'Ketua Program Studi', 'Dosen Pengampu', 'FM-BPPAK.01-09']
        .forEach(k => lapor(T.includes(k), `isi: ${k}`));
      lapor(T.includes('Mahasiswa Uji 0') && !T.includes('Mahasiswa Uji 8'), 'tabel mahasiswa hanya kelas A');
      lapor(T.includes('Mahasiswa Uji 2') && /Mahasiswa yang perlu tindak lanjut \((\d+)\)/.test(T), `daftar perlu tindak lanjut (${(T.match(/perlu tindak lanjut \((\d+)\)/) || [])[1]})`);
      lapor(T.includes('Tindakan tambahan dari dosen.'), 'suntingan tindak lanjut dosen masuk berkas');
      lapor(d1.png === 1, 'grafik batang tertanam');
      lapor(d1.qr === 2, 'dua kode QR tanda tangan digital (Kaprodi dan dosen) tertanam');
      lapor(!/\(\d+%\) \(\d+(,\d)?%\)/.test(T), 'bobot komponen tidak ganda (mis. "(25%) (25,0%)")');
      lapor(/Kuis \(\d+(,\d)?%\)/.test(T) && !/Kuis \(25%\)/.test(T), 'nama komponen tanpa bobot bawaan judul kolom; bobot dari RPS tampil sekali')
      lapor(/SD = simpangan baku/.test(T), 'keterangan SD = simpangan baku ada');
      lapor(T.includes('Ditandatangani secara digital'), 'keterangan tanda tangan digital ada');
      lapor(!/Sub-CPMK belum dipetakan|belum dipetakan ke Sub-CPMK/.test(T), 'capaian Sub-CPMK terukur (bukan pesan belum dipetakan)');
    }
    /* angka laporan = angka hitungCpl layar */
    const cek = await pg.evaluate(async () => {
      const A = await import('/assets/js/app.js'), L = await import('/assets/js/laporanmk.js'), C = await import('/assets/js/nilaicpl.js'), Rl = await import('/assets/js/rules.js'), S = A.S;
      const m = S.mk.find(x => x.id === document.querySelector('#n-mk').value), P = Rl.param(S, m.prodi);
      const rows = document.querySelector('#n-teks') ? null : null; /* data sudah di model laporan; bandingkan dengan perhitungan manual sederhana */
      const tl = S.tl.find(t => t.id === L.idTlMk(m.id, 'Ganjil 2026/2027', 'A'));
      return { tl: !!tl, tlMk: tl && tl.mk === m.id && tl.kelas === 'A', tlNama: tl ? /Mahasiswa Uji/.test(tl.temuan + tl.tindakan) : null };
    });
    lapor(cek.tl && cek.tlMk, 'analisis dan tindak lanjut tersimpan ke catatan Tindak Lanjut prodi (MK, kelas A)');
    lapor(cek.tlNama === false, 'catatan tindak lanjut tanpa nama mahasiswa');

    /* hitung ulang mandiri: persen CPL kelas A dari skor yang sama dengan layar */
    const sama = await pg.evaluate(async () => {
      const A = await import('/assets/js/app.js'), L = await import('/assets/js/laporanmk.js'), C = await import('/assets/js/nilaicpl.js'), Rl = await import('/assets/js/rules.js'), S = A.S;
      const m = S.mk.find(x => x.id === document.querySelector('#n-mk').value), P = Rl.param(S, m.prodi);
      const baris = [...document.querySelectorAll('.n-rp tbody tr')].length;
      /* bangun ulang dari tabel layar (tersimpan di modul nilai tidak bisa diakses), maka ambil dari unduhan Excel yang memakai st.hasil */
      window.__dl = []; document.querySelector('#n-xlsx').click(); await new Promise(r => setTimeout(r, 1500));
      const d = window.__dl.pop(); const U = await import('/assets/js/views/ui.js'), X = await U.loadXLSX(), wb = X.read(await d.bl.arrayBuffer(), { type: 'array' });
      const per = X.utils.sheet_to_json(wb.Sheets['Per mahasiswa'], { header: 1 }); const kep = per[0], data = per.slice(1).filter(r => r[3] === 'A');
      const cplKode = S.cpl.filter(c => kep.includes(c.kode)).map(c => c.kode);
      const exp = {}; cplKode.forEach(k => { const j = kep.indexOf(k), v = data.map(r => r[j]).filter(x => x !== '' && x != null); exp[k] = v.length ? Math.round(v.filter(x => x >= P.piMinNilai).length / v.length * 1000) / 10 : null; });
      return { exp, baris };
    });
    lapor(Object.keys(sama.exp).length > 0, `persen CPL kelas A dari Excel layar: ${JSON.stringify(sama.exp)}`);
    if (d1) Object.entries(sama.exp).forEach(([k, v]) => { if (v == null) return; const s = (Math.round(v * 10) / 10).toFixed(1).replace('.', ','); lapor(d1.teks.includes(`(${s}%)`), `laporan memuat persen ${k} = ${s}% yang sama dengan layar`); });

    /* simpan hasil lalu unduh semua kelas dari daftar Hasil tersimpan (jalur prodi) */
    await pg.click('#n-simpan'); await pg.waitForTimeout(1500);
    const tombol = await pg.$('[data-lap]'); lapor(!!tombol, 'tombol Word pada Hasil yang sudah tersimpan');
    if (tombol) {
      await tombol.click(); await pg.waitForTimeout(900);
      await pg.selectOption('#lp-kls', '*'); await pg.waitForTimeout(300);
      await pg.evaluate(() => { window.__dl = []; }); await pg.click('#lp-unduh'); await pg.waitForTimeout(3000);
      const d2 = await ambilDocx(pg);
      lapor(!!d2 && /SemuaKelas\.docx$/.test(d2.nama), `berkas semua kelas diunduh (${d2 && d2.nama})`);
      if (d2) {
        lapor((d2.teks.match(/LAPORAN CAPAIAN PEMBELAJARAN MATA KULIAH/g) || []).length === 2, 'dua bagian kelas (A dan B) dalam satu berkas');
        lapor(d2.teks.includes('Mahasiswa Uji 0') && d2.teks.includes('Mahasiswa Uji 8'), 'mahasiswa kelas A dan B termuat');
        lapor(d2.teks.includes('Tindakan tambahan dari dosen.'), 'kelas A memakai tindak lanjut tersimpan');
        lapor(d2.png === 2, 'grafik per kelas (2)');
        lapor(d2.qr === 4, 'QR tanda tangan per kelas (4)');
      }
    }
    lapor(!pg.errs.length, 'tanpa galat halaman' + (pg.errs.length ? ': ' + pg.errs.join(' | ') : ''));
    await pg.close();
  }
  await b.close();
  console.log(gagal ? `\n${gagal} GAGAL` : '\nSemua uji laporan lulus');
  process.exit(gagal ? 1 : 0);
})();
