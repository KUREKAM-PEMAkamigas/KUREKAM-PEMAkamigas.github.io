/* KUREKAM · Pantauan RPS lintas prodi untuk pimpinan (Wakil Direktur I, SPM, Akademik, Pimpinan).
   Hanya membaca data: status dan kelengkapan RPS per mata kuliah, per prodi, dan per dosen, serta laporan Word dan Excel. */
import { prodiAktif, rpsLengkap, sapLengkap, dosenUtamaMk, taAktif, fmt, dosenKelasInt, dosenKelasReg, mkPunyaInt } from './rules.js';
import { kerjaMk, kinerjaDosen } from './kinerja.js';
import { kolomIndonesia, porsiInggris, porsiSapInggris, semuaIndonesia } from './bahasa.js';
import { buatDocx, muatBerkas } from './docxlib.js';

export const STAT = {
  tanpa: ['Belum ada pengampu', '#f0616d'], belum: ['RPS belum dibuat', '#f97316'], draf: ['Draf', '#f5a524'],
  diajukan: ['Diajukan', '#0ea5e9'], disahkan: ['Disahkan', '#10b981']
};
export const URUT_STAT = ['tanpa', 'belum', 'draf', 'diajukan', 'disahkan'];
const bukanRuang = (m) => !/magang|tugas akhir/i.test(m.kel || '');
const tglId = () => new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
const namaDosen = (S, id) => (S.dosen.find(d => d.id === id) || {}).nama || '?';

/** Satu baris per mata kuliah yang berlaku pada paritas semester (ganjil, genap, atau semua). */
export function barisMk(S, par, jalur = 'reg') {
  const pid = new Set(prodiAktif(S).map(p => p.id));
  return S.mk.filter(m => pid.has(m.prodi) && m.smt <= 8 && bukanRuang(m) && (jalur !== 'int' || mkPunyaInt(S, m.id)) && (par === 'semua' || (m.smt % 2 === 1) === (par === 'ganjil')))
    .map(m => {
      let k = kerjaMk(S, m.id); const ts = S.tugas.filter(t => t.mk === m.id);
      if (jalur === 'int' || jalur === 'intAll') {
        /* RPS Internasional disimpan di dalam rekaman RPS Reguler (field int) */
        const p = S.rps.find(x => x.mk === m.id), ri = p && p.int ? { ...p.int, id: p.id, mk: p.mk, prodi: p.prodi } : null, pert = ri ? (ri.pertemuan || []) : [], isi = (q) => !!String(q.materi || '').trim();
        k = { ...k, r: ri, stRps: ri ? (ri.status || 'draf') : 'belum', nIsi: pert.filter(q => q.ujian || isi(q)).length, target: Math.max(16, pert.length), perbaiki: 0 };
      }
      const dosenIds = jalur !== 'reg' ? dosenKelasInt(S, m.id) : dosenKelasReg(S, m.id), utama = dosenIds.length ? (jalur !== 'reg' ? dosenIds[0] : dosenUtamaMk(S, m.id)) : '';
      const st = !dosenIds.length ? 'tanpa' : k.stRps === 'belum' ? 'belum' : k.stRps;
      const lengkap = Math.round(rpsLengkap(k.r) * (jalur !== 'reg' && k.r ? porsiInggris(k.r) : 1)), sap = Math.round(sapLengkap(k.r) * (jalur !== 'reg' && k.r ? porsiSapInggris(k.r) : 1)), kurang = [];
      if (jalur === 'intAll' && !dosenIds.length) kurang.push('kelas C (internasional) belum ditugaskan kepada dosen');
      if (!k.nSub) kurang.push('Sub-CPMK belum ada');
      if (!k.r) kurang.push('RPS belum dibuat');
      else {
        if (k.nIsi < k.target) kurang.push(`pertemuan terisi ${k.nIsi} dari ${k.target}`);
        if (!String(k.r.pustaka || '').trim()) kurang.push('pustaka kosong');
        if (!String(k.r.deskripsi || '').trim()) kurang.push('deskripsi kosong');
        if (sap < 99) kurang.push(`SAP ${sap}%`);
        if (jalur !== 'reg') { const bi = kolomIndonesia(k.r); if (bi.length) kurang.push('masih berbahasa Indonesia: ' + bi.join(', ')); }
      }
      if (k.perbaiki) kurang.push(`${k.perbaiki} catatan perbaikan`);
      const tanpaAngka = jalur !== 'reg' && !!k.r && semuaIndonesia(k.r);
      return { m, k, st, lengkap, sap, kurang, tanpaAngka, dosenIds, utama, pengampu: dosenIds.map(id => namaDosen(S, id)) };
    }).sort((a, b) => a.m.prodi.localeCompare(b.m.prodi) || a.m.smt - b.m.smt || String(a.m.kode).localeCompare(String(b.m.kode), 'id', { numeric: true }));
}

