/* KUREKAM · Laporan Capaian Pembelajaran Mata Kuliah per kelas (Word), dipakai dosen sebagai lampiran BKD bidang pengajaran.
   Isi: identitas, pemetaan CPL-CPMK-Sub-CPMK-komponen penilaian, rekap kelas (grafik), analisis komponen, performa tiap mahasiswa,
   perbandingan antarkelas, analisis, rencana tindak lanjut, dan pengesahan. Semua angka dihitung ulang dari nilai tersimpan
   memakai rumus yang sama dengan menu Capaian CPL (hitungCpl). Nama dan NIM mahasiswa hanya ada di berkas Word ini. */
import { S } from './app.js';
import { buatDocx, muatBerkas } from './docxlib.js';
import { kepalaFormulir, BIRU, ABU, KOTA } from './dokbantu.js';
import { hitungCpl, hitungSub, statistik, statusCapaian, bagianKolom } from './nilaicpl.js';
import { param, dosenUtamaMk, kaprodiDari } from './rules.js';
import { BATAS_KUAT } from './rapor.js';
import { tglPanjang } from './sapdok.js';
import { APP } from './config.js';
import { DB } from './db.js';

const f1 = (v) => v == null || !Number.isFinite(v) ? '–' : (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');
/** Persen tanpa ",0" yang tidak perlu: 25 → "25%", 33,3 → "33,3%". */
const pb = (v) => { const r = Math.round((+v || 0) * 10) / 10; return (Number.isInteger(r) ? String(r) : String(r).replace('.', ',')) + '%'; };
/** Nama komponen tanpa bobot yang ikut tertulis di judul kolom Excel, mis. "Partisipasi (25%)" → "Partisipasi" (bobot ditampilkan sendiri). */
const polosKomp = (n) => String(n || '').replace(/\s*[(\[]?\s*\d+(?:[.,]\d+)?\s*%\s*[)\]]?\s*$/, '').trim() || String(n || '');
const urut = (a, b) => String(a.kode || a.id).localeCompare(String(b.kode || b.id), 'id', { numeric: true });
const LABEL = { ok: 'Tercapai', near: 'Nyaris', bad: 'Belum tercapai', na: 'Belum ada data' };
const MERAH = '000000', HIJAU = '000000'; // laporan dicetak hitam putih
export const kunciKelas = (s) => String(s || '').replace(/[^A-Za-z0-9]/g, '');
export const idTlMk = (mk, smt, kelas) => `TLMK-${mk}-${kunciKelas(smt)}-${kunciKelas(kelas) || 'semua'}`;
export const namaBerkasLaporan = (m, smt, kelas) => `Laporan_Capaian_${m.kode || m.id}_${kunciKelas(smt)}${kelas ? '_Kelas_' + kunciKelas(kelas) : '_SemuaKelas'}.docx`;

/** Status kompetensi seorang mahasiswa: kompeten bila semua CPL terukur ≥ ambang (sangat kompeten bila rata-ratanya juga ≥ 85). */
export function statusMhs(cpl, ids, ambang) {
  const ada = ids.filter(id => cpl[id] != null); if (!ada.length) return { t: 'Belum dinilai', ok: null, belum: 0, rata: null };
  const belum = ada.filter(id => cpl[id] < ambang).length, rata = ada.reduce((s, id) => s + cpl[id], 0) / ada.length;
  return belum ? { t: `Belum kompeten (${belum} CPL)`, ok: false, belum, rata } : { t: rata >= BATAS_KUAT ? 'Sangat kompeten' : 'Kompeten', ok: true, belum: 0, rata };
}

/** Model satu kelas dari data nilai (kolom, peta, mhs) memakai rumus menu Capaian CPL. */
export function modelKelas({ mk, smt, kelas, kolom, peta, mhs }) {
  const P = param(S, mk.prodi), ambang = P.piMinNilai, target = P.piMinPersen;
  const cp = S.cpmk.filter(c => c.mk === mk.id).sort(urut), subs = S.sub.filter(s => s.mk === mk.id).sort(urut);
  const bobotCpmk = {}; cp.forEach(x => { bobotCpmk[x.id] = S.sub.filter(s => s.cpmk === x.id).reduce((a, s) => a + (+s.bobot || 0), 0) || 1; });
  const tabel = { kolom: kolom.map((nama, i) => ({ i, nama })), mhs: mhs.map(x => ({ ...x, kelas: x.kelas || kelas })) };
  const h = hitungCpl({ tabel, cpmk: cp, bobotCpmk, peta, ambang, nimPos: P.nimPos, nimLen: P.nimLen, kelasBawaan: kelas });
  const hs = hitungSub({ tabel, peta, sub: subs });
  const kodeCpl = (id) => (S.cpl.find(c => c.id === id) || {}).kode || id;
  const cplIds = h.cplIds.slice().sort((a, b) => kodeCpl(a).localeCompare(kodeCpl(b), 'id', { numeric: true }));
  const cpmkAda = cp.filter(c => h.cpmkAda.includes(c.id)), subAda = subs.filter(s => hs.ids.includes(s.id));
  const baris = (list, ambil) => list.map(o => ({ o, ...statistik(h.mahasiswa.map((m, i) => ambil(m, i)[o.id]), ambang) })).map(r => ({ ...r, status: statusCapaian(r.persen, target) }));
  const cplRows = baris(cplIds.map(id => S.cpl.find(c => c.id === id) || { id, kode: id }), (m) => m.cpl);
  const cpmkRows = baris(cpmkAda, (m) => m.cpmk);
  const subRows = baris(subAda, (m, i) => hs.skor[i]);
  const kompRows = tabel.kolom.map((k, j) => { const p = peta[k.nama]; const bg = bagianKolom(p); return { nama: polosKomp(k.nama), bobot: p && bg.length ? (+p.bobot || 1) : null, bagi: bg, sub: (p && p.sub) || [], ...statistik(tabel.mhs.map(m => m.v[j]), ambang) }; }).filter(r => r.bobot != null);
  const totB = kompRows.reduce((a, r) => a + r.bobot, 0) || 1;
  kompRows.forEach(r => { r.persenBobot = r.bobot / totB * 100; });
  const mhsRows = h.mahasiswa.map((m, i) => ({ ...m, sub: hs.skor[i], st: statusMhs(m.cpl, cplIds, ambang) })).sort((a, b) => String(a.nim).localeCompare(String(b.nim)));
  return { mk, smt, kelas, P, ambang, target, cp, subs, cpmkAda, subAda, cplIds, cplRows, cpmkRows, subRows, kompRows, mhsRows, n: h.mhs };
}

/** Draf analisis (angka agregat, tanpa nama mahasiswa) untuk disunting dosen. */
export function drafAnalisis(M) {
  const t = [], ok = M.cplRows.filter(r => r.status === 'ok'), blm = M.cplRows.filter(r => r.status !== 'ok' && r.n);
  const kompeten = M.mhsRows.filter(m => m.st.ok).length, belum = M.mhsRows.filter(m => m.st.ok === false).length;
  t.push(`Kelas ${M.kelas || '-'} berisi ${M.n} mahasiswa. Sebanyak ${kompeten} mahasiswa (${f1(M.n ? kompeten / M.n * 100 : 0)}%) mencapai seluruh CPL yang diukur pada ambang ${M.ambang}, dan ${belum} mahasiswa belum.`);
  if (M.cplRows.length) t.push(`${ok.length} dari ${M.cplRows.length} CPL tercapai pada target ${M.target}% mahasiswa${ok.length ? ` (${ok.map(r => r.o.kode).join(', ')})` : ''}${blm.length ? `; belum tercapai: ${blm.map(r => `${r.o.kode} ${f1(r.persen)}%`).join(', ')}` : ''}.`);
  const lemah = M.cpmkRows.filter(r => r.n).slice().sort((a, b) => a.persen - b.persen || a.rata - b.rata)[0];
  if (lemah) t.push(`CPMK dengan capaian terendah adalah ${lemah.o.kode} (${f1(lemah.persen)}% mahasiswa mencapai ambang, rata-rata ${f1(lemah.rata)}, simpangan ${f1(lemah.sd)}).`);
  const subL = M.subRows.filter(r => r.n && r.persen < M.target).sort((a, b) => a.persen - b.persen).slice(0, 3);
  if (subL.length) t.push(`Sub-CPMK yang perlu penguatan: ${subL.map(r => `${r.o.kode} (${f1(r.persen)}%)`).join(', ')}.`);
  const kl = M.kompRows.filter(r => r.n).slice().sort((a, b) => a.persen - b.persen)[0];
  if (kl && kl.persen < M.target) t.push(`Komponen penilaian dengan ketuntasan terendah adalah ${kl.nama} (${f1(kl.persen)}% mahasiswa ≥ ${M.ambang}, rata-rata ${f1(kl.rata)}).`);
  const sebar = M.cpmkRows.filter(r => r.sd != null && r.sd >= 15);
  if (sebar.length) t.push(`Sebaran nilai lebar (simpangan ≥ 15) pada ${sebar.map(r => r.o.kode).join(', ')}, menandakan kemampuan kelas belum merata.`);
  return t.join(' ');
}

/** Draf rencana tindak lanjut, satu tindakan per baris. */
export function drafTindakLanjut(M) {
  const t = [], belum = M.mhsRows.filter(m => m.st.ok === false);
  const cpmkB = M.cpmkRows.filter(r => r.n && r.persen < M.target), subB = M.subRows.filter(r => r.n && r.persen < M.target);
  if (belum.length) t.push(`Remedial atau tugas pengayaan terarah bagi ${belum.length} mahasiswa yang belum mencapai ambang (daftar pada bagian Performa Mahasiswa), dengan penilaian ulang pada CPMK yang belum tercapai.`);
  cpmkB.forEach(r => { const ss = subB.filter(s => s.o.cpmk === r.o.id).map(s => s.o.kode); t.push(`Perkuat pembelajaran ${r.o.kode}${ss.length ? ` terutama ${ss.join(', ')}` : ''}: tambah latihan atau praktik terbimbing dan umpan balik pada pertemuan terkait.`); });
  M.kompRows.filter(r => r.n && r.persen < M.target - 10).forEach(r => t.push(`Tinjau kesesuaian soal, tingkat kesulitan, dan rubrik komponen ${r.nama} dengan Sub-CPMK yang diukurnya.`));
  if (M.cpmkRows.some(r => r.n && r.persen < M.target - 10)) t.push('Usulkan revisi RPS pada semester berikutnya (metode, alokasi waktu, atau bobot penilaian) untuk CPMK yang jauh di bawah target.');
  if (!t.length) t.push('Pertahankan strategi pembelajaran dan penilaian yang berjalan; berikan pengayaan bagi mahasiswa sangat kompeten dan pertimbangkan menaikkan tantangan tugas.');
  return t.map((x, i) => `${i + 1}. ${x}`).join('\n');
}

/** Grafik batang PNG (Uint8Array): persen mahasiswa ≥ ambang per CPL dan CPMK, garis putus-putus = target. null bila kanvas tidak tersedia. */
export async function grafikPng(items, target, judul) {
  if (typeof document === 'undefined' || !items.length) return null;
  const W = 1600, H = 720, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); if (!g) return null;
  const L = 90, R = 30, T = 70, B = 110, pw = W - L - R, ph = H - T - B;
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#111'; g.font = 'bold 30px Arial'; g.textAlign = 'center'; g.fillText(judul, W / 2, 40);
  g.font = '22px Arial'; g.textAlign = 'right'; g.strokeStyle = '#ddd'; g.lineWidth = 1;
  for (let v = 0; v <= 100; v += 20) { const y = T + ph - v / 100 * ph; g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke(); g.fillStyle = '#555'; g.fillText(v + '%', L - 10, y + 7); }
  const n = items.length, slot = pw / n, bw = Math.min(110, slot * 0.6);
  items.forEach((it, i) => {
    const x = L + slot * i + (slot - bw) / 2, v = Math.max(0, Math.min(100, it.persen || 0)), h = v / 100 * ph;
    g.fillStyle = it.persen >= target ? '#222' : it.persen >= target - 10 ? '#777' : '#bbb'; g.fillRect(x, T + ph - h, bw, h);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.font = 'bold 22px Arial'; g.fillText(f1(it.persen), x + bw / 2, T + ph - h - 8);
    g.font = '21px Arial'; g.save(); g.translate(x + bw / 2, T + ph + 14); if (n > 8) { g.rotate(-Math.PI / 5); g.textAlign = 'right'; } g.fillText(it.label, 0, n > 8 ? 10 : 18); g.restore();
  });
  const yt = T + ph - target / 100 * ph; g.strokeStyle = '#000'; g.lineWidth = 3; g.setLineDash([14, 10]); g.beginPath(); g.moveTo(L, yt); g.lineTo(W - R, yt); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#000'; g.textAlign = 'left'; g.font = 'bold 22px Arial'; g.fillText(`Target ${target}%`, L + 8, yt - 8);
  g.strokeStyle = '#333'; g.lineWidth = 2; g.beginPath(); g.moveTo(L, T); g.lineTo(L, T + ph); g.lineTo(W - R, T + ph); g.stroke();
  const blob = await new Promise(r => c.toBlob(r, 'image/png')); return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
}

