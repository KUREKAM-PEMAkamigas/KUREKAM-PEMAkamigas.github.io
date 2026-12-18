/* KUREKAM · Laporan penyusunan kurikulum per prodi dalam Word (.docx), format baku:
   sampul, lembar pengesahan, kata pengantar, daftar isi, daftar tabel, daftar gambar, Bab I sampai Bab IX, daftar pustaka, lampiran.
   Penomoran halaman: romawi untuk bagian awal, angka mulai dari Bab I. Daftar isi, tabel, dan gambar adalah bidang Word
   (Word menawarkan pembaruan saat berkas dibuka agar nomor halaman terisi). Fungsi susun murni; gambar dibuat lewat kanvas di peramban. */
import { zip, muatBerkas } from './docxlib.js';
import { byProdi, struktur, param, fmt, cekStruktur, cekTrace, cekIabee, sksOf, jpOf, rpsOf, progres } from './rules.js';
import { labelKel } from './kode.js';
import { ACUAN, BUTIR_IABEE } from './config.js';
import { detect, LEVELS } from './bloom.js';
import { MISI_PT, VISI_PT_TEKS } from './visirambu.js';
import { irmOf } from './bobotcpl.js';
import { teksSndPeta } from './sndikti.js';

const xe = (s) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ROMAWI = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const RANAH = { S: 'Sikap', P: 'Pengetahuan', KU: 'Keterampilan umum', KK: 'Keterampilan khusus' };
const W = 7937; /* lebar teks A4 dengan batas kiri 4 cm, lainnya 3 cm */
const tglId = (d = new Date()) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
const jenjangNama = (j) => j === 'D3' ? 'Diploma Tiga (D3)' : 'Sarjana Terapan (D4)';

/* ---------- penyusun XML ---------- */
const rpr = (o) => `${o.b ? '<w:b/><w:bCs/>' : ''}${o.i ? '<w:i/><w:iCs/>' : ''}${o.sz ? `<w:sz w:val="${o.sz}"/><w:szCs w:val="${o.sz}"/>` : ''}`;
const run = (t, o = {}) => `<w:r>${rpr(o) ? `<w:rPr>${rpr(o)}</w:rPr>` : ''}<w:t xml:space="preserve">${xe(t)}</w:t></w:r>`;
const fldKompleks = (instr, hasil, o = {}) => { const r = rpr(o) ? `<w:rPr>${rpr(o)}</w:rPr>` : ''; return `<w:r>${r}<w:fldChar w:fldCharType="begin"/></w:r><w:r>${r}<w:instrText xml:space="preserve"> ${instr} </w:instrText></w:r><w:r>${r}<w:fldChar w:fldCharType="separate"/></w:r><w:r>${r}<w:t>${xe(hasil)}</w:t></w:r><w:r>${r}<w:fldChar w:fldCharType="end"/></w:r>`; };
/** Teks dengan **tebal** dan baris baru. */
function teks(t, o = {}) {
  return String(t == null ? '' : t).split('\n').map((ln, li) => (li ? '<w:r><w:br/></w:r>' : '') + ln.split('**').map((seg, i) => seg ? run(seg, { ...o, b: o.b || i % 2 === 1 }) : '').join('')).join('');
}
const p = (t, o = {}) => `<w:p><w:pPr>${o.style ? `<w:pStyle w:val="${o.style}"/>` : ''}${o.keep ? '<w:keepNext/>' : ''}${o.pb ? '<w:pageBreakBefore/>' : ''}${o.tabs || ''}<w:spacing w:before="${o.sb || 0}" w:after="${o.sa == null ? 120 : o.sa}"${o.line ? ` w:line="${o.line}" w:lineRule="auto"` : ''}/>${o.ind || o.first || o.hang ? `<w:ind${o.ind ? ` w:left="${o.ind}"` : ''}${o.first ? ` w:firstLine="${o.first}"` : ''}${o.hang ? ` w:hanging="${o.hang}"` : ''}/>` : ''}${o.al ? `<w:jc w:val="${o.al === 'c' ? 'center' : o.al === 'r' ? 'right' : o.al === 'l' ? 'left' : 'both'}"/>` : ''}</w:pPr>${o.raw || teks(t, o)}</w:p>`;