/** Ringkasan per prodi dari baris MK. */
export function ringkasProdi(S, rows) {
  return prodiAktif(S).map(p => {
    const L = rows.filter(r => r.m.prodi === p.id), n = {}; URUT_STAT.forEach(s => { n[s] = L.filter(r => r.st === s).length; });
    const ada = L.filter(r => r.st !== 'tanpa');
    return { p, nMk: L.length, n, rata: ada.length ? Math.round(ada.reduce((a, r) => a + r.lengkap, 0) / ada.length) : null, selesai: L.length ? Math.round((n.disahkan + n.diajukan) / L.length * 100) : 0 };
  }).filter(x => x.nMk);
}

/** Ringkasan per dosen: status RPS pada MK yang ia ampu dan skor kinerja (tanpa data jejak akun). */
export function ringkasDosen(S, rows) {
  const per = new Map();
  rows.forEach(r => r.dosenIds.forEach(id => { if (!per.has(id)) per.set(id, []); per.get(id).push(r); }));
  return [...per.entries()].map(([id, L]) => {
    const d = S.dosen.find(x => x.id === id) || { id, nama: '?' }, n = {}; URUT_STAT.forEach(s => { n[s] = L.filter(r => r.st === s).length; });
    const jadi = n.disahkan + n.diajukan, rata = Math.round(L.reduce((a, r) => a + r.lengkap, 0) / L.length);
    const kat = jadi === L.length ? 'Lengkap' : jadi || rata > 0 ? 'Sebagian' : 'Belum mulai';
    const kn = kinerjaDosen(S, id, null);
    return { d, L, n, rata, kat, skor: kn.skor, prodi: [...new Set(L.map(r => r.m.prodi))], nMk: L.length };
  }).sort((a, b) => (b.rata - a.rata) || String(a.d.nama).localeCompare(String(b.d.nama), 'id'));
}

export const teksGrup = (S, par, ringkasan, dosen, jl = '') => {
  const t = ringkasan.reduce((a, x) => { URUT_STAT.forEach(s => { a[s] = (a[s] || 0) + x.n[s]; }); a.n += x.nMk; return a; }, { n: 0 });
  const lines = [`*Pantauan RPS${jl} ${par === 'semua' ? 'semua semester' : 'semester ' + par} ${taAktif(S)}* (${tglId()})`, `Dari ${t.n} MK: ${t.disahkan} disahkan, ${t.diajukan} diajukan, ${t.draf} draf, ${t.belum} belum dibuat, ${t.tanpa} belum ada pengampu.`, ''];
  ringkasan.forEach(x => lines.push(`${x.p.id}: ${x.n.disahkan + x.n.diajukan} dari ${x.nMk} MK sudah diajukan atau disahkan (${x.selesai}%)`));
  const belum = dosen.filter(x => x.kat === 'Belum mulai');
  if (belum.length) lines.push('', `Dosen yang belum mulai mengisi RPS: ${belum.map(x => x.d.nama).join('; ')}.`);
  lines.push('', 'Mohon RPS segera dilengkapi di KUREKAM. Terima kasih.');
  return lines.join('\n');
};