const kep = (arr, sz) => arr.map(t => ({ t: `**${t}**`, shade: BIRU, al: 'c', sz }));
const angka = (v, ambang, sz) => ({ t: f1(v), al: 'c', sz, color: v == null ? undefined : v >= ambang ? HIJAU : MERAH });

/** Blok Word untuk satu kelas. no = awalan nomor bagian (mis. '' atau 'B.'), W = lebar isi (dxa). */
function blokKelas(M, o) {
  const { W, gambar, tl, pengesah, banding } = o, B = [], m = M.mk, sz = 18, sk = M.cplIds.length + M.cpmkAda.length > 10 ? 14 : 16;
  const prodi = S.prodi.find(x => x.id === m.prodi) || { nama: m.prodi }, kp = kaprodiDari(S, m.prodi);
  const nama = (id) => (S.dosen.find(d => d.id === id) || {}).nama || '';
  const tg = S.tugas.filter(t => t.mk === m.id), utama = dosenUtamaMk(S, m.id);
  const pengampu = tg.map(t => `${nama(t.dosen)}${t.dosen === utama ? ' (koordinator)' : ''}`).filter(x => x.trim()).join('\n') || '(belum ditetapkan)';
  const kodeCpl = (id) => (S.cpl.find(c => c.id === id) || {}).kode || id, kodeCpmk = (id) => (S.cpmk.find(c => c.id === id) || {}).kode || id, kodeSub = (id) => (S.sub.find(s => s.id === id) || {}).kode || id;
  const sks = `${+m.T || 0} T + ${+m.P || 0} P = ${(+m.T || 0) + (+m.P || 0)} SKS`;

  B.push(kepalaFormulir(prodi.nama, 'LAPORAN CAPAIAN PEMBELAJARAN MATA KULIAH', 'lcm', W, `${m.nama} (${m.kode}) · Kelas ${M.kelas || '-'} · ${M.smt}`));
  B.push({ k: 'p', t: 'Dokumen pendukung kinerja bidang Pendidikan dan Pengajaran (BKD): bukti pelaksanaan asesmen dan evaluasi capaian pembelajaran.', i: true, al: 'c', sz: 17, sb: 60, sa: 60 });

  B.push({ k: 'h', lvl: 1, t: '1. Identitas' });
  const id = [['Mata Kuliah', `${m.nama} (${m.kode})`], ['Program Studi', prodi.nama], ['Semester Kurikulum / SKS', `Semester ${m.smt || '-'} · ${sks}`],
    ['Tahun Akademik', M.smt], ['Kelas', M.kelas || '-'], ['Jumlah Mahasiswa Dinilai', `${M.n} mahasiswa`], ['Dosen Pengampu', pengampu],
    ['Kriteria Ketercapaian', `Mahasiswa mencapai CPMK atau CPL bila skornya ≥ ${M.ambang}; CPL atau CPMK tercapai di kelas bila ≥ ${M.target}% mahasiswa mencapainya.`],
    ['Kurikulum', `Kurikulum ${DB.kurikulum === '2023' ? 2023 : APP.tahunKurikulum}`]];
  B.push({ k: 'tbl', w: [3000, W - 3000], sz, rows: id.map(x => [{ t: `**${x[0]}**`, shade: ABU }, x[1]]) });

  B.push({ k: 'h', lvl: 1, t: '2. Pemetaan CPL, CPMK, Sub-CPMK, dan Penilaian' });
  B.push({ k: 'p', t: 'Bobot Sub-CPMK dihitung dari skor taksonomi Bloom dikali minggu efektif (Sj × Wj) dengan pembulatan Hamilton, bobot CPMK adalah jumlah bobot Sub-CPMK-nya, dan porsi CPL pada mata kuliah mengikuti level I/R/M (K = SKS × indeks). Nilai Sub-CPMK = Σ (skor × bobot komponen pada Sub-CPMK itu) ÷ bobot Sub-CPMK; nilai CPMK = Σ (nilai Sub-CPMK × bobotnya) ÷ bobot CPMK; nilai CPL pada mata kuliah adalah rata-rata berbobot CPMK yang memuat CPL itu; nilai akhir = Σ (nilai CPMK × bobot CPMK), sama dengan hitungan komponen tradisional.', sz: 19 });
  const cplMk = Array.from(new Set(M.cp.flatMap(c => c.cpl || []))).map(i => S.cpl.find(c => c.id === i)).filter(Boolean).sort(urut);
  if (cplMk.length) B.push({ k: 'tbl', w: [1500, W - 1500], sz, head: 1, rows: [kep(['CPL', 'Rumusan CPL yang dibebankan'], sz), ...cplMk.map(c => [{ t: `**${c.kode}**` }, c.teks || ''])] });
  const w2 = [1400, W - 1400 - 1500 - 2400 - 1500, 1500, 2400, 1500];
  B.push({ k: 'tbl', w: w2, sz: 17, head: 1, rows: [kep(['CPMK', 'Rumusan CPMK', 'CPL', 'Sub-CPMK', 'Komponen penilaian'], 17),
    ...M.cp.map(c => { const ss = M.subs.filter(s => s.cpmk === c.id), kp = M.kompRows.filter(k => k.bagi.some(b => b.cpmk === c.id));
      return [{ t: `**${c.kode}**` }, c.teks || '', (c.cpl || []).map(kodeCpl).join(', ') || '-', ss.map(s => s.kode).join('\n') || '-', kp.map(k => `${k.nama} (${pb(k.persenBobot)})`).join('\n') || '(belum diukur)']; })] });
  B.push({ k: 'tbl', w: [W - 1300 - 3300 - 2600, 1300, 3300, 2600], sz: 17, head: 1, rows: [kep(['Komponen penilaian', 'Bobot', 'CPMK yang diukur', 'Sub-CPMK yang diukur'], 17),
    ...M.kompRows.map(k => [k.nama, { t: pb(k.persenBobot), al: 'c' }, k.bagi.map(b => `${kodeCpmk(b.cpmk)}${k.bagi.length > 1 ? ` (${pb(b.share * 100)})` : ''}`).join(', '), k.sub.map(kodeSub).join(', ') || '(belum dipetakan)'])] });

  B.push({ k: 'h', lvl: 1, t: '3. Rekap Capaian Kelas' });
  if (gambar) B.push({ k: 'img', img: { w: Math.min(1650, Math.round(W / 567 * 100)), h: Math.round(Math.min(1650, Math.round(W / 567 * 100)) * 0.45), ref: gambar } });
  B.push({ k: 'p', t: `Keterangan: n = jumlah mahasiswa; Rata-rata = rata-rata skor kelas; Min dan Maks = skor terendah dan tertinggi; **SD = simpangan baku**, ukuran sebaran skor di sekitar rata-rata (makin kecil makin merata kemampuan kelas); kolom "≥ ${M.ambang}" = jumlah dan persen mahasiswa yang mencapai ambang.`, sz: 17, i: true, sb: 40 });
  const rek = (judul, rows, kolom1) => {
    B.push({ k: 'p', t: `**${judul}**`, sb: 80, sa: 40, keep: true });
    if (!rows.length) { B.push({ k: 'p', t: '(belum ada data)', i: true }); return; }
    const w = [1500, 900, 1000, 900, 900, 900, 1300, W - 1500 - 900 - 1000 - 900 - 900 - 900 - 1300];
    B.push({ k: 'tbl', w, sz: 17, head: 1, rows: [kep([kolom1, 'n', 'Rata-rata', 'Min', 'Maks', 'SD', `≥ ${M.ambang}`, 'Status'], 17),
      ...rows.map(r => [{ t: `**${r.o.kode}**` }, { t: String(r.n), al: 'c' }, angka(r.rata, M.ambang, 17), { t: f1(r.min), al: 'c' }, { t: f1(r.maks), al: 'c' }, { t: f1(r.sd), al: 'c' },
        { t: `${r.lulus} (${f1(r.persen)}%)`, al: 'c', color: r.persen >= M.target ? HIJAU : MERAH }, { t: `**${LABEL[r.status]}**`, color: r.status === 'ok' ? HIJAU : r.status === 'near' ? '000000' : MERAH }])] });
  };
  rek('3.1 Capaian CPL', M.cplRows, 'CPL'); rek('3.2 Capaian CPMK', M.cpmkRows, 'CPMK');
  if (M.subRows.length) rek('3.3 Capaian Sub-CPMK', M.subRows, 'Sub-CPMK');
  else B.push({ k: 'p', t: '**3.3 Capaian Sub-CPMK**', sb: 80 }, { k: 'p', t: 'Komponen penilaian belum dipetakan ke Sub-CPMK, sehingga capaian diukur sampai CPMK. Pemetaan dapat dilengkapi pada langkah 2 menu Capaian CPL.', i: true });

  B.push({ k: 'h', lvl: 1, t: '4. Analisis Komponen Penilaian' });
  const wk = [W - 900 - 1100 - 900 - 900 - 900 - 1500, 900, 1100, 900, 900, 900, 1500];
  B.push({ k: 'tbl', w: wk, sz: 17, head: 1, rows: [kep(['Komponen', 'Bobot', 'Rata-rata', 'Min', 'Maks', 'SD', `≥ ${M.ambang}`], 17),
    ...M.kompRows.map(r => [r.nama, { t: pb(r.persenBobot), al: 'c' }, angka(r.rata, M.ambang, 17), { t: f1(r.min), al: 'c' }, { t: f1(r.maks), al: 'c' }, { t: f1(r.sd), al: 'c' }, { t: `${r.lulus}/${r.n} (${f1(r.persen)}%)`, al: 'c', color: r.persen >= M.target ? HIJAU : MERAH }])] });

  B.push({ k: 'h', lvl: 1, t: '5. Performa Mahasiswa', pb: true });
  B.push({ k: 'p', t: `Angka di bawah ambang ${M.ambang} dianggap belum tercapai. Status kompeten bila seluruh CPL yang diukur ≥ ${M.ambang}; sangat kompeten bila rata-rata CPL juga ≥ ${BATAS_KUAT}.`, sz: 18 });
  const nC = M.cpmkAda.length, nL = M.cplIds.length, wNo = 450, wNim = 1250, wSt = 1500, wR = 800, sisa = W - wNo - wNim - wSt - wR, wSkor = Math.max(560, Math.min(820, Math.floor(sisa * 0.62 / Math.max(1, nC + nL)))), wNama = sisa - wSkor * (nC + nL);
  B.push({ k: 'tbl', w: [wNo, wNim, wNama, ...Array(nC + nL).fill(wSkor), wR, wSt], sz: sk, head: 1, rows: [
    kep(['No', 'NIM', 'Nama', ...M.cpmkAda.map(c => c.kode), ...M.cplIds.map(kodeCpl), 'Rata CPL', 'Status'], sk),
    ...M.mhsRows.map((s, i) => [{ t: String(i + 1), al: 'c' }, s.nim, s.nama, ...M.cpmkAda.map(c => angka(s.cpmk[c.id], M.ambang, sk)), ...M.cplIds.map(x => angka(s.cpl[x], M.ambang, sk)), { t: `**${f1(s.st.rata)}**`, al: 'c' }, { t: s.st.t, color: s.st.ok ? HIJAU : s.st.ok === false ? MERAH : undefined }]),
    [{ t: '**Rata-rata kelas**', span: 3 }, ...M.cpmkRows.map(r => ({ t: `**${f1(r.rata)}**`, al: 'c', shade: ABU })), ...M.cplRows.map(r => ({ t: `**${f1(r.rata)}**`, al: 'c', shade: ABU })), { t: '', shade: ABU }, { t: '', shade: ABU }]] });
  const perlu = M.mhsRows.filter(s => s.st.ok === false);
  B.push({ k: 'p', t: `**Mahasiswa yang perlu tindak lanjut (${perlu.length})**`, sb: 100, sa: 40, keep: true });
  if (perlu.length) B.push({ k: 'tbl', w: [450, 1250, W - 450 - 1250 - 2600 - 2600, 2600, 2600], sz: 17, head: 1, rows: [kep(['No', 'NIM', 'Nama', 'CPL di bawah ambang', 'CPMK di bawah ambang'], 17),
    ...perlu.map((s, i) => [{ t: String(i + 1), al: 'c' }, s.nim, s.nama, M.cplIds.filter(x => s.cpl[x] != null && s.cpl[x] < M.ambang).map(x => `${kodeCpl(x)} (${f1(s.cpl[x])})`).join(', '), M.cpmkAda.filter(c => s.cpmk[c.id] != null && s.cpmk[c.id] < M.ambang).map(c => `${c.kode} (${f1(s.cpmk[c.id])})`).join(', ')])] });
  else B.push({ k: 'p', t: 'Seluruh mahasiswa mencapai ambang pada semua CPL yang diukur.', i: true });

  let no = 6;
  if (banding && banding.kelas.length > 1) {
    B.push({ k: 'h', lvl: 1, t: `${no++}. Perbandingan Antarkelas` });
    B.push({ k: 'p', t: `Persen mahasiswa ≥ ${M.ambang} per CPL pada setiap kelas mata kuliah ini, semester ${M.smt}.`, sz: 18 });
    const kk = banding.kelas, wb = Math.floor((W - 1500) / kk.length);
    B.push({ k: 'tbl', w: [W - wb * kk.length, ...kk.map(() => wb)], sz: 17, head: 1, rows: [kep(['CPL', ...kk.map(k => `Kelas ${k || '-'}${k === M.kelas ? ' (ini)' : ''}`)], 17),
      ...banding.cpl.map(c => [{ t: `**${kodeCpl(c)}**` }, ...kk.map(k => { const x = banding.nilai[k + '|' + c]; return x ? { t: `${f1(x.persen)}% (${x.lulus}/${x.n})`, al: 'c', color: x.persen >= M.target ? HIJAU : MERAH, shade: k === M.kelas ? 'FFF2CC' : undefined } : { t: '–', al: 'c' }; })])] });
  }
  B.push({ k: 'h', lvl: 1, t: `${no++}. Analisis Hasil` });
  String(tl.analisis || '').split(/\n+/).filter(x => x.trim()).forEach(x => B.push({ k: 'p', t: x.trim(), sa: 60 }));
  B.push({ k: 'h', lvl: 1, t: `${no++}. Rencana Tindak Lanjut` });
  String(tl.tindakan || '').split(/\n+/).filter(x => x.trim()).forEach(x => { const t = x.trim(), nm = t.match(/^(\d+[.)])\s*(.*)$/); B.push(nm ? { k: 'p', t: `${nm[1]} ${nm[2]}`, hang: 360, sa: 40 } : { k: 'p', t, sa: 40 }); });

  B.push({ k: 'p', t: `${KOTA}, ${tglPanjang(new Date().toISOString())}`, al: 'r', sb: 300, sa: 60, keep: true });
  const qrK = o.qr && o.qr.kaprodi, qrD = o.qr && o.qr.dosen, half = Math.floor(W / 2), ket = { t: 'Ditandatangani secara digital (pindai kode QR)', al: 'c', sz: 14, i: true };
  const nm = (n, nip) => ({ t: `**${n || '……………………………'}**${nip ? '\nNIP ' + nip : ''}`, al: 'c' });
  const kotak = (ref) => (ref ? { img: { w: 260, h: 260, ref } } : { t: '\n\n\n', al: 'c' });
  B.push({ k: 'tbl', nb: true, w: [half, W - half], sz: 20, rows: [
    [{ t: 'Mengetahui,\nKetua Program Studi', al: 'c' }, { t: '\nDosen Pengampu', al: 'c' }],
    [kotak(qrK), kotak(qrD)],
    [nm(kp.nama, kp.nip), nm(pengesah.nama, pengesah.nip)],
    [qrK ? ket : { t: '' }, qrD ? ket : { t: '' }]] });
  return B;
}

