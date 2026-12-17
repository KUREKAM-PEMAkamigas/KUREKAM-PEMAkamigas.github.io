/* KUREKAM · Rapor kompetensi mahasiswa dari nilai: predikat, ringkasan lintas mata kuliah, narasi, dan dokumen cetak.
   Fungsi murni. Skala 0-100. Sangat kompeten ≥ batas kuat, Kompeten ≥ ambang, selain itu Perlu penguatan. */
import { hitungCpl, urutSmt } from './nilaicpl.js';

export const BATAS_KUAT = 85;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f1 = (v) => v == null ? '–' : (Math.round(v * 10) / 10).toString().replace('.', ',');
const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const hariIni = () => { const d = new Date(); return `${d.getDate()} ${BLN[d.getMonth()]} ${d.getFullYear()}`; };

export function predikat(v, ambang, kuat = BATAS_KUAT) {
  if (v == null) return { k: 'na', t: 'Belum diisi', w: '#94a3b8' };
  if (v >= kuat) return { k: 'sk', t: 'Sangat kompeten', w: '#0f8a5f' };
  if (v >= ambang) return { k: 'k', t: 'Kompeten', w: '#10b981' };
  return { k: 'p', t: 'Perlu penguatan', w: '#d4313f' };
}
export const rataSkor = (obj, ids) => { const a = (ids || Object.keys(obj)).map(i => obj[i]).filter(v => v != null); return a.length ? a.reduce((s, v) => s + v, 0) / a.length : null; };

/** Skor satu mahasiswa pada satu dokumen nilai (kur_nilai). Mengembalikan {cpl, cpmk} atau null bila NIM tidak ada. */
export function skorDariDok(S, doc, nim, ambang, nimPos, nimLen) {
  const x = (doc.mhs || []).find(m => m.nim === nim); if (!x) return null;
  const cpmk = S.cpmk.filter(c => c.mk === doc.mk), bobotCpmk = {};
  cpmk.forEach(c => { const b = S.sub.filter(s => s.cpmk === c.id).reduce((a, s) => a + (+s.bobot || 0), 0); bobotCpmk[c.id] = b || 1; });
  const h = hitungCpl({ tabel: { kolom: (doc.kolom || []).map((nama, i) => ({ i, nama })), mhs: [x] }, cpmk, bobotCpmk, peta: doc.peta || {}, ambang, nimPos, nimLen });
  return h.mahasiswa[0] ? { cpl: h.mahasiswa[0].cpl, cpmk: h.mahasiswa[0].cpmk } : null;
}

/** Baris rekap (kelas, angkatan, cpl: n, lulus, rata) satu dokumen nilai tanpa NIM yang dikecualikan (nilainya digantikan nilai yang lebih baru). */
export function rekapTanpa(S, doc, tanpaNim, ambang, nimPos, nimLen) {
  const cpmk = S.cpmk.filter(c => c.mk === doc.mk), bobotCpmk = {};
  cpmk.forEach(c => { const b = S.sub.filter(s => s.cpmk === c.id).reduce((a, s) => a + (+s.bobot || 0), 0); bobotCpmk[c.id] = b || 1; });
  const mhs = (doc.mhs || []).filter(m => !tanpaNim.has(m.nim));
  return hitungCpl({ tabel: { kolom: (doc.kolom || []).map((nama, i) => ({ i, nama })), mhs }, cpmk, bobotCpmk, peta: doc.peta || {}, ambang, nimPos, nimLen, kelasBawaan: doc.kelas || '' }).baris;
}
/** Untuk satu MK: NIM yang nilainya sudah digantikan nilai semester lebih baru, per dokumen (id dokumen -> Set NIM). */
export function digantikan(docsMk) {
  const terbaru = {}; docsMk.forEach(d => { const u = urutSmt(d.smt); (d.mhs || []).forEach(m => { if (u != null && (terbaru[m.nim] == null || u > terbaru[m.nim])) terbaru[m.nim] = u; }); });
  const out = {}; docsMk.forEach(d => { const u = urutSmt(d.smt), st = new Set(); (d.mhs || []).forEach(m => { if (u != null && terbaru[m.nim] > u) st.add(m.nim); }); out[d.id] = st; });
  return out;
}