export function excelPantau(X, S, par, rows, ringkasan, dosen, rowsInt) {
  const wb = X.utils.book_new();
  const s1 = [['Prodi', 'Jumlah MK', 'Belum ada pengampu', 'RPS belum dibuat', 'Draf', 'Diajukan', 'Disahkan', 'Diajukan atau disahkan (%)', 'Rata-rata kelengkapan RPS (%)']];
  ringkasan.forEach(x => s1.push([x.p.id, x.nMk, x.n.tanpa, x.n.belum, x.n.draf, x.n.diajukan, x.n.disahkan, x.selesai, x.rata == null ? '' : x.rata]));
  const s2 = [['Prodi', 'Semester', 'Kode MK', 'Mata kuliah', 'Dosen pengampu', 'Dosen utama', 'Status RPS', 'Kelengkapan RPS (%)', 'Kelengkapan SAP (%)', 'Yang masih kurang']];
  rows.forEach(r => s2.push([r.m.prodi, r.m.smt, r.m.kode, r.m.nama, r.pengampu.join('; '), r.utama ? namaDosen(S, r.utama) : '', STAT[r.st][0], r.lengkap, r.sap, r.kurang.join('; ')]));
  const s3 = [['Dosen', 'Homebase', 'Prodi tempat mengajar', 'Jumlah MK', 'Disahkan', 'Diajukan', 'Draf', 'RPS belum dibuat', 'Rata-rata kelengkapan (%)', 'Kategori', 'Skor kinerja']];
  dosen.forEach(x => s3.push([x.d.nama, x.d.homebase || '', x.prodi.join(', '), x.nMk, x.n.disahkan, x.n.diajukan, x.n.draf, x.n.belum, x.rata, x.kat, x.skor == null ? '' : x.skor]));
  const lembar = [['Ringkasan prodi', s1, [10, 11, 18, 16, 8, 10, 10, 22, 26]], [rowsInt ? 'Daftar MK Reguler' : 'Daftar MK', s2, [8, 9, 11, 44, 40, 28, 18, 18, 16, 60]]];
  if (rowsInt) { const si = [s2[0].slice()]; si[0][4] = 'Dosen kelas C (internasional)'; rowsInt.forEach(r => si.push([r.m.prodi, r.m.smt, r.m.kode, r.m.nama, r.pengampu.join('; '), r.utama ? namaDosen(S, r.utama) : '', STAT[r.st][0], r.lengkap, r.sap, r.kurang.join('; ')])); lembar.push(['Daftar MK Internasional', si, [8, 9, 11, 44, 40, 28, 18, 18, 16, 70]]); }
  lembar.push(['Daftar dosen', s3, [36, 10, 20, 10, 10, 10, 8, 14, 22, 14, 12]]);
  lembar.forEach(([n, a, w]) => {
    const ws = X.utils.aoa_to_sheet(a); ws['!cols'] = w.map(c => ({ wch: c })); ws['!autofilter'] = { ref: `A1:${String.fromCharCode(64 + w.length)}${a.length}` }; X.utils.book_append_sheet(wb, ws, n);
  });
  return wb;
}