/** Kode QR (PNG, Uint8Array) berisi teks; null bila pustaka atau kanvas tidak tersedia. */
async function qrPng(teks) {
  if (typeof document === 'undefined' || !teks) return null;
  if (!window.qrcode) await new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = new URL('assets/vendor/qrcode.js', document.baseURI).href; sc.onload = ok; sc.onerror = () => no(new Error('qrcode.js tidak termuat')); document.head.appendChild(sc); });
  const Q = window.qrcode; if (!Q) return null;
  if (Q.stringToBytesFuncs && Q.stringToBytesFuncs['UTF-8']) Q.stringToBytes = Q.stringToBytesFuncs['UTF-8'];
  const q = Q(0, 'M'); q.addData(teks); q.make();
  const n = q.getModuleCount(), sel = 10, tepi = 4, W = (n + tepi * 2) * sel, c = document.createElement('canvas'); c.width = c.height = W;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, W); g.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect((k + tepi) * sel, (r + tepi) * sel, sel, sel);
  const blob = await new Promise(r => c.toBlob(r, 'image/png')); return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
}
const tglIni = () => tglPanjang(new Date().toISOString().slice(0, 10));
/** Isi kode QR tanda tangan digital: peran, nama, nama prodi, dan identitas laporan. */
export function isiQrTtd(peran, nama, prodiNama, M) {
  return [`Ditandatangani digital oleh ${peran}${peran.startsWith('Ketua') ? ' ' + prodiNama : ''}`, nama ? `Nama: ${nama}` : '', `Laporan Capaian Pembelajaran ${M.mk.kode} ${M.mk.nama}`, `${M.smt} · Kelas ${M.kelas || '-'}`, `Tanggal: ${tglIni()}`, 'KUREKAM PEM Akamigas'].filter(Boolean).join('\n');
}

