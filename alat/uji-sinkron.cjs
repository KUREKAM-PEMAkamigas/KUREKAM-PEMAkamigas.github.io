/* Uji sinkron templat ⇄ unggah ⇄ aplikasi, Kurikulum 2027 lalu 2023, dari CPL sampai konversi nilai.
   Jalankan: python3 -m http.server 8765 (di akar repo), lalu NODE_PATH=$(npm root -g) node alat/uji-sinkron.cjs
   Mode demo (data contoh), tanpa Firebase. Berkas hasil unduhan disimpan sementara di /tmp/uji-sinkron. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const DIR = '/tmp/uji-sinkron'; fs.mkdirSync(DIR, { recursive: true });
const URL0 = 'http://localhost:8765/?demo';
let gagal = 0; const lapor = (ok, t) => { if (!ok) gagal++; console.log((ok ? '  LULUS ' : '  GAGAL ') + t); };

async function buka(b, kur, peran, prodi) {
  const ctx = await b.newContext({ acceptDownloads: true }); const pg = await ctx.newPage(); const errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  await pg.addInitScript((k) => {
    try { localStorage.setItem('kurekam_kurikulum', k); } catch (e) { }
    window.__dl = []; const o = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (bl) => { const u = o(bl); window.__dl.push({ u, bl }); return u; };
    const c = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { const x = window.__dl.find(d => d.u === this.href); if (x && this.download) { x.nama = this.download; return; } return c.call(this); };
  }, kur);
  await pg.goto(URL0 + '#beranda'); await pg.waitForTimeout(2200);
  await pg.selectOption('#roleSel', peran); await pg.waitForTimeout(600);
  if (prodi && await pg.$('#prodiSel')) { await pg.selectOption('#prodiSel', prodi); await pg.waitForTimeout(400); }
  pg.errs = errs; return pg;
}
/* ambil unduhan terakhir sebagai berkas di disk */
async function ambil(pg, nama) {
  const r = await pg.evaluate(async () => { const d = window.__dl[window.__dl.length - 1]; if (!d) return null; const b = new Uint8Array(await d.bl.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return { nama: d.nama, b64: btoa(s) }; });
  if (!r) return null; const p = path.join(DIR, nama || r.nama); fs.writeFileSync(p, Buffer.from(r.b64, 'base64')); return p;
}
const toastTerakhir = (pg) => pg.evaluate(() => { const t = [...document.querySelectorAll('.toast')].pop(); return t ? t.textContent.trim() : ''; });

(async () => {
  const b = await chromium.launch();

  /* ===================== KURIKULUM 2027 (prodi TI) ===================== */
  console.log('\n=== KURIKULUM 2027 · peran Prodi TI ===');
  let pg = await buka(b, '2027', 'prodi', 'TI');
  const PID = 'TI';
  const info = await pg.evaluate(async (pid) => { const A = await import('/assets/js/app.js'); const { DB } = await import('/assets/js/db.js'); const S = A.S; return { kur: DB.kurikulum, role: A.ctx.role, prodi: A.ctx.prodi, cpl: S.cpl.filter(x => x.prodi === pid).length, mk: S.mk.filter(x => x.prodi === pid).length, cpmk: S.cpmk.filter(x => x.prodi === pid).length, sub: S.sub.filter(x => x.prodi === pid).length, rps: S.rps.filter(x => x.prodi === pid).length }; }, PID);
  console.log('  data awal', JSON.stringify(info));

  /* A1-A4: templat berisi data → unggah ulang tanpa perubahan harus "Tidak ada perubahan" */
  const putar = [
    ['CPL', 'cplexcel.js', 'templatCpl', 'imporCpl', '(pid)'],
    ['Mata kuliah', 'mkexcel.js', 'templatMk', 'imporMk', '(pid)'],
    ['CPMK', 'mkexcel.js', 'templatCpmk', 'imporCpmk', '(pid)'],
    ['Sub-CPMK', 'subexcel.js', 'templatSub', 'imporSub', '(pid,null)'],
    ['Bahan kajian (BK)', 'bokexcel.js', null, null, null]
  ];
  for (const [jud, mod, fT, fI, arg] of putar) {
    if (!fT) continue;
    await pg.evaluate(async ([mod, fT, pid, arg]) => { const M = await import('/assets/js/' + mod); window.__dl = []; await (arg === '(pid,null)' ? M[fT](pid, null) : M[fT](pid)); }, [mod, fT, PID, arg]);
    const f = await ambil(pg, `2027_${fT}.xlsx`);
    await pg.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove()));
    await pg.evaluate(async ([mod, fI, pid, p]) => { const M = await import('/assets/js/' + mod); const r = await fetch('/__x').catch(() => null); void r; }, [mod, fI, PID, f]);
    /* unggah lewat File di peramban */
    const b64 = fs.readFileSync(f).toString('base64');
    await pg.evaluate(async ([mod, fI, pid, b64, nm]) => { const M = await import('/assets/js/' + mod); const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const file = new File([u], nm); const p = M[fI](file, pid); const t0 = Date.now(); while (Date.now() - t0 < 4000 && !document.querySelector('.modal-bg') && !document.querySelector('.toast')) await new Promise(r => setTimeout(r, 50)); const ts = document.querySelector('.toast'); window.__toast = ts ? ts.textContent.trim() : ''; if (document.querySelector('.modal-bg')) { window.__modal = document.querySelector('.modal-bg').textContent.replace(/\s+/g, ' ').slice(0, 600); const bt = document.querySelector('.modal-bg [data-n], .modal-bg .btn.ghost'); bt && bt.click(); } await p.catch(e => { window.__modal = 'ERROR ' + e.message; }); }, [mod, fI, PID, b64, path.basename(f)]);
    const t = await pg.evaluate(() => window.__toast || ''), m = await pg.evaluate(() => { const x = window.__modal; window.__modal = ''; return x || ''; });
    lapor(/Tidak ada perubahan/.test(t) && !m, `${jud}: templat ⇄ unggah tanpa perubahan → "${t || m}"`);
  }

  /* A5: Excel dokumen MK (DESKRIPSI, CPMK_SUB, RPS, SAP) */
  await pg.evaluate(async (pid) => { const M = await import('/assets/js/dokmkexcel.js'); window.__dl = []; await M.templatDokMk(pid, null); }, PID);
  const fDok = await ambil(pg, '2027_DokumenMK_TI.xlsx');
  const dok = await pg.evaluate(async ([pid, b64]) => {
    const M = await import('/assets/js/dokmkexcel.js'), A = await import('/assets/js/app.js'); const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const o = await M.bacaDokMk(new File([u], 'x.xlsx'), pid); const ids = new Set([...o.desk.keys(), ...o.rps.keys(), ...o.sap.keys()]);
    const beda = []; let n = 0; ids.forEach(id => { const m = A.S.mk.find(x => x.id === id); const h = M.terapkanDokMk(m, o); n++; if (h.ubah.length) beda.push(m.kode + ': ' + h.ubah.join(', ')); });
    return { n, beda, lewat: o.lewat.slice(0, 5), lembar: o.adaLembar, cs: o.cpmkSub.size };
  }, [PID, fs.readFileSync(fDok).toString('base64')]);
  lapor(dok.beda.length === 0, `Dokumen MK Excel: ${dok.n} MK, lembar ${dok.lembar.join('/')}, perubahan ${dok.beda.length}${dok.beda.length ? ' → ' + dok.beda.slice(0, 4).join(' | ') : ''}${dok.lewat.length ? ' · dilewati: ' + dok.lewat.join('; ') : ''}`);

  /* A5b: ubah dua isian di Excel (deskripsi dan materi pertemuan 3) → hanya dua isian itu yang berubah */
  const ub = await pg.evaluate(async ([pid, b64]) => {
    const M = await import('/assets/js/dokmkexcel.js'), A = await import('/assets/js/app.js'), U = await import('/assets/js/views/ui.js'); const X = await U.loadXLSX();
    const wb = X.read(Uint8Array.from(atob(b64), c => c.charCodeAt(0)), { type: 'array' }); const m = A.S.mk.find(x => x.prodi === pid && x.kode === 'AK2001');
    const D = X.utils.sheet_to_json(wb.Sheets.DESKRIPSI, { header: 1, defval: '' }), R = X.utils.sheet_to_json(wb.Sheets.RPS, { header: 1, defval: '' });
    D.forEach(r => { if (r[0] === m.kode) r[2] = 'Deskripsi uji perubahan untuk memastikan hanya isian ini yang diperbarui.'; }); R.forEach(r => { if (r[0] === m.kode && +r[2] === 3) r[4] = 'Materi uji pertemuan tiga'; });
    wb.Sheets.DESKRIPSI = X.utils.aoa_to_sheet(D); wb.Sheets.RPS = X.utils.aoa_to_sheet(R);
    const o = await M.bacaDokMk(new File([X.write(wb, { bookType: 'xlsx', type: 'array' })], 'x.xlsx'), pid); const beda = [];
    new Set([...o.desk.keys(), ...o.rps.keys(), ...o.sap.keys()]).forEach(id => { const mk = A.S.mk.find(x => x.id === id), h = M.terapkanDokMk(mk, o); if (h.ubah.length) beda.push(mk.kode + ': ' + h.ubah.join(', ') + (mk.id === m.id ? ` [P3="${h.r.pertemuan.find(p => p.m === 3).materi}"]` : '')); });
    return beda;
  }, [PID, fs.readFileSync(fDok).toString('base64')]);
  lapor(ub.length === 1 && /^AK2001: deskripsi, pertemuan/.test(ub[0]) && /Materi uji pertemuan tiga/.test(ub[0]), `Dokumen MK Excel diubah 2 sel → ${ub.join(' | ')}`);

  /* A6: RPS Word (unduh .docx) → dibaca ulang → dibandingkan dengan data aplikasi */
  const rw = await pg.evaluate(async (pid) => {
    const A = await import('/assets/js/app.js'), D = await import('/assets/js/rpsdok.js'), L = await import('/assets/js/rpslama.js'), I = await import('/assets/js/rpsimpor.js'), Z = await import('/assets/js/rpsisi.js');
    const S = A.S, n = (t) => String(t == null ? '' : t).toLowerCase().replace(/[^a-z0-9]/g, ''), hasil = [], berkas = [];
    const mks = S.mk.filter(m => m.prodi === pid && S.rps.some(r => r.mk === m.id && (r.pertemuan || []).some(p => p.materi))).slice(0, 6);
    for (const m of mks) {
      const r = S.rps.find(x => x.mk === m.id), bl = await D.berkasDocxRps(m, r), f = new File([bl], D.namaBerkasRps(m));
      const b = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); berkas.push({ nama: D.namaBerkasRps(m), b64: btoa(s) });
      const o = await L.bacaRpsLama(f), cm = I.cariMkRps(o), sm = I.susunRps(o, cm.mk || m), x = sm.rps, e = [];
      if (!cm.mk || cm.mk.id !== m.id) e.push(`MK dicocokkan ke ${cm.mk ? cm.mk.kode : 'tidak ada'}`);
      if (n(o.nama) !== n(m.nama)) e.push(`nama "${o.nama}"`); if (n(o.kode) !== n(m.kode)) e.push(`kode "${o.kode}"`);
      if (+o.T !== +m.T || +o.P !== +m.P || +o.smt !== +m.smt) e.push(`SKS/smt ${o.T}T+${o.P}P smt ${o.smt} vs ${m.T}T+${m.P}P smt ${m.smt}`);
      if (n(x.deskripsi) !== n(r.deskripsi)) e.push('deskripsi beda');
      const bA = (r.bahan ? Z.pecahBahan(r.bahan).map(t => n(t.t)) : (m.bk || []).map(id => n((S.bk.find(b => b.id === id) || {}).nama)).filter(Boolean)), bB = Z.pecahBahan(x.bahan).map(t => n(t.t)); if (bA.join('|') !== bB.join('|')) e.push(`bahan kajian ${bA.length}→${bB.length}`);
      const pA = Z.pecahPustaka(r.pustaka, r.pustakaPendukung), pB = Z.pecahPustaka(x.pustaka, x.pustakaPendukung); if (pA.utama.map(n).join('|') !== pB.utama.map(n).join('|') || pA.pend.map(n).join('|') !== pB.pend.map(n).join('|')) e.push(`pustaka ${pA.utama.length}+${pA.pend.length}→${pB.utama.length}+${pB.pend.length}`);
      const cpA = S.cpmk.filter(c => c.mk === m.id), sbA = S.sub.filter(c => c.mk === m.id);
      if (o.cpmk.length !== cpA.length || !cpA.every(c => o.cpmk.some(y => n(y.teks) === n(c.teks)))) e.push(`CPMK terbaca ${o.cpmk.length} dari ${cpA.length}`);
      if (o.sub.length !== sbA.length || !sbA.every(c => o.sub.some(y => n(y.teks) === n(c.teks)))) e.push(`Sub-CPMK terbaca ${o.sub.length} dari ${sbA.length}`);
      const cplA = (m.cpl || []).length; if (sm.cplIds.length < Math.min(1, cplA)) e.push(`CPL terpetakan ${sm.cplIds.length}`);
      /* pertemuan */
      const subTeks = (ids, daftar) => (ids || []).map(id => (daftar.find(s => s.id === id) || {}).teks).filter(Boolean).map(n).sort().join('|');
      (r.pertemuan || []).forEach(p => {
        const q = x.pertemuan.find(y => y.m === p.m); if (!q) { e.push(`P${p.m} hilang`); return; }
        if (!!p.ujian !== !!q.ujian) e.push(`P${p.m} ujian ${p.ujian || '-'}→${q.ujian || '-'}`);
        if (Math.abs((+p.bobot || 0) - (+q.bobot || 0)) > 0.01) e.push(`P${p.m} bobot ${p.bobot}→${q.bobot}`);
        if (!p.ujian) {
          if (n(p.materi) && !n(q.materi).includes(n(p.materi).slice(0, 40))) e.push(`P${p.m} materi`);
          if (n(p.indikator) !== n(q.indikator)) e.push(`P${p.m} indikator`);
          if (n(p.asesmen) && !n(q.asesmen).includes(n(p.asesmen).slice(0, 20))) e.push(`P${p.m} asesmen "${(p.asesmen || '').slice(0, 30)}"→"${(q.asesmen || '').slice(0, 30)}"`);
          const sa = subTeks(p.sub, sbA), sb = subTeks(q.sub, sm.sub.length ? sm.sub : sbA); if (sa !== sb) e.push(`P${p.m} Sub-CPMK ${(p.sub || []).length}→${(q.sub || []).length}${sb ? ' (beda)' : ' (kosong)'}`);
        }
      });
      hasil.push({ mk: m.kode + ' ' + m.nama, format: o.formatLama ? 'longgar' : 'baku', e });
    }
    return { hasil, berkas };
  }, PID);
  rw.berkas.forEach(x => fs.writeFileSync(path.join(DIR, x.nama), Buffer.from(x.b64, 'base64')));
  rw.hasil.forEach(h => lapor(!h.e.length, `RPS Word ${h.mk} (dibaca format ${h.format})${h.e.length ? ': ' + h.e.slice(0, 8).join('; ') + (h.e.length > 8 ? ` …(+${h.e.length - 8})` : '') : ''}`));

  /* A7: Tabel OBE (unduh semua lembar) → impor OBE → bandingkan */
  const ob = await pg.evaluate(async (pid) => {
    const A = await import('/assets/js/app.js'), O = await import('/assets/js/obe.js'), I = await import('/assets/js/obeimpor.js'), U = await import('/assets/js/views/ui.js');
    const S = A.S, X = await U.loadXLSX(), wb = X.utils.book_new(), dipakai = new Set();
    O.tabelObe(S, pid).forEach(t => { const ws = X.utils.aoa_to_sheet([[t.judul], [`Program Studi ${pid}`], [], t.kolom, ...t.baris]); let nm = String(t.sheet || t.no).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31); while (dipakai.has(nm)) nm = nm.slice(0, 29) + '_' + dipakai.size; dipakai.add(nm); X.utils.book_append_sheet(wb, ws, nm); });
    const wb2 = X.read(X.write(wb, { bookType: 'xlsx', type: 'array' }), { type: 'array' });
    const h = I.imporObe(X, wb2, pid), n = (t) => String(t == null ? '' : t).toLowerCase().replace(/[^a-z0-9]/g, ''), e = [], info = [], D = h.data;
    const by = (k) => S[k].filter(x => x.prodi === pid);
    [['pl', 'kode'], ['cpl', 'kode'], ['bk', 'kode'], ['mk', 'kode'], ['cpmk', 'kode'], ['sub', 'kode']].forEach(([k]) => { const a = by(k).length, z = (D[k] || []).length; if (a !== z) e.push(`${k} ${a}→${z}`); });
    by('cpl').forEach(c => { const z = D.cpl.find(y => y.kode === c.kode); if (!z) e.push(`CPL ${c.kode} hilang`); else { if (n(z.teks) !== n(c.teks)) e.push(`CPL ${c.kode} rumusan`); if (z.ranah !== c.ranah) e.push(`CPL ${c.kode} ranah ${c.ranah}→${z.ranah}`); if (n(z.sn) !== n(c.sn)) e.push(`CPL ${c.kode} SN ${c.sn}→${z.sn}`); } });
    by('mk').forEach(m => { const z = D.mk.find(y => y.kode === m.kode); if (!z) { e.push(`MK ${m.kode} hilang`); return; } if (+z.T !== +m.T || +z.P !== +m.P || +z.smt !== +m.smt) e.push(`MK ${m.kode} ${m.T}/${m.P}/s${m.smt}→${z.T}/${z.P}/s${z.smt}`); if (n(z.nama) !== n(m.nama)) e.push(`MK ${m.kode} nama`); const kc = (ids, src) => (ids || []).map(id => (src.find(c => c.id === id) || {}).kode).filter(Boolean).sort().join(','); if (kc(m.cpl, S.cpl) !== kc(z.cpl, D.cpl)) e.push(`MK ${m.kode} CPL ${kc(m.cpl, S.cpl)}→${kc(z.cpl, D.cpl)}`); });
    by('cpmk').forEach(c => { const mk = S.mk.find(m => m.id === c.mk) || {}; const z = D.cpmk.find(y => y.kode === c.kode && (D.mk.find(m => m.id === y.mk) || {}).kode === mk.kode); if (!z) e.push(`CPMK ${c.kode}@${mk.kode} hilang`); else if (n(z.teks) !== n(c.teks)) e.push(`CPMK ${c.kode} rumusan`); });
    /* kode Sub-CPMK pada impor dinomori ulang menurut aturan penetapan (rencanaSelaras); bandingkan dengan nomor yang sama dari data aplikasi */
    const Rl = await import('/assets/js/rules.js'), rs = Rl.rencanaSelaras(S, pid), kodeBaku = (x) => ((rs.sub || []).find(y => y.id === x.id) || x).kode;
    by('sub').forEach(c => { const mk = S.mk.find(m => m.id === c.mk) || {}; const kand = D.sub.filter(y => n(y.teks) === n(c.teks) && (D.mk.find(m => m.id === y.mk) || {}).kode === mk.kode), z = kand.find(y => y.kode === kodeBaku(c)) || kand[0]; if (!z) e.push(`Sub ${c.kode}@${mk.kode} hilang`); else { if (z.kode !== kodeBaku(c)) e.push(`Sub ${c.kode}@${mk.kode} kode ${z.kode}, aturan baku ${kodeBaku(c)}`); if (z.kode !== c.kode) info.push('kode'); if (n(z.teks) !== n(c.teks)) e.push(`Sub ${c.kode} rumusan`); if (Math.abs((+z.bobot || 0) - (+c.bobot || 0)) > 0.6) info.push(`Sub ${c.kode}@${mk.kode} bobot ${c.bobot}→${z.bobot}`); } });
    return { ring: h.ringkas, e, info: info.length, lap: h.laporan.slice(0, 6) };
  }, PID);
  lapor(!ob.e.length, `Tabel OBE ⇄ impor OBE: ${JSON.stringify(ob.ring)}${ob.e.length ? ' · beda ' + ob.e.length + ': ' + ob.e.slice(0, 10).join('; ') : ''}`);
  if (ob.lap.length) console.log('    catatan impor OBE:', ob.lap.join(' | '));
  if (ob.info) console.log(`    info: bobot ${ob.info} Sub-CPMK dihitung ulang dari bobot penilaian (Tabel OBE tidak memuat bobot Sub-CPMK)`);

  /* A8: Templat nilai dari RPS → isi nilai → hitung CPMK & CPL, dibandingkan dengan hitungan manual */
  const nl = await pg.evaluate(async (pid) => {
    const A = await import('/assets/js/app.js'), R = await import('/assets/js/rpsnilai.js'), C = await import('/assets/js/nilaicpl.js'), U = await import('/assets/js/views/ui.js');
    const S = A.S, X = await U.loadXLSX(), out = [];
    const mks = S.mk.filter(m => m.prodi === pid && S.cpmk.some(c => c.mk === m.id) && S.rps.some(r => r.mk === m.id && r.pertemuan.some(p => +p.bobot > 0))).slice(0, 4);
    for (const m of mks) {
      window.__dl = []; await R.templatNilaiRps(S, m); const d = window.__dl.pop(); const wb = X.read(await d.bl.arrayBuffer(), { type: 'array' });
      const kepala = X.utils.sheet_to_json(wb.Sheets.NILAI, { header: 1 })[0];
      /* 12 mahasiswa, nilai deterministik */
      const rows = [kepala]; for (let i = 0; i < 12; i++) rows.push(['2401' + String(100 + i), 'Mhs ' + i, i < 6 ? 'A' : 'B', ...kepala.slice(3).map((_, j) => 40 + ((i * 7 + j * 13) % 60))]);
      const ws = X.utils.aoa_to_sheet(rows); wb.Sheets.NILAI = ws; const wb2 = X.read(X.write(wb, { bookType: 'xlsx', type: 'array' }), { type: 'array' });
      const tbl = C.kenaliTabel(X.utils.sheet_to_json(wb2.Sheets[wb2.SheetNames[0]], { header: 1, raw: true, defval: '' }));
      const e = []; if (tbl.galat) { out.push({ mk: m.kode, e: [tbl.galat] }); continue; }
      if (tbl.kolom.length !== kepala.length - 3) e.push(`kolom nilai dikenali ${tbl.kolom.length} dari ${kepala.length - 3}`);
      const peta = R.petaDariRps(S, m.id, tbl.kolom), tak = tbl.kolom.filter(k => !peta[k.nama]).map(k => k.nama); if (tak.length) e.push('kolom tanpa CPMK: ' + tak.join(', '));
      const cp = S.cpmk.filter(c => c.mk === m.id), bobotCpmk = {}; cp.forEach(x => { bobotCpmk[x.id] = S.sub.filter(s => s.cpmk === x.id).reduce((a, s) => a + (+s.bobot || 0), 0) || 1; });
      const P = { ambang: 65, nimPos: 1, nimLen: 2 }, h = C.hitungCpl({ tabel: tbl, cpmk: cp, bobotCpmk, peta, ambang: P.ambang, nimPos: 1, nimLen: 2 });
      /* hitung manual langsung dari pertemuan RPS (tanpa komponenRps): skor CPMK c = Σ bobot_p·w_pc·nilai(komponen p) / Σ bobot_p·w_pc */
      const r = S.rps.find(x => x.mk === m.id), nmKomp = (p) => p.ujian || String(p.asesmen || '').split(/[;\n,]/)[0].trim().slice(0, 32) || `Penilaian P${p.m}`;
      const tidakTerukur = cp.filter(c => !r.pertemuan.some(p => +p.bobot > 0 && (p.sub || []).some(id => (S.sub.find(s => s.id === id) || {}).cpmk === c.id))).map(c => c.kode); if (tidakTerukur.length) e.push('CPMK tak punya penilaian di RPS: ' + tidakTerukur.join(','));
      let maks = 0;
      tbl.mhs.forEach((mh, i) => {
        const nilai = (nm) => mh.v[tbl.kolom.findIndex(k => k.nama === nm)];
        const sc = {}; cp.forEach(c => { let s = 0, w = 0; r.pertemuan.filter(p => +p.bobot > 0).forEach(p => { const subs = (p.sub || []).map(id => S.sub.find(x => x.id === id)).filter(x => x && x.cpmk), tot = subs.reduce((a, x) => a + (+x.bobot || 1), 0) || 1; const wc = subs.filter(x => x.cpmk === c.id).reduce((a, x) => a + (+x.bobot || 1), 0) / tot; if (!wc) return; const v = nilai(nmKomp(p)); if (v == null) return; s += +p.bobot * wc * v; w += +p.bobot * wc; }); if (w) sc[c.id] = s / w; });
        Object.keys(sc).forEach(id => { maks = Math.max(maks, Math.abs(sc[id] - h.mahasiswa[i].cpmk[id])); });
        const cplIds = [...new Set(cp.flatMap(c => c.cpl || []))]; cplIds.forEach(l => { let s = 0, w = 0; cp.filter(c => (c.cpl || []).includes(l) && sc[c.id] != null).forEach(c => { s += bobotCpmk[c.id] * sc[c.id]; w += bobotCpmk[c.id]; }); if (w) maks = Math.max(maks, Math.abs(s / w - (h.mahasiswa[i].cpl[l] || 0))); });
      });
      if (maks > 0.5) e.push(`selisih skor manual vs aplikasi ${maks.toFixed(2)}`);
      const lulus = h.ringkas.map(x => `${(S.cpl.find(c => c.id === x.cpl) || {}).kode}: ${x.lulus}/${x.n} (${Math.round(x.persen)}%)`).join(', ');
      out.push({ mk: m.kode + ' ' + m.nama, kolom: kepala.slice(3).join(' | '), cpmk: h.cpmkAda.length + '/' + cp.length, cpl: lulus, maks: maks.toFixed(3), e });
    }
    return out;
  }, PID);
  nl.forEach(x => lapor(!x.e.length, `Nilai ${x.mk}: kolom [${x.kolom}] · CPMK terukur ${x.cpmk} · CPL ${x.cpl} · selisih maks ${x.maks}${x.e.length ? ' · ' + x.e.join('; ') : ''}`));
  if (pg.errs.length) lapor(false, 'galat halaman 2027: ' + pg.errs.slice(0, 3).join(' | '));
  await pg.context().close();

  /* ===================== KURIKULUM 2023 ===================== */
  console.log('\n=== KURIKULUM 2023 ===');
  pg = await buka(b, '2023', 'prodi', 'TI');
  const i23 = await pg.evaluate(async () => { const A = await import('/assets/js/app.js'); const { DB } = await import('/assets/js/db.js'); const S = A.S; return { kur: DB.kurikulum, prodi: S.prodi.map(p => p.id).join(','), cpl: S.cpl.length, mk: S.mk.length, cpmk: S.cpmk.length, sub: S.sub.length, rps: S.rps.length, dosen: S.dosen.length, tugas: S.tugas.length }; });
  console.log('  data awal 2023', JSON.stringify(i23));
  /* B1: templat Excel Kurikulum 2023 (kosong) → unggah lewat impor OBE harus terbaca tanpa galat format */
  await pg.evaluate(async () => { const T = await import('/assets/js/templat2023.js'); window.__dl = []; await T.unduhTemplat2023('TI'); });
  const f23 = await ambil(pg, 'templat2023_TI.xlsx');
  const t23 = await pg.evaluate(async (b64) => { const I = await import('/assets/js/obeimpor.js'), U = await import('/assets/js/views/ui.js'); const X = await U.loadXLSX(); const wb = X.read(Uint8Array.from(atob(b64), c => c.charCodeAt(0)), { type: 'array' }); try { const h = I.imporObe(X, wb, 'TI'); return { ok: true, lembar: wb.SheetNames.length, ring: h.ringkas }; } catch (e) { return { ok: false, err: e.message, lembar: wb.SheetNames.slice(0, 6) }; } }, fs.readFileSync(f23).toString('base64'));
  lapor(t23.ok, `Templat Excel Kurikulum 2023 (kosong) dikenali pengimpor: ${JSON.stringify(t23)}`);
  /* B2: prodi TI menyiapkan kurikulum 2023 dari Tabel OBE (unduhan 2027) lalu menugaskan dosen pada 3 MK */
  const fObe = path.join(DIR, 'TabelOBE_TI_2027.xlsx');
  await pg.evaluate(async () => { const A = await import('/assets/js/app.js'); void A; });
  const obeB64 = await (async () => { const p2 = await buka(b, '2027', 'prodi', 'TI'); const x = await p2.evaluate(async (pid) => { const A = await import('/assets/js/app.js'), O = await import('/assets/js/obe.js'), U = await import('/assets/js/views/ui.js'); const X = await U.loadXLSX(), wb = X.utils.book_new(), dip = new Set(); O.tabelObe(A.S, pid).forEach(t => { const ws = X.utils.aoa_to_sheet([[t.judul], [`Program Studi ${pid}`], [], t.kolom, ...t.baris]); let nm = String(t.sheet || t.no).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31); while (dip.has(nm)) nm = nm.slice(0, 29) + '_' + dip.size; dip.add(nm); X.utils.book_append_sheet(wb, ws, nm); }); const u = new Uint8Array(X.write(wb, { bookType: 'xlsx', type: 'array' })); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); }, 'TI'); await p2.context().close(); return x; })();
  fs.writeFileSync(fObe, Buffer.from(obeB64, 'base64'));
  const siap = await pg.evaluate(async (b64) => {
    const A = await import('/assets/js/app.js'), Ind = await import('/assets/js/views/induk.js'), U = await import('/assets/js/views/ui.js'); const X = await U.loadXLSX();
    const wb = X.read(Uint8Array.from(atob(b64), c => c.charCodeAt(0)), { type: 'array' });
    const p = Ind.imporObeUI(X, wb); for (let i = 0; i < 40 && !document.querySelector('.modal-bg [data-y]'); i++) await new Promise(r => setTimeout(r, 100)); const y = document.querySelector('.modal-bg [data-y]'); y && y.click(); const hasil = await p;
    const S = A.S, kd = ['AK1009', 'AK1007', 'AK2001'], dsn = 'D-TP-01';
    for (const k of kd) { const m = S.mk.find(x => x.prodi === 'TI' && x.kode === k); if (m) await A.save('tugas', { id: 'T-uji-' + m.id, mk: m.id, prodi: m.prodi, dosen: dsn, kelas: 1, porsiT: 1, porsiP: 1, sksT: m.T, sksP: m.P, koordinator: true }); }
    return { hasil: String(hasil).replace(/<[^>]+>/g, ' ').slice(0, 160), cpl: S.cpl.filter(x => x.prodi === 'TI').length, mk: S.mk.filter(x => x.prodi === 'TI').length, cpmk: S.cpmk.filter(x => x.prodi === 'TI').length, sub: S.sub.filter(x => x.prodi === 'TI').length, tugas: S.tugas.filter(t => t.dosen === dsn).length };
  }, obeB64);
  lapor(siap.mk === info.mk && siap.cpmk === info.cpmk && siap.sub === info.sub && siap.cpl === info.cpl && siap.tugas === 3, `2023 prodi TI: unggah Tabel OBE hasil 2027 → ${JSON.stringify(siap)}`);
  const prodiAwal = await pg.evaluate(async () => { const A = await import('/assets/js/app.js'); return { cpmk: A.S.cpmk.filter(c => c.prodi === 'TI').map(c => c.id + '|' + c.teks).sort().join('#'), sub: A.S.sub.filter(c => c.prodi === 'TI').map(c => c.id + '|' + c.teks).sort().join('#') }; });

  /* B3: dosen di 2023 mengunggah RPS Word hasil unduhan 2027 */
  await pg.selectOption('#roleSel', 'dosen'); await pg.waitForTimeout(600);
  const DITUGASKAN = ['AK1009', 'AK1007', 'AK2001'];
  const dos = await pg.evaluate(async () => { const A = await import('/assets/js/app.js'); return { dosen: A.ctx.dosen, tugas: A.S.tugas.filter(t => t.dosen === A.ctx.dosen).map(t => (A.S.mk.find(m => m.id === t.mk) || {}).kode).filter(Boolean) }; });
  console.log('  dosen contoh', JSON.stringify(dos));
  await pg.goto(URL0 + '#rps'); await pg.waitForTimeout(1500);
  const docx = rw.berkas.map(x => path.join(DIR, x.nama));
  for (const f of docx) {
    const sebelum = await pg.evaluate(async () => { const A = await import('/assets/js/app.js'); return { mk: A.S.mk.length, rps: A.S.rps.length }; });
    await pg.setInputFiles('#rps-file', f); await pg.waitForTimeout(1500);
    const kartu = await pg.evaluate(() => { const d = document.querySelector('.drawer'); if (!d) return null; const c = d.querySelector('[data-k="0"]'); const sel = c.querySelector('[data-mk]'); return { cara: (c.querySelector('label') || {}).textContent, field: (c.querySelector('.field label') || {}).textContent, mk: sel ? sel.options[sel.selectedIndex].textContent : '', centang: !!(c.querySelector('[data-pakai]') || {}).checked, pes: [...c.querySelectorAll('.ribbon.bad')].map(x => x.textContent).slice(0, 4), kep: [...c.querySelectorAll('.st')].map(x => x.textContent).filter(t => /periksa|tidak terbaca/.test(t)) }; });
    if (!kartu) { lapor(false, `${path.basename(f)}: layar tinjau tidak muncul`); continue; }
    const kdF = path.basename(f).split('_')[1];
    if (!kartu.centang) { const ok = !DITUGASKAN.includes(kdF) && /tidak berwenang/.test(kartu.field || ''); lapor(ok, `${path.basename(f)}: ${ok ? 'ditolak benar (MK prodi, dosen belum ditugaskan)' : 'tidak dapat disimpan dosen'} (${kartu.mk.slice(0, 50)})`); await pg.click('.drawer [data-close]'); await pg.waitForTimeout(300); continue; }
    if (!DITUGASKAN.includes(kdF)) { lapor(false, `${path.basename(f)}: dosen yang tidak ditugaskan dapat menyimpan (${kartu.mk})`); await pg.click('.drawer [data-close]'); continue; }
    await pg.click('#tj-ok'); await pg.waitForTimeout(1200);
    const hs = await pg.evaluate(async (kd) => {
      const A = await import('/assets/js/app.js'), As = await import('/assets/js/views/asisten.js'); const S = A.S; const m = S.mk.find(x => x.kode === kd && x.prodi === 'TI'); if (!m) return { err: 'MK tidak ada' };
      const r = S.rps.find(x => x.mk === m.id), subs = S.sub.filter(s => s.mk === m.id), cp = S.cpmk.filter(c => c.mk === m.id);
      const perTanpaSub = (r.pertemuan || []).filter(p => !p.ujian && !(p.sub || []).length).map(p => p.m);
      const temuan = As.periksaRps(m, r).filter(x => x.k !== 'ok').map(x => `${x.k}:${x.butir}: ${x.temuan}`.slice(0, 120));
      return { usulan: !!m.usulanDosen, cpmk: cp.length + (cp.some(c => c.dosenIsi) ? ' usulan' : ''), sub: subs.length, cpmkSubTerkait: subs.filter(s => cp.some(c => c.id === s.cpmk)).length, bahan: (r.bahanList || []).length, desk: (r.deskripsi || '').length, pustaka: !!r.pustaka, pert: r.pertemuan.length, perTanpaSub, bobot: r.pertemuan.reduce((a, p) => a + (+p.bobot || 0), 0), cplMk: (m.cpl || []).length, cplCpmk: cp.reduce((a, c) => a + (c.cpl || []).length, 0), temuan };
    }, path.basename(f).split('_')[1]);
    const ok = hs && !hs.err && !hs.usulan && !/usulan/.test(hs.cpmk) && hs.cplCpmk > 0 && hs.sub > 0 && hs.cpmkSubTerkait === hs.sub && !hs.perTanpaSub.length && hs.bahan > 0 && hs.desk > 0 && hs.pustaka && hs.pert === 16 && Math.abs(hs.bobot - 100) < 0.6;
    lapor(ok, `2023 dosen unggah ${path.basename(f)} → ${kartu.mk.slice(0, 60)}: ${JSON.stringify({ ...hs, temuan: undefined })}`);
    if (hs && hs.temuan && hs.temuan.length) console.log('      temuan Asisten RPS:', hs.temuan.join(' || '));
  }
  const prodiAkhir = await pg.evaluate(async () => { const A = await import('/assets/js/app.js'); return { cpmk: A.S.cpmk.filter(c => c.prodi === 'TI').map(c => c.id + '|' + c.teks).sort().join('#'), sub: A.S.sub.filter(c => c.prodi === 'TI').map(c => c.id + '|' + c.teks).sort().join('#') }; });
  lapor(prodiAwal.cpmk === prodiAkhir.cpmk && prodiAwal.sub === prodiAkhir.sub, 'CPMK dan Sub-CPMK prodi tidak berubah setelah dosen mengunggah RPS Word (dosen ikut prodi)');
  /* B3b: MK yang belum ada di prodi mana pun: RPS Word dosen menjadi MK usulan beserta CPMK/Sub-CPMK usulan */
  {
    const src = docx.find(f => /AK1009/.test(f)), tmp = path.join(DIR, 'RPS_XX9001_MK_Baru_Dosen.docx');
    const b64 = fs.readFileSync(src).toString('base64');
    const ganti = await pg.evaluate(async (b64) => { const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const I = await import('/assets/js/rpsimpor.js'); void I; return b64; }, b64); void ganti;
    /* ubah kode dan nama MK di dalam docx (zip) dengan python agar berkas tetap sah */
    require('child_process').execFileSync('python3', ['-c', `import zipfile,sys
z=zipfile.ZipFile(sys.argv[1]);o=zipfile.ZipFile(sys.argv[2],'w',zipfile.ZIP_DEFLATED)
for i in z.infolist():
 d=z.read(i.filename)
 if i.filename=='word/document.xml': d=d.replace(b'AK1009',b'TI9001').replace(b'Pengantar Industri Migas dan Energi Terbarukan',b'Pengantar Energi Baru Uji')
 o.writestr(i,d)
o.close()`, src, tmp]);
    await pg.setInputFiles('#rps-file', tmp); await pg.waitForTimeout(1500);
    const k = await pg.evaluate(() => { const c = document.querySelector('.drawer [data-k="0"]'); const sel = c && c.querySelector('[data-mk]'); return c ? { mk: sel.options[sel.selectedIndex].textContent, centang: c.querySelector('[data-pakai]').checked } : null; });
    if (k && k.centang) { await pg.click('#tj-ok'); await pg.waitForTimeout(1200); }
    const u = await pg.evaluate(async () => { const A = await import('/assets/js/app.js'); const S = A.S, m = S.mk.find(x => x.kode === 'TI9001'); if (!m) return null; const r = S.rps.find(x => x.mk === m.id), cp = S.cpmk.filter(c => c.mk === m.id), sb = S.sub.filter(c => c.mk === m.id); return { prodi: m.prodi, usulan: !!m.usulanDosen, tugas: S.tugas.some(t => t.mk === m.id && t.dosen === A.ctx.dosen), cpmk: cp.length, cpmkUsulan: cp.every(c => c.dosenIsi), cplCpmk: cp.map(c => (c.cpl || []).map(id => (S.cpl.find(x => x.id === id) || {}).kode).join('+')).join(','), sub: sb.length, perTanpaSub: r.pertemuan.filter(p => !(p.sub || []).length).map(p => p.m) }; });
    lapor(!!u && u.usulan && u.tugas && u.cpmk > 0 && u.cpmkUsulan && u.sub > 0 && !u.perTanpaSub.length && /CPL/.test(u.cplCpmk), `MK baru dari RPS Word dosen (TI9001) → ${JSON.stringify(k)} ${JSON.stringify(u)}`);
  }
  /* B4: dosen di 2023 mengunggah Excel dokumen MK hasil 2027 */
  await pg.goto(URL0 + '#rps'); await pg.waitForTimeout(1200);
  if (await pg.$('#dx-file')) {
    await pg.setInputFiles('#dx-file', fDok); await pg.waitForTimeout(2500);
    const md = await pg.evaluate(() => { const m = document.querySelector('.modal-bg'); return m ? m.textContent.replace(/\s+/g, ' ').slice(0, 500) : ([...document.querySelectorAll('.toast')].pop() || {}).textContent; });
    console.log('    pratinjau Excel dokumen MK 2023:', md);
    const y = await pg.$('.modal-bg [data-y]'); if (y) { await y.click(); await pg.waitForTimeout(1500); }
    const hx = await pg.evaluate(async () => { const A = await import('/assets/js/app.js'), As = await import('/assets/js/views/asisten.js'); const S = A.S; return S.rps.filter(r => /Excel/i.test(r.oleh || '') || true).slice(0, 0).length + S.mk.filter(m => m.usulanDosen).map(m => { const r = S.rps.find(x => x.mk === m.id) || { pertemuan: [] }; const subs = S.sub.filter(s => s.mk === m.id); return `${m.kode}: sub ${subs.length}, pertemuan tanpa sub ${r.pertemuan.filter(p => !p.ujian && !(p.sub || []).length).length}, bahan ${(r.bahanList || []).length}, temuan ${As.periksaRps(m, r).filter(x => x.k === 'bad').map(x => x.butir).join('/')}`; }).join(' | '); });
    console.log('    hasil MK usulan setelah Excel:', hx);
  } else lapor(false, 'tombol Unggah Excel dokumen MK tidak ada untuk dosen 2023');
  /* B4b: Excel dokumen MK berisi MK baru (TI9002): dibuat MK usulan dengan CPMK/Sub-CPMK usulan; unggah ulang berkas yang sama tidak menggandakan */
  {
    const b64x = await pg.evaluate(async (b64) => {
      const U = await import('/assets/js/views/ui.js'); const X = await U.loadXLSX(); const wb = X.read(Uint8Array.from(atob(b64), c => c.charCodeAt(0)), { type: 'array' });
      ['DESKRIPSI', 'CPMK_SUB', 'RPS', 'SAP'].forEach(n => { const R = X.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' }); const keep = [R[0], ...R.slice(1).filter(r => r[0] === 'AK1009').map(r => { r[0] = 'TI9002'; r[1] = 'Instrumentasi Uji Baru'; return r; })]; wb.Sheets[n] = X.utils.aoa_to_sheet(keep); });
      const u = new Uint8Array(X.write(wb, { bookType: 'xlsx', type: 'array' })); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s);
    }, fs.readFileSync(fDok).toString('base64'));
    const fBaru = path.join(DIR, 'DokumenMK_TI9002.xlsx'); fs.writeFileSync(fBaru, Buffer.from(b64x, 'base64'));
    const hasil = [];
    for (let k = 0; k < 2; k++) {
      await pg.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove()));
      await pg.setInputFiles('#dx-file', fBaru);
      for (let i = 0; i < 40; i++) { if (await pg.$('.modal-bg [data-y]') || await pg.$('.toast')) break; await pg.waitForTimeout(100); }
      const t = await pg.evaluate(() => { const m = document.querySelector('.modal-bg'); return m ? m.textContent.replace(/\s+/g, ' ').slice(0, 160) : ([...document.querySelectorAll('.toast')].pop() || {}).textContent; });
      const y = await pg.$('.modal-bg [data-y]'); if (y) { await y.click(); await pg.waitForTimeout(1200); }
      const st = await pg.evaluate(async () => { const A = await import('/assets/js/app.js'); const S = A.S, ms = S.mk.filter(x => x.kode === 'TI9002'); const m = ms[0]; if (!m) return { mk: 0 }; const r = S.rps.find(x => x.mk === m.id) || { pertemuan: [] }, cp = S.cpmk.filter(c => c.mk === m.id), sb = S.sub.filter(c => c.mk === m.id); return { mk: ms.length, prodi: m.prodi, usulan: !!m.usulanDosen, tugas: S.tugas.filter(t => t.mk === m.id).length, cpmk: cp.length, cpl: cp.map(c => (c.cpl || []).length).join(','), sub: sb.length, tanpaSub: r.pertemuan.filter(p => !(p.sub || []).length).map(p => p.m), ujianSub: r.pertemuan.filter(p => p.ujian).map(p => (p.sub || []).length).join(','), bahan: (r.bahanList || []).length, metodeKosong: r.pertemuan.filter(p => !p.ujian && !String(p.metode || '').trim()).length }; });
      hasil.push({ t, st });
    }
    const [a, z] = hasil;
    lapor(a.st.mk === 1 && a.st.usulan && a.st.tugas === 1 && a.st.cpmk === 2 && a.st.sub === 4 && !a.st.tanpaSub.length && a.st.ujianSub === '4,4' && a.st.metodeKosong === 0 && a.st.bahan > 0 && !/0/.test(a.st.cpl), `Excel dokumen MK dengan MK baru (2023, dosen): ${JSON.stringify(a.st)}`);
    lapor(z.st.mk === 1 && z.st.cpmk === 2 && z.st.sub === 4 && z.st.tugas === 1 && /Tidak ada perubahan/.test(z.t || ''), `Unggah ulang berkas yang sama: "${(z.t || '').slice(0, 90)}" ${JSON.stringify({ mk: z.st.mk, cpmk: z.st.cpmk, sub: z.st.sub, tugas: z.st.tugas })}`);
  }
  /* B6: kasus lapangan 2023: MK prodi belum punya CPMK/Sub (prodi belum unggah kurikulum benar).
     Prodi menugaskan dosen lewat lembar PENGAMPU; dosen mengisi CPMK_SUB, bahan kajian berkode Sub-CPMK, RPS, SAP;
     Asisten RPS tidak boleh banyak temuan; lalu prodi unggah Tabel OBE: RPS dan penugasan dosen tetap, Sub-CPMK disinkronkan. */
  {
    const KD = 'AK2002', DSN = 'D-TP-01';
    const unggah = async (b64, nama) => pg.evaluate(async ([b64, nama]) => {
      document.querySelectorAll('.toast').forEach(t => t.remove());
      const D = await import('/assets/js/dokmkexcel.js'); const f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], nama);
      const p = D.imporDokMk(f, 'TI'); let modal = '';
      for (let i = 0; i < 60; i++) { const y = document.querySelector('.modal-bg [data-y]'); if (y) { modal = document.querySelector('.modal-bg').textContent.replace(/\s+/g, ' ').slice(0, 400); y.click(); break; } if (document.querySelector('.toast')) break; await new Promise(r => setTimeout(r, 100)); }
      await p; await new Promise(r => setTimeout(r, 200));
      return { modal, toast: [...document.querySelectorAll('.toast')].map(t => t.textContent).filter(t => !/^Berhasil/.test(t)).join(' / ') };
    }, [b64, nama]);
    const templat = async () => { await pg.evaluate(async (kd) => { window.__dl = []; const A = await import('/assets/js/app.js'), D = await import('/assets/js/dokmkexcel.js'); const m = A.S.mk.find(x => x.prodi === 'TI' && x.kode === kd); await D.templatDokMk('TI', [m.id], 'Template', kd); }, KD); return fs.readFileSync(await ambil(pg, `Template_DokumenMK_${KD}.xlsx`)).toString('base64'); };
    const ubahBuku = (b64, fn, arg) => pg.evaluate(async ([b64, fn, arg]) => { const U = await import('/assets/js/views/ui.js'); const X = await U.loadXLSX(); const wb = X.read(Uint8Array.from(atob(b64), c => c.charCodeAt(0)), { type: 'array' }); const L = (n) => X.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' }); const T = (n, aoa) => { wb.Sheets[n] = X.utils.aoa_to_sheet(aoa); }; const lembar = wb.SheetNames.slice(); (new Function('L', 'T', 'arg', 'lembar', fn))(L, T, arg); const u = new Uint8Array(X.write(wb, { bookType: 'xlsx', type: 'array' })); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); }, [b64, fn, arg]);
    await pg.selectOption('#roleSel', 'prodi'); await pg.waitForTimeout(500); if (await pg.$('#prodiSel')) { await pg.selectOption('#prodiSel', 'TI'); await pg.waitForTimeout(300); }
    /* simpan Sub-CPMK prodi (2027) MK ini sebagai acuan, lalu kosongkan CPMK/Sub/RPS/penugasan agar sama dengan kondisi lapangan */
    const acuan = await pg.evaluate(async (kd) => { const A = await import('/assets/js/app.js'); const S = A.S, m = S.mk.find(x => x.prodi === 'TI' && x.kode === kd); const cp = S.cpmk.filter(c => c.mk === m.id), sb = S.sub.filter(c => c.mk === m.id);
      const out = { cpl: (m.cpl || []).map(id => (S.cpl.find(c => c.id === id) || {}).kode).filter(Boolean), sub: sb.map(x => ({ kode: x.kode, teks: x.teks })), cpmk: cp.map(c => ({ kode: c.kode, teks: c.teks })) };
      for (const x of sb) await A.remove('sub', x.id); for (const x of cp) await A.remove('cpmk', x.id); for (const t of S.tugas.filter(t => t.mk === m.id)) await A.remove('tugas', t.id); const r = S.rps.find(x => x.mk === m.id); if (r) await A.remove('rps', r.id); return out; }, KD);
    /* 1. Prodi: templat memuat lembar PENGAMPU dan baris isian CPMK_SUB */
    let t1 = await templat();
    const isiT = await pg.evaluate(async (b64) => { const U = await import('/assets/js/views/ui.js'); const X = await U.loadXLSX(); const wb = X.read(Uint8Array.from(atob(b64), c => c.charCodeAt(0)), { type: 'array' }); const L = (n) => wb.Sheets[n] ? X.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' }) : null; return { lembar: wb.SheetNames.join(','), pengampu: L('PENGAMPU'), cs: L('CPMK_SUB') }; }, t1);
    lapor(/PENGAMPU/.test(isiT.lembar) && isiT.pengampu.length === 2 && isiT.pengampu[0].includes('Nama dosen') && isiT.cs.length === 3 && /rumusan/.test(isiT.cs[1][3]) && isiT.cs[1][6] === acuan.cpl.join('; '), `Templat 2023 (MK belum ber-CPMK): lembar ${isiT.lembar}; PENGAMPU ${JSON.stringify(isiT.pengampu[1])}; CPMK_SUB isian ${JSON.stringify(isiT.cs.slice(1).map(r => r[2] + '/' + r[4]))}`);
    const namaD = await pg.evaluate(async (id) => { const A = await import('/assets/js/app.js'); return A.S.dosen.find(d => d.id === id).nama; }, DSN);
    t1 = await ubahBuku(t1, `const P = L('PENGAMPU'); P[1][3] = arg; P[1][5] = 'Koordinator'; P[1][6] = 2; T('PENGAMPU', P);`, namaD);
    const u1 = await unggah(t1, 'pengampu.xlsx');
    const tg1 = await pg.evaluate(async ([kd, d]) => { const A = await import('/assets/js/app.js'); const m = A.S.mk.find(x => x.prodi === 'TI' && x.kode === kd); return A.S.tugas.filter(t => t.mk === m.id).map(t => ({ dosen: t.dosen, kelas: t.kelas, porsiT: t.porsiT, porsiP: t.porsiP, koor: t.koordinator })); }, [KD, DSN]);
    lapor(tg1.length === 1 && tg1[0].dosen === DSN && tg1[0].kelas === 2 && tg1[0].koor && tg1[0].porsiT === 1, `Prodi unggah lembar PENGAMPU → penugasan ${JSON.stringify(tg1)} (pratinjau: ${u1.modal.slice(0, 120)})`);
    const u1b = await unggah(t1, 'pengampu.xlsx');
    lapor(/Tidak ada perubahan/.test(u1b.toast), `Unggah ulang PENGAMPU yang sama: "${u1b.toast.slice(0, 80)}"`);
    /* 2. Dosen: isi CPMK_SUB (2 Sub sama rumusannya dengan acuan prodi, 2 berbeda), bahan kajian berkode, RPS 16 pertemuan, SAP */
    await pg.selectOption('#roleSel', 'dosen'); await pg.waitForTimeout(600);
    let t2 = await templat();
    const A2 = acuan.sub.slice(0, 2);
    t2 = await ubahBuku(t2, `
      const cpl = arg.cpl.join('; ');
      T('CPMK_SUB', [L('CPMK_SUB')[0],
        ['${KD}', 'x', 'CPMK01', 'Menerapkan konsep mekanika dan termodinamika dasar pada peralatan migas', 'SUB-CPMK0101', arg.s[0].teks, cpl],
        ['${KD}', 'x', 'CPMK01', 'Menerapkan konsep mekanika dan termodinamika dasar pada peralatan migas', 'SUB-CPMK0102', arg.s[1].teks, cpl],
        ['${KD}', 'x', 'CPMK02', 'Menganalisis gejala listrik dan gelombang pada sistem industri', 'SUB-CPMK0201', 'Mampu menganalisis rangkaian listrik arus searah pada peralatan ukur', cpl],
        ['${KD}', 'x', 'CPMK02', 'Menganalisis gejala listrik dan gelombang pada sistem industri', 'SUB-CPMK0202', 'Mampu menganalisis rambatan gelombang bunyi pada pengukuran level', cpl]]);
      const D = L('DESKRIPSI'); D[1][2] = 'Fisika Dasar membekali mahasiswa dengan konsep mekanika, termodinamika, listrik, dan gelombang. Mata kuliah ini menekankan penerapan pada peralatan migas. Mahasiswa berlatih menghitung dan menganalisis.'; D[1][3] = 'mekanika; termodinamika; listrik; gelombang; pengukuran'; D[1][4] = 'Halliday, D., Resnick, R., 2021, Fundamentals of Physics, Wiley'; D[1][7] = 'Kinematika dan dinamika [0101]\\nTermodinamika dasar [SUB-CPMK0102]\\nListrik arus searah [0201]\\nGelombang dan bunyi [0202]'; T('DESKRIPSI', D);
      const R = L('RPS'); const kode = ['0101','0101','0101','0102','0102','0102','0102',null,'0201','0201','0201','0201','0202','0202','0202',null];
      for (let i = 1; i < R.length; i++) { const w = +R[i][2], k = kode[w - 1]; if (!k) { R[i][9] = w === 8 ? 20 : 25; continue; } R[i][3] = k; R[i][4] = 'Pokok bahasan pertemuan ' + w; R[i][5] = w + '.1 Ketepatan menghitung\\n' + w + '.2 Ketelitian menganalisis\\n' + w + '.3 Kemampuan mengaitkan dengan industri'; R[i][6] = 'Bentuk: Kuliah\\nMetode: ' + (w % 2 ? 'Case method' : 'Diskusi kelompok'); R[i][8] = w % 2 ? 'Kuis' : 'Tugas tertulis'; R[i][9] = w === 15 ? 3 : 4; }
      T('RPS', R);
      const P = L('SAP'); for (let i = 1; i < P.length; i++) { P[i][3] = 'Topik ' + P[i][2]; P[i][4] = 'Apersepsi'; P[i][5] = 'Penjelasan konsep dan latihan'; P[i][6] = 'Rangkuman'; P[i][7] = 'Proyektor'; } T('SAP', P);
    `, { cpl: acuan.cpl, s: A2 });
    const u2 = await unggah(t2, 'dosen.xlsx');
    console.log('    pratinjau dosen:', u2.modal.slice(0, 300));
    const as2 = await pg.evaluate(async (kd) => { const A = await import('/assets/js/app.js'), As = await import('/assets/js/views/asisten.js'); const S = A.S, m = S.mk.find(x => x.prodi === 'TI' && x.kode === kd), r = S.rps.find(x => x.mk === m.id); const sb = S.sub.filter(s => s.mk === m.id); const ck = As.periksaRps(m, r); return { sub: sb.map(s => s.kode + ':' + s.bobot), usulan: sb.every(s => s.dosenIsi), bahan: (r.bahanList || []).map(b => b.sub.length), bad: ck.filter(c => c.k === 'bad').map(c => c.butir + ': ' + c.temuan), near: ck.filter(c => c.k === 'near').map(c => c.butir + ': ' + c.temuan), ok: ck.filter(c => c.k === 'ok').length }; }, KD);
    const totB = as2.sub.reduce((a, x) => a + +x.split(':')[1], 0);
    lapor(as2.sub.length === 4 && as2.usulan && Math.abs(totB - 100) < 0.2 && as2.bahan.join(',') === '1,1,1,1' && !as2.bad.length && !as2.near.filter(t => !/Tingkat kognitif|Integrasi|Pembelajaran aktif/.test(t)).length, `Dosen unggah Excel lengkap (MK belum ber-CPMK) → Sub ${as2.sub.join(' ')} · bahan terpetakan ${as2.bahan.join(',')} · Asisten: ${as2.ok} sesuai, perlu perhatian [${as2.near.join(' | ') || '-'}], belum sesuai [${as2.bad.join(' | ') || '-'}]`);
    const u2b = await unggah(t2, 'dosen.xlsx');
    lapor(/Tidak ada perubahan/.test(u2b.toast), `Unggah ulang Excel dosen yang sama: "${u2b.toast.slice(0, 80)}"`);
    const rpsDosen = await pg.evaluate(async (kd) => { const A = await import('/assets/js/app.js'); const S = A.S, m = S.mk.find(x => x.prodi === 'TI' && x.kode === kd), r = S.rps.find(x => x.mk === m.id); return { materi: r.pertemuan.map(p => p.materi).join('|'), lain: S.rps.filter(x => x.prodi === 'TI' && !x.kerangka && (x.pertemuan || []).some(p => !p.ujian && p.materi)).length, tugas: S.tugas.filter(t => t.prodi === 'TI').length, usulanMk: S.mk.filter(x => x.usulanDosen && x.prodi === 'TI').map(x => x.kode).sort().join(',') }; }, KD);
    /* 3. Prodi mengunggah kurikulum yang benar (Tabel OBE): isian dosen tetap, Sub-CPMK disinkronkan */
    await pg.selectOption('#roleSel', 'prodi'); await pg.waitForTimeout(500); if (await pg.$('#prodiSel')) { await pg.selectOption('#prodiSel', 'TI'); await pg.waitForTimeout(300); }
    const h3 = await pg.evaluate(async (b64) => { const Ind = await import('/assets/js/views/induk.js'), U = await import('/assets/js/views/ui.js'); const X = await U.loadXLSX(); const wb = X.read(Uint8Array.from(atob(b64), c => c.charCodeAt(0)), { type: 'array' }); const p = Ind.imporObeUI(X, wb); let tanya = ''; for (let i = 0; i < 40 && !document.querySelector('.modal-bg [data-y]'); i++) await new Promise(r => setTimeout(r, 100)); const y = document.querySelector('.modal-bg [data-y]'); if (y) { tanya = document.querySelector('.modal-bg').textContent.replace(/\s+/g, ' '); y.click(); } return { tanya, hasil: String(await p).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') }; }, obeB64);
    const st3 = await pg.evaluate(async (kd) => { const A = await import('/assets/js/app.js'), As = await import('/assets/js/views/asisten.js'); const S = A.S, m = S.mk.find(x => x.prodi === 'TI' && x.kode === kd), r = S.rps.find(x => x.mk === m.id); const sb = S.sub.filter(s => s.mk === m.id); const ck = As.periksaRps(m, r);
      const dipakai = [...new Set(r.pertemuan.filter(p => !p.ujian).flatMap(p => p.sub))].map(id => { const s = sb.find(x => x.id === id); return s ? (s.dosenIsi ? 'usulan:' : 'prodi:') + s.kode : 'HILANG:' + id; });
      return { materi: r.pertemuan.map(p => p.materi).join('|'), status: r.status, dipakai, prodiSub: sb.filter(s => !s.dosenIsi).length, usulanSub: sb.filter(s => s.dosenIsi).length, bahan: (r.bahanList || []).map(b => b.sub.map(id => (sb.find(x => x.id === id) || { kode: 'HILANG' }).kode).join('+')).join(', '), tugas: S.tugas.filter(t => t.mk === m.id).map(t => t.dosen + (t.koordinator ? '*' : '')).join(','), tugasTI: S.tugas.filter(t => t.prodi === 'TI').length, lain: S.rps.filter(x => x.prodi === 'TI' && !x.kerangka && (x.pertemuan || []).some(p => !p.ujian && p.materi)).length, usulanMk: S.mk.filter(x => x.usulanDosen && x.prodi === 'TI').map(x => x.kode).sort().join(','), bad: ck.filter(c => c.k === 'bad').map(c => c.butir + ': ' + c.temuan) }; }, KD);
    console.log('    impor OBE prodi:', h3.hasil.slice(h3.hasil.indexOf('Isian dosen'), h3.hasil.indexOf('Isian dosen') + 260));
    lapor(/DIPERTAHANKAN/.test(h3.tanya) && st3.materi === rpsDosen.materi && st3.tugas === DSN + '*' && st3.tugasTI === rpsDosen.tugas && st3.lain === rpsDosen.lain && st3.usulanMk === rpsDosen.usulanMk && !st3.dipakai.some(x => /HILANG/.test(x)) && st3.dipakai.filter(x => /^prodi/.test(x)).length === 2 && st3.usulanSub === 2 && !/HILANG/.test(st3.bahan),
      `2023 prodi unggah Tabel OBE setelah dosen mengisi → RPS ${KD} tetap (materi sama), penugasan ${st3.tugas} (TI ${st3.tugasTI}/${rpsDosen.tugas}), RPS dosen lain ${st3.lain}/${rpsDosen.lain}, MK usulan ${st3.usulanMk}; Sub di pertemuan ${st3.dipakai.join(' ')}; bahan ${st3.bahan}; Sub prodi ${st3.prodiSub}, usulan tersisa ${st3.usulanSub}; status ${st3.status}`);
    console.log('      temuan Asisten setelah sinkron (untuk verifikasi dosen):', st3.bad.join(' || ') || '-');
    /* 4. Prodi menyamakan rumusan satu usulan dengan Sub-CPMK prodi lalu menekan Sinkronkan */
    const st4 = await pg.evaluate(async (kd) => { const A = await import('/assets/js/app.js'), Sn = await import('/assets/js/sinkronusulan.js'); const S = A.S, m = S.mk.find(x => x.prodi === 'TI' && x.kode === kd); const us = S.sub.filter(s => s.mk === m.id && s.dosenIsi), pr = S.sub.filter(s => s.mk === m.id && !s.dosenIsi); const bebas = pr.find(p => !S.rps.find(r => r.mk === m.id).pertemuan.some(q => !q.ujian && q.sub.includes(p.id))); if (!us.length || !bebas) return { err: 'tidak ada pasangan', us: us.length, pr: pr.length };
      await A.save('sub', { ...us[0], teks: bebas.teks }); const t = await Sn.sinkronUsulanProdi('TI'); const r = S.rps.find(x => x.mk === m.id); return { t, usulan: S.sub.filter(s => s.mk === m.id && s.dosenIsi).length, dipakaiBebas: r.pertemuan.some(q => !q.ujian && q.sub.includes(bebas.id)), hilang: r.pertemuan.some(q => q.sub.some(id => !S.sub.some(s => s.id === id))) }; }, KD);
    lapor(!st4.err && st4.usulan === 1 && st4.dipakaiBebas && !st4.hilang, `Tombol Sinkronkan dengan Sub-CPMK prodi: ${JSON.stringify(st4)}`);
  }
  /* B7: cara simpan saat unggah (Isi yang kosong saja, Perbarui, Timpa semua) dan Kosongkan RPS */
  {
    const KD = 'AK2002';
    await pg.selectOption('#roleSel', 'dosen'); await pg.waitForTimeout(500);
    const ambilT = async () => { await pg.evaluate(async (kd) => { window.__dl = []; const A = await import('/assets/js/app.js'), D = await import('/assets/js/dokmkexcel.js'); const m = A.S.mk.find(x => x.prodi === 'TI' && x.kode === kd); await D.templatDokMk('TI', [m.id], 'Template', kd + '_mode'); }, KD); return fs.readFileSync(await ambil(pg, `Template_DokumenMK_${KD}_mode.xlsx`)).toString('base64'); };
    const ubahB = (b64, fn) => pg.evaluate(async ([b64, fn]) => { const U = await import('/assets/js/views/ui.js'); const X = await U.loadXLSX(); const wb = X.read(Uint8Array.from(atob(b64), c => c.charCodeAt(0)), { type: 'array' }); const L = (n) => X.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' }); const T = (n, aoa) => { wb.Sheets[n] = X.utils.aoa_to_sheet(aoa); }; (new Function('L', 'T', fn))(L, T); const u = new Uint8Array(X.write(wb, { bookType: 'xlsx', type: 'array' })); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); }, [b64, fn]);
    const unggahM = (b64, mode) => pg.evaluate(async ([b64, mode]) => { document.querySelectorAll('.toast').forEach(t => t.remove()); const D = await import('/assets/js/dokmkexcel.js'); await D.imporDokMk(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'mode.xlsx'), 'TI', mode); await new Promise(r => setTimeout(r, 200)); return [...document.querySelectorAll('.toast')].map(t => t.textContent).filter(t => !/^Berhasil/.test(t)).join(' / '); }, [b64, mode]);
    const pert = () => pg.evaluate(async (kd) => { const A = await import('/assets/js/app.js'); const S = A.S, m = S.mk.find(x => x.prodi === 'TI' && x.kode === kd), r = S.rps.find(x => x.mk === m.id); return { p1: r.pertemuan[0].materi, p3: r.pertemuan[2].materi, p4: r.pertemuan[3].materi, p4ind: r.pertemuan[3].indikator, p4sub: (r.pertemuan[3].sub || []).length, desk: (r.deskripsi || '').slice(0, 20) }; }, KD);
    /* Timpa semua dengan templat apa adanya: tidak ada perubahan */
    let t = await ambilT();
    const tt = await unggahM(t, 'timpa');
    lapor(/Tidak ada perubahan/.test(tt), `Timpa semua dengan templat yang baru diunduh (tanpa diubah): "${tt.slice(0, 70)}"`);
    /* Isi yang kosong saja: kosongkan materi pertemuan 1 di aplikasi, berkas mengisi pertemuan 1 dan mengubah pertemuan 3 */
    await pg.evaluate(async (kd) => { const A = await import('/assets/js/app.js'); const S = A.S, m = S.mk.find(x => x.prodi === 'TI' && x.kode === kd), r = JSON.parse(JSON.stringify(S.rps.find(x => x.mk === m.id))); r.pertemuan[0].materi = ''; await A.save('rps', r); }, KD);
    const awal = await pert();
    const fL = await ubahB(t, `const R = L('RPS'); R.forEach((x, i) => { if (+x[2] === 1) x[4] = 'Materi dari Excel P1'; if (+x[2] === 3) x[4] = 'Materi diubah P3'; }); T('RPS', R);`);
    await unggahM(fL, 'lengkapi'); const sL = await pert();
    lapor(sL.p1 === 'Materi dari Excel P1' && sL.p3 === awal.p3, `Isi yang kosong saja → P1 terisi "${sL.p1}", P3 tetap "${sL.p3}"`);
    await unggahM(fL, 'tambah'); const sT = await pert();
    lapor(sT.p3 === 'Materi diubah P3' && sT.p4 === awal.p4, `Perbarui → P3 diganti "${sT.p3}", P4 tetap`);
    const fT = await ubahB(fL, `const R = L('RPS'); R.forEach(x => { if (+x[2] === 4) { x[3] = ''; x[4] = ''; x[5] = ''; } }); T('RPS', R);`);
    await unggahM(fT, 'tambah'); const sT2 = await pert();
    await unggahM(fT, 'timpa'); const sX = await pert();
    lapor(sT2.p4 === awal.p4 && sX.p4 === '' && sX.p4ind === '' && sX.p4sub === 0 && sX.desk === awal.desk, `Sel kosong: Perbarui membiarkan P4 ("${String(sT2.p4).slice(0, 25)}"), Timpa semua mengosongkan P4 (materi "${sX.p4}", indikator "${sX.p4ind}", Sub ${sX.p4sub})`);
    const ulang = await unggahM(fT, 'timpa');
    lapor(/Tidak ada perubahan/.test(ulang), `Timpa semua diulang dengan berkas yang sama: "${ulang.slice(0, 60)}"`);
    /* RPS Word: penggabungan menurut cara simpan */
    const g = await pg.evaluate(async () => { const I = await import('/assets/js/rpsimpor.js'); const lama = { id: 'x', mk: 'x', deskripsi: 'Lama', pertemuan: [{ m: 1, materi: 'A', bobot: 5 }, { m: 2, materi: '', bobot: 0 }] }, baru = { id: 'x', mk: 'x', deskripsi: 'Baru', pertemuan: [{ m: 1, materi: 'B', bobot: 6 }, { m: 2, materi: 'C', bobot: 7 }] };
      const f = (md) => { const r = I.gabungRps(lama, baru, md); return `${r.deskripsi}|${r.pertemuan.map(p => p.materi + p.bobot).join(',')}`; }; return { lengkapi: f('lengkapi'), tambah: f('tambah'), timpa: f('timpa') }; });
    lapor(g.lengkapi === 'Lama|A5,C7' && g.tambah === 'Baru|B6,C7' && g.timpa === 'Baru|B6,C7', `RPS Word: cara simpan ${JSON.stringify(g)}`);
    /* Kosongkan RPS (dosen) */
    const k = await pg.evaluate(async (kd) => { const A = await import('/assets/js/app.js'), K = await import('/assets/js/kosongkan.js'); const S = A.S, m = S.mk.find(x => x.prodi === 'TI' && x.kode === kd);
      const p = K.kosongkanRps(m); for (let i = 0; i < 40 && !document.querySelector('.modal-bg [data-y]'); i++) await new Promise(r => setTimeout(r, 50)); document.querySelector('.modal-bg [data-y]').click(); const t = await p;
      const r = S.rps.find(x => x.mk === m.id); return { t, materi: r.pertemuan.filter(p => !p.ujian && p.materi).length, desk: r.deskripsi, usulan: S.sub.filter(x => x.mk === m.id && x.dosenIsi).length, prodiSub: S.sub.filter(x => x.mk === m.id && !x.dosenIsi).length, tugas: S.tugas.filter(x => x.mk === m.id).length, pert: r.pertemuan.length }; }, KD);
    lapor(k.materi === 0 && !k.desk && k.usulan === 0 && k.prodiSub > 0 && k.tugas > 0 && k.pert === 16, `Kosongkan RPS ${KD}: ${JSON.stringify(k)}`);
  }
  /* B5: nilai untuk MK usulan dosen 2023 */
  const n23 = await pg.evaluate(async () => {
    const A = await import('/assets/js/app.js'), R = await import('/assets/js/rpsnilai.js'), C = await import('/assets/js/nilaicpl.js'); const S = A.S, out = [];
    S.mk.filter(m => m.usulanDosen || S.tugas.some(t => t.mk === m.id && t.dosen === A.ctx.dosen)).forEach(m => { const k = R.komponenRps(S, m.id), cp = S.cpmk.filter(c => c.mk === m.id); const tanpa = k.filter(c => !c.cpmk && !c.bagi.length).map(c => c.nama); out.push(`${m.kode}: ${k.length} komponen (${k.map(c => c.nama + ' ' + c.bobot + '%').join(', ')}), tanpa CPMK: ${tanpa.join(',') || '-'}, CPMK ${cp.length} ber-CPL ${cp.filter(c => (c.cpl || []).length).length}`); });
    return out;
  });
  n23.forEach(t => lapor(!/tanpa CPMK: [^-]/.test(t) && !/ber-CPL 0/.test(t), 'Nilai 2023 ' + t));
  /* B8: Kosongkan per tahap (prodi, Kurikulum 2023) */
  {
    await pg.selectOption('#roleSel', 'prodi'); await pg.waitForTimeout(500); if (await pg.$('#prodiSel')) { await pg.selectOption('#prodiSel', 'TI'); await pg.waitForTimeout(300); }
    const k8 = await pg.evaluate(async () => { const A = await import('/assets/js/app.js'), K = await import('/assets/js/kosongkan.js'); const S = A.S;
      const klik = async (p) => { for (let i = 0; i < 40 && !document.querySelector('.modal-bg [data-y]'); i++) await new Promise(r => setTimeout(r, 50)); const y = document.querySelector('.modal-bg [data-y]'); if (y) y.click(); return p; };
      const sebelum = { sub: S.sub.filter(x => x.prodi === 'TI').length, cpmk: S.cpmk.filter(x => x.prodi === 'TI').length };
      const t = await klik(K.kosongkanTahap('sub', 'TI'));
      const hilang = S.rps.filter(r => r.prodi === 'TI').some(r => r.pertemuan.some(p => (p.sub || []).some(id => !S.sub.some(s => s.id === id))));
      return { t, sebelum, sesudah: { sub: S.sub.filter(x => x.prodi === 'TI').length, cpmk: S.cpmk.filter(x => x.prodi === 'TI').length }, rujukanHilang: hilang }; });
    lapor(k8.sesudah.sub === 0 && k8.sesudah.cpmk === k8.sebelum.cpmk && !k8.rujukanHilang, `Kosongkan Sub-CPMK prodi TI: ${JSON.stringify(k8)}`);
  }
  if (pg.errs.length) lapor(false, 'galat halaman 2023: ' + pg.errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(`\nSelesai: ${gagal} gagal.`); process.exit(gagal ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