/** Gabungan lintas mata kuliah untuk satu NIM. docs: dokumen kur_nilai. Bobot MK = SKS (teori + praktik), minimal 1. */
export function lintasMk(S, nim, docs, ambang, nimPos, nimLen) {
  const mkRows = [], gab = {};
  const ada = docs.filter(d => (d.mhs || []).some(m => m.nim === nim)), terbaruMk = {};
  ada.forEach(d => { const u = urutSmt(d.smt); if (u != null && (terbaruMk[d.mk] == null || u > terbaruMk[d.mk])) terbaruMk[d.mk] = u; });
  ada.filter(d => { const u = urutSmt(d.smt); return u == null || terbaruMk[d.mk] == null || u >= terbaruMk[d.mk]; }).forEach(d => {
    const m = S.mk.find(x => x.id === d.mk); if (!m) return;
    const sk = skorDariDok(S, d, nim, ambang, nimPos, nimLen); if (!sk) return;
    const w = Math.max(1, (+m.T || 0) + (+m.P || 0));
    mkRows.push({ mk: m, smt: d.smt, kelas: d.kelas, w, cpl: sk.cpl, rata: rataSkor(sk.cpl) });
    Object.keys(sk.cpl).forEach(id => { const g = gab[id] || (gab[id] = { s: 0, w: 0, dari: [] }); g.s += sk.cpl[id] * w; g.w += w; g.dari.push({ mk: m, skor: sk.cpl[id], w }); });
  });
  const cpl = {}; Object.keys(gab).forEach(id => { cpl[id] = { skor: gab[id].s / gab[id].w, dari: gab[id].dari.sort((a, b) => b.skor - a.skor) }; });
  return { mkRows, cpl };
}

/** Kalimat ringkas rapor. cplRows: [{kode, skor}], cpmkRows: [{kode, skor, cpl:[kode]}]. */
export function narasi({ nama, cplRows, cpmkRows, ambang, lintas }) {
  const ada = cplRows.filter(r => r.skor != null), kuat = ada.filter(r => r.skor >= BATAS_KUAT), kurang = ada.filter(r => r.skor < ambang), belum = cplRows.length - ada.length;
  if (!ada.length) return `${nama || 'Mahasiswa'} belum memiliki nilai CPL yang dapat dihitung.`;
  const rata = rataSkor(Object.fromEntries(ada.map((r, i) => [i, r.skor])));
  const p = predikat(rata, ambang);
  const daftar = (a) => a.map(r => r.kode).join(', ');
  const cpmkLemah = (r) => cpmkRows.filter(c => c.skor != null && c.skor < ambang && (c.cpl || []).includes(r.kode)).map(c => c.kode);
  let t = `${nama || 'Mahasiswa'} memiliki rata-rata CPL ${f1(rata)} dengan predikat ${p.t.toLowerCase()} pada ${ada.length} CPL yang telah diukur.`;
  const komp = ada.filter(r => r.skor >= ambang);
  if (komp.length) t += ` Kompeten pada ${daftar(komp)}${kuat.length ? `, dan sangat kuat pada ${daftar(kuat)}` : ''}.`;
  if (kurang.length) t += ` Perlu penguatan pada ${kurang.map(r => { const c = cpmkLemah(r); return r.kode + (c.length ? ` (CPMK ${c.join(', ')} masih di bawah ${ambang})` : ''); }).join('; ')}.`;
  else t += ' Tidak ada CPL yang berada di bawah ambang.';
  if (belum) t += ` ${belum} CPL belum diukur.`;
  if (lintas && lintas.menguatkan && lintas.menguatkan.length) t += ` Mata kuliah yang paling menguatkan: ${lintas.menguatkan.join(', ')}.`;
  if (lintas && lintas.melemahkan && lintas.melemahkan.length) t += ` Mata kuliah yang perlu diperhatikan: ${lintas.melemahkan.join(', ')}.`;
  return t;
}

