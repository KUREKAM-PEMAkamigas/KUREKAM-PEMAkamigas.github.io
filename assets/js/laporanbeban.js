/* KUREKAM · Laporan beban dan penugasan dosen (Word dan Excel), per prodi atau semua prodi.
   Dipakai sebagai dasar surat tugas dan SK Direktur penugasan mengajar. Hanya membaca data. */
import { beban, fmt, sksWarna, mkTanpaPengampu, taAktif, prodiAktif } from './rules.js';
import { buatDocx, muatBerkas } from './docxlib.js';

const luar = (d) => /praktisi|luar biasa/i.test(d.status || '');
const idDosen = (d) => d.nidn || d.nip || '';
const tglId = () => new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
const f1 = (x) => fmt(x, 1);
const jml = (items) => items.reduce((a, i) => ({ sT: a.sT + (+i.m.T || 0) * i.pT * i.kls, sP: a.sP + (+i.m.P || 0) * i.pP * i.kls, jT: a.jT + i.riilT, jP: a.jP + i.riilP, jt: a.jt + i.riil }), { sT: 0, sP: 0, jT: 0, jP: 0, jt: 0 });
const urutMk = (a, b) => a.m.prodi.localeCompare(b.m.prodi) || a.m.smt - b.m.smt || String(a.m.kode).localeCompare(String(b.m.kode));

/** Data laporan. pid kosong = semua prodi. */
export function kumpulBeban(S, par, pid = '') {
  const { rows, P } = beban(S, par);
  const prodi = prodiAktif(S).filter(p => !pid || p.id === pid);
  const per = prodi.map(p => {
    const dosen = rows.map(r => ({ r, items: r.items.filter(i => i.m.prodi === p.id).sort(urutMk) })).filter(x => x.items.length)
      .sort((a, b) => String(a.r.d.nama).localeCompare(String(b.r.d.nama), 'id'));
    const g = { internal: 0, lintas: 0, luar: 0 }, jp = { internal: 0, lintas: 0, luar: 0 }, sk = { internal: 0, lintas: 0, luar: 0 };
    dosen.forEach(x => { const k = luar(x.r.d) ? 'luar' : x.r.d.homebase === p.id ? 'internal' : 'lintas', t = jml(x.items); g[k]++; jp[k] += t.jt; sk[k] += t.sT + t.sP; });
    const mk = (S.mk || []).filter(m => m.prodi === p.id && m.smt <= 6 && (m.smt % 2 === 1) === (par === 'ganjil'));
    const kosong = mkTanpaPengampu(S, par).filter(m => m.prodi === p.id).sort((a, b) => a.smt - b.smt || String(a.kode).localeCompare(String(b.kode)));
    return { p, dosen, g, jp, sk, kosong, nmk: mk.length, tot: jml([].concat(...dosen.map(x => x.items))) };
  });
  const rekap = rows.filter(r => r.items.length && (!pid || r.prodi.has(pid))).sort((a, b) => String(a.d.nama).localeCompare(String(b.d.nama), 'id'));
  return { rows, P, per, rekap, par, pid, ta: taAktif(S), judulCakupan: pid ? 'Program Studi ' + ((prodi[0] || {}).nama || pid) : 'Seluruh Program Studi' };
}
const penanda = (r) => `${sksWarna(r.nominal).t}; JP ${r.k === 'bad' ? 'di atas' : r.k === 'near' ? 'di bawah' : 'dalam'} batas kategori ${r.kat} (${r.min} sampai ${r.max})`;
const kelompokDosen = (r, pid) => luar(r.d) ? 'Praktisi atau luar' : r.d.homebase === pid ? 'Internal homebase' : 'Dosen lintas prodi';