function tabelXml(spec) {
  const cols = spec.w, tot = cols.reduce((a, b) => a + b, 0), sz = spec.sz || 20;
  let x = `<w:tbl><w:tblPr><w:tblW w:w="${tot}" w:type="dxa"/><w:jc w:val="center"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(k => `<w:${k} w:val="single" w:sz="4" w:space="0" w:color="000000"/>`).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="70" w:type="dxa"/><w:right w:w="70" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${cols.map(c => `<w:gridCol w:w="${c}"/>`).join('')}</w:tblGrid>`;
  spec.rows.forEach((row, ri) => {
    const head = ri < (spec.head == null ? 1 : spec.head);
    x += `<w:tr><w:trPr><w:cantSplit/>${head ? '<w:tblHeader/>' : ''}</w:trPr>`;
    let ci = 0;
    row.forEach(cell => {
      const c = typeof cell === 'object' && cell !== null ? cell : { t: cell }, span = c.span || 1, w = cols.slice(ci, ci + span).reduce((a, b) => a + b, 0); ci += span;
      const shade = c.shade || (head ? 'D9D9D9' : '');
      x += `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ''}${shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${shade}"/>` : ''}<w:vAlign w:val="${head ? 'center' : (c.va || 'top')}"/></w:tcPr>${String(c.t == null ? '' : c.t).split('\u00b6').map(b => p(b, { style: 'IsiTabel', sz, b: c.b || head, al: c.al || (head ? 'c' : 'l'), sa: 20, sb: 20 })).join('')}</w:tc>`;
    });
    x += '</w:tr>';
  });
  return x + '</w:tbl>' + p('', { sa: 120, sz: 8 });
}
const gambarXml = (rid, w, h, id) => `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${w}" cy="${h}"/><wp:docPr id="${id}" name="Gambar ${id}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="g${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;

/** Penyusun isi: mengumpulkan blok XML, daftar isi (judul), daftar tabel, dan daftar gambar. */
function buatPenyusun() {
  const xml = [], judul = [], tabelDaftar = [], gambarDaftar = [], media = {};
  let nTabel = 0, nGambar = 0, bm = 0;
  const api = {
    xml, judul, tabelDaftar, gambarDaftar, media,
    h1(t) { const id = ++bm; judul.push({ l: 1, t, id }); xml.push(`<w:p><w:pPr><w:pStyle w:val="Heading1"/><w:pageBreakBefore/></w:pPr><w:bookmarkStart w:id="${id}" w:name="_Toc${id}"/>${run(t)}<w:bookmarkEnd w:id="${id}"/></w:p>`); },
    h2(t) { const id = ++bm; judul.push({ l: 2, t, id }); xml.push(`<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:bookmarkStart w:id="${id}" w:name="_Toc${id}"/>${run(t)}<w:bookmarkEnd w:id="${id}"/></w:p>`); },
    h3(t) { const id = ++bm; judul.push({ l: 3, t, id }); xml.push(`<w:p><w:pPr><w:pStyle w:val="Heading3"/></w:pPr><w:bookmarkStart w:id="${id}" w:name="_Toc${id}"/>${run(t)}<w:bookmarkEnd w:id="${id}"/></w:p>`); },
    para(t, o = {}) { xml.push(p(t, { style: 'Isi', ...o })); },
    daftar(items, o = {}) { items.forEach((t, i) => xml.push(p(t, { style: 'Isi', ind: 567, hang: 340, first: 0, sa: 60, al: 'j', raw: run(`${o.angka ? i + 1 + '.' : '•'}\t`) + teks(t) }))); },
    tabel(judulTabel, spec) { nTabel++; tabelDaftar.push({ n: nTabel, t: judulTabel }); const id = ++bm; xml.push(`<w:p><w:pPr><w:pStyle w:val="Keterangan"/><w:keepNext/></w:pPr><w:bookmarkStart w:id="${id}" w:name="_Toc${id}"/>${run('Tabel ')}${fldKompleks('SEQ Tabel \\* ARABIC', String(nTabel))}${run('. ' + judulTabel)}<w:bookmarkEnd w:id="${id}"/></w:p>`); tabelDaftar[tabelDaftar.length - 1].id = id; xml.push(tabelXml(spec)); },
    gambar(judulGambar, png, wPx, hPx, cxOpsi) {
      if (!png) return; nGambar++; const rid = 'rIdG' + nGambar; media['g' + nGambar] = png;
      const cx = cxOpsi || 5040000, cy = Math.round(cx * hPx / wPx), id = ++bm;
      xml.push(`<w:p><w:pPr><w:keepNext/><w:spacing w:before="120" w:after="60"/><w:jc w:val="center"/></w:pPr>${gambarXml(rid, cx, cy, 100 + nGambar)}</w:p>`);
      xml.push(`<w:p><w:pPr><w:pStyle w:val="Keterangan"/><w:jc w:val="center"/></w:pPr><w:bookmarkStart w:id="${id}" w:name="_Toc${id}"/>${run('Gambar ')}${fldKompleks('SEQ Gambar \\* ARABIC', String(nGambar))}${run('. ' + judulGambar)}<w:bookmarkEnd w:id="${id}"/></w:p>`);
      gambarDaftar.push({ n: nGambar, t: judulGambar, id });
    },
    mentah(x) { xml.push(x); },
  };
  return api;
}

/* ---------- gambar lewat kanvas (hanya di peramban) ---------- */
async function kanvasPng(w, h, gambar) {
  if (typeof document === 'undefined') return null;
  try {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle';
    gambar(g, w, h);
    const b = await new Promise(r => c.toBlob(r, 'image/png')); return b ? new Uint8Array(await b.arrayBuffer()) : null;
  } catch (e) { return null; }
}
const pecahBaris = (g, t, maks) => { const k = String(t).split(/\s+/), out = []; let cur = ''; k.forEach(w => { const u = cur ? cur + ' ' + w : w; if (g.measureText(u).width > maks && cur) { out.push(cur); cur = w; } else cur = u; }); if (cur) out.push(cur); return out; };
function gambarAlur(g, w, h) {
  const langkah = ['Visi dan tujuan', 'Profil lulusan', 'CPL', 'Bahan kajian', 'Mata kuliah dan SKS', 'CPMK dan Sub-CPMK', 'RPS dan penilaian', 'Evaluasi CPL'];
  const kol = 4, bw = 200, bh = 70, gx = (w - kol * bw) / (kol + 1), gy = 70;
  g.font = '18px "Times New Roman"'; g.textAlign = 'center';
  langkah.forEach((t, i) => {
    const r = Math.floor(i / kol), c = i % kol, x = gx + c * (bw + gx), y = 50 + r * (bh + gy);
    g.fillStyle = '#eef2f7'; g.strokeStyle = '#333'; g.lineWidth = 2; g.fillRect(x, y, bw, bh); g.strokeRect(x, y, bw, bh);
    g.fillStyle = '#111'; const ls = pecahBaris(g, `${i + 1}. ${t}`, bw - 16); ls.forEach((l, k) => g.fillText(l, x + bw / 2, y + bh / 2 + (k - (ls.length - 1) / 2) * 22));
    if (c < kol - 1) { g.beginPath(); g.moveTo(x + bw, y + bh / 2); g.lineTo(x + bw + gx - 4, y + bh / 2); g.stroke(); g.beginPath(); g.moveTo(x + bw + gx - 4, y + bh / 2); g.lineTo(x + bw + gx - 14, y + bh / 2 - 6); g.lineTo(x + bw + gx - 14, y + bh / 2 + 6); g.closePath(); g.fillStyle = '#333'; g.fill(); }
  });
  g.strokeStyle = '#333'; g.beginPath(); g.moveTo(gx + 3 * (bw + gx) + bw / 2, 50 + bh); g.lineTo(gx + 3 * (bw + gx) + bw / 2, 50 + bh + gy / 2); g.lineTo(gx + bw / 2, 50 + bh + gy / 2); g.lineTo(gx + bw / 2, 50 + bh + gy - 4); g.stroke();
}
/** Peta kurikulum: kolom per semester, kotak mata kuliah, garis dari mata kuliah prasyarat ke mata kuliah lanjutan. */
function ukuranPeta(R, dari, sampai) { let mx = 1; for (let s = dari; s <= sampai; s++) mx = Math.max(mx, ((R.smt[s] || {}).mk || []).length); return { w: 1000, h: 64 + mx * 140 }; }
function gambarPeta(R, dari, sampai, kodeById) {
  return (g, w, h) => {
    const n = sampai - dari + 1, mg = 30, cw = (w - mg * (n + 1)) / n, bh = 128, top = 56, pos = {};
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let s = dari; s <= sampai; s++) {
      const c = s - dari, x = mg + c * (cw + mg), sm = R.smt[s] || { mk: [], sks: 0 };
      g.fillStyle = '#1f3a5f'; g.fillRect(x, 6, cw, 38); g.fillStyle = '#fff'; g.font = 'bold 19px "Times New Roman"'; g.fillText(`Semester ${s} (${sm.sks || 0} SKS)`, x + cw / 2, 25);
      (sm.mk || []).forEach((m, i) => { pos[m.id] = { x, y: top + i * (bh + 12), m }; });
    }
    g.strokeStyle = '#8a97ad'; g.fillStyle = '#8a97ad'; g.lineWidth = 1.4;
    Object.values(pos).forEach(b => (b.m.prasyarat || []).forEach(pid => {
      const a = pos[pid]; if (!a || a.x >= b.x) return;
      const x1 = a.x + cw, y1 = a.y + bh / 2, x2 = b.x, y2 = b.y + bh / 2;
      g.beginPath(); g.moveTo(x1, y1); g.bezierCurveTo(x1 + mg * 0.6, y1, x2 - mg * 0.6, y2, x2, y2); g.stroke();
      g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 9, y2 - 5); g.lineTo(x2 - 9, y2 + 5); g.closePath(); g.fill();
    }));
    Object.values(pos).forEach(b => {
      const m = b.m, praktik = (m.T || 0) === 0 && (m.P || 0) > 0;
      g.fillStyle = praktik ? '#fdf1dc' : '#eaf1fb'; g.strokeStyle = '#33415c'; g.lineWidth = 1.5; g.fillRect(b.x, b.y, cw, bh); g.strokeRect(b.x, b.y, cw, bh);
      g.fillStyle = '#111'; g.font = 'bold 17px "Times New Roman"'; g.fillText(`${m.kode} · ${sksOf(m)} SKS`, b.x + cw / 2, b.y + 15);
      g.font = '16px "Times New Roman"'; const ls = pecahBaris(g, m.nama, cw - 14).slice(0, 4); ls.forEach((l, k) => g.fillText(l, b.x + cw / 2, b.y + 38 + k * 19));
      const pr = (m.prasyarat || []).map(id => kodeById[id]).filter(Boolean);
      if (pr.length) { g.font = 'italic 14px "Times New Roman"'; const pl = pecahBaris(g, 'Prasyarat: ' + pr.join(', '), cw - 12).slice(0, 2); pl.forEach((l, k) => g.fillText(l, b.x + cw / 2, b.y + bh - 28 + k * 16)); }
    });
  };
}
/** Rantai keterkaitan komponen kurikulum beserta jumlahnya. */
function gambarRantai(item) {
  return (g, w, h) => {
    const n = item.length, gap = 22, bw = (w - gap * (n - 1) - 20) / n, bh = 110, y = (h - bh) / 2;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    item.forEach((it, i) => {
      const x = 10 + i * (bw + gap);
      g.fillStyle = '#eaf1fb'; g.strokeStyle = '#33415c'; g.lineWidth = 2; g.fillRect(x, y, bw, bh); g.strokeRect(x, y, bw, bh);
      g.fillStyle = '#111'; g.font = 'bold 17px "Times New Roman"'; const ls = pecahBaris(g, it.t, bw - 10); ls.forEach((l, k) => g.fillText(l, x + bw / 2, y + 26 + k * 20));
      g.font = 'bold 30px "Times New Roman"'; g.fillStyle = '#1f3a5f'; g.fillText(String(it.n), x + bw / 2, y + bh - 28);
      if (i < n - 1) { const x1 = x + bw, x2 = x + bw + gap; g.strokeStyle = '#33415c'; g.fillStyle = '#33415c'; g.beginPath(); g.moveTo(x1, h / 2); g.lineTo(x2 - 5, h / 2); g.stroke(); g.beginPath(); g.moveTo(x2, h / 2); g.lineTo(x2 - 8, h / 2 - 5); g.lineTo(x2 - 8, h / 2 + 5); g.closePath(); g.fill(); }
    });
  };
}
function gambarBatang(judul, label, nilai, sat) {
  return (g, w, h) => {
    const ml = 70, mb = 60, mt = 50, mr = 20, mx = Math.max(1, ...nilai), n = nilai.length, lebar = (w - ml - mr) / n;
    g.fillStyle = '#111'; g.font = 'bold 20px "Times New Roman"'; g.textAlign = 'center'; g.fillText(judul, w / 2, 24);
    g.strokeStyle = '#333'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(ml, mt); g.lineTo(ml, h - mb); g.lineTo(w - mr, h - mb); g.stroke();
    g.font = '16px "Times New Roman"'; g.textAlign = 'right';
    for (let i = 0; i <= 4; i++) { const v = mx * i / 4, y = h - mb - (h - mb - mt) * i / 4; g.fillStyle = '#111'; g.fillText(String(Math.round(v * 10) / 10), ml - 8, y); if (i) { g.strokeStyle = '#ddd'; g.beginPath(); g.moveTo(ml, y); g.lineTo(w - mr, y); g.stroke(); } }
    g.textAlign = 'center';
    nilai.forEach((v, i) => { const bh = (h - mb - mt) * v / mx, x = ml + i * lebar + lebar * 0.2; g.fillStyle = '#5b7ca6'; g.fillRect(x, h - mb - bh, lebar * 0.6, bh); g.fillStyle = '#111'; g.fillText(String(Math.round(v * 10) / 10), x + lebar * 0.3, h - mb - bh - 12); g.fillText(label[i], x + lebar * 0.3, h - mb + 18); });
    g.textAlign = 'left'; g.fillText(sat, 8, 46);
  };
}

/* ---------- isi laporan ---------- */
function kumpul(S, pid) {
  const pr = S.prodi.find(x => x.id === pid) || { id: pid, nama: pid }, P = param(S, pid), R = struktur(S, pid);
  const pl = byProdi(S.pl, pid), cpl = byProdi(S.cpl, pid), bk = byProdi(S.bk, pid), bok = (S.bok || []).filter(x => x.prodi === pid);
  const mk = byProdi(S.mk, pid), mkUrut = mk.slice().sort((a, b) => a.smt - b.smt || String(a.kode).localeCompare(String(b.kode)));
  const ids = new Set(mk.map(m => m.id));
  const cpmk = (S.cpmk || []).filter(x => x.prodi === pid || ids.has(x.mk)), sub = (S.sub || []).filter(x => x.prodi === pid || ids.has(x.mk));
  const tugas = (S.tugas || []).filter(t => ids.has(t.mk));
  const ck = cekStruktur(S, pid).concat(cekTrace(S, pid), cekIabee(S, pid));
  return { pr, P, R, pl, cpl, bk, bok, mk, mkUrut, cpmk, sub, tugas, ck, g: progres(S, pid) };
}
const kodeCpl = (S, id) => (S.cpl.find(x => x.id === id) || {}).kode || '';
const kodeBk = (S, id) => (S.bk.find(x => x.id === id) || {}).kode || '';
const kodePl = (S, id) => (S.pl.find(x => x.id === id) || {}).kode || '';
const bloomKode = (t) => { const b = detect(t || '', 'C'); return b && b.code ? b.code : ''; };

/** Matriks baris x CPL, dipecah per kelompok kolom agar tidak ada CPL yang terpotong. */
function matriksKolom(L, judul, cpl, baris, labelBaris) {
  if (!cpl.length || !baris.length) { L.para('Data belum tersedia untuk matriks ini.', { sz: 22 }); return; }
  const ukuran = 12, lblC = (c) => String(c.kode).replace(/^CPL/i, '').split('-')[0];
  for (let i = 0; i < cpl.length; i += ukuran) {
    const kol = cpl.slice(i, i + ukuran), lebar = Math.floor((W - 3100) / ukuran), jdl = cpl.length > ukuran ? `${judul} (CPL ${lblC(kol[0])} sampai ${lblC(kol[kol.length - 1])})` : judul;
    L.tabel(jdl, { w: [900, 2200].concat(kol.map(() => lebar)), sz: 16, rows: [['Kode', labelBaris].concat(kol.map(lblC))].concat(baris.map(r => [r.a, r.b].concat(kol.map(c => ({ t: r.set.has(c.id) ? (r.tanda ? r.tanda(c.id) : '✓') : '', al: 'c' }))))) });
  }
}

function isiBab(S, d, L, kur, gbr) {
  const { pr, P, R, pl, cpl, bk, bok, mk, mkUrut, cpmk, sub, tugas, ck, g } = d;
  const jenjang = pr.jenjang === 'D3' ? 'D3' : 'D4', nSmt = P.jumlahSemester || 8, namaProdi = pr.nama;
  const bukanOk = ck.filter(c => c.k !== 'ok');

  /* ===== BAB I ===== */
  L.h1('BAB I PENDAHULUAN');
  L.h2('1.1 Latar Belakang');
  L.para(`Politeknik Energi dan Mineral Akamigas menyelenggarakan pendidikan vokasi di bidang energi dan sumber daya mineral. Kurikulum program studi ${namaProdi} jenjang ${jenjangNama(jenjang)} perlu disusun dan dievaluasi secara berkala agar capaian pembelajaran lulusan sesuai dengan kebutuhan pemangku kepentingan, ketentuan peraturan perundang-undangan, dan kriteria akreditasi.`, { first: 567 });
  L.para(`Penyusunan kurikulum ini menggunakan pendekatan pendidikan berbasis capaian (outcome-based education). Rumusan dimulai dari visi dan tujuan program studi, profil lulusan, dan capaian pembelajaran lulusan, kemudian diturunkan menjadi bahan kajian, mata kuliah, capaian pembelajaran mata kuliah, rencana pembelajaran semester, dan penilaian. Laporan ini merekam hasil penyusunan tersebut per ${tglId()}.`, { first: 567 });
  L.h2('1.2 Landasan dan Acuan');
  L.para('Penyusunan kurikulum mengacu pada peraturan dan pedoman berikut.', { first: 567 });
  L.daftar(ACUAN.concat(['Pedoman Peraturan Akademik Politeknik Energi dan Mineral Akamigas Tahun 2023/2024']), { angka: true });
  const nr = pr.narasi || {}, adaNr = (k) => String(nr[k] || '').trim().length > 0;
  const narasi = (k, kosong) => { if (adaNr(k)) String(nr[k]).split(/\n{1,}/).filter(x => x.trim()).forEach(x => L.para(x.trim(), { first: 567 })); else L.para(kosong, { first: 567, sz: 22 }); };
  const BLM = 'Bagian ini belum diisi program studi. Isi pada menu Visi dan Profil Lulusan, kartu Narasi laporan kurikulum.';
  L.h2('1.3 Landasan Penyusunan Kurikulum');
  L.para('Kurikulum program studi disusun di atas lima landasan berikut, sebagaimana lazim dalam penyusunan kurikulum pendidikan tinggi.', { first: 567 });
  L.h3('1.3.1 Landasan Filosofis'); narasi('landFilosofis', BLM);
  L.h3('1.3.2 Landasan Sosiologis'); narasi('landSosiologis', BLM);
  L.h3('1.3.3 Landasan Psikologis'); narasi('landPsikologis', BLM);
  L.h3('1.3.4 Landasan Historis'); narasi('landHistoris', BLM);
  L.h3('1.3.5 Landasan Yuridis');
  if (adaNr('landYuridis')) narasi('landYuridis', ''); else L.para('Landasan yuridis penyusunan kurikulum adalah peraturan dan pedoman yang tercantum pada butir 1.2.', { first: 567 });
  L.h2('1.4 Evaluasi Kurikulum dan Tracer Study');
  L.para('Kurikulum disusun berdasarkan hasil evaluasi kurikulum sebelumnya dan masukan dari lulusan serta pengguna lulusan.', { first: 567 });
  L.h3('1.4.1 Evaluasi Kurikulum'); narasi('evaluasi', BLM);
  L.h3('1.4.2 Tracer Study'); narasi('tracer', BLM);
  L.h2('1.5 Analisis SWOT Program Studi');
  if (['swotS', 'swotW', 'swotO', 'swotT'].some(adaNr)) {
    L.para(`Analisis kekuatan, kelemahan, peluang, dan ancaman program studi ${namaProdi} disajikan pada tabel berikut dan menjadi salah satu dasar perumusan profil lulusan serta capaian pembelajaran.`, { first: 567 });
    L.tabel('Analisis SWOT program studi', { w: [1700, W - 1700], head: 0, rows: [['Kekuatan (strength)', 'swotS'], ['Kelemahan (weakness)', 'swotW'], ['Peluang (opportunity)', 'swotO'], ['Ancaman (threat)', 'swotT']].map(([a, k]) => [{ t: a, b: true, shade: 'F2F2F2' }, String(nr[k] || '-')]) });
  } else L.para(BLM, { first: 567, sz: 22 });
  L.h2('1.6 Maksud dan Tujuan');
  L.para(`Laporan ini dimaksudkan sebagai dokumen resmi hasil penyusunan kurikulum program studi ${namaProdi}. Tujuannya adalah (1) mendokumentasikan rumusan visi, profil lulusan, dan capaian pembelajaran lulusan; (2) memperlihatkan struktur kurikulum dan keterkaitan antarkomponennya; (3) menyajikan hasil pemeriksaan kesesuaian terhadap ketentuan yang berlaku; dan (4) menjadi dasar tinjauan oleh pimpinan, penjaminan mutu, dan tim akreditasi.`, { first: 567 });
  L.h2('1.7 Ruang Lingkup dan Metode Penyusunan');
  L.para('Ruang lingkup laporan mencakup seluruh komponen kurikulum program studi, yaitu visi dan tujuan, profil lulusan, capaian pembelajaran lulusan (CPL), bahan kajian, mata kuliah, capaian pembelajaran mata kuliah (CPMK), subcapaian (Sub-CPMK), rencana pembelajaran semester (RPS), penugasan dosen, dan pemeriksaan kesesuaian. Urutan penyusunannya ditunjukkan pada Gambar 1.', { first: 567 });
  L.gambar('Alur penyusunan kurikulum berbasis capaian', gbr.alur, 960, 300);
  L.para('Rumusan CPL dan CPMK menggunakan kata kerja operasional menurut Taksonomi Bloom (Anderson dan Krathwohl, 2001). Tingkat penguasaan tiap mata kuliah terhadap CPL dinyatakan dengan level pengenalan (I), penguatan (R), dan penguasaan (M). Beban belajar mata kuliah ditetapkan dari bahan kajian: jam dasar bahan kajian dikalikan faktor level, dijumlahkan per mata kuliah, lalu dibagi 45 jam untuk memperoleh SKS.', { first: 567 });
  L.h2('1.8 Sistematika Penulisan');
  L.daftar(['Bab I Pendahuluan: latar belakang, acuan, landasan penyusunan, evaluasi kurikulum dan tracer study, analisis SWOT, tujuan, ruang lingkup, dan metode.', 'Bab II Profil Program Studi: identitas, visi, misi, tujuan, dan profil lulusan.', 'Bab III Capaian Pembelajaran Lulusan: rumusan, keterkaitan dengan profil lulusan, kriteria IABEE, unsur SN Dikti, dan kualifikasi KKNI.', 'Bab IV Bahan Kajian: body of knowledge, bahan kajian, matriks CPL terhadap bahan kajian, dan dasar penetapan SKS.', 'Bab V Struktur Kurikulum: sebaran mata kuliah, rekapitulasi SKS, matriks CPL terhadap mata kuliah, peta kurikulum semester 1 sampai 8, keterkaitan antarmata kuliah, dan bahan kajian per mata kuliah.', 'Bab VI CPMK dan Sub-CPMK: turunan CPL pada tingkat mata kuliah serta penelusuran keterkaitan terpadu dari profil lulusan sampai Sub-CPMK.', 'Bab VII Pelaksanaan Pembelajaran dan Penilaian: RPS, penugasan dosen, sistem penilaian, pengukuran CPL, program MBKM, dan manajemen pelaksanaan kurikulum.', 'Bab VIII Evaluasi dan Tindak Lanjut: hasil pemeriksaan kesesuaian dan rencana perbaikan.', 'Bab IX Penutup: kesimpulan dan saran.']);

  /* ===== BAB II ===== */
  L.h1('BAB II PROFIL PROGRAM STUDI');
  L.h2('2.1 Identitas Program Studi');
  L.tabel('Identitas program studi', { w: [2600, W - 2600], head: 0, rows: [
    [{ t: 'Nama program studi', b: true, shade: 'F2F2F2' }, namaProdi], [{ t: 'Kode', b: true, shade: 'F2F2F2' }, pr.id], [{ t: 'Jenjang', b: true, shade: 'F2F2F2' }, jenjangNama(jenjang)],
    [{ t: 'Perguruan tinggi', b: true, shade: 'F2F2F2' }, 'Politeknik Energi dan Mineral Akamigas'], [{ t: 'Masa studi normal', b: true, shade: 'F2F2F2' }, `${nSmt} semester`],
    [{ t: 'Status', b: true, shade: 'F2F2F2' }, pr.status || '-'], [{ t: 'Kurikulum', b: true, shade: 'F2F2F2' }, kur]] });
  L.h2('2.2 Visi');
  L.para(`**Visi institusi.** ${VISI_PT_TEKS}`, { first: 567 });
  L.para(`**Visi keilmuan program studi.** ${pr.visiKeilmuan || '(belum diisi)'}`, { first: 567 });
  L.h2('2.3 Misi Institusi');
  L.tabel('Misi institusi', { w: [700, W - 700], rows: [['Kode', 'Misi']].concat(MISI_PT.map(m => ['M' + m.k, m.teks])) });
  L.h2('2.4 Tujuan Program Studi');
  const tj = pr.tujuan || [];
  if (tj.length) L.tabel('Tujuan program studi dan keterkaitannya dengan misi institusi', { w: [700, 4337, 900, 2000], rows: [['No', 'Tujuan', 'Misi institusi', 'Target']].concat(tj.map((t, i) => [{ t: String(i + 1), al: 'c' }, t.teks, { t: (t.misiPt || []).map(k => 'M' + k).join(', '), al: 'c' }, t.target || '-'])) });
  else L.para('Tujuan program studi belum diisi.', { first: 567 });
  L.h2('2.5 Profil Lulusan');
  L.para(`Program studi ${namaProdi} merumuskan ${pl.length} profil lulusan seperti pada Tabel ${L.tabelDaftar.length + 1}.`, { first: 567 });
  /* nama profil hasil impor lama dapat berakhir "…" (terpotong); bila ada, tampilkan teks lengkap saja agar tidak ada kalimat terputus */
  const plPotong = pl.some(x => /[…]|\.\.\.$/.test(String(x.nama || '').trim()));
  if (plPotong) L.tabel('Profil lulusan', { w: [700, W - 700], rows: [['Kode', 'Profil lulusan']].concat(pl.map(x => [x.kode, x.teks || String(x.nama || '').replace(/\s*(…|\.\.\.)$/, '')])) });
  else L.tabel('Profil lulusan', { w: [700, 2200, W - 2900], rows: [['Kode', 'Profil', 'Deskripsi']].concat(pl.map(x => [x.kode, x.nama, x.teks])) });

  /* ===== BAB III ===== */
  L.h1('BAB III CAPAIAN PEMBELAJARAN LULUSAN');
  L.h2('3.1 Prinsip Perumusan');
  L.para('Capaian pembelajaran lulusan dirumuskan dalam empat ranah menurut Standar Nasional Pendidikan Tinggi, yaitu sikap (S), pengetahuan (P), keterampilan umum (KU), dan keterampilan khusus (KK). Rumusan sikap dan keterampilan umum mengikuti ketentuan nasional, sedangkan pengetahuan dan keterampilan khusus dirumuskan oleh program studi. Setiap rumusan diawali kata kerja operasional dan dikaitkan dengan profil lulusan serta butir kriteria IABEE (a) sampai (k).', { first: 567 });
  const cnt = {}; cpl.forEach(c => { cnt[c.ranah] = (cnt[c.ranah] || 0) + 1; });
  L.h2('3.2 Daftar Capaian Pembelajaran Lulusan');
  L.para(`Program studi memiliki ${cpl.length} CPL: ${Object.keys(RANAH).map(r => `${cnt[r] || 0} ${RANAH[r].toLowerCase()}`).join(', ')}. Rincian disajikan pada tabel berikut.`, { first: 567 });
  L.tabel('Capaian pembelajaran lulusan', { w: [800, 750, 3487, 1000, 900, 1000], sz: 18, rows: [['Kode', 'Ranah', 'Rumusan', 'Unsur SN Dikti', 'Level Bloom', 'IABEE']].concat(cpl.map(c => [c.kode, { t: c.ranah, al: 'c' }, c.teks, { t: c.sn || '-', al: 'c' }, { t: bloomKode(c.teks) || '-', al: 'c' }, { t: c.iabee ? String(c.iabee).replace(/[,\s]+/g, ', ') : '-', al: 'c' }])) });
  L.h2('3.3 Keterkaitan CPL dengan Profil Lulusan');
  if (pl.length && cpl.length) L.tabel('Matriks CPL terhadap profil lulusan', { w: [900].concat(pl.map(() => Math.floor((W - 900) / pl.length))), sz: 18, rows: [['CPL'].concat(pl.map(x => x.kode))].concat(cpl.map(c => [c.kode].concat(pl.map(x => ({ t: (c.pl || []).includes(x.id) ? '✓' : '', al: 'c' }))))) });
  L.h2('3.4 Keterkaitan CPL dengan Kriteria IABEE');
  const lk = BUTIR_IABEE.map(b => b.k);
  L.tabel('Matriks CPL terhadap butir IABEE (a) sampai (k)', { w: [900].concat(lk.map(() => Math.floor((W - 900) / lk.length))), sz: 18, rows: [['CPL'].concat(lk.map(k => `(${k})`))].concat(cpl.map(c => { const s = String(c.iabee || '').toLowerCase().split(/[^a-k]+/).filter(Boolean); return [c.kode].concat(lk.map(k => ({ t: s.includes(k) ? '✓' : '', al: 'c' }))); })) });
  L.para('Butir IABEE: ' + BUTIR_IABEE.map(b => `(${b.k}) ${b.ringkas}`).join('; ') + '.', { first: 0, sz: 22 });

  L.h2('3.5 Keterkaitan CPL dengan Unsur SN Dikti');
  const snPeta = teksSndPeta(S, pr.id), snKode = (c) => String(c.sn || '').split(/[,;\n]+/).map(x => x.trim().toUpperCase().replace(/^CPL-?/, '')).filter(Boolean);
  L.para('Setiap CPL program studi mengacu pada unsur Standar Nasional Pendidikan Tinggi, yaitu sikap (S), pengetahuan (P), keterampilan umum (KU), dan keterampilan khusus (KK). Tabel berikut memetakan CPL ke unsur yang diacu beserta rumusan unsurnya.', { first: 567 });
  L.tabel('Pemetaan CPL terhadap unsur SN Dikti', { w: [900, 1000, W - 1900], sz: 18, rows: [['CPL', 'Unsur', 'Rumusan unsur SN Dikti']].concat(cpl.flatMap(c => { const ks = snKode(c); return ks.length ? ks.map((k, i) => [i ? '' : c.kode, k, snPeta[k] || '-']) : [[c.kode, '-', '-']]; })) });
  L.h2('3.6 Kualifikasi Lulusan menurut KKNI');
  L.para(`Lulusan program studi ${namaProdi} jenjang ${jenjangNama(jenjang)} berada pada kualifikasi level ${P.kkni || (jenjang === 'D3' ? 5 : 6)} Kerangka Kualifikasi Nasional Indonesia (KKNI). Rumusan CPL dan tingkat kata kerja Taksonomi Bloom disusun agar tidak lebih rendah daripada deskriptor kualifikasi tersebut, sedangkan kedalaman penguasaan bahan kajian disesuaikan dengan jenjang program.`, { first: 567 });

  /* ===== BAB IV ===== */
  L.h1('BAB IV BAHAN KAJIAN');
  L.h2('4.1 Body of Knowledge');
  L.para(`Body of knowledge (BoK) mengelompokkan keilmuan program studi. Terdapat ${bok.length} kelompok BoK yang memuat ${bk.length} bahan kajian.`, { first: 567 });
  L.tabel('Body of knowledge', { w: [800, 3000, W - 3800], rows: [['Kode', 'Nama', 'Sumber atau acuan']].concat(bok.map(b => [b.kode, b.nama, b.sumber || '-'])) });
  L.h2('4.2 Bahan Kajian');
  L.tabel('Bahan kajian, kedalaman, dan CPL pendukung', { w: [800, 2900, 1600, 900, W - 6200], sz: 18, rows: [['Kode', 'Bahan kajian', 'BoK', 'Kedalaman', 'CPL pendukung']].concat(bk.map(b => [b.kode, b.nama, (bok.find(x => x.id === b.bok) || {}).kode || '-', { t: b.kedalaman || '-', al: 'c' }, (b.cpl || []).map(id => kodeCpl(S, id)).join(', ') || '-'])) });
  L.h2('4.3 Dasar Penetapan Mata Kuliah dan SKS');
  L.para('Urutan penetapan beban belajar adalah CPL, body of knowledge, bahan kajian, pemasangan bahan kajian ke mata kuliah, lalu SKS. SKS merupakan hasil perhitungan, bukan titik awal. Jam dasar bahan kajian ditaksir oleh program studi dalam kelipatan 7,5 jam, dikalikan faktor level (pengenalan 1, penguatan 1,5, penguasaan 2), dijumlahkan menurut mata kuliah pemuatnya, kemudian dibagi 45 jam per SKS. Bahan kajian yang dimuat pada lebih dari satu mata kuliah dibagi sebanding SKS mata kuliah pemuatnya.', { first: 567 });

  L.h2('4.4 Matriks CPL terhadap Bahan Kajian');
  L.para('Matriks berikut menunjukkan CPL yang dibentuk oleh tiap bahan kajian. Tanda centang berarti bahan kajian tersebut mendukung CPL pada kolom. Kolom bernomor sesuai nomor urut kode CPL. Setiap CPL perlu didukung sekurang-kurangnya satu bahan kajian, dan setiap bahan kajian perlu membentuk sekurang-kurangnya satu CPL.', { first: 567 });
  matriksKolom(L, 'Matriks bahan kajian terhadap CPL', cpl, bk.map(b => ({ a: b.kode, b: b.nama, set: new Set(b.cpl || []) })), 'Bahan kajian');

  /* ===== BAB V ===== */
  L.h1('BAB V STRUKTUR KURIKULUM');
  L.h2('5.1 Ketentuan Umum');
  L.para(`Masa studi normal ${nSmt} semester dengan beban belajar total ${R.total} SKS pada ${R.n} mata kuliah. Satu semester terdiri atas paling sedikit 16 minggu termasuk ujian tengah dan akhir semester (Pedoman Peraturan Akademik, Pasal 8). Satu SKS teori setara 60 menit per minggu; durasi satu SKS praktik mengikuti kelompok mata kuliah.`, { first: 567 });
  L.gambar('Sebaran SKS per semester', gbr.sksSmt, 960, 520);
  L.h2('5.2 Sebaran Mata Kuliah per Semester');
  for (let s = 1; s <= nSmt; s++) {
    const x = R.smt[s]; if (!x || !x.mk.length) continue;
    L.tabel(`Mata kuliah semester ${s}`, { w: [500, 1000, 2937, 2200, 400, 400, 500], sz: 18, rows: [['No', 'Kode', 'Mata kuliah', 'Kelompok', 'T', 'P', 'SKS']].concat(x.mk.map((m, i) => [{ t: String(i + 1), al: 'c' }, m.kode, m.nama, labelKel(m.kel), { t: String(m.T || 0), al: 'c' }, { t: String(m.P || 0), al: 'c' }, { t: String(sksOf(m)), al: 'c' }])).concat([[{ t: `Jumlah semester ${s}`, span: 4, b: true }, { t: String(x.T), al: 'c', b: true }, { t: String(x.P), al: 'c', b: true }, { t: String(x.sks), al: 'c', b: true }]]) });
  }
  L.h2('5.3 Rekapitulasi');
  L.tabel('Rekapitulasi beban belajar', { w: [4300, W - 4300], head: 0, rows: [
    [{ t: 'Total SKS', b: true, shade: 'F2F2F2' }, String(R.total)], [{ t: 'Jumlah mata kuliah', b: true, shade: 'F2F2F2' }, String(R.n)], [{ t: 'Muatan spesifik (MBE dan MKK)', b: true, shade: 'F2F2F2' }, fmt(R.spesifik, 1) + '%'],
    [{ t: 'Pendidikan umum', b: true, shade: 'F2F2F2' }, fmt(R.umum, 1) + '%'], [{ t: 'Matematika dan ilmu alam', b: true, shade: 'F2F2F2' }, R.matSains + ' SKS'], [{ t: 'Porsi jam praktik semester 1 sampai 6', b: true, shade: 'F2F2F2' }, fmt(R.praktikJam, 1) + '%']] });
  L.tabel('Komposisi SKS menurut kelompok mata kuliah', { w: [4300, W - 4300], rows: [['Kelompok', 'SKS']].concat(Object.keys(R.g).map(k => [labelKel(k), { t: String(R.g[k]), al: 'c' }])) });
  L.gambar('Komposisi SKS menurut kelompok mata kuliah', gbr.kelompok, 960, 520);
  L.h2('5.4 Matriks Mata Kuliah terhadap CPL');
  L.para('Matriks berikut menunjukkan level kontribusi tiap mata kuliah terhadap CPL (kolom bernomor sesuai kode CPL): I (pengenalan), R (penguatan), dan M (penguasaan).', { first: 567 });
  matriksKolom(L, 'Matriks level kontribusi mata kuliah terhadap CPL', cpl, mkUrut.map(m => ({ a: m.kode, b: m.nama, set: new Set(m.cpl || []), tanda: (id) => irmOf(m, id) })), 'Mata kuliah');

  L.h2('5.5 Peta Kurikulum Semester 1 sampai ' + nSmt);
  L.para(`Peta kurikulum menempatkan tiap mata kuliah pada semester penyelenggaraannya. Kotak biru muda menandakan mata kuliah yang memuat teori, kotak krem menandakan mata kuliah praktik murni, dan garis berpanah menghubungkan mata kuliah prasyarat dengan mata kuliah lanjutannya. Prasyarat yang berasal dari semester pada gambar lain dituliskan pada kotak mata kuliah yang bersangkutan.`, { first: 567 });
  (gbr.peta || []).forEach(x => { if (x.png) L.gambar(`Peta kurikulum semester ${x.a} sampai ${x.z}`, x.png, x.w, x.h, Math.min(5040000, Math.round(7600000 * x.w / x.h))); });
  L.h2('5.6 Keterkaitan Antarmata Kuliah');
  const kdM = (id) => (mk.find(x => x.id === id) || {}).kode || '';
  const dipakai = {}; mk.forEach(m => (m.prasyarat || []).forEach(id => { (dipakai[id] = dipakai[id] || []).push(m); }));
  const nPras = mkUrut.filter(m => (m.prasyarat || []).length).length;
  L.para(`Dari ${mk.length} mata kuliah, ${nPras} mata kuliah memiliki prasyarat. Tabel berikut memperlihatkan mata kuliah prasyarat dan mata kuliah lanjutan yang memerlukannya, sehingga urutan belajar antarmata kuliah dapat ditelusuri.`, { first: 567 });
  L.tabel('Prasyarat dan mata kuliah lanjutan', { w: [500, 1000, 2437, 2000, 2000], sz: 18, rows: [['Smt', 'Kode', 'Mata kuliah', 'Prasyarat', 'Dipakai oleh']].concat(mkUrut.map(m => [{ t: String(m.smt), al: 'c' }, m.kode, m.nama, (m.prasyarat || []).map(kdM).filter(Boolean).join(', ') || '-', (dipakai[m.id] || []).sort((a, c) => a.smt - c.smt).map(x => x.kode).join(', ') || '-'])) });
  L.h2('5.7 Bahan Kajian pada Setiap Mata Kuliah');
  L.para('Tabel berikut menunjukkan mata kuliah yang memuat setiap bahan kajian. Bahan kajian yang dimuat pada lebih dari satu mata kuliah dibagi menurut SKS mata kuliah pemuatnya.', { first: 567 });
  L.tabel('Bahan kajian dan mata kuliah pemuatnya', { w: [800, 2900, 800, 3437], sz: 18, rows: [['Kode', 'Bahan kajian', 'BoK', 'Mata kuliah pemuat (semester)']].concat(bk.map(b => [b.kode, b.nama, (bok.find(x => x.id === b.bok) || {}).kode || '-', mkUrut.filter(m => (m.bk || []).includes(b.id)).map(m => `${m.kode} (${m.smt})`).join(', ') || '-'])) });

  /* ===== BAB VI ===== */
  L.h1('BAB VI CPMK DAN SUB-CPMK');
  L.h2('6.1 Ringkasan');
  L.para(`Capaian pembelajaran mata kuliah (CPMK) diturunkan dari CPL dan dimiliki oleh mata kuliah. Program studi memiliki ${cpmk.length} CPMK dan ${sub.length} Sub-CPMK pada ${mk.length} mata kuliah. Sub-CPMK menjadi dasar pembagian materi per pertemuan dan bobot penilaian pada RPS. Daftar Sub-CPMK disajikan pada Lampiran A.`, { first: 567 });
  L.h2('6.2 Daftar CPMK per Mata Kuliah');
  const rowsC = []; mkUrut.forEach(m => { const cs = cpmk.filter(x => x.mk === m.id); if (!cs.length) return; rowsC.push([{ t: `${m.kode} · ${m.nama} (semester ${m.smt}, ${sksOf(m)} SKS)`, span: 3, b: true, shade: 'F2F2F2', al: 'l' }]); cs.forEach(x => rowsC.push([x.kode, x.teks, (x.cpl || []).map(id => kodeCpl(S, id)).join(', ')])); });
  L.tabel('CPMK per mata kuliah', { w: [1000, W - 2300, 1300], sz: 18, rows: [['Kode', 'Rumusan CPMK', 'CPL']].concat(rowsC) });

  L.h2('6.3 Penelusuran Keterkaitan Terpadu');
  L.para('Kurikulum disusun secara runtun dan setiap komponen dapat ditelusuri ke komponen sebelumnya, yaitu profil lulusan, CPL, body of knowledge (BoK), bahan kajian (BK), mata kuliah, CPMK, dan Sub-CPMK. Jumlah komponen pada tiap tahap ditunjukkan pada gambar berikut, kemudian keterkaitannya dirinci pada dua tabel.', { first: 567 });
  L.gambar('Rantai keterkaitan komponen kurikulum', gbr.rantai, 1000, 190);
  const plDariCpl = (ids) => [...new Set((ids || []).flatMap(id => ((cpl.find(c => c.id === id) || {}).pl || []).map(x => kodePl(S, x))))].filter(Boolean).sort().join(', ');
  L.tabel('Penelusuran dari profil lulusan sampai mata kuliah', { w: [450, 850, 1900, 850, 1350, 1000, 1537], sz: 16, rows: [['Smt', 'Kode', 'Mata kuliah', 'Profil lulusan', 'CPL', 'BoK', 'Bahan kajian']].concat(mkUrut.map(m => [{ t: String(m.smt), al: 'c' }, m.kode, m.nama, plDariCpl(m.cpl) || '-', (m.cpl || []).map(id => kodeCpl(S, id).replace(/^CPL/i, 'CPL')).filter(Boolean).join(', ') || '-', [...new Set((m.bk || []).map(id => ((bk.find(b => b.id === id) || {}).bok)).map(id => (bok.find(x => x.id === id) || {}).kode).filter(Boolean))].join(', ') || '-', (m.bk || []).map(id => kodeBk(S, id)).filter(Boolean).join(', ') || '-'])) });
  const rowsTl = []; mkUrut.forEach(m => { const cs = cpmk.filter(x => x.mk === m.id); if (!cs.length) return; rowsTl.push([{ t: `${m.kode} · ${m.nama} (semester ${m.smt})`, span: 4, b: true, shade: 'F2F2F2', al: 'l' }]); cs.forEach(c => rowsTl.push([m.kode, c.kode, (c.cpl || []).map(id => kodeCpl(S, id)).join(', ') || '-', sub.filter(x => x.cpmk === c.id).map(x => x.kode).join(', ') || '-'])); });
  L.tabel('Penelusuran dari mata kuliah sampai Sub-CPMK', { w: [900, 1300, 1700, W - 3900], sz: 16, rows: [['Mata kuliah', 'CPMK', 'CPL', 'Sub-CPMK']].concat(rowsTl) });

  /* ===== BAB VII ===== */
  L.h1('BAB VII PELAKSANAAN PEMBELAJARAN DAN PENILAIAN');
  L.h2('7.1 Rencana Pembelajaran Semester');
  const rp = mk.map(m => rpsOf(S, m.id)).filter(Boolean), st = (s) => rp.filter(r => r.status === s).length;
  L.para(`Dari ${mk.length} mata kuliah, ${rp.length} memiliki RPS dengan status: ${st('disahkan')} disahkan, ${st('diajukan')} diajukan, dan ${rp.length - st('disahkan') - st('diajukan')} masih berupa draf. RPS memuat deskripsi mata kuliah, CPL, CPMK, Sub-CPMK, rencana 16 pertemuan, metode, penilaian, dan pustaka.`, { first: 567 });
  const stLabel = { disahkan: 'Disahkan', diajukan: 'Diajukan', draf: 'Draf' };
  L.para('Seluruh RPS yang telah dibuat dosen, baik yang sudah diajukan maupun yang masih draf, dimuat pada Lampiran C. Status tiap mata kuliah disajikan pada tabel berikut.', { first: 567 });
  L.tabel('Status RPS per mata kuliah', { w: [1000, 3400, 600, 1300, W - 6300], sz: 18, rows: [['Kode', 'Mata kuliah', 'Smt', 'Status RPS', 'Disusun oleh']].concat(mkUrut.map(m => { const r = rpsOf(S, m.id); return [m.kode, m.nama, { t: String(m.smt), al: 'c' }, { t: r ? (stLabel[r.status] || 'Draf') : 'Belum ada', al: 'c' }, r && r.oleh ? String(r.oleh) : '-']; })) });
  L.h2('7.2 Penugasan Dosen Pengampu');
  const namaD = (id) => (S.dosen.find(x => x.id === id) || {}).nama || '-';
  const rowsT = mkUrut.map(m => { const ts = tugas.filter(t => t.mk === m.id); return [m.kode, m.nama, { t: String(m.smt), al: 'c' }, ts.length ? ts.map(t => namaD(t.dosen) + (t.koordinator ? ' (koordinator)' : '')).join('¶') : '(belum ditugaskan)']; });
  L.para(`${tugas.length ? new Set(tugas.map(t => t.mk)).size : 0} dari ${mk.length} mata kuliah telah memiliki dosen pengampu.`, { first: 567 });
  L.tabel('Dosen pengampu per mata kuliah', { w: [1000, 3300, 700, W - 5000], sz: 18, rows: [['Kode', 'Mata kuliah', 'Smt', 'Dosen pengampu']].concat(rowsTl) });
  L.h2('7.3 Sistem Penilaian');
  L.para('Penilaian mengikuti Pedoman Peraturan Akademik Politeknik Energi dan Mineral Akamigas Tahun 2023/2024. Evaluasi hasil belajar memuat paling sedikit empat komponen penilaian. Mahasiswa wajib hadir paling sedikit 85 persen dari tatap muka yang terealisasi untuk mengikuti ujian akhir semester. Nilai akhir dikonversi ke huruf mutu menurut skala berikut.', { first: 567 });
  L.tabel('Skala penilaian', { w: [2000, 1700, 1700, W - 5400], rows: [['Nilai angka', 'Huruf mutu', 'Bobot', 'Kategori'], ['85–100', 'A', '4,0', 'Sangat baik'], ['78–84', 'AB', '3,5', 'Sangat baik'], ['71–77', 'B', '3,0', 'Baik'], ['65–70', 'BC', '2,5', 'Baik'], ['56–64', 'C', '2,0', 'Cukup'], ['45–55', 'D', '1,0', 'Kurang'], ['0–44', 'E', '0,0', 'Sangat kurang']].map((r, i) => i ? r.map((c, j) => ({ t: c, al: j === 3 ? 'l' : 'c' })) : r) });
  L.h2('7.4 Pengukuran Capaian CPL');
  L.para('Capaian CPL mahasiswa dihitung dari nilai komponen penilaian yang dipetakan ke Sub-CPMK, CPMK, lalu CPL. Bobot CPL dalam program studi dihitung dari SKS mata kuliah dikalikan indeks level (I = 1, R = 2, M = 3). Bobot Sub-CPMK ditentukan dari skor level Bloom dan jumlah minggu efektif, dengan pembulatan metode sisa terbesar sehingga jumlahnya 100 persen. Mahasiswa dinyatakan mencapai suatu CPL bila nilainya mencapai ambang kompeten yang ditetapkan program studi (usulan awal 65, setara batas bawah huruf mutu BC).', { first: 567 });

  L.h2('7.5 Program Merdeka Belajar Kampus Merdeka');
  const pola = /magang|konversi|capstone|tugas akhir|pkl|praktik kerja/i, mbkm = mkUrut.filter(m => pola.test(m.nama));
  L.para(`Program Merdeka Belajar Kampus Merdeka (MBKM) memberi mahasiswa kesempatan belajar di luar kelas, terutama melalui magang di industri. Pada kurikulum ini magang inti bernilai ${P.magangInti || 10} SKS dan mata kuliah konversi usulan program studi bernilai ${P.magangKonversi || 10} SKS. Capaian magang dinilai dengan CPL yang sama dengan pembelajaran di kampus, sehingga hasilnya dapat diakui sebagai bagian dari beban belajar program studi.`, { first: 567 });
  if (mbkm.length) L.tabel('Mata kuliah magang, konversi, capstone, dan tugas akhir', { w: [500, 1100, 3737, 1500, 1100], sz: 18, rows: [['Smt', 'Kode', 'Mata kuliah', 'Kelompok', 'SKS']].concat(mbkm.map(m => [{ t: String(m.smt), al: 'c' }, m.kode, m.nama, labelKel(m.kel), { t: String(sksOf(m)), al: 'c' }])) });
  else L.para('Mata kuliah magang dan konversi belum ditetapkan pada kurikulum ini.', { first: 567, sz: 22 });
  L.h2('7.6 Manajemen Pelaksanaan Kurikulum');
  L.para(`Pembelajaran dilaksanakan berpusat pada mahasiswa. Dosen merancang kegiatan belajar pada RPS agar mahasiswa aktif melalui diskusi, studi kasus, praktikum, dan proyek, dengan penilaian yang terkait langsung dengan Sub-CPMK. Satu SKS teori setara ${(P.menitTeori || 60)} menit per minggu, sedangkan satu SKS praktik mengikuti kelompok mata kuliah sebagaimana ditetapkan program studi.`, { first: 567 });
  const cap = mkUrut.filter(m => /capstone/i.test(m.nama));
  L.para(cap.length ? `Proyek rekayasa penciri bidang program studi dilaksanakan melalui mata kuliah capstone design sebanyak ${cap.reduce((a, m) => a + sksOf(m), 0)} SKS (${cap.map(m => `${m.kode} semester ${m.smt}`).join('; ')}). Mahasiswa menyelesaikan satu masalah rekayasa secara berkelanjutan, dan penilaian dilakukan secara individual terhadap indikator capaian.` : 'Mata kuliah capstone design belum ditetapkan pada kurikulum ini.', { first: 567 });
  L.para('Pelaksanaan kurikulum dipantau oleh program studi dan unit penjaminan mutu melalui kelengkapan RPS, capaian CPL, dan tindak lanjut hasil evaluasi, sebagaimana diuraikan pada Bab VIII.', { first: 567 });

  /* ===== BAB VIII ===== */
  L.h1('BAB VIII EVALUASI DAN TINDAK LANJUT');
  L.h2('8.1 Hasil Pemeriksaan Kesesuaian');
  L.para(`Pemeriksaan otomatis terhadap ketentuan pedoman, Permendiktisaintek Nomor 39 Tahun 2025, kriteria LAM Teknik, kriteria IABEE, dan keterlacakan OBE menghasilkan ${ck.filter(c => c.k === 'ok').length} butir sesuai dari ${ck.length} butir yang diperiksa. Sebanyak ${bukanOk.length} butir memerlukan tindak lanjut.`, { first: 567 });
  if (bukanOk.length) L.tabel('Butir pemeriksaan yang belum sesuai', { w: [2400, 1900, 1900, W - 6200], sz: 18, rows: [['Butir', 'Hasil', 'Ketentuan', 'Acuan']].concat(bukanOk.map(c => [c.label, String(c.val), String(c.target), String(c.acuan || '-')])) });
  L.h2('8.2 Rencana Tindak Lanjut');
  if (bukanOk.length) L.daftar(bukanOk.map(c => `${c.label}: hasil ${c.val}, ketentuan ${c.target}. Program studi menyesuaikan hingga memenuhi ketentuan tersebut.`), { angka: true });
  else L.para('Seluruh butir pemeriksaan telah sesuai. Program studi melanjutkan pemantauan rutin.', { first: 567 });
  L.h2('8.3 Mekanisme Evaluasi Berkala');
  L.para('Kurikulum dievaluasi setiap akhir semester berdasarkan capaian CPL, hasil analisis nilai per mata kuliah, masukan dosen, dan umpan balik pemangku kepentingan. Hasil evaluasi menjadi dasar revisi RPS pada semester berikutnya dan, bila diperlukan, revisi struktur kurikulum melalui tinjauan program studi, penjaminan mutu, dan Wakil Direktur I.', { first: 567 });

  /* ===== BAB IX ===== */
  L.h1('BAB IX PENUTUP');
  L.h2('9.1 Kesimpulan');
  L.para(`Kurikulum program studi ${namaProdi} telah disusun secara runtun dari visi, ${pl.length} profil lulusan, dan ${cpl.length} CPL menjadi ${bk.length} bahan kajian, ${mk.length} mata kuliah (${R.total} SKS), ${cpmk.length} CPMK, dan ${sub.length} Sub-CPMK. Pemeriksaan kesesuaian menunjukkan ${ck.filter(c => c.k === 'ok').length} dari ${ck.length} butir sudah sesuai.`, { first: 567 });
  L.h2('9.2 Saran');
  L.daftar(['Program studi menuntaskan butir yang belum sesuai pada Bab VIII sebelum penetapan kurikulum.', 'Dosen pengampu melengkapi RPS, SAP, dan ACP sesuai Sub-CPMK yang telah ditetapkan.', 'Program studi mengevaluasi capaian CPL setiap semester dan melaporkannya kepada penjaminan mutu.', 'Angka batas yang masih berstatus usulan, seperti ambang kompeten CPL, ditetapkan melalui keputusan pimpinan.'], { angka: true });

  /* ===== DAFTAR PUSTAKA ===== */
  const idp = L.judul.length + 1; L.judul.push({ l: 1, t: 'DAFTAR PUSTAKA', id: 900 }); L.mentah(`<w:p><w:pPr><w:pStyle w:val="Heading1"/><w:pageBreakBefore/></w:pPr><w:bookmarkStart w:id="900" w:name="_Toc900"/>${run('DAFTAR PUSTAKA')}<w:bookmarkEnd w:id="900"/></w:p>`);
  ACUAN.concat(['Pedoman Peraturan Akademik Politeknik Energi dan Mineral Akamigas Tahun 2023/2024.']).slice().sort().forEach(a => L.mentah(p(a, { style: 'Isi', ind: 567, hang: 567, al: 'j', sa: 100 })));

  /* ===== LAMPIRAN ===== */
  L.judul.push({ l: 1, t: 'LAMPIRAN A DAFTAR SUB-CPMK', id: 901 });
  L.mentah(`<w:p><w:pPr><w:pStyle w:val="Heading1"/><w:pageBreakBefore/></w:pPr><w:bookmarkStart w:id="901" w:name="_Toc901"/>${run('LAMPIRAN A DAFTAR SUB-CPMK')}<w:bookmarkEnd w:id="901"/></w:p>`);
  const rowsS = []; mkUrut.forEach(m => { const ss = sub.filter(x => x.mk === m.id); if (!ss.length) return; rowsS.push([{ t: `${m.kode} · ${m.nama}`, span: 3, b: true, shade: 'F2F2F2', al: 'l' }]); ss.forEach(x => rowsS.push([x.kode, x.teks, { t: x.bobot != null ? fmt(+x.bobot, 1) : '-', al: 'c' }])); });
  L.tabel('Sub-CPMK per mata kuliah', { w: [1750, W - 3000, 1250], sz: 18, rows: [['Kode', 'Rumusan Sub-CPMK', 'Bobot (%)']].concat(rowsS) });
  L.judul.push({ l: 1, t: 'LAMPIRAN B DAFTAR MATA KULIAH, PRASYARAT, DAN BAHAN KAJIAN', id: 902 });
  L.mentah(`<w:p><w:pPr><w:pStyle w:val="Heading1"/><w:pageBreakBefore/></w:pPr><w:bookmarkStart w:id="902" w:name="_Toc902"/>${run('LAMPIRAN B DAFTAR MATA KULIAH, PRASYARAT, DAN BAHAN KAJIAN')}<w:bookmarkEnd w:id="902"/></w:p>`);
  const kdMk = (id) => (S.mk.find(x => x.id === id) || {}).kode || '';
  L.tabel('Mata kuliah, prasyarat, dan bahan kajian pendukung', { w: [1000, 3100, 700, 1300, W - 6100], sz: 18, rows: [['Kode', 'Mata kuliah', 'Smt', 'Prasyarat', 'Bahan kajian']].concat(mkUrut.map(m => [m.kode, m.nama, { t: String(m.smt), al: 'c' }, (m.prasyarat || []).map(kdMk).join(', ') || '-', (m.bk || []).map(id => kodeBk(S, id)).join(', ') || '-'])) });
  L.judul.push({ l: 1, t: 'LAMPIRAN C RENCANA PEMBELAJARAN SEMESTER (RPS)', id: 903 });
  L.mentah(`<w:p><w:pPr><w:pStyle w:val="Heading1"/><w:pageBreakBefore/></w:pPr><w:bookmarkStart w:id="903" w:name="_Toc903"/>${run('LAMPIRAN C RENCANA PEMBELAJARAN SEMESTER (RPS)')}<w:bookmarkEnd w:id="903"/></w:p>`);
  const adaRps = mkUrut.filter(m => rpsOf(S, m.id));
  L.para(`Lampiran ini memuat ${adaRps.length} RPS yang telah dibuat dosen dari ${mk.length} mata kuliah, termasuk yang belum diajukan. Status tiap RPS dicantumkan pada identitasnya.`, { first: 567 });
  const kdSub = (id) => (S.sub.find(x => x.id === id) || {}).kode || '';
  adaRps.forEach((m, i) => {
    const r = rpsOf(S, m.id), ts = tugas.filter(t => t.mk === m.id);
    L.h2(`C.${i + 1} ${m.kode} ${m.nama}`);
    L.mentah(tabelXml({ w: [2300, W - 2300], head: 0, sz: 20, rows: [
      [{ t: 'Mata kuliah', b: true, shade: 'F2F2F2' }, `${m.kode} · ${m.nama}`], [{ t: 'Semester dan SKS', b: true, shade: 'F2F2F2' }, `Semester ${m.smt}; ${m.T || 0} SKS teori, ${m.P || 0} SKS praktik (${sksOf(m)} SKS)`],
      [{ t: 'CPL yang didukung', b: true, shade: 'F2F2F2' }, (m.cpl || []).map(id => kodeCpl(S, id)).join(', ') || '-'], [{ t: 'Dosen pengampu', b: true, shade: 'F2F2F2' }, ts.length ? ts.map(t => (S.dosen.find(x => x.id === t.dosen) || {}).nama || '-').join('; ') : '(belum ditugaskan)'],
      [{ t: 'Status RPS', b: true, shade: 'F2F2F2' }, `${stLabel[r.status] || 'Draf'}${r.oleh ? ' · disusun oleh ' + r.oleh : ''}${r.tgl ? ' · ' + String(r.tgl).slice(0, 10) : ''}`]] }));
    L.para(`**Deskripsi mata kuliah.** ${r.deskripsi || '(belum diisi)'}`, { sz: 22, line: 276 });
    L.para(`**Pustaka.** ${r.pustaka || '(belum diisi)'}`, { sz: 22, line: 276 });
    const pt = r.pertemuan || [];
    if (pt.length) L.mentah(tabelXml({ w: [500, 1500, 2937, 1500, 900, 600], sz: 16, rows: [['Pert.', 'Sub-CPMK', 'Materi', 'Metode', 'Asesmen', 'Bobot (%)']].concat(pt.map(x => [{ t: String(x.m), al: 'c' }, (x.sub || []).map(kdSub).join(', ') || '-', x.materi || '-', x.metode || '-', x.asesmen || '-', { t: x.bobot != null ? fmt(+x.bobot, 1) : '-', al: 'c' }])) }));
    else L.para('Rencana pertemuan belum diisi.', { sz: 22 });
  });
  void idp; void g; void jpOf;
}

/* ---------- bagian depan ---------- */
function bagianDepan(S, d, kur, L, logo) {
  const { pr } = d, thn = new Date().getFullYear(), jenjang = pr.jenjang === 'D3' ? 'D3' : 'D4';
  const sampul = [];
  sampul.push(p('LAPORAN PENYUSUNAN KURIKULUM', { al: 'c', b: true, sz: 32, sb: 240, sa: 120 }), p(`PROGRAM STUDI ${pr.nama.toUpperCase()}`, { al: 'c', b: true, sz: 30, sa: 120 }), p(jenjangNama(jenjang).toUpperCase(), { al: 'c', b: true, sz: 26, sa: 120 }), p(kur, { al: 'c', sz: 24, sa: 0 }));
  if (logo) sampul.push(`<w:p><w:pPr><w:spacing w:before="1500" w:after="1500"/><w:jc w:val="center"/></w:pPr>${gambarXml('rIdLogo', 1512000, Math.round(1512000 * 220 / 182), 90)}</w:p>`);
  sampul.push(p('POLITEKNIK ENERGI DAN MINERAL AKAMIGAS', { al: 'c', b: true, sz: 28, sa: 40 }), p('BADAN PENGEMBANGAN SUMBER DAYA MANUSIA ENERGI DAN SUMBER DAYA MINERAL', { al: 'c', b: true, sz: 22, sa: 40 }), p('KEMENTERIAN ENERGI DAN SUMBER DAYA MINERAL', { al: 'c', b: true, sz: 22, sa: 40 }), p(`Cepu · ${thn}`, { al: 'c', sz: 24, sb: 120 }));
  const sect = (xml, fmtHal, footer, last) => `<w:p><w:pPr><w:sectPr>${footer ? '<w:footerReference w:type="default" r:id="rIdFoot"/>' : ''}<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1701" w:right="1701" w:bottom="1701" w:left="2268" w:header="709" w:footer="709" w:gutter="0"/>${fmtHal}</w:sectPr></w:pPr></w:p>`;
  const depan = [];
  /* lembar pengesahan */
  depan.push(p('LEMBAR PENGESAHAN', { style: 'JudulDepan' }), p(`Laporan Penyusunan Kurikulum Program Studi ${pr.nama} (${jenjangNama(jenjang)}) ${kur} telah diperiksa dan disahkan sebagai dokumen resmi Politeknik Energi dan Mineral Akamigas.`, { style: 'Isi', first: 567, sa: 360 }), p(`Cepu, ${tglId()}`, { al: 'r', sa: 240 }));
  depan.push(tabelXml({ w: [Math.floor(W / 2), W - Math.floor(W / 2)], head: 0, sz: 22, rows: [[{ t: 'Disusun oleh,\nKetua Program Studi\n\n\n\n\n(______________________)\nNIP.', al: 'c' }, { t: 'Mengetahui,\nWakil Direktur I\n\n\n\n\n(______________________)\nNIP.', al: 'c' }], [{ t: 'Menyetujui,\nDirektur\n\n\n\n\n(______________________)\nNIP.', al: 'c', span: 2 }]] }).replace(/<w:tblBorders>.*?<\/w:tblBorders>/, ''));
  /* kata pengantar */
  depan.push(p('KATA PENGANTAR', { style: 'JudulDepan', pb: true }));
  depan.push(p('Puji syukur ke hadirat Tuhan Yang Maha Esa atas terselesaikannya Laporan Penyusunan Kurikulum Program Studi ' + pr.nama + '. Laporan ini merangkum hasil penyusunan kurikulum berbasis capaian pembelajaran, mulai dari visi, profil lulusan, dan capaian pembelajaran lulusan hingga struktur mata kuliah, rencana pembelajaran, penilaian, dan hasil pemeriksaan kesesuaiannya.', { style: 'Isi', first: 567 }));
  depan.push(p('Laporan disusun sebagai dokumen resmi yang dapat dipakai oleh pimpinan, penjaminan mutu, dosen, dan tim akreditasi. Isi laporan bersumber dari data kurikulum yang telah dimasukkan program studi dan dapat berubah seiring tinjauan lanjutan. Program studi dan unit terkait diharapkan memeriksa isi laporan dan menyampaikan masukan perbaikan.', { style: 'Isi', first: 567 }));
  depan.push(p('Kami mengucapkan terima kasih kepada tim penyusun kurikulum program studi, dosen, penjaminan mutu, dan bagian akademik atas kontribusinya.', { style: 'Isi', first: 567, sa: 360 }), p(`Cepu, ${tglId()}`, { al: 'r' }), p('Tim Penyusun', { al: 'r' }));
  /* daftar isi, tabel, gambar */
  const baris = (item, awalan) => `<w:p><w:pPr><w:pStyle w:val="${item.l ? 'TOC' + item.l : 'DaftarGambar'}"/></w:pPr><w:hyperlink w:anchor="_Toc${item.id}" w:history="1">${run((awalan || '') + item.t)}<w:r><w:tab/></w:r>${fldKompleks(`PAGEREF _Toc${item.id} \\h`, '')}</w:hyperlink></w:p>`;
  const isiField = (instr, items, awalan) => {
    if (!items.length) return p('(tidak ada)', { style: 'Isi' });
    const out = items.map((it, i) => baris(it, awalan ? awalan(it) : ''));
    const awal = `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> ${instr} </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>`;
    out[0] = out[0].replace(/(<w:pPr>.*?<\/w:pPr>)/, `$1${awal}`);
    out[out.length - 1] = out[out.length - 1].replace(/<\/w:p>$/, '<w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>');
    return out.join('');
  };
  const rangkai = () => {
    const h = [];
    h.push(p('DAFTAR ISI', { style: 'JudulDepan', pb: true }), isiField('TOC \\o "1-3" \\h \\z \\u', L.judul));
    h.push(p('DAFTAR TABEL', { style: 'JudulDepan', pb: true }), isiField('TOC \\h \\z \\c "Tabel"', L.tabelDaftar, (t) => `Tabel ${t.n}. `));
    h.push(p('DAFTAR GAMBAR', { style: 'JudulDepan', pb: true }), isiField('TOC \\h \\z \\c "Gambar"', L.gambarDaftar, (t) => `Gambar ${t.n}. `));
    return h.join('');
  };
  return { sampul: sampul.join('') + sect('', '', false), depan: depan.join(''), rangkai, akhirDepan: sect('', '<w:pgNumType w:fmt="lowerRoman" w:start="1"/>', true) };
}

/* ---------- rakitan paket ---------- */
const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
const gaya = (id, nama, ppr, rp, ekstra = '') => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${nama}"/><w:basedOn w:val="Normal"/>${ekstra}<w:qFormat/><w:pPr>${ppr}</w:pPr><w:rPr>${rp}</w:rPr></w:style>`;
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>`
  + gaya('Heading1', 'heading 1', '<w:keepNext/><w:spacing w:before="0" w:after="240"/><w:jc w:val="center"/><w:outlineLvl w:val="0"/>', '<w:b/><w:bCs/><w:sz w:val="28"/><w:szCs w:val="28"/>', '<w:next w:val="Isi"/>')
  + gaya('Heading2', 'heading 2', '<w:keepNext/><w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="1"/>', '<w:b/><w:bCs/><w:sz w:val="24"/><w:szCs w:val="24"/>', '<w:next w:val="Isi"/>')
  + gaya('Heading3', 'heading 3', '<w:keepNext/><w:spacing w:before="160" w:after="80"/><w:outlineLvl w:val="2"/>', '<w:b/><w:bCs/><w:i/><w:sz w:val="24"/><w:szCs w:val="24"/>', '<w:next w:val="Isi"/>')
  + gaya('Isi', 'Isi', '<w:spacing w:after="120" w:line="360" w:lineRule="auto"/><w:jc w:val="both"/>', '')
  + gaya('IsiTabel', 'Isi Tabel', '<w:spacing w:before="20" w:after="20"/>', '<w:sz w:val="20"/><w:szCs w:val="20"/>')
  + gaya('Keterangan', 'caption', '<w:keepNext/><w:spacing w:before="120" w:after="80"/>', '<w:b/><w:bCs/><w:sz w:val="22"/><w:szCs w:val="22"/>', '<w:next w:val="Isi"/>')
  + gaya('JudulDepan', 'Judul Bagian Depan', '<w:keepNext/><w:spacing w:before="0" w:after="240"/><w:jc w:val="center"/>', '<w:b/><w:bCs/><w:sz w:val="28"/><w:szCs w:val="28"/>')
  + gaya('TOC1', 'toc 1', '<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="7937"/></w:tabs><w:spacing w:before="80" w:after="40"/>', '<w:b/><w:bCs/>')
  + gaya('TOC2', 'toc 2', '<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="7937"/></w:tabs><w:spacing w:after="20"/><w:ind w:left="284"/>', '')
  + gaya('TOC3', 'toc 3', '<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="7937"/></w:tabs><w:spacing w:after="20"/><w:ind w:left="567"/>', '')
  + gaya('DaftarGambar', 'table of figures', '<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="7937"/></w:tabs><w:spacing w:after="40"/>', '')
  + '</w:styles>';

/**
 * Susun laporan. Hasil: Blob .docx.
 * @param S data aplikasi, @param pid id prodi, @param opsi { kurikulum: teks }.
 */
export async function laporanKurikulumDocx(S, pid, opsi = {}) {
  const d = kumpul(S, pid), kur = opsi.kurikulum || 'Kurikulum';
  const logo = await muatBerkas('assets/img/logo-rps.png');
  const nSmt = d.P.jumlahSemester || 8;
  const gbr = {
    alur: await kanvasPng(960, 300, gambarAlur),
    sksSmt: await kanvasPng(960, 520, gambarBatang('SKS per semester', Array.from({ length: nSmt }, (_, i) => 'Smt ' + (i + 1)), Array.from({ length: nSmt }, (_, i) => (d.R.smt[i + 1] || {}).sks || 0), 'SKS')),
    peta: await Promise.all([[1, Math.min(4, nSmt)], [5, nSmt]].filter(([a, z]) => a <= z).map(async ([a, z]) => { const u = ukuranPeta(d.R, a, z), kode = {}; d.mk.forEach(m => { kode[m.id] = m.kode; }); return { a, z, w: u.w, h: u.h, png: await kanvasPng(u.w, u.h, gambarPeta(d.R, a, z, kode)) }; })),
    rantai: await kanvasPng(1000, 190, gambarRantai([{ t: 'Profil lulusan', n: d.pl.length }, { t: 'CPL', n: d.cpl.length }, { t: 'Body of knowledge', n: d.bok.length }, { t: 'Bahan kajian', n: d.bk.length }, { t: 'Mata kuliah', n: d.mk.length }, { t: 'CPMK', n: d.cpmk.length }, { t: 'Sub-CPMK', n: d.sub.length }])),
    kelompok: await kanvasPng(960, 520, gambarBatang('SKS per kelompok mata kuliah', Object.keys(d.R.g).map(k => labelKel(k)), Object.keys(d.R.g).map(k => d.R.g[k]), 'SKS')),
  };
  const L = buatPenyusun();
  isiBab(S, d, L, kur, gbr);
  const dep = bagianDepan(S, d, kur, L, logo);
  const badan = `${dep.sampul}${dep.depan}${dep.rangkai()}${dep.akhirDepan}${L.xml.join('')}`;
  const sectAkhir = '<w:sectPr><w:footerReference w:type="default" r:id="rIdFoot"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1701" w:right="1701" w:bottom="1701" w:left="2268" w:header="709" w:footer="709" w:gutter="0"/><w:pgNumType w:fmt="decimal" w:start="1"/></w:sectPr>';
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${badan}${sectAkhir}</w:body></w:document>`;
  const foot = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${NS}><w:p><w:pPr><w:jc w:val="center"/></w:pPr>${fldKompleks('PAGE', '1', { sz: 20 })}</w:p></w:ftr>`;
  const settings = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:updateFields w:val="true"/></w:settings>`;
  const rels = [`<Relationship Id="rIdSt" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`, `<Relationship Id="rIdSet" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>`, `<Relationship Id="rIdFoot" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>`];
  if (logo) rels.push('<Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.png"/>');
  Object.keys(L.media).forEach((k, i) => rels.push(`<Relationship Id="rIdG${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${k}.png"/>`));
  const files = [
    { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>' },
    { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>' },
    { name: 'docProps/core.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xe('Laporan Penyusunan Kurikulum ' + d.pr.nama)}</dc:title><dc:creator>PEM Akamigas</dc:creator></cp:coreProperties>` },
    { name: 'word/document.xml', data: doc }, { name: 'word/styles.xml', data: STYLES }, { name: 'word/settings.xml', data: settings }, { name: 'word/footer1.xml', data: foot },
    { name: 'word/_rels/document.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>` },
  ];
  if (logo) files.push({ name: 'word/media/logo.png', data: logo });
  Object.entries(L.media).forEach(([k, png]) => files.push({ name: `word/media/${k}.png`, data: png }));
  return zip(files);
}
export { kumpul as kumpulLaporanKurikulum };