/** Grafik laba-laba 0-100 untuk cetak. items: [{kode, skor}] */
export function radar100(items, ambang) {
  const N = items.length; if (N < 3) return '';
  const W = 460, H = 360, cx = W / 2, cy = 180, R = 125, ang = (i) => -Math.PI / 2 + i * 2 * Math.PI / N, P = (i, v) => [cx + R * v / 100 * Math.cos(ang(i)), cy + R * v / 100 * Math.sin(ang(i))];
  const poly = (f) => items.map((x, i) => P(i, f(x, i)).map(v => v.toFixed(1)).join(',')).join(' ');
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="Arial, Helvetica, sans-serif" style="max-width:100%">`;
  [25, 50, 75, 100].forEach(r => { s += `<polygon points="${poly(() => r)}" fill="none" stroke="#bbb" stroke-width=".7"/>`; });
  items.forEach((x, i) => { const [ex, ey] = P(i, 100), [lx, ly] = P(i, 117); s += `<line x1="${cx}" y1="${cy}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="#bbb" stroke-width=".7"/><text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" font-size="11" text-anchor="middle" dominant-baseline="middle" fill="#000">${esc(x.kode)}</text>`; });
  s += `<polygon points="${poly(() => ambang)}" fill="none" stroke="#000" stroke-width="1" stroke-dasharray="4 3"/>`;
  s += `<polygon points="${poly(x => x.skor || 0)}" fill="#555" fill-opacity=".2" stroke="#000" stroke-width="2"/>`;
  items.forEach((x, i) => { if (x.skor == null) return; const [px, py] = P(i, x.skor); s += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.5" fill="#000"/>`; });
  return s + `<text x="10" y="${H - 8}" font-size="10" fill="#000">garis putus-putus = ambang ${ambang}</text></svg>`;
}

const bar = (v, ambang) => v == null ? '<span class="mut">belum diisi</span>' : `<span class="bw"><i style="width:${Math.min(100, v)}%;background:${v >= ambang ? '#222' : '#8a8a8a'}"></i><u style="left:${ambang}%"></u></span><b class="bn">${f1(v)}</b>`;
const tagP = (v, ambang) => { const p = predikat(v, ambang); return `<b>${p.t}</b>`; };

/** Kode QR sebagai data URL PNG (peramban saja); null bila pustaka atau kanvas tidak tersedia. */
export async function qrDataUrl(teks) {
  if (typeof document === 'undefined' || !teks) return null;
  try {
    if (!window.qrcode) await new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = new URL('assets/vendor/qrcode.js', document.baseURI).href; sc.onload = ok; sc.onerror = () => no(new Error('qrcode.js tidak termuat')); document.head.appendChild(sc); });
    const Q = window.qrcode; if (!Q) return null;
    if (Q.stringToBytesFuncs && Q.stringToBytesFuncs['UTF-8']) Q.stringToBytes = Q.stringToBytesFuncs['UTF-8'];
    const q = Q(0, 'M'); q.addData(teks); q.make();
    const n = q.getModuleCount(), sel = 8, tepi = 2, W = (n + tepi * 2) * sel, c = document.createElement('canvas'); c.width = c.height = W;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, W); g.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect((k + tepi) * sel, (r + tepi) * sel, sel, sel);
    return c.toDataURL('image/png');
  } catch (e) { return null; }
}
/** Nomor dokumen rapor: RK/kode MK/NIM/tanggal. */
export const noDokRapor = (kodeMk, nim, d = new Date()) => `RK/${String(kodeMk || 'MK').replace(/\s+/g, '')}/${nim}/${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
/** Isi kode QR validasi dosen pengampu. */
export function isiQrRapor(d) {
  const t = d.ttd || {};
  return [`Rapor kompetensi mahasiswa divalidasi oleh dosen pengampu`, `Nama dosen: ${t.nama || '-'}${t.nip ? ' · NIP/NIDN ' + t.nip : ''}`, `Mahasiswa: ${d.mhs.nama || '-'} · NIM ${d.mhs.nim}`, `Mata kuliah: ${d.mk.kode} ${d.mk.nama} · ${d.smt}`, `Nomor dokumen: ${d.noDok}`, `Tanggal: ${hariIni()}`, 'KUREKAM PEM Akamigas'].join('\n');
}

const KOP = (d) => `<table class="kop"><colgroup><col style="width:150px"><col><col style="width:110px"></colgroup><tr><td class="l"><img src="${esc(d.logo)}" alt=""></td><td class="t"><b>KEMENTERIAN ENERGI DAN SUMBER DAYA MINERAL</b><b>BADAN PENGEMBANGAN SUMBER DAYA MANUSIA ENERGI DAN SUMBER DAYA MINERAL</b><b class="pt">POLITEKNIK ENERGI DAN MINERAL AKAMIGAS</b><b>PROGRAM STUDI ${esc(String(d.prodiNama || '').toUpperCase())}</b></td><td class="r">${d.logoEsdm ? `<img src="${esc(d.logoEsdm)}" alt="">` : ''}</td></tr></table>`;

const CSS_RAPOR = `@page{size:A4;margin:14mm 15mm 16mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:Arial,Helvetica,sans-serif;color:#000;margin:0;font-size:10pt;line-height:1.35}
.kop{width:100%;table-layout:fixed;border-collapse:collapse;border-bottom:3px double #000;margin-bottom:10px}.kop td{padding:0 0 7px;vertical-align:middle}.kop .l{width:150px}.kop .r{width:110px}.kop .l img{max-width:148px;height:auto;display:block}.kop .r img{max-width:108px;height:auto;display:block;margin-left:auto}.kop .r img{margin-left:auto}.kop .t{text-align:center}.kop .t b{display:block;font-size:8.6pt;letter-spacing:.2px}.kop .t b.pt{font-size:12pt;margin:1px 0}
h1{font-size:13pt;text-align:center;margin:6px 0 2px;letter-spacing:.5px}.no{text-align:center;font-size:9pt;margin:0 0 10px}
table.id{border-collapse:collapse;width:100%;margin-bottom:8px}.id td{padding:2px 4px;font-size:10pt;vertical-align:top}.id td.k{width:92px}.id td.s{width:10px}
.ring{border:1px solid #000;padding:6px 9px;margin:6px 0 4px;font-size:10pt;text-align:justify}
h2{font-size:10.5pt;margin:13px 0 4px;padding-bottom:2px;border-bottom:1px solid #000;break-after:avoid}
table.dt{border-collapse:collapse;width:100%;table-layout:fixed}.dt th{background:#e6e6e6;border:1px solid #000;padding:4px 6px;font-size:9.2pt;text-align:left}.dt td{border:1px solid #000;padding:4px 6px;font-size:9.6pt;vertical-align:middle}.dt tr{break-inside:avoid}.dt .c{text-align:center}.dt small{display:block;font-size:8.6pt;color:#333;margin-top:1px}
.bw{display:inline-block;position:relative;width:96px;height:8px;border:1px solid #000;vertical-align:middle;margin-right:6px}.bw i{display:block;height:100%}.bw u{position:absolute;top:-3px;bottom:-3px;width:0;border-left:1.5px solid #000;text-decoration:none}.bn{vertical-align:middle}.mut{color:#555;font-style:italic}
.cat{font-size:8.6pt;margin-top:8px;text-align:justify}.rad{text-align:center;margin:4px 0;break-inside:avoid}
.ttd{margin-top:18px;display:flex;justify-content:flex-end;break-inside:avoid}.ttd .b{width:250px;text-align:center;font-size:10pt}.ttd img{width:92px;height:92px;display:block;margin:6px auto 4px;border:1px solid #000}.ttd .nm{font-weight:700;text-decoration:underline}.ttd .ket{font-size:8pt;color:#333;margin-top:3px}
.val{margin-top:8px;border-top:1px solid #000;padding-top:4px;font-size:8pt;color:#333;text-align:justify}`;

/** Dokumen cetak rapor mahasiswa (HTML A4, kop RPS, validasi dosen dengan kode QR).
 * d: {prodiNama, logo, logoEsdm, mhs:{nim,nama,kelas,angkatan}, mk:{kode,nama}, smt, ambang, cplRows, cpmkRows, narasi, noDok, ttd:{nama,nip,jabatan,kota,qr}, lintas} */
export function htmlRapor(d) {
  const ttdTbl = (judul, rows, kolom, lebar) => `<h2>${judul}</h2><table class="dt"><colgroup>${lebar.map(w => `<col style="width:${w}%">`).join('')}</colgroup><thead><tr>${kolom.map((k, i) => `<th${i ? ' class="c"' : ''}>${k}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
  const kodeTr = (r, cpl) => `<tr><td><b>${esc(r.kode)}</b>${cpl ? ` <small>${esc(r.teks || '')}${r.cpl && r.cpl.length ? ' (' + esc(r.cpl.join(', ')) + ')' : ''}</small>` : `<small>${esc(r.teks || '')}</small>`}</td><td>${bar(r.skor, d.ambang)}</td><td class="c">${f1(r.rataKelas)}</td><td class="c">${tagP(r.skor, d.ambang)}</td></tr>`;
  const lintas = d.lintas ? `<div style="break-before:page"></div><h2>Kompetensi lintas mata kuliah</h2><p class="ring">${esc(d.lintas.narasi)}</p>
    ${ttdTbl('CPL gabungan (berbobot SKS)', d.lintas.cplRows.map(r => `<tr><td><b>${esc(r.kode)}</b><small>${esc(r.teks || '')}</small></td><td>${bar(r.skor, d.ambang)}</td><td class="c">${r.n || 0}</td><td class="c">${tagP(r.skor, d.ambang)}</td></tr>`), ['CPL', 'Skor', 'Jumlah MK', 'Predikat'], [50, 24, 10, 16])}
    ${ttdTbl('Mata kuliah yang telah dinilai', d.lintas.mkRows.map(r => `<tr><td><b>${esc(r.kode)}</b> ${esc(r.nama)}</td><td class="c">${esc(r.smt)}</td><td class="c">${f1(r.rata)}</td><td>${r.cpl.map(c => `${esc(c.kode)} <b>${f1(c.skor)}</b>`).join(' · ')}</td></tr>`), ['Mata kuliah', 'Semester', 'Rata-rata CPL', 'Skor per CPL'], [38, 16, 14, 32])}` : '';
  const t = d.ttd || {};
  const ttd = `<div class="ttd"><div class="b">${esc(t.kota || 'Cepu')}, ${hariIni()}<br>${esc(t.jabatan || 'Dosen Pengampu')},${t.qr ? `<img src="${t.qr}" alt="Kode QR validasi">` : '<div style="height:100px"></div>'}<div class="nm">${esc(t.nama || '(nama dosen)')}</div>${t.nip ? `<div>NIP/NIDN ${esc(t.nip)}</div>` : ''}<div class="ket">Ditandatangani secara digital. Pindai kode QR untuk melihat data validasi.</div></div></div>`;
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Rapor kompetensi ${esc(d.mhs.nim)}</title><style>${CSS_RAPOR}</style></head><body>
    ${KOP(d)}
    <h1>RAPOR KOMPETENSI MAHASISWA</h1><div class="no">Nomor: ${esc(d.noDok || '-')}</div>
    <table class="id"><tr><td class="k">Nama</td><td class="s">:</td><td><b>${esc(d.mhs.nama)}</b></td><td class="k">NIM</td><td class="s">:</td><td><b>${esc(d.mhs.nim)}</b></td></tr>
    <tr><td class="k">Kelas</td><td class="s">:</td><td>${esc(d.mhs.kelas || '-')}</td><td class="k">Angkatan</td><td class="s">:</td><td>${esc(d.mhs.angkatan)}</td></tr>
    <tr><td class="k">Mata kuliah</td><td class="s">:</td><td colspan="4">${esc(d.mk.kode)} ${esc(d.mk.nama)}</td></tr>
    <tr><td class="k">Semester</td><td class="s">:</td><td colspan="4">${esc(d.smt)}</td></tr></table>
    <p class="ring">${esc(d.narasi)}</p>
    ${d.cplRows.length >= 3 ? `<div class="rad">${radar100(d.cplRows.map(r => ({ kode: r.kode, skor: r.skor })), d.ambang)}</div>` : ''}
    ${ttdTbl('A. Capaian Pembelajaran Lulusan (CPL)', d.cplRows.map(r => kodeTr(r, false)), ['CPL', 'Skor', 'Rata-rata kelas', 'Predikat'], [50, 24, 12, 14])}
    ${ttdTbl('B. Capaian Pembelajaran Mata Kuliah (CPMK)', d.cpmkRows.map(r => kodeTr(r, true)), ['CPMK', 'Skor', 'Rata-rata kelas', 'Predikat'], [50, 24, 12, 14])}
    <p class="cat">Keterangan: skor 0 sampai 100. Sangat kompeten bila skor ≥ ${BATAS_KUAT}, kompeten bila ≥ ${d.ambang}, perlu penguatan bila di bawah ${d.ambang}. Garis tegak pada batang menandai ambang ${d.ambang}.</p>
    ${ttd}
    <div class="val">Dokumen ini dicetak dari KUREKAM PEM Akamigas pada ${hariIni()} dan sah tanpa tanda tangan basah apabila kode QR dapat dipindai dan datanya sesuai dengan identitas mahasiswa serta mata kuliah di atas.</div>
    ${lintas}</body></html>`;
}