export async function laporanBebanDocx(S, par, pid = '') {
  const D = kumpulBeban(S, par, pid), B = [], logo = await muatBerkas('assets/img/logo-rps.png');
  const sem = par === 'ganjil' ? 'Ganjil' : 'Genap';
  if (logo) B.push({ k: 'img', img: { w: 200, h: 200 }, al: 'c' });
  B.push({ k: 'h', t: 'LAPORAN BEBAN DAN PENUGASAN MENGAJAR DOSEN', al: 'c', sz: 28 });
  B.push({ k: 'p', t: `${D.judulCakupan}\nSemester ${sem} Tahun Akademik ${D.ta}\nPoliteknik Energi dan Mineral Akamigas`, al: 'c', sz: 24, b: true });
  B.push({ k: 'p', t: `Disusun ${tglId()} sebagai bahan dasar penerbitan surat tugas dan Surat Keputusan Direktur tentang penugasan mengajar. Angka berasal dari data penugasan dosen pada aplikasi dan dihitung dengan ketentuan: 1 SKS teori = ${D.P.menitTeori} menit; 1 SKS praktik = ${D.P.durasiPraktik.MKU} menit (MKU dan Basic Science) atau ${D.P.durasiPraktik.MKK} menit (Basic Engineering dan Kompetensi); 1 JP = ${(S.settings.jp && S.settings.jp.dur) || 60} menit. SKS dan JP dihitung per minggu, dikalikan jumlah kelas dan porsi dosen.`, al: 'j' });

  B.push({ k: 'h', t: '1. Ringkasan per program studi', lvl: 2 });
  const rows = [['Prodi', 'Dosen homebase prodi ini', 'Dosen homebase prodi lain', 'Praktisi atau luar', 'Total dosen', 'Total SKS', 'Total JP', 'MK belum berpengampu']];
  D.per.forEach(x => rows.push([x.p.id + ' - ' + x.p.nama, `${x.g.internal} dosen\n${f1(x.sk.internal)} SKS · ${f1(x.jp.internal)} JP`, `${x.g.lintas} dosen\n${f1(x.sk.lintas)} SKS · ${f1(x.jp.lintas)} JP`, `${x.g.luar} dosen\n${f1(x.sk.luar)} SKS · ${f1(x.jp.luar)} JP`, x.dosen.length, f1(x.tot.sT + x.tot.sP), f1(x.tot.jt), x.nmk ? `${x.kosong.length} dari ${x.nmk} MK` : '-']));
  B.push({ k: 'tbl', w: [3000, 2000, 2000, 2000, 1000, 1000, 1000, 1700], head: 1, sz: 17, rows });

  B.push({ k: 'h', t: '2. Penugasan mengajar per program studi (dasar surat tugas dan SK)', lvl: 2, pb: true });
  D.per.forEach((x, n) => {
    if (!x.dosen.length) return;
    B.push({ k: 'h', t: `2.${n + 1} ${x.p.id} - ${x.p.nama}`, lvl: 3 });
    const r = [['No', 'Nama dosen', 'NIDN / NIP', 'Kode', 'Mata kuliah', 'Smt', 'Kelas', 'SKS teori', 'SKS praktik', 'JP teori', 'JP praktik', 'JP total']];
    let no = 0;
    x.dosen.forEach(({ r: ds, items }) => {
      no++; const t = jml(items);
      items.forEach((i, k) => r.push([k ? '' : String(no), k ? '' : ds.d.nama + (ds.d.homebase && ds.d.homebase !== x.p.id ? `\n(homebase ${ds.d.homebase})` : ''), k ? '' : idDosen(ds.d), i.m.kode || '', i.m.nama, i.m.smt, fmt(i.kls), f1((+i.m.T || 0) * i.pT * i.kls), f1((+i.m.P || 0) * i.pP * i.kls), f1(i.riilT), f1(i.riilP), f1(i.riil)]));
      r.push([{ t: `Jumlah ${ds.d.nama} di prodi ${x.p.id}` + (ds.prodi.size > 1 ? ` (beban total semua prodi ${f1(ds.nominal)} SKS, ${f1(ds.riil)} JP)` : ''), span: 7, b: true, shade: 'F2F2F2' }, { t: f1(t.sT), b: true, shade: 'F2F2F2' }, { t: f1(t.sP), b: true, shade: 'F2F2F2' }, { t: f1(t.jT), b: true, shade: 'F2F2F2' }, { t: f1(t.jP), b: true, shade: 'F2F2F2' }, { t: f1(t.jt), b: true, shade: 'F2F2F2' }]);
    });
    r.push([{ t: `JUMLAH PRODI ${x.p.id}`, span: 7, b: true, shade: 'D9E2F3' }, { t: f1(x.tot.sT), b: true, shade: 'D9E2F3' }, { t: f1(x.tot.sP), b: true, shade: 'D9E2F3' }, { t: f1(x.tot.jT), b: true, shade: 'D9E2F3' }, { t: f1(x.tot.jP), b: true, shade: 'D9E2F3' }, { t: f1(x.tot.jt), b: true, shade: 'D9E2F3' }]);
    B.push({ k: 'tbl', w: [500, 2400, 1300, 900, 3300, 500, 600, 900, 900, 900, 900, 900], head: 1, sz: 16, rows: r });
  });

  B.push({ k: 'h', t: '3. Rekap beban tiap dosen (semua prodi)', lvl: 2, pb: true });
  const r3 = [['No', 'Nama dosen', 'NIDN / NIP', 'Homebase', 'Kelompok', 'Kategori', 'MK', 'SKS teori', 'SKS praktik', 'JP teori', 'JP praktik', 'JP total', 'Penanda (hanya penanda)']];
  D.rekap.forEach((r, i) => { const t = jml(r.items); r3.push([i + 1, r.d.nama, idDosen(r.d), r.d.homebase || '', kelompokDosen(r, pid || r.d.homebase), luar(r.d) ? '-' : r.kat, new Set(r.items.map(x => x.m.id)).size, f1(t.sT), f1(t.sP), f1(t.jT), f1(t.jP), f1(t.jt), luar(r.d) ? 'Tidak dinilai' : penanda(r)]); });
  B.push({ k: 'tbl', w: [450, 2300, 1200, 800, 1300, 700, 500, 800, 800, 800, 800, 800, 2600], head: 1, sz: 16, rows: r3 });
  B.push({ k: 'p', t: 'Keterangan penanda: SKS di atas 16 merah, 12 sampai 16 oranye, 9 sampai kurang dari 12 hijau, 6 sampai kurang dari 9 biru, di bawah 6 abu-abu. Penanda hanya informasi dan tidak mengunci penugasan. Kategori beban dosen: A tanpa tugas tambahan, B tugas tambahan ringan, C tugas tambahan menengah, D manajemen atau pimpinan.', sz: 16, i: true });

  B.push({ k: 'h', t: '4. Mata kuliah yang belum memiliki pengampu', lvl: 2 });
  const r4 = [['Prodi', 'Smt', 'Kode', 'Mata kuliah', 'SKS (T+P)']];
  D.per.forEach(x => x.kosong.forEach(m => r4.push([x.p.id, m.smt, m.kode || '', m.nama, `${m.T || 0}+${m.P || 0}`])));
  if (r4.length === 1) B.push({ k: 'p', t: 'Seluruh mata kuliah pada cakupan laporan ini telah memiliki pengampu.' });
  else B.push({ k: 'tbl', w: [900, 600, 1200, 8000, 1200], head: 1, sz: 17, rows: r4 });

  B.push({ k: 'h', t: '5. Pengesahan', lvl: 2 });
  B.push({ k: 'tbl', nb: true, w: [5400, 5400, 5400], sz: 20, rows: [['Mengetahui,\nDirektur', 'Diperiksa,\nKetua Program Studi', 'Disusun,\nWakil Direktur I'], ['\n\n\n\n(..............................)', '\n\n\n\n(..............................)', '\n\n\n\n(..............................)']] });
  return buatDocx({ blocks: B, logo, landscape: true, margin: 850, footer: `Beban dan Penugasan Dosen ${D.judulCakupan} · Semester ${sem} ${D.ta} · PEM Akamigas`, judul: 'Laporan Beban dan Penugasan Mengajar Dosen' });
}