/** Perbandingan antarkelas dari daftar model dan rekap tersimpan (S.capaian) pada MK dan semester yang sama. */
function bandingKelas(mk, smt, models) {
  const nilai = {}, kelas = new Set(), cpl = new Set();
  S.capaian.filter(r => r.mk === mk.id && r.smt === smt && r.cpl).forEach(r => { const k = r.kelas || ''; kelas.add(k); cpl.add(r.cpl); const x = nilai[k + '|' + r.cpl] || (nilai[k + '|' + r.cpl] = { n: 0, lulus: 0 }); x.n += +r.n || 0; x.lulus += +r.lulus || 0; });
  models.forEach(M => { kelas.add(M.kelas); M.cplRows.forEach(r => { cpl.add(r.o.id); nilai[M.kelas + '|' + r.o.id] = { n: r.n, lulus: r.lulus }; }); });
  Object.values(nilai).forEach(x => { x.persen = x.n ? x.lulus / x.n * 100 : null; });
  const kodeCpl = (id) => (S.cpl.find(c => c.id === id) || {}).kode || id;
  return { kelas: Array.from(kelas).sort((a, b) => a.localeCompare(b, 'id', { numeric: true })), cpl: Array.from(cpl).sort((a, b) => kodeCpl(a).localeCompare(kodeCpl(b), 'id', { numeric: true })), nilai };
}