export async function wordPantau(S, par, rows, ringkasan, dosen, jl = '', rowsInt) {
  const B = [], logo = await muatBerkas('assets/img/logo-rps.png'), sem = par === 'semua' ? 'Semua semester' : 'Semester ' + par;
  B.push({ k: 'h', t: 'LAPORAN PANTAUAN RPS' + jl.toUpperCase(), al: 'c', sz: 28 });
  B.push({ k: 'p', t: `${sem}, Tahun Akademik ${taAktif(S)}`, al: 'c', sz: 22, b: true });
  if (logo) B.push({ k: 'img', img: { w: 150, h: 150 }, al: 'c' });
  B.push({ k: 'p', t: `Politeknik Energi dan Mineral Akamigas\nDisusun ${tglId()}`, al: 'c', sz: 22, b: true });
  B.push({ k: 'p', t: 'Laporan ini memuat status dan kelengkapan RPS per program studi, per mata kuliah, dan per dosen berdasarkan data yang tersimpan di KUREKAM. Dosen dihitung dari penugasan mengajar. Kelengkapan RPS dihitung dari pertemuan yang sudah terisi.', sz: 20, sb: 120 });
  B.push({ k: 'h', t: '1. Ringkasan per program studi', lvl: 2 });
  const r1 = [['Prodi', 'MK', 'Tanpa pengampu', 'RPS belum dibuat', 'Draf', 'Diajukan', 'Disahkan', 'Diajukan atau disahkan', 'Rata-rata kelengkapan']];
  ringkasan.forEach(x => r1.push([x.p.id, x.nMk, x.n.tanpa, x.n.belum, x.n.draf, x.n.diajukan, x.n.disahkan, x.selesai + '%', x.rata == null ? '-' : x.rata + '%']));
  B.push({ k: 'tbl', w: [1000, 900, 1300, 1300, 900, 1100, 1100, 1700, 1600], head: 1, sz: 18, rows: r1 });
  B.push({ k: 'h', t: '2. Mata kuliah yang belum lengkap', lvl: 2, pb: true });
  ringkasan.forEach((x, i) => {
    const L = rows.filter(r => r.m.prodi === x.p.id && r.st !== 'disahkan');
    B.push({ k: 'h', t: `2.${i + 1} ${x.p.id} - ${x.p.nama}`, lvl: 3 });
    if (!L.length) { B.push({ k: 'p', t: 'Seluruh RPS sudah disahkan.', sz: 20 }); return; }
    const r = [['Kode', 'Mata kuliah', 'Smt', 'Pengampu', 'Status', 'RPS', 'Yang masih kurang']];
    L.forEach(q => r.push([q.m.kode || '', q.m.nama, q.m.smt, q.pengampu.join('\n') || '-', STAT[q.st][0], q.lengkap + '%', q.kurang.join('; ') || '-']));
    B.push({ k: 'tbl', w: [900, 2400, 500, 2000, 1100, 700, 2300], head: 1, sz: 16, rows: r });
  });
  if (rowsInt) {
    B.push({ k: 'h', t: '2B. Mata kuliah yang RPS Internasionalnya belum lengkap', lvl: 2, pb: true });
    B.push({ k: 'p', t: 'RPS Internasional dihitung lengkap bila isinya terisi dan berbahasa Inggris. Dosen yang tertera adalah dosen yang ditugaskan di kelas C (internasional).', sz: 18, i: true });
    ringkasan.forEach((x, i) => {
      const L = rowsInt.filter(r => r.m.prodi === x.p.id && r.st !== 'disahkan');
      B.push({ k: 'h', t: `2B.${i + 1} ${x.p.id} - ${x.p.nama}`, lvl: 3 });
      if (!L.length) { B.push({ k: 'p', t: 'Seluruh RPS Internasional sudah disahkan.', sz: 20 }); return; }
      const r = [['Kode', 'Mata kuliah', 'Smt', 'Pengampu kelas C', 'Status', 'RPS', 'Yang masih kurang']];
      L.forEach(q => r.push([q.m.kode || '', q.m.nama, q.m.smt, q.pengampu.join('\n') || '-', STAT[q.st][0], q.lengkap + '%', q.kurang.join('; ') || '-']));
      B.push({ k: 'tbl', w: [900, 2400, 500, 2000, 1100, 700, 2300], head: 1, sz: 16, rows: r });
    });
  }
  B.push({ k: 'h', t: '3. Ringkasan per dosen', lvl: 2, pb: true });
  const per = [['Kategori', 'Dosen', 'Prodi', 'MK', 'Disahkan', 'Diajukan', 'Draf', 'Belum dibuat', 'Kelengkapan', 'Skor']];
  ['Lengkap', 'Sebagian', 'Belum mulai'].forEach(k => dosen.filter(x => x.kat === k).forEach(x => per.push([k, x.d.nama, x.prodi.join(', '), x.nMk, x.n.disahkan, x.n.diajukan, x.n.draf, x.n.belum, x.rata + '%', x.skor == null ? '-' : x.skor])));
  B.push({ k: 'tbl', w: [1000, 2600, 800, 500, 800, 800, 600, 800, 1000, 600], head: 1, sz: 16, rows: per });
  B.push({ k: 'p', t: 'Skor adalah skor kinerja pada menu Ruang Pantau (hasil kerja, ketepatan waktu, dan mutu menurut bobot yang diatur Wakil Direktur I). Kategori Lengkap berarti seluruh RPS yang diampu sudah diajukan atau disahkan.', sz: 17, i: true, sb: 80 });
  return buatDocx({ blocks: B, logo, landscape: false, margin: 794, footer: 'Laporan Pantauan RPS', judul: 'Laporan Pantauan RPS' });
}