export function laporanBebanXlsx(X, S, par, pid = '') {
  const D = kumpulBeban(S, par, pid), wb = X.utils.book_new();
  const lembar = (nama, aoa, lebar) => { const ws = X.utils.aoa_to_sheet(aoa); ws['!cols'] = lebar.map(w => ({ wch: w })); X.utils.book_append_sheet(wb, ws, nama); };
  const num = (x) => +(+x).toFixed(2);
  const a1 = [['Prodi', 'Smt', 'Kode MK', 'Mata kuliah', 'Kelompok MK', 'Kelas', 'Nama dosen', 'NIDN / NIP', 'Homebase dosen', 'Kelompok dosen', 'SKS teori', 'SKS praktik', 'JP teori', 'JP praktik', 'JP total']];
  D.per.forEach(x => x.dosen.forEach(({ r, items }) => items.forEach(i => a1.push([x.p.id, i.m.smt, i.m.kode || '', i.m.nama, i.m.kel || '', i.kls, r.d.nama, idDosen(r.d), r.d.homebase || '', kelompokDosen(r, x.p.id), num((+i.m.T || 0) * i.pT * i.kls), num((+i.m.P || 0) * i.pP * i.kls), num(i.riilT), num(i.riilP), num(i.riil)]))));
  lembar('Penugasan per MK', a1, [7, 5, 10, 40, 12, 6, 32, 20, 12, 20, 9, 11, 9, 10, 9]);
  const a2 = [['Nama dosen', 'NIDN / NIP', 'Homebase', 'Kelompok', 'Kategori beban', 'Prodi mengajar', 'Jumlah MK', 'SKS teori', 'SKS praktik', 'SKS total', 'JP teori', 'JP praktik', 'JP total', 'Batas JP kategori', 'Penanda']];
  D.rekap.forEach(r => { const t = jml(r.items); a2.push([r.d.nama, idDosen(r.d), r.d.homebase || '', kelompokDosen(r, pid || r.d.homebase), luar(r.d) ? '-' : r.kat, Array.from(r.prodi).join(', '), new Set(r.items.map(i => i.m.id)).size, num(t.sT), num(t.sP), num(t.sT + t.sP), num(t.jT), num(t.jP), num(t.jt), luar(r.d) ? '-' : `${r.min} sampai ${r.max}`, luar(r.d) ? 'Tidak dinilai' : penanda(r)]); });
  lembar('Rekap dosen', a2, [32, 20, 12, 20, 10, 16, 9, 9, 11, 10, 9, 10, 9, 14, 60]);
  const a3 = [['Prodi', 'Dosen homebase prodi ini', 'SKS', 'JP', 'Dosen homebase prodi lain', 'SKS', 'JP', 'Praktisi atau luar', 'SKS', 'JP', 'Total dosen', 'Total SKS', 'Total JP', 'MK belum berpengampu', 'Jumlah MK semester ini']];
  D.per.forEach(x => a3.push([x.p.id, x.g.internal, num(x.sk.internal), num(x.jp.internal), x.g.lintas, num(x.sk.lintas), num(x.jp.lintas), x.g.luar, num(x.sk.luar), num(x.jp.luar), x.dosen.length, num(x.tot.sT + x.tot.sP), num(x.tot.jt), x.kosong.length, x.nmk]));
  lembar('Ringkasan prodi', a3, [8, 12, 8, 8, 12, 8, 8, 12, 8, 8, 10, 10, 10, 14, 14]);
  const a4 = [['Prodi', 'Smt', 'Kode MK', 'Mata kuliah', 'SKS teori', 'SKS praktik']];
  D.per.forEach(x => x.kosong.forEach(m => a4.push([x.p.id, m.smt, m.kode || '', m.nama, +m.T || 0, +m.P || 0])));
  lembar('MK belum berpengampu', a4, [8, 5, 10, 50, 10, 11]);
  return wb;
}