/**
 * Berkas Word laporan. daftar = [{ model, tl: {analisis, tindakan} }] (satu atau beberapa kelas, tiap kelas mulai halaman baru).
 * pengesah = { nama, nip } dosen penanda tangan; pembanding = model kelas lain (belum tersimpan) untuk tabel antarkelas. Mengembalikan Blob .docx.
 */
export async function laporanMkWord({ daftar, pengesah, pembanding = [] }) {
  const M0 = daftar[0].model, maksKol = Math.max(...daftar.map(d => d.model.cplIds.length + d.model.cpmkAda.length));
  const landscape = maksKol > 8, W = landscape ? 15200 : 10300;
  const logo = await muatBerkas('assets/img/logo-rps.png'), images = {}, B = [];
  const banding = bandingKelas(M0.mk, M0.smt, pembanding.concat(daftar.map(d => d.model)));
  for (let i = 0; i < daftar.length; i++) {
    const { model: M, tl } = daftar[i];
    const items = [...M.cplRows.map(r => ({ label: r.o.kode, persen: r.persen })), ...M.cpmkRows.map(r => ({ label: r.o.kode, persen: r.persen }))].filter(x => x.persen != null);
    let png = null; try { png = await grafikPng(items, M.target, `Persen mahasiswa ≥ ${M.ambang} per CPL dan CPMK · Kelas ${M.kelas || '-'}`); } catch (e) { png = null; }
    if (png) images['g' + i] = png;
    const prodiNama = (S.prodi.find(x => x.id === M.mk.prodi) || {}).nama || M.mk.prodi, kapr = kaprodiDari(S, M.mk.prodi).nama;
    const qr = {};
    try { const a = await qrPng(isiQrTtd('Ketua Program Studi', kapr, prodiNama, M)), d = await qrPng(isiQrTtd('dosen pengampu', pengesah.nama, prodiNama, M)); if (a) { images['qk' + i] = a; qr.kaprodi = 'qk' + i; } if (d) { images['qd' + i] = d; qr.dosen = 'qd' + i; } } catch (e) { /* tanda tangan tanpa QR */ }
    if (i) B.push({ k: 'br' });
    B.push(...blokKelas(M, { W, gambar: png ? 'g' + i : '', tl, pengesah, banding, qr }));
  }
  return buatDocx({ blocks: B, logo, images, landscape, margin: 794, footer: `Laporan Capaian Pembelajaran ${M0.mk.kode} · ${M0.smt}`, judul: `Laporan Capaian Pembelajaran ${M0.mk.nama}` });
}
