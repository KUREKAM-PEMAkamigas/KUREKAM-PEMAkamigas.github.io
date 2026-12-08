/* KUREKAM · Asisten (pemandu dan generator) kurikulum dan RPS.
   Generator berbasis aturan: menyusun kerangka dan rumusan awal sesuai Buku Pedoman, SN Dikti,
   LAM Teknik, IABEE, dan Taksonomi Bloom. Hasilnya selalu berstatus usulan dan bisa diedit.
   Isi keilmuan (pokok bahasan, pustaka, penelitian) tetap berasal dari dosen dan prodi. */
import { kartuPenetapan, pasangPenetapan } from '../penetapan.js';
import { gerbangAktif, periksaTahap, kunciTahap } from '../gerbang.js';
import { pegangTahap } from '../bentrok.js';
import { S, ctx, can, save, saveMany, addLog, esc, icon, toast, uid, openDrawer, closeDrawer, rerender } from '../app.js';
import { KELOMPOK, APP } from '../config.js';
import { kodeBaruMk, kodeBaku } from '../kode.js';
import { PRODI_DEF, CPL_T, PL_CPL, GBK, BOK, SPEC_CPL, VERB, OBJ, SUBV, KUNCI, ROT, SCI_SMT, kelompokKunci } from '../seed.js';
import { detect, ANJURAN_SMT } from '../bloom.js';
import { bobotRps, bobotWajib, matriksKomponen, porsiCplMk, modeCplOf } from '../bobotcpl.js';
import { ringkasIntegrasi } from '../riset.js';
import { rpsLengkap, sapLengkap, kodeBerikut, param, struktur, trace, progres, cekStruktur, cekTrace, byProdi, sksOf, durasi, rpsOf, integrasiOf, fmt } from '../rules.js';
import { usulanProdi, bolehSetuju, setujui, hapusSlotKosong } from '../usulan.js';
import { pilihMk } from './ajar.js';
import { perluDitangani, namaMenu } from '../temuan.js';
import { head, bar, pctColor, kTag, tanya, prodiName, ro } from './ui.js';
import { turunkanDok } from './dokgen.js';

const pad = (n) => String(n).padStart(2, '0');
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const prakOf = (m) => +m.P > +m.T;
const akad = (m) => !/magang|tugas akhir/i.test(m.kel);
const tanpaMampu = (t) => String(t || '').replace(/^\s*mampu\s+/i, '').replace(/\.\s*$/, '');
const frasa = (w, m) => { const o = OBJ[w] || (w === 'menyebutkan' ? 'pokok-pokok' : ''), n = m.nama.toLowerCase(); return `${w} ${/^prakti/.test(n) && /^(praktik|peralatan pada)$/.test(o) ? (o === 'praktik' ? '' : 'peralatan') : o} ${n}`.replace(/\s+/g, ' '); };
const CONTOH = /\[[^\]]{3,}\]/;   // isian contoh generator yang belum diganti
const KAT = Object.fromEntries(KELOMPOK.map(k => [k.id, k.iabee]));

/* =====================================================================
   A. CPMK dan Sub-CPMK
   ===================================================================== */
export function usulCpmk(m) {
  const prak = prakOf(m), smt = /capstone design iii/i.test(m.nama) ? 8 : m.smt;
  let verbs = (prak ? VERB.p : VERB.t)[smt] || VERB.t[6];
  if (/capstone/i.test(m.nama)) verbs = ['merancang', 'mengevaluasi'];
  const n = sksOf(m) <= 1 ? 1 : 2, cpl = m.cpl || [];
  const kodeBaru = []; 
  return Array.from({ length: n }, (_, i) => {
    const v = verbs[i], kode = kodeBerikut(S, 'cpmk', m.prodi, { pakai: kodeBaru }); kodeBaru.push(kode);
    return { id: uid(`${m.id}-CPMK`), mk: m.id, prodi: m.prodi, kode, usul: true, cpl: cpl.length ? [cpl[i % cpl.length]] : [],
      teks: `Mampu ${frasa(v, m)}${prak ? ' sesuai prosedur dan kaidah K3' : ''}.` };
  });
}
export function usulSub(m, c) {
  const v = (tanpaMampu(c.teks).split(/\s+/)[0] || '').toLowerCase(), sv = SUBV[v] || [v || 'menjelaskan', v || 'menerapkan'];
  const kodeBaru = [];
  return sv.map((w, j) => { const kode = kodeBerikut(S, 'sub', m.prodi, { cpmk: c, pakai: kodeBaru }); kodeBaru.push(kode); return { id: uid(`${c.id}-S`), cpmk: c.id, mk: m.id, prodi: m.prodi, kode, bobot: 0, usul: true,
    teks: `Mampu ${frasa(w, m)}: [pokok bahasan ${j + 1}].` }; });
}
function ratakanBobotSub(subs) { if (!subs.length) return; const b = Math.floor(100 / subs.length); subs.forEach((s, i) => { s.bobot = i === subs.length - 1 ? 100 - b * (subs.length - 1) : b; }); }

/* =====================================================================
   B. Asisten RPS
   ===================================================================== */
const AC = { rps: 'Komponen RPS menurut SN Dikti dan LAM Teknik butir 15', obe: 'Kurikulum OBE, IABEE kriteria 1 dan 2', bloom: 'Taksonomi Bloom, Buku Pedoman', pedoman: 'Buku Pedoman Kurikulum 2027', integ: 'SN Dikti standar proses, LAM Teknik (penelitian dan PkM)', vokasi: 'Karakter vokasi, IKU pembelajaran berbasis kasus dan proyek' };

/** Memeriksa satu RPS. Mengembalikan daftar temuan { k, butir, temuan, saran, acuan }. */
export function periksaRps(m, r) {
  const P = param(S), out = [], add = (k, butir, temuan, saran, acuan, lok) => out.push({ k, butir, temuan, saran, acuan, lok: lok || [] }), H = (h, l) => [{ l, a: { h } }], I = (f, l) => [{ l, a: { info: f } }];
  const cp = S.cpmk.filter(c => c.mk === m.id), subs = S.sub.filter(s => s.mk === m.id), hint = prakOf(m) ? 'P' : 'C';
  const peng = S.tugas.filter(t => t.mk === m.id);
  add(peng.length ? 'ok' : 'near', 'Dosen pengampu', peng.length ? `${peng.length} penugasan` : 'Belum ada penugasan dosen', 'Prodi menugaskan dosen di menu Penugasan dan Beban Dosen.', AC.rps, H('#beban', 'Menu Penugasan'));
  add((m.cpl || []).length ? 'ok' : m.usulanDosen ? 'near' : 'bad', 'CPL yang dibebankan', (m.cpl || []).length ? `${m.cpl.length} CPL` : m.usulanDosen ? 'MK usulan dari unggahan, CPL menunggu prodi' : 'Mata kuliah belum dibebani CPL', 'CPL ditetapkan Prodi di menu Mata Kuliah atau Matriks Keterlacakan.', AC.obe, H('#mk', 'Menu Mata Kuliah'));
  /* CPMK */
  if (!cp.length) add('bad', 'CPMK', 'Belum ada CPMK', 'CPMK dirumuskan Prodi. Asisten dapat membuat usulan dari CPL dan tingkat semester.', AC.obe, H('#cpmk', 'Menu CPMK'));
  else {
    const tak = cp.filter(c => { const b = detect(c.teks, hint); return !b || b.kabur; }), lepas = cp.filter(c => !(c.cpl || []).length);
    add(tak.length ? 'bad' : 'ok', 'Kata kerja CPMK', tak.length ? `${tak.length} CPMK tanpa kata kerja operasional terukur: ${tak.map(c => c.kode).join(', ')}` : 'Semua CPMK memakai kata kerja operasional', 'Awali dengan KKO terukur, misalnya menerapkan, menganalisis, mengoperasikan. Hindari memahami dan mengetahui.', AC.bloom, H('#cpmk', 'Menu CPMK'));
    add(lepas.length ? 'bad' : 'ok', 'CPMK terhubung ke CPL', lepas.length ? `${lepas.length} CPMK belum dihubungkan ke CPL: ${lepas.map(c => c.kode).join(', ')}` : 'Semua CPMK terhubung', 'Setiap CPMK mendukung paling sedikit satu CPL yang dibebankan.', AC.obe, H('#cpmk', 'Menu CPMK'));
    const rg = ANJURAN_SMT[m.smt], lv = cp.map(c => detect(c.teks, hint)).filter(b => b && b.d === 'C').map(b => b.n);
    if (rg && lv.length) { const mx = Math.max(...lv); add(mx < rg[0] ? 'near' : 'ok', 'Tingkat kognitif', `Tertinggi C${mx}, anjuran semester ${m.smt} C${rg[0]} sampai C${rg[1]}`, mx < rg[0] ? 'Naikkan paling sedikit satu CPMK ke tingkat yang dianjurkan agar progresi antarsemester terjaga.' : '', AC.bloom, H('#cpmk', 'Menu CPMK')); }
  }
  /* Sub-CPMK */
  if (!subs.length) add('bad', 'Sub-CPMK', 'Belum ada Sub-CPMK', 'Uraikan tiap CPMK menjadi kemampuan akhir per tahap belajar. Asisten dapat membuat usulan.', AC.rps, H('#cpmk', 'Menu CPMK'));
  else {
    /* Kurikulum 2023: bila prodi sudah punya Sub-CPMK, usulan dosen yang tersisa ditinjau prodi dan tidak ikut dihitung bobotnya */
    const usul = subs.filter(s => s.dosenIsi), resmi = subs.filter(s => !s.dosenIsi), dasar = resmi.length && usul.length ? resmi : subs;
    const tot = dasar.reduce((a, s) => a + (+s.bobot || 0), 0);
    add(Math.abs(tot - 100) > 0.5 ? 'bad' : 'ok', 'Bobot Sub-CPMK', `Total ${fmt(tot, 1)}%${dasar !== subs ? ' (Sub-CPMK prodi)' : ''}`, Math.abs(tot - 100) > 0.5 ? 'Jumlah bobot Sub-CPMK harus 100%.' : '', AC.pedoman, H('#cpmk', 'Menu CPMK'));
    if (resmi.length && usul.length) add('near', 'Usulan Sub-CPMK dosen', `${usul.length} usulan belum ditinjau prodi: ${usul.map(s => s.kode).join(', ')}`, 'Prodi meninjau di menu CPMK (Setujui, Gabungkan, Ubah, Tolak) atau menekan Sinkronkan. Dosen dapat memindahkan pertemuan ke Sub-CPMK prodi yang sesuai.', AC.obe, H('#cpmk', 'Menu CPMK'));
  }
  if (!r) { add('bad', 'Rencana pertemuan', 'RPS belum dibuat', 'Buat RPS 16 pertemuan, unggah RPS lama dari Word, atau pakai isi otomatis.', AC.rps); return out; }
  const per = r.pertemuan || [], non = per.filter(p => !p.ujian);
  const T0 = { tabel: true }, LP = (nums, f, awal = 'Pertemuan') => nums.map(n => ({ l: `${awal} ${n}`, a: { pert: per.findIndex(p => p.m === n), f } })).filter(x => x.a.pert >= 0), LS = (nums) => nums.map(n => ({ l: `SAP ${n}`, a: { sap: per.findIndex(p => p.m === n) } })).filter(x => x.a.sap >= 0);
  add(per.length === 16 ? 'ok' : 'bad', 'Jumlah pertemuan', `${per.length} pertemuan`, per.length === 16 ? '' : 'Satu semester 16 pertemuan termasuk UTS (pertemuan 8) dan UAS (pertemuan 16).', AC.pedoman, [{ l: 'Tabel pertemuan', a: T0 }]);
  add(per.some(p => p.ujian === 'UTS') && per.some(p => p.ujian === 'UAS') ? 'ok' : 'bad', 'UTS dan UAS', per.filter(p => p.ujian).map(p => `${p.ujian} pertemuan ${p.m}`).join(', ') || 'Belum ada', 'Tandai pertemuan 8 sebagai UTS dan pertemuan 16 sebagai UAS.', AC.pedoman, [{ l: 'Tabel pertemuan', a: T0 }]);
  const kosong = (f) => non.filter(p => !String(p[f] || '').trim()).map(p => p.m);
  [['materi', 'Materi Pembelajaran', 'bad', 'Isi pokok bahasan tiap pertemuan.', '_isi'], ['metode', 'Tatap muka (bentuk dan metode)', 'bad', 'Isi Tatap muka: bentuk, metode, TM, dan PT. Tombol Isi baris standar membantu.', '_tatap'], ['indikator', 'Indikator penilaian', 'near', 'Tulis bukti terukur ketercapaian Sub-CPMK.', '_indikator'], ['asesmen', 'Kriteria dan teknik asesmen', 'near', 'Pilih teknik asesmen; kriteria (rubrik) mengikuti otomatis.', '_teknik']].forEach(([f, n, k, s, fld]) => {
    const z = kosong(f); add(z.length ? k : 'ok', n, z.length ? `Kosong di pertemuan ${z.join(', ')}` : 'Terisi di semua pertemuan', z.length ? s : '', AC.rps, LP(z, fld));
  });
  const kurangInd = non.filter(p => (p.sub || []).length && String(p.indikator || '').split(/\n+/).filter(t => t.trim()).length < 3 * p.sub.length).map(p => p.m);
  add(kurangInd.length ? 'near' : 'ok', 'Indikator per Sub-CPMK', kurangInd.length ? `Kurang dari 3 indikator di pertemuan ${kurangInd.join(', ')}` : 'Tiga indikator atau lebih per Sub-CPMK', kurangInd.length ? 'Tulis tiga indikator untuk setiap Sub-CPMK, satu per baris. Bila satu pertemuan memuat dua Sub-CPMK, indikatornya enam.' : '', AC.rps, LP(kurangInd, '_indikator'));
  const tanpaSub = non.filter(p => !(p.sub || []).length).map(p => p.m), belum = subs.filter(s => !per.some(p => (p.sub || []).includes(s.id)));
  add(tanpaSub.length ? 'near' : 'ok', 'Pertemuan terhubung Sub-CPMK', tanpaSub.length ? `Belum terhubung di pertemuan ${tanpaSub.join(', ')}` : 'Semua terhubung', tanpaSub.length ? 'Pilih Sub-CPMK yang dicapai di tiap pertemuan.' : '', AC.obe, LP(tanpaSub, 'sub'));
  if (subs.length) add(belum.length ? 'bad' : 'ok', 'Sub-CPMK terjadwal', belum.length ? `${belum.length} Sub-CPMK belum dijadwalkan: ${belum.map(s => s.kode).join(', ')}` : 'Semua Sub-CPMK terjadwal', belum.length ? 'Setiap Sub-CPMK harus muncul paling sedikit di satu pertemuan.' : '', AC.obe, [{ l: 'Tabel pertemuan', a: T0 }]);
  /* panduan pembobotan: Sub-CPMK = Bloom × minggu efektif (Hamilton), porsi CPL, matriks komponen × Sub-CPMK, minggu efektif, ranah tinggi hanya pilihan ganda */
  if (subs.length) {
    const wj = bobotRps(S, m), wajib = bobotWajib(S, m.prodi), st = (ok) => ok ? 'ok' : (wajib ? 'bad' : 'near'), kd = (x) => x.kode || x.id;
    const beda = subs.filter(x => Math.abs((+x.bobot || 0) - (wj.sub[x.id] || 0)) > 0.5);
    add(st(!beda.length), 'Bobot Sub-CPMK menurut panduan', beda.length ? `${beda.length} Sub-CPMK belum sesuai skor Bloom × minggu efektif (mode ${wj.mode === 'top' ? 'Top-Down' : 'Bottom-Up'}): ${beda.slice(0, 4).map(x => `${kd(x)} ${fmt(+x.bobot || 0, 1)}% seharusnya ${fmt(wj.sub[x.id] || 0, 1)}%`).join('; ')}${beda.length > 4 ? '; dan lainnya' : ''}` : `Sesuai: Sj × Wj, jumlah tepat 100% (mode ${wj.mode === 'top' ? 'Top-Down' : 'Bottom-Up'})`, beda.length ? 'Tekan "Terapkan bobot panduan" pada laci Asisten. Bobot tidak dibagi rata, tetapi dihitung dari kedalaman Bloom dikali minggu efektif.' : '', AC.obe, []);
    if (wj.mode === 'top') {
      const por = porsiCplMk(S, m), cpmkSimp = {}; S.cpmk.filter(c => c.mk === m.id).forEach(c => { cpmkSimp[c.id] = subs.filter(x => x.cpmk === c.id).reduce((a, x) => a + (+x.bobot || 0), 0); });
      const dariCpmk = {}; S.cpmk.filter(c => c.mk === m.id).forEach(c => { const l = (c.cpl || []).filter(x => (m.cpl || []).includes(x)); l.forEach(x => { dariCpmk[x] = (dariCpmk[x] || 0) + cpmkSimp[c.id] / l.length; }); });
      const salah = Object.keys(por).filter(id => Math.abs((dariCpmk[id] || 0) - por[id]) > 1);
      add(st(!salah.length), 'Porsi CPL pada MK (Top-Down)', salah.length ? `Jumlah bobot CPMK tidak sama dengan porsi CPL: ${salah.map(id => `${(S.cpl.find(c => c.id === id) || {}).kode || id} ${fmt(dariCpmk[id] || 0, 1)}% seharusnya ${fmt(por[id], 1)}%`).join('; ')}` : `Sesuai porsi CPL: ${Object.keys(por).map(id => `${(S.cpl.find(c => c.id === id) || {}).kode || id} ${fmt(por[id], 1)}%`).join(', ')}`, salah.length ? 'Terapkan bobot panduan, atau ubah level I/R/M atau porsi CPL pada menu Peta kurikulum.' : '', AC.obe, H('#peta', 'Peta kurikulum'));
    }
    const bsimp = {}; subs.forEach(x => { bsimp[x.id] = +x.bobot || 0; });
    const mt = matriksKomponen(S, m.id, bsimp);
    if (mt) add(mt.galat < 0.5 ? 'ok' : 'near', 'Matriks komponen × Sub-CPMK', mt.galat < 0.5 ? `Seimbang: jumlah baris = bobot Sub-CPMK, jumlah kolom = bobot komponen (${mt.komp.length} komponen)` : `Belum seimbang (selisih ${fmt(mt.galat, 1)} poin)`, mt.galat < 0.5 ? '' : 'Pastikan bobot semua pertemuan berjumlah 100% dan tiap Sub-CPMK muncul di pertemuan berbobot.', AC.obe, [{ l: 'Tabel pertemuan', a: T0 }]);
    add(non.length >= 14 && non.length <= 16 ? 'ok' : 'near', 'Minggu efektif', `${non.length} pertemuan di luar UTS dan UAS`, non.length >= 14 && non.length <= 16 ? '' : 'Minggu efektif sebaiknya 14 sampai 16 agar bobot Sub-CPMK adil.', AC.pedoman, [{ l: 'Tabel pertemuan', a: T0 }]);
    const tinggi = subs.filter(x => (wj.Sj[x.id] || 0) >= 3).filter(x => { const t = per.filter(p => (p.sub || []).includes(x.id)).map(p => String(p.asesmen || '')).filter(Boolean); return t.length && t.every(a => /pilihan ganda|\bpg\b|multiple choice|hafal/i.test(a)) && !t.some(a => /studi kasus|proyek|laporan|uraian|esai|analisis|presentasi|rancang|desain|unjuk kerja|observasi|portofolio|praktik/i.test(a)); });
    if (tinggi.length) add('near', 'Ranah tinggi hanya pilihan ganda', `${tinggi.map(kd).join(', ')} bertingkat C4 ke atas tetapi hanya diukur dengan pilihan ganda atau hafalan`, 'Ukur dengan studi kasus, proyek, laporan, atau unjuk kerja agar sesuai tingkat Bloom.', AC.obe, []);
  }
  const bl = r.bahanList || [];
  if (bl.length) {
    const bkTanpa = bl.map((b, i) => ({ b, i })).filter(x => !(x.b.sub || []).length), subTanpa = subs.filter(x => !bl.some(b => (b.sub || []).includes(x.id)));
    const bkLepas = bl.map((b, i) => ({ b, i })).filter(x => (x.b.sub || []).length && !(x.b.sub || []).some(id => per.some(p => (p.sub || []).includes(id))));
    add(bkTanpa.length ? 'near' : 'ok', 'Bahan kajian terpetakan ke Sub-CPMK', bkTanpa.length ? `Bahan kajian nomor ${bkTanpa.map(x => x.i + 1).join(', ')} belum dipetakan` : 'Semua bahan kajian terpetakan', bkTanpa.length ? 'Di Deskripsi & pustaka, klik Sub-CPMK di bawah tiap bahan kajian.' : '', AC.obe, H('#cpmk', 'Bahan kajian (menu CPMK & Sub-CPMK)'));
    if (subs.length) add(subTanpa.length ? 'near' : 'ok', 'Sub-CPMK punya bahan kajian', subTanpa.length ? `${subTanpa.map(x => x.kode).join(', ')} belum ada bahan kajiannya` : 'Setiap Sub-CPMK punya bahan kajian', subTanpa.length ? 'Petakan paling sedikit satu bahan kajian untuk setiap Sub-CPMK, atau tambah bahan kajian yang kurang.' : '', AC.obe, H('#cpmk', 'Bahan kajian (menu CPMK & Sub-CPMK)'));
    if (bkLepas.length) add('near', 'Bahan kajian muncul di pertemuan', `Bahan kajian nomor ${bkLepas.map(x => x.i + 1).join(', ')} belum muncul di pertemuan mana pun`, 'Sub-CPMK pada bahan kajian ini belum dijadwalkan di pertemuan.', AC.obe, H('#cpmk', 'Bahan kajian (menu CPMK & Sub-CPMK)'));
  }
  const bobot = per.reduce((a, p) => a + (+p.bobot || 0), 0);
  add(Math.abs(bobot - 100) > 0.5 ? 'bad' : 'ok', 'Bobot penilaian', `Total ${fmt(bobot, 1)}%`, Math.abs(bobot - 100) > 0.5 ? 'Jumlah bobot seluruh pertemuan termasuk UTS dan UAS harus 100%. Pakai tombol Sesuaikan bobot.' : '', AC.rps, [{ l: 'Tabel pertemuan', a: T0 }, ...LP(per.map(p => p.m).slice(0, 0), 'bobot')]);
  [['deskripsi', 'Deskripsi mata kuliah', 'bad', 'deskripsi'], ['bahan', 'Bahan kajian', 'near', '_bahan'], ['pustaka', 'Pustaka', 'bad', '_pusU']].forEach(([f, n, k, fld]) => add(String(r[f] || '').trim() && !/^diisi dosen/i.test(r[f]) ? 'ok' : k, n, String(r[f] || '').trim() && !/^diisi dosen/i.test(r[f]) ? 'Terisi' : 'Belum diisi', f === 'pustaka' ? 'Tulis pustaka utama dan pendukung. Asisten tidak mengarang pustaka.' : 'Bisa diisi otomatis lalu disunting.', AC.rps, fld === '_bahan' ? [{ l: 'Bahan kajian (menu CPMK & Sub-CPMK)', a: { h: '#cpmk' } }] : [{ l: 'Deskripsi Singkat MK', a: { h: '#deskmk' } }]));
  if (String(r.pustaka || '').trim()) { const th = (r.pustaka.match(/\b(19|20)\d{2}\b/g) || []).map(Number), now = new Date().getFullYear(); if (th.length && !th.some(y => y >= now - 10)) add('near', 'Kemutakhiran pustaka', `Terbitan terbaru ${Math.max(...th)}`, 'Tambahkan paling sedikit satu pustaka atau standar terbitan sepuluh tahun terakhir.', AC.rps, [{ l: 'Deskripsi Singkat MK', a: { h: '#deskmk' } }]); }
  const ni = integrasiOf(r);
  const ri = ringkasIntegrasi(S, m, r);
  add('ok', 'Integrasi penelitian dan PKM', ni ? `${ni} pertemuan terintegrasi` : 'Tidak ada integrasi (opsional)', 'Tidak semua mata kuliah perlu terintegrasi. Bila ada, pilih penelitian atau PKM dari daftar di pertemuan terkait.', AC.integ);
  if (ri.bad.length || ri.near.length) add('near', 'Kecocokan integrasi dengan materi', ri.bad.length ? `Belum sesuai di pertemuan ${ri.bad.map(x => x.m).join(', ')}` : `Perlu dicek di pertemuan ${ri.near.map(x => x.m).join(', ')}`, 'Pilih penelitian atau PKM yang topiknya sesuai materi pertemuan, atau tulis kaitannya di kolom Kaitan dengan materi.', AC.integ, LP([...ri.bad, ...ri.near].map(x => x.m), 'riset'));
  const aktif = non.some(p => /kasus|case|proyek|project|problem|pbl|praktik|praktikum|simulasi/i.test(`${p.metode} ${p.tatap || ''}`));
  add(aktif ? 'ok' : 'near', 'Pembelajaran aktif', aktif ? 'Ada metode kasus, proyek, atau praktik' : 'Belum ada metode kasus, proyek, atau praktik', aktif ? '' : 'Masukkan case method, team-based project, atau praktik terbimbing pada beberapa pertemuan.', AC.vokasi, LP(non.slice(0, 4).map(p => p.m), '_tatap'));
  const sap = non.filter(p => !(p.sap && String(p.sap.inti || '').trim())).length;
  add(sap ? 'near' : 'ok', 'SAP', sap ? `${sap} pertemuan belum punya SAP` : 'SAP lengkap', sap ? 'Isi pendahuluan, kegiatan inti, penutup, dan media. Bisa diisi otomatis lalu disunting.' : '', AC.pedoman, LS(non.filter(p => !(p.sap && String(p.sap.inti || '').trim())).map(p => p.m)));
  const ctoh = [r.deskripsi, r.bahan, ...per.map(p => `${p.materi} ${p.indikator || ''}`), ...subs.map(s => s.teks), ...cp.map(c => c.teks)].filter(t => CONTOH.test(t || '')).length;
  if (ctoh) add('near', 'Isian contoh generator', `${ctoh} isian masih bertanda kurung siku`, 'Ganti teks dalam kurung siku, misalnya [pokok bahasan 1], dengan isi sebenarnya.', AC.rps, [{ l: 'Tabel pertemuan', a: T0 }, { l: 'Deskripsi & pustaka', a: { info: '_bahan' } }]);
  return out;
}

/** Mengisi bagian RPS yang kosong. timpa = true menyusun ulang seluruh rencana pertemuan. Mengembalikan { r, cpmk, sub, n }. */
export function lengkapiRps(m, r0, blankRps, timpa) {
  const P = param(S), prak = prakOf(m), campur = +m.T > 0 && +m.P > 0, dur = durasi(m, P);
  let n = 0; const baruC = [], baruS = [];
  let cp = S.cpmk.filter(c => c.mk === m.id);
  if (!cp.length && can('susun', { prodi: m.prodi })) { cp = usulCpmk(m); baruC.push(...cp); n += cp.length; }
  let subs = S.sub.filter(s => s.mk === m.id);
  cp.filter(c => !subs.some(s => s.cpmk === c.id)).forEach(c => { const u = usulSub(m, c); baruS.push(...u); n += u.length; });
  if (baruS.length) { subs = subs.concat(baruS); if (subs.every(s => !(+s.bobot))) ratakanBobotSub(subs); }
  const r = JSON.parse(JSON.stringify(r0 || blankRps(m))); delete r.cadangan;
  const isi = (o, k, v) => { if (v && (timpa || !String(o[k] || '').trim() || /^diisi dosen/i.test(o[k]))) { if (o[k] !== v) { o[k] = v; n++; } } };
  const cplKode = (m.cpl || []).map(id => (S.cpl.find(c => c.id === id) || {}).kode).filter(Boolean);
  isi(r, 'deskripsi', `Mata kuliah ${m.nama} (${m.T} SKS teori dan ${m.P} SKS praktik) diberikan pada semester ${m.smt}. Setelah mengikuti mata kuliah ini mahasiswa mampu ${cp.map(c => tanpaMampu(c.teks).replace(/^./, x => x.toLowerCase())).join(' serta ') || '[rumuskan kemampuan akhir]'}.${cplKode.length ? ` Mata kuliah ini mendukung ${cplKode.join(', ')}.` : ''}`);
  isi(r, 'bahan', [...(m.bk || []).map(id => (S.bk.find(b => b.id === id) || {}).nama).filter(Boolean), ...subs.map(s => tanpaMampu(s.teks))].join('; '));
  isi(r, 'syarat', (m.prasyarat || []).map(id => (S.mk.find(x => x.id === id) || {}).nama).filter(Boolean).join(', '));
  /* sebaran Sub-CPMK pada 14 pertemuan non-ujian, sebanding bobotnya */
  const non = r.pertemuan.filter(p => !p.ujian), urut = [];
  if (subs.length) { const tot = subs.reduce((a, s) => a + (+s.bobot || 1), 0) || 1; let acc = 0; subs.forEach((s, i) => { acc += (+s.bobot || 1) / tot * non.length; const sampai = i === subs.length - 1 ? non.length : Math.max(urut.length + 1, Math.round(acc)); while (urut.length < sampai && urut.length < non.length) urut.push(s); }); }
  const METT = ['Kuliah interaktif dan diskusi kelompok', 'Case method: pembahasan kasus lapangan migas', 'Kuliah interaktif, latihan terbimbing, dan diskusi', 'Team-based project: pengerjaan dan presentasi tugas kelompok'];
  non.forEach((p, i) => {
    const s = urut[i], topik = s ? tanpaMampu(s.teks) : '';
    if (timpa || !(p.sub || []).length) { if (s) { p.sub = [s.id]; n++; } }
    const s0 = S.sub.concat(baruS).find(x => x.id === (p.sub || [])[0]) || s, tp = s0 ? tanpaMampu(s0.teks) : topik;
    const met = prak ? 'Praktik terbimbing di laboratorium atau bengkel: demonstrasi, praktik berkelompok, dan pembahasan hasil' : campur ? `${METT[i % 4]}, dilanjutkan praktik terbimbing` : METT[i % 4];
    isi(p, 'materi', tp ? tp.replace(/^./, x => x.toUpperCase()) : '');
    isi(p, 'metode', met);
    isi(p, 'indikator', tp ? [`Ketepatan dalam ${tp}`, `Kelengkapan dan ketelitian dalam ${tp}`, 'Kemampuan mengaitkan topik ini dengan penerapannya di industri'].join('\n') : '');
    isi(p, 'asesmen', prak || campur ? 'Kriteria: rubrik unjuk kerja dan kepatuhan K3. Teknik: observasi praktik dan laporan' : `Kriteria: rubrik penilaian dan kunci jawaban. Teknik: ${i % 2 ? 'tugas tertulis' : 'kuis'}`);
    isi(p, 'tatap', `Bentuk: ${prak ? 'praktikum' : campur ? 'kuliah dan praktikum' : 'kuliah'}. Metode: ${met.toLowerCase()}. Waktu: ${+m.T ? `teori ${m.T} x ${P.menitTeori} menit` : ''}${campur ? ' dan ' : ''}${+m.P ? `praktik ${m.P} x ${dur} menit` : ''}. Penugasan terstruktur dan belajar mandiri sesuai topik pertemuan.`);
    p.sap = p.sap || {};
    isi(p.sap, 'pendahuluan', `Apersepsi${prak || campur ? ', pengarahan K3,' : ''} dan penyampaian tujuan pertemuan (10 menit)`);
    isi(p.sap, 'inti', prak ? 'Demonstrasi oleh dosen, praktik berkelompok, pengamatan dan pencatatan data, pembahasan hasil' : campur ? 'Penjelasan konsep, contoh penerapan, lalu praktik terbimbing dan pencatatan hasil' : 'Penjelasan konsep, contoh soal, dan diskusi kasus lapangan');
    isi(p.sap, 'penutup', 'Rangkuman, umpan balik, dan penugasan (10 menit)');
    isi(p.sap, 'media', prak || campur ? 'Peralatan laboratorium, lembar kerja, alat pelindung diri' : 'Proyektor, modul ajar, LMS');
  });
  r.pertemuan.filter(p => p.ujian).forEach(p => { if (timpa || !(p.sub || []).length) p.sub = subs.map(s => s.id); });
  /* bobot: hanya bila pertemuan non-ujian belum berbobot sama sekali */
  if (timpa || non.every(p => !(+p.bobot))) {
    r.pertemuan.filter(p => p.ujian).forEach(p => { if (timpa || !(+p.bobot)) p.bobot = p.ujian === 'UTS' ? 20 : 25; });
    const sisa = 100 - r.pertemuan.filter(p => p.ujian).reduce((a, p) => a + (+p.bobot || 0), 0), b = Math.floor(sisa / non.length * 10) / 10;
    non.forEach((p, i) => { p.bobot = i === non.length - 1 ? Math.round((sisa - b * (non.length - 1)) * 10) / 10 : b; }); n++;
  }
  if (n > 0) r.usulTinjau = true;
  return { r, cpmk: baruC, sub: baruS, semuaSub: subs, n };
}
/** Terapkan bobot Sub-CPMK menurut panduan (Sj × Wj, Hamilton, porsi CPL) ke data Sub-CPMK. Mengembalikan jumlah Sub-CPMK yang berubah. */
export async function terapkanBobotPanduan(m) {
  const w = bobotRps(S, m), ubah = S.sub.filter(x => x.mk === m.id && w.sub[x.id] != null && Math.abs((+x.bobot || 0) - w.sub[x.id]) > 1e-9).map(x => ({ ...x, bobot: w.sub[x.id] }));
  if (ubah.length) await saveMany('sub', ubah, `Terapkan bobot panduan ${m.nama}`);
  return ubah.length;
}
function sesuaikanBobot(r) {
  const tot = r.pertemuan.reduce((a, p) => a + (+p.bobot || 0), 0); if (!tot) return false;
  let acc = 0; r.pertemuan.forEach((p, i) => { p.bobot = i === r.pertemuan.length - 1 ? Math.round((100 - acc) * 10) / 10 : Math.round((+p.bobot || 0) / tot * 1000) / 10; acc += p.bobot; });
  return true;
}

const tabelTemuan = (ck) => `<div class="tbl-wrap" style="max-height:52vh"><table class="tbl"><thead><tr><th>Butir</th><th>Temuan</th><th>Saran pengisian</th><th>Perbaiki di</th><th>Acuan</th><th>Status</th></tr></thead><tbody>${ck.map(c => `<tr><td><b>${esc(c.butir)}</b></td><td>${esc(c.temuan)}</td><td class="small">${esc(c.k === 'ok' ? '' : c.saran)}</td><td>${c.k === 'ok' ? '' : (c.lok || []).map(x => `<button class="btn sm lok" data-lok="${esc(JSON.stringify(x.a))}">${esc(x.l)}</button>`).join(' ')}</td><td class="small muted">${esc(c.acuan)}</td><td>${kTag(c.k)}</td></tr>`).join('')}</tbody></table></div>`;

/** Menuju lokasi perbaikan: menu lain, editor Deskripsi & pustaka, lembar Pertemuan, editor SAP, atau tabel pertemuan. */
export function menujuLokasi(a) {
  closeDrawer();
  if (a.h) { location.hash = a.h; return; }
  const sorot = (el) => { if (!el) return; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('sorot'); setTimeout(() => el.classList.remove('sorot'), 3500); };
  const fokus = (f) => setTimeout(() => { const el = f && document.querySelector(`.drawer [name="${f}"], .drawer [data-list="${f}"], .drawer [data-multi="${f}"]`); sorot(el && el.closest('.field')); }, 300);
  const tutup = () => toast('RPS ini tidak dapat diubah dari akun ini atau sedang berstatus disahkan.');
  if (a.tabel) { sorot(document.querySelector('.rps-cq')); return; }
  if (a.info) { const b = document.querySelector('#ed-info'); if (!b) return tutup(); b.click(); fokus(a.info); return; }
  if (a.sap != null) { const b = document.querySelector(`[data-sap="${a.sap}"]`); if (!b) return tutup(); b.click(); return; }
  if (a.pert != null) { const tr = document.querySelector(`tr.click[data-i="${a.pert}"]`); if (!tr) return tutup(); tr.click(); fokus(a.f); }
}

/** Laci Asisten RPS. blankRps disuplai halaman RPS agar bentuk data seragam. */
export function bukaAsistenRps(m, draw, blankRps) {
  const r = rpsOf(S, m.id), ck = periksaRps(m, r);
  const boleh = can('rps', { prodi: m.prodi, mk: m.id }) && (!r || r.status !== 'disahkan' || ctx.role !== 'dosen');
  const n = { ok: ck.filter(c => c.k === 'ok').length, near: ck.filter(c => c.k === 'near').length, bad: ck.filter(c => c.k === 'bad').length };
  openDrawer(`<div class="card-h"><span class="ico-badge" style="--c:#f5a524">${icon('spark')}</span><div><h3>Asisten RPS</h3><div class="sub">${esc(m.nama)} · semester ${m.smt} · ${m.T}T + ${m.P}P</div></div><div class="sp"></div><button class="btn ghost" data-close>${icon('close')}</button></div>
    <div class="legend" style="margin:6px 0 10px"><span><i class="dot" style="--c:#10b981"></i>${n.ok} sesuai</span><span><i class="dot" style="--c:#f5a524"></i>${n.near} perlu perhatian</span><span><i class="dot" style="--c:#f0616d"></i>${n.bad} belum sesuai</span></div>
    ${tabelTemuan(ck)}
    <p class="small muted" style="margin-top:10px">Isi otomatis menyusun kerangka sesuai aturan (16 pertemuan, sebaran Sub-CPMK, metode, asesmen, bobot, SAP). Pokok bahasan, pustaka, serta judul penelitian dan PKM tetap diisi dosen. Semua hasil bisa disunting dengan mengklik baris pertemuan.</p>
    <div class="drawer-act">${boleh ? `<button class="btn pri" id="as-isi">${icon('spark')} Isi otomatis bagian yang kosong</button><button class="btn" id="as-bobot">Sesuaikan bobot ke 100%</button><button class="btn" id="as-bobotp">Terapkan bobot panduan</button><button class="btn danger" id="as-ulang">Susun ulang seluruh pertemuan</button>${r && r.cadangan ? '<button class="btn" id="as-batal">Batalkan tindakan Asisten terakhir</button>' : ''}` : ro()}<div class="sp"></div><button class="btn ghost" data-close>Tutup</button></div>`, (dr) => {
    const jalankan = async (timpa) => {
      const sebelum = r ? JSON.parse(JSON.stringify(r)) : null; if (sebelum) delete sebelum.cadangan;
      const h = lengkapiRps(m, r, blankRps, timpa);
      if (sebelum && h.n) h.r.cadangan = JSON.stringify(sebelum);
      if (h.cpmk.length) await saveMany('cpmk', h.cpmk);
      if (h.sub.length) await saveMany('sub', h.semuaSub);
      if (h.r.status === 'disahkan') h.r.status = 'draf'; turunkanDok(h.r);
      await save('rps', h.r, `Asisten RPS ${timpa ? 'menyusun ulang' : 'melengkapi'} ${m.nama}`);
      await terapkanBobotPanduan(m);
      toast(h.n ? `${h.n} isian ditambahkan sebagai usulan. Baca, sunting, lalu setujui sebelum RPS diajukan.` : 'Tidak ada bagian kosong yang bisa diisi otomatis.');
      draw(); bukaAsistenRps(m, draw, blankRps);
    };
    const q = (s) => dr.querySelector(s);
    dr.querySelectorAll('[data-lok]').forEach(b => { b.onclick = () => menujuLokasi(JSON.parse(b.dataset.lok)); });
    if (q('#as-isi')) q('#as-isi').onclick = () => jalankan(false);
    if (q('#as-batal')) q('#as-batal').onclick = async () => { if (!(await tanya('Isi RPS dikembalikan ke keadaan sebelum tindakan Asisten terakhir. Perubahan yang Anda ketik sesudahnya ikut hilang. CPMK dan Sub-CPMK usulan yang sempat dibuat tidak dihapus. Lanjutkan?', 'Batalkan'))) return; const o = JSON.parse(r.cadangan); await save('rps', o, `Batalkan tindakan Asisten RPS ${m.nama}`); draw(); bukaAsistenRps(m, draw, blankRps); };
    if (q('#as-ulang')) q('#as-ulang').onclick = async () => { if (await tanya('Seluruh rencana pertemuan, bobot, dan SAP mata kuliah ini diganti dengan usulan baru. Deskripsi dan bahan kajian juga ditulis ulang. Pustaka tidak diubah. Lanjutkan?', 'Susun ulang')) jalankan(true); };
    if (q('#as-bobotp')) q('#as-bobotp').onclick = async () => { if (!r) { toast('RPS belum dibuat.'); return; } const n = await terapkanBobotPanduan(m); if (r.status === 'disahkan' && n) { r.status = 'draf'; await save('rps', r, `Terapkan bobot panduan RPS ${m.nama}`); } toast(n ? `Bobot ${n} Sub-CPMK diperbarui menurut panduan (Bloom × minggu efektif).` : 'Bobot sudah sesuai panduan.'); draw(); bukaAsistenRps(m, draw, blankRps); };
    if (q('#as-bobot')) q('#as-bobot').onclick = async () => { if (!r) { toast('RPS belum dibuat.'); return; } if (!sesuaikanBobot(r)) { toast('Bobot masih kosong. Pakai isi otomatis.'); return; } if (r.status === 'disahkan') r.status = 'draf'; await save('rps', r, `Sesuaikan bobot RPS ${m.nama}`); draw(); bukaAsistenRps(m, draw, blankRps); };
  }, true);
}

/* =====================================================================
   C. Asisten Kurikulum (halaman untuk Prodi)
   ===================================================================== */
const defProdi = (pid) => PRODI_DEF.find(p => p.id === pid);
const bidangOf = (p) => (p && p.bidang) || (defProdi(p && p.id) || {}).d || '';

/** MK kunci institusi yang seharusnya ada di prodi ini: [smt, nama, T, P, jenis]. */
function kunciProdi(pid) {
  const out = [];
  Object.entries(KUNCI).forEach(([s, a]) => a.forEach(([n, T, Pp, jk]) => out.push([+s, n, T, Pp, jk])));
  ROT.forEach(([n, T, Pp, a, sa, b, sb]) => { if (a.includes(pid)) out.push([sa, n, T, Pp, 'Kunci bergilir']); else if (b.includes(pid)) out.push([sb, n, T, Pp, 'Kunci bergilir']); });
  Object.entries(SCI_SMT[pid] || {}).forEach(([n, [s, T, Pp]]) => out.push([s, n, T, Pp, 'Kunci prodi']));
  return out;
}
const kodeBaru = (pid, o, tambah = 0) => { const k = kodeBaruMk(byProdi(S.mk, pid), { ...o, prodi: pid }); return kodeBaku(o.nama) ? k : k.slice(0, 3) + String(+k.slice(3) + tambah).padStart(3, '0'); };
const mkBaru = (pid, o, i) => ({ id: uid(`${pid}-MK`), prodi: pid, kode: kodeBaru(pid, o, i), prasyarat: [], lokasi: +o.P > +o.T ? 'Laboratorium' : 'Kampus', kunci: '', bk: [], cpl: [], usul: true, kat: KAT[o.kel], ...o });

const GEN = {
  async visi(pid, bidang) {
    const p = S.prodi.find(x => x.id === pid), d = defProdi(pid); let n = 0;
    if (bidang && p.bidang !== bidang) { p.bidang = bidang; n++; }
    if (!String(p.visiKeilmuan || '').trim()) { p.visiKeilmuan = `Menjadi program studi ${p.jenjang === 'D3' ? 'diploma tiga' : 'sarjana terapan'} yang unggul dan berstandar internasional di bidang ${bidang}, berwawasan keselamatan dan transisi energi.`; n++; }
    if (n) await save('prodi', p);
    if (!byProdi(S.pl, pid).length) {
      const nama = (d && d.pl) || ['Teknolog atau tenaga ahli terapan', 'Supervisor operasi lapangan', 'Perencana dan technopreneur'];
      const pl = nama.map((x, i) => ({ id: `${pid}-PL${i + 1}`, prodi: pid, kode: `PL${i + 1}`, nama: x, usul: true, teks: `Lulusan berperan sebagai ${x.toLowerCase()} yang kompeten, berintegritas, dan mampu beradaptasi dengan teknologi di bidang ${bidang}.` }));
      await saveMany('pl', pl); n += pl.length;
    }
    return n;
  },
  async cpl(pid, bidang) {
    const ada = byProdi(S.cpl, pid), pl = byProdi(S.pl, pid).sort((a, b) => a.kode.localeCompare(b.kode));
    const ranahAda = new Set(ada.map(c => c.ranah));
    const kodeBaru = [];
    const baru = CPL_T.filter(([ranah, k]) => !ada.length || (!ranahAda.has(ranah) && !ada.some(c => c.kode === k)))
      .map(([ranah, k, t, ia]) => { const kode = kodeBerikut(S, 'cpl', pid, { pakai: kodeBaru }); kodeBaru.push(kode); return ({ id: `${pid}-${k}${ada.some(c => c.id === `${pid}-${k}`) ? '-' + uid('u') : ''}`, prodi: pid, kode, sn: k.replace(/^([A-Z]+)(\d+)$/, (_, a, b) => a + b.padStart(2, '0')), ranah, teks: t.replace('{d}', bidang), iabee: ia, usul: true, pl: PL_CPL.map((a, i) => a.includes(k) && pl[i] ? pl[i].id : null).filter(Boolean) }); });
    if (baru.length) await saveMany('cpl', baru);
    /* CPL lama yang belum terhubung profil lulusan dihubungkan ke profil pertama */
    return baru.length;
  },
  async bk(pid) {
    let n = 0; const d = defProdi(pid), p = S.prodi.find(x => x.id === pid);
    if (!byProdi(S.bok, pid).length) { const b = BOK.map(([nm, s], i) => ({ id: `${pid}-BOK${i + 1}`, prodi: pid, kode: `BOK${i + 1}`, nama: i === 2 ? `Keilmuan Inti ${p.nama}` : nm, sumber: s, usul: true })); await saveMany('bok', b); n += b.length; }
    if (!byProdi(S.bk, pid).length) {
      const bok = byProdi(S.bok, pid).sort((a, b) => a.kode.localeCompare(b.kode)), cid = (k) => (byProdi(S.cpl, pid).find(c => c.kode === k) || {}).id;
      const bid = (i) => (bok[i - 1] || bok[0] || {}).id || '';
      const bk = GBK.map(([nm, b, c], i) => ({ id: `${pid}-BK${pad(i + 1)}`, prodi: pid, kode: `BK${pad(i + 1)}`, nama: nm, bok: bid(b), kedalaman: ['C3', 'C2', 'C3', 'A3', 'C6', 'C4'][i], cpl: c.map(cid).filter(Boolean), usul: true }));
      ((d && d.bk) || []).forEach(([nm, b], i) => bk.push({ id: `${pid}-BK${pad(i + 7)}`, prodi: pid, kode: `BK${pad(i + 7)}`, nama: nm, bok: bid(b), kedalaman: b === 2 ? 'C3' : (i % 2 ? 'C5' : 'C4'), cpl: (SPEC_CPL[i] || []).map(cid).filter(Boolean), usul: true }));
      await saveMany('bk', bk); n += bk.length;
    }
    return n;
  },
  async kunci(pid) {
    const ada = new Set(byProdi(S.mk, pid).map(m => norm(m.nama))), bk = byProdi(S.bk, pid);
    const cariBk = (n) => { const s = n.toLowerCase(); const rx = s.includes('k3') ? /k3/i : /matematika|statistika/.test(s) ? /matematika/i : /fisika|kimia|termodinamika|mekanika fluida|rangkaian/.test(s) ? /sains/i : /capstone|tugas akhir/.test(s) ? /perancangan|proyek/i : /magang/.test(s) ? /manajemen/i : /karakter|kebangsaan/i; return bk.find(b => rx.test(b.nama)); };
    const mkAda = byProdi(S.mk, pid), sudah = (jk, n) => ada.has(norm(n)) || mkAda.some(m => (jk && m.kunci === jk) || (norm(n).length > 6 && (norm(m.nama).includes(norm(n)) || norm(n).includes(norm(m.nama)) && norm(m.nama).length > 6)));
    const baru = kunciProdi(pid).filter(([, n, , , jk]) => !sudah(jk, n)).map(([smt, nama, T, Pp, jk], i) => { const b = cariBk(nama); return mkBaru(pid, { smt, nama, T, P: Pp, kel: kelompokKunci(nama), kunci: jk, bk: b ? [b.id] : [], cpl: b ? (b.cpl || []).slice(0, 2) : [], ...(/magang/i.test(nama) ? { lokasi: 'Industri' } : {}) }, i); });
    if (baru.length) await saveMany('mk', baru);
    return baru.length;
  },
  /** Mengisi sisa ruang SKS semester 1 sampai 6 dengan slot MK usulan bernama bahan kajian inti prodi. */
  async slot(pid) {
    const P = param(S), R = struktur(S, pid), bok = byProdi(S.bok, pid);
    const inti = byProdi(S.bk, pid).filter(b => !GBK.some(([n]) => n === b.nama));
    const baru = []; let bi = 0, adaTi = R.ti > 0;
    for (let s = 1; s <= 6; s++) {
      const k = P.kerangka[s], x = R.smt[s]; if (!k || k[1] == null) continue;
      let Tt = Math.round((k[1] + k[2]) / 2); if (k[0] - Tt > k[4]) Tt = k[0] - k[4]; if (k[0] - Tt < k[3]) Tt = k[0] - k[3];
      const perlu = k[0] - x.sks; if (perlu <= 0) continue;
      let remT = Math.min(perlu, Math.max(0, Tt - x.T)), remP = perlu - remT;
      const lebih = x.P + remP - k[4]; if (lebih > 0) { remP -= lebih; remT += lebih; }
      /* MK teori 2 SKS dan MK praktik 1 sampai 2 SKS dipisah; digabung bila melebihi batas jumlah MK, dipecah bila kurang */
      const slots = []; let t = remT, q = remP;
      while (t > 0) { const a = t === 3 ? 3 : Math.min(2, t); slots.push([a, 0]); t -= a; }
      while (q > 0) { const a = q === 3 ? 3 : Math.min(2, q); slots.push([0, a]); q -= a; }
      while (x.n + slots.length > k[6]) { const i = slots.findIndex(z => z[0] && !z[1]), j = slots.findIndex(z => z[1] && !z[0]); if (i < 0 || j < 0) break; slots[i] = [slots[i][0], slots[j][1]]; slots.splice(j, 1); }
      while (x.n + slots.length < k[5]) { const j = slots.findIndex(z => !z[0] && z[1] >= 2); if (j < 0) break; const v = slots[j][1]; slots.splice(j, 1, [0, v - 1], [0, 1]); }
      let it = 0, ip = 0, no = 0; const awal = bi;
      slots.forEach(([T, Pp]) => {
        const b = inti.length ? inti[(awal + (T ? it++ : ip++)) % inti.length] : null, dasar = b && /dasar keteknikan/i.test((bok.find(o => o.id === b.bok) || {}).nama || '');
        no++;
        if (!adaTi && !T && s <= 3) { adaTi = true; baru.push(mkBaru(pid, { smt: s, nama: `[Usulan] Praktik Aplikasi Komputer dan Pemrograman Dasar (S${s}.${no})`, T, P: Pp, kel: 'MBE - basic engineering', kat: 'Teknologi informasi', bk: b ? [b.id] : [], cpl: b ? (b.cpl || []).slice(0, 2) : [] }, baru.length)); return; }
        baru.push(mkBaru(pid, { smt: s, nama: `[Usulan] ${T ? '' : 'Praktik '}${b ? b.nama : 'Mata Kuliah Kompetensi'} (S${s}.${no})`, T, P: Pp, kel: dasar ? 'MBE - basic engineering' : 'MKK - kompetensi penciri', bk: b ? [b.id] : [], cpl: b ? (b.cpl || []).slice(0, 2) : [] }, baru.length));
      });
      bi += Math.max(it, ip);
    }
    if (baru.length) await saveMany('mk', baru);
    return baru.length;
  },
  async lacak(pid) {
    const ubah = [];
    byProdi(S.mk, pid).filter(akad).filter(m => !(m.cpl || []).length && (m.bk || []).length).forEach(m => { const c = Array.from(new Set((m.bk || []).flatMap(id => (S.bk.find(b => b.id === id) || {}).cpl || []))).slice(0, 3); if (c.length) { m.cpl = c; ubah.push(m); } });
    if (ubah.length) await saveMany('mk', ubah);
    const pl = byProdi(S.pl, pid)[0], cu = pl ? byProdi(S.cpl, pid).filter(c => !(c.pl || []).length) : [];
    cu.forEach(c => { c.pl = [pl.id]; }); if (cu.length) await saveMany('cpl', cu);
    return ubah.length + cu.length;
  },
  async cpmk(pid) {
    const mk = byProdi(S.mk, pid).filter(akad), c0 = [], s0 = [];
    mk.filter(m => (m.cpl || []).length && !S.cpmk.some(c => c.mk === m.id)).forEach(m => c0.push(...usulCpmk(m)));
    if (c0.length) await saveMany('cpmk', c0);
    mk.forEach(m => { const cp = S.cpmk.filter(c => c.mk === m.id), lama = S.sub.filter(s => s.mk === m.id), baru = []; cp.filter(c => !lama.some(s => s.cpmk === c.id)).forEach(c => baru.push(...usulSub(m, c))); if (baru.length) { const all = lama.concat(baru); if (all.every(s => !(+s.bobot))) ratakanBobotSub(all); s0.push(...(lama.every(s => !(+s.bobot)) ? all : baru)); } });
    if (s0.length) await saveMany('sub', s0);
    return c0.length + s0.length;
  }
};

let bidangInp = null;
export default function asistenView(el) {
  const pid = ctx.prodi, p = S.prodi.find(x => x.id === pid) || {}, ed = can('susun', { prodi: pid });
  const P = param(S), t = trace(S, pid), R = struktur(S, pid), g = progres(S, pid);
  const ck = cekStruktur(S, pid).concat(cekTrace(S, pid)), nb = ck.filter(c => c.k === 'bad').length, nn = ck.filter(c => c.k === 'near').length;
  const bidang = bidangInp != null ? bidangInp : bidangOf(p);
  const ranah = ['S', 'P', 'KU', 'KK'].filter(x => !t.cpl.some(c => c.ranah === x));
  const cplKabur = t.cpl.filter(c => { const b = detect(c.teks, c.ranah === 'S' ? 'A' : 'C'); return !b || b.kabur; });
  const kunci = kunciProdi(pid), adaMk = new Set(t.mk.map(m => norm(m.nama))), kunciKurang = kunci.filter(([, n]) => !adaMk.has(norm(n)));
  const usulMk = t.mk.filter(m => m.usul && CONTOH.test(m.nama)), intiBk = t.bk.filter(b => !GBK.some(([n]) => n === b.nama));
  const smtRows = [1, 2, 3, 4, 5, 6, 7, 8].map(s => { const k = P.kerangka[s], x = R.smt[s]; return { s, k, x, sisa: k[0] - x.sks }; });
  const sisaTot = smtRows.filter(r => r.s <= 6).reduce((a, r) => a + Math.max(0, r.sisa), 0);
  const mkA = t.mk.filter(akad), tanpaCpmk = t.mkNoCpmk.length, rpsAda = mkA.filter(m => rpsOf(S, m.id)).length;
  const tanpaSubMk = Array.from(new Set(t.cpmkNoSub.map(c => c.mk))).map(id => t.mk.find(m => m.id === id)).filter(Boolean);
  const rpsBlm = mkA.filter(m => { const r = rpsOf(S, m.id); return !r || r.status === 'draf' || rpsLengkap(r) < 99; }), sapBlm = mkA.filter(m => { const r = rpsOf(S, m.id); return !r || sapLengkap(r) < 99; });
  const jml = (a, x) => a.length ? `${a.length} ${x}` : 'Buka menu';
  const smtBeda = [1, 2, 3, 4, 5, 6, 7, 8].filter(sm => R.smt[sm].sks !== P.kerangka[sm][0]);
  const aksiTahap = [
    { h: '#visi', ket: String(p.visiKeilmuan || '').trim() ? 'Buka menu' : 'Isi visi keilmuan' },
    { h: '#visi', ket: t.pl.length < 3 ? `Tambah profil (${t.pl.length}/3)` : 'Buka menu' },
    { h: '#cpl', ket: t.cplNoPl.length ? jml(t.cplNoPl, 'CPL tanpa profil') : 'Buka menu' },
    { h: '#bk', ket: t.bkNoMk.length ? jml(t.bkNoMk, 'bahan kajian belum dipakai MK') : 'Buka menu' },
    { h: '#mk', ket: R.n < P.mkProdiMin ? `MK ${R.n}/${P.mkProdiMin}` : 'Buka menu' },
    { h: '#peta', ket: smtBeda.length ? `Semester ${smtBeda.join(', ')} belum sesuai kerangka` : 'Buka menu' },
    { h: '#matriks', ket: t.cplNoMk.length ? jml(t.cplNoMk, 'CPL tanpa MK') : 'Buka menu' },
    { h: '#cpmk', mk: (t.mkNoCpmk[0] || {}).id, ket: jml(t.mkNoCpmk, 'MK belum ada CPMK') },
    { h: '#cpmk', mk: (tanpaSubMk[0] || {}).id, ket: jml(tanpaSubMk, 'MK belum ada Sub-CPMK') },
    { h: '#rps', mk: (rpsBlm[0] || {}).id, ket: jml(rpsBlm, 'MK belum ada RPS lengkap') },
    { h: '#rps', mk: (sapBlm[0] || {}).id, ket: jml(sapBlm, 'MK belum ada SAP lengkap') }];
  const tindakan = perluDitangani(S, pid).slice(0, 8);
  const st = (ok, near) => kTag(ok ? 'ok' : near ? 'near' : 'bad');
  const li = (a) => a.filter(Boolean).map(x => `<li>${x}</li>`).join('');
  const tombol = (id, teks, aktif = true) => ed ? `<button class="btn pri sm" data-gen="${id}" ${aktif ? '' : 'disabled'}>${icon('spark')} ${teks}</button>` : '';
  const langkah = (no, judul, status, isi, aksi, c) => `<div class="card" style="margin-top:14px"><div class="card-h"><span class="ico-badge" style="--c:${c}"><b>${no}</b></span><div><h3>${judul}</h3></div><div class="sp"></div>${status}</div><ul class="small" style="margin:8px 0 10px 18px;line-height:1.6">${isi}</ul><div class="filters">${aksi}</div></div>`;

  const kartuGerbang = () => {
    if (!gerbangAktif(S)) return '';
    const hs = periksaTahap(S, pid), tujuan = { 1: '#visi', 2: '#mk', 3: '#cpmkprodi', 4: '#cpmk', 5: '#pi', 6: '#asisten' };
    const ubin = hs.map(t => { const kn = t.no < 6 ? kunciTahap(S, pid, t.no) : (hs.slice(0, 5).some(x => !x.hijau) ? { merah: 1 } : null);
      const c = t.no === 6 ? (t.terbuka ? '#10b981' : '#94a3b8') : t.merah ? '#b42335' : kn ? '#94a3b8' : '#10b981';
      const ket = t.no === 6 ? (t.terbuka ? 'Siap ditetapkan' : 'Menunggu tahap 1 sampai 5') : t.merah ? `${t.merah} butir merah` : kn ? 'Terkunci' : `Sesuai${t.kuning ? `, ${t.kuning} peringatan` : ''}`;
      return `<a href="${tujuan[t.no]}" style="display:block;color:inherit;text-decoration:none;border-left:4px solid ${c};padding:8px 10px;background:var(--bg2,#f6f7f9);border-radius:8px"><small>Tahap ${t.no}${(pegangTahap(pid, t.no) || {}).nama ? ' · PIC: ' + esc(pegangTahap(pid, t.no).nama) : ''}</small><div><b>${esc(t.nama)}</b></div><div class="small" style="color:${c}">${esc(ket)}</div></a>`; }).join('');
    return `<div class="card" style="margin-top:14px">${head('Pintu tahap kurikulum', 'Kerjakan berurutan. Tahap berikutnya terbuka bila tahap sebelumnya tidak punya butir merah.', 'check', '#b42335', '')}<div class="grid g3 mini" style="gap:8px;margin-top:8px">${ubin}</div></div>`;
  };
  el.innerHTML = `
  ${kartuGerbang()}
  ${kartuPenetapan(pid)}
  <div class="card" style="margin-top:14px">${head('Asisten Kurikulum ' + esc(pid), esc(prodiName()) + ' · pemandu langkah demi langkah dan pembuat usulan otomatis', 'spark', '#f5a524', ed ? '' : ro())}
    <p class="small" style="margin:6px 0 10px">Ikuti tujuh langkah di bawah. Di tiap langkah prodi boleh mengisi sendiri lewat menunya, atau menekan tombol usulan otomatis lalu menyunting hasilnya. Usulan otomatis hanya menambah bagian yang masih kosong dan tidak pernah menimpa isian prodi. Rumusan mengikuti Buku Pedoman Kurikulum ${APP.tahunKurikulum}, SN Dikti, LAM Teknik, IABEE, dan Taksonomi Bloom.</p>
    <div class="grid g4 mini">${g.tahap.map((x, i) => { const a = aksiTahap[i]; return `<a class="tahap-k" href="${a.h}" data-tk="${i}" title="${esc(a.ket)}" style="display:block;color:inherit;text-decoration:none"><small>${x.n}</small><b>${x.v}%</b>${bar(x.v, pctColor(x.v))}<div class="small ${x.v >= 99 ? 'muted' : ''}" style="margin-top:4px;color:${x.v >= 99 ? '' : '#b42335'}">${x.v >= 99 ? 'Sudah lengkap' : esc(a.ket) + ' ›'}</div></a>`; }).join('')}</div>
    ${tindakan.length ? `<h4 style="margin:14px 0 6px">Perlu ditangani lebih dulu (${tindakan.length}${ck.length > tindakan.length ? ' teratas' : ''})</h4><div class="tbl-wrap"><table class="tbl"><tbody>${tindakan.map((c, i) => `<tr class="click" data-tn="${i}"><td>${kTag(c.k)}</td><td><b>${esc(c.label)}</b><div class="small muted" style="white-space:normal">${esc(c.val)} · seharusnya ${esc(c.target)}</div></td><td class="small muted">${esc(namaMenu(c.p.h))} ›</td></tr>`).join('')}</tbody></table></div><div class="small muted" style="margin-top:4px">Klik baris untuk menuju menunya. Penjelasan lengkap tiap butir ada di <a href="#periksa">Pemeriksa Kurikulum</a>.</div>` : ''}
    <div class="field" style="margin-top:12px;max-width:640px"><label>Bidang keahlian prodi (dipakai dalam rumusan visi, profil lulusan, dan CPL)</label><input class="inp" id="as-bidang" value="${esc(bidang)}" placeholder="Contoh: operasi produksi sumur dan fasilitas produksi migas" ${ed ? '' : 'disabled'}></div>
  </div>
  ${langkah(1, 'Visi keilmuan dan profil lulusan', st(String(p.visiKeilmuan || '').trim() && t.pl.length >= 3, t.pl.length > 0), li([
    String(p.visiKeilmuan || '').trim() ? 'Visi keilmuan sudah diisi.' : 'Visi keilmuan belum diisi. Visi keilmuan menyebut kekhasan bidang prodi, umum tanpa angka dan tahun, dan searah visi institusi (LAM Teknik butir 1 sampai 3). Target terukur ditulis pada tujuan prodi.',
    `${t.pl.length} profil lulusan. Anjuran paling sedikit 3 profil yang dirumuskan bersama pemangku kepentingan dan didukung tracer study (LAM Teknik butir 13 dan 52).`,
    t.plNoCpl.length ? `${t.plNoCpl.length} profil lulusan belum didukung CPL.` : '']), tombol('visi', 'Buat usulan visi dan profil lulusan', !!bidang.trim()) + `<a class="btn sm ghost" href="#visi">Buka menu Visi dan Profil Lulusan</a>`, '#10b981')}
  ${langkah(2, 'Capaian pembelajaran lulusan', st(t.cpl.length >= 8 && !ranah.length && !cplKabur.length && !t.cplNoPl.length, t.cpl.length > 0), li([
    `${t.cpl.length} rumusan CPL. Anjuran 8 sampai 12 rumusan agar tiap CPL bisa diukur.`,
    ranah.length ? `Ranah yang belum ada: ${ranah.map(x => ({ S: 'sikap', P: 'pengetahuan', KU: 'keterampilan umum', KK: 'keterampilan khusus' })[x]).join(', ')}. CPL memuat sikap, pengetahuan, keterampilan umum, dan keterampilan khusus (SN Dikti, KKNI jenjang 6).` : 'Empat ranah CPL sudah lengkap.',
    cplKabur.length ? `${cplKabur.length} CPL belum diawali kata kerja operasional terukur: ${cplKabur.map(c => c.kode).join(', ')}.` : (t.cpl.length ? 'Semua CPL memakai kata kerja operasional (Taksonomi Bloom).' : ''),
    t.cplNoPl.length ? `${t.cplNoPl.length} CPL belum terhubung ke profil lulusan.` : '',
    'Tiap CPL dipetakan ke capaian IABEE supaya asesmen CPL bisa dilaporkan saat akreditasi.']), tombol('cpl', t.cpl.length ? 'Tambah usulan CPL untuk ranah yang kosong' : 'Buat usulan CPL', !!bidang.trim() && (!t.cpl.length || ranah.length > 0)) + `<a class="btn sm ghost" href="#cpl">Buka menu CPL</a>`, '#0ea5e9')}
  ${langkah(3, 'Body of knowledge dan bahan kajian', st(t.bk.length >= 6 && !t.cplNoBk.length && !t.bk.some(b => !b.kedalaman), t.bk.length > 0), li([
    `${byProdi(S.bok, pid).length} BoK dan ${t.bk.length} bahan kajian, ${intiBk.length} di antaranya keilmuan inti prodi.`,
    t.cplNoBk.length ? `${t.cplNoBk.length} CPL belum punya bahan kajian: ${t.cplNoBk.map(c => c.kode).join(', ')}.` : (t.bk.length ? 'Semua CPL sudah punya bahan kajian.' : ''),
    t.bk.some(b => !b.kedalaman) ? `${t.bk.filter(b => !b.kedalaman).length} bahan kajian belum diberi kedalaman (level Bloom). Tombol Isi kedalaman otomatis ada di menu BoK dan Bahan Kajian.` : '',
    'Bahan kajian inti diturunkan dari SKKNI, standar industri migas, dan masukan pengguna lulusan.']), tombol('bk', 'Buat usulan BoK dan bahan kajian', !byProdi(S.bok, pid).length || !t.bk.length) + `<a class="btn sm ghost" href="#bk">Buka menu BoK dan Bahan Kajian</a>`, '#8b5cf6')}
  ${langkah(4, 'Mata kuliah dan struktur semester', st(!kunciKurang.length && sisaTot === 0 && !usulMk.length && R.total >= P.totalSksMin, t.mk.length > 0), li([
    `${t.mk.length} mata kuliah, total ${R.total} SKS dari minimal ${P.totalSksMin} SKS (Permendiktisaintek 39/2025). Jumlah MK dianjurkan ${P.mkProdiMin} sampai ${P.mkProdiMax}.`,
    kunciKurang.length ? `${kunciKurang.length} MK kunci institusi belum ada: ${kunciKurang.map(([s, n]) => `${esc(n)} (smt ${s})`).join(', ')}.` : 'Semua MK kunci institusi sudah ada (K3 semester 1, MKWK semester 4 sampai 6, capstone bertahap, magang, tugas akhir).',
    `Muatan spesifik ${fmt(R.spesifik, 1)}% dari minimal ${P.muatanSpesifikMin}% dan pendidikan umum ${fmt(R.umum, 1)}% dari maksimal ${P.pendidikanUmumMax}% (IABEE 2.1.1). Praktik ${fmt(R.praktikJam, 1)}% jam dari rentang ${P.praktikMin} sampai ${P.praktikMax}% (LAM Teknik).`,
    usulMk.length ? `${usulMk.length} slot MK usulan masih bernama sementara. Ganti nama, SKS, dan bahan kajiannya di menu Mata Kuliah.` : ''])
    + `</ul><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Smt</th><th class="num">MK</th><th class="num">Teori</th><th class="num">Praktik</th><th class="num">SKS</th><th class="num">Target</th><th>Rentang T / P</th><th>Sisa ruang</th></tr></thead><tbody>${smtRows.map(({ s, k, x, sisa }) => `<tr><td><b>${s}</b></td><td class="num">${x.n}</td><td class="num">${x.T}</td><td class="num">${x.P}</td><td class="num"><b>${x.sks}</b></td><td class="num">${k[0]}</td><td class="small">${k[1] == null ? 'magang, capstone, TA' : `T ${k[1]} sampai ${k[2]}, P ${k[3]} sampai ${k[4]}`}</td><td>${sisa === 0 ? kTag('ok') : `<span class="st ${sisa > 0 ? 'near' : 'bad'}">${sisa > 0 ? 'kurang ' + sisa : 'lebih ' + (-sisa)} SKS</span>`}</td></tr>`).join('')}</tbody></table></div><ul style="display:none">`,
    tombol('kunci', 'Tambahkan MK kunci yang belum ada', kunciKurang.length > 0) + tombol('slot', 'Isi sisa ruang SKS dengan slot MK usulan', sisaTot > 0) + `<a class="btn sm ghost" href="#mk">Buka menu Mata Kuliah</a><a class="btn sm ghost" href="#peta">Peta kurikulum</a>`, '#14b8a6')}
  ${langkah(5, 'Keterlacakan CPL, bahan kajian, dan mata kuliah', st(!t.mkNoCpl.length && !t.cplNoMk.length && !t.mkNoBk.length && !t.cplNoPl.length, t.mk.length > 0), li([
    t.mkNoCpl.length ? `${t.mkNoCpl.length} MK belum dibebani CPL.` : 'Semua MK sudah dibebani CPL.',
    t.mkNoBk.length ? `${t.mkNoBk.length} MK belum punya bahan kajian. Ini diisi prodi di menu Mata Kuliah.` : 'Semua MK sudah punya bahan kajian.',
    t.cplNoMk.length ? `${t.cplNoMk.length} CPL belum didukung mata kuliah: ${t.cplNoMk.map(c => c.kode).join(', ')} (IABEE 1.2, LAM Teknik butir 14).` : 'Semua CPL didukung mata kuliah.']), tombol('lacak', 'Petakan otomatis dari bahan kajian', t.mkNoCpl.length > 0 || (t.cplNoPl.length > 0 && t.pl.length > 0)) + `<a class="btn sm ghost" href="#matriks">Buka Matriks Keterlacakan</a>`, '#f472b6')}
  ${langkah(6, 'CPMK dan Sub-CPMK', st(!tanpaCpmk && !t.cpmkNoSub.length && !t.bobotSalah.length, t.cpmk.length > 0), li([
    tanpaCpmk ? `${tanpaCpmk} dari ${mkA.length} MK belum punya CPMK.` : 'Semua MK sudah punya CPMK.',
    t.cpmkNoSub.length ? `${t.cpmkNoSub.length} CPMK belum diuraikan menjadi Sub-CPMK.` : (t.cpmk.length ? 'Semua CPMK sudah punya Sub-CPMK.' : ''),
    t.bobotSalah.length ? `${t.bobotSalah.length} MK dengan bobot Sub-CPMK tidak 100%.` : '',
    'Usulan memakai kata kerja sesuai tingkat semester: semester awal C2 sampai C3, semester 5 dan 6 C4 sampai C5, capstone C6. MK praktik memakai ranah psikomotor.']), tombol('cpmk', 'Buat usulan CPMK dan Sub-CPMK yang kosong', tanpaCpmk > 0 || t.cpmkNoSub.length > 0) + `<a class="btn sm ghost" href="#cpmk">Buka menu CPMK</a>`, '#0ea5e9')}
  ${langkah(7, 'RPS, pemeriksaan akhir, dan pengajuan', st(nb === 0 && rpsAda === mkA.length, true), li([
    `${rpsAda} dari ${mkA.length} MK sudah punya RPS, ${g.rpsAju} menunggu pengesahan kaprodi, ${g.rpsSah} disahkan. RPS diisi dosen pengampu: unggah RPS lama dari Word atau pakai Asisten RPS di menu RPS dan SAP.`,
    `Pemeriksa otomatis: ${ck.length - nb - nn} butir sesuai, ${nn} perlu perhatian, ${nb} belum sesuai.`,
    'Setelah semua langkah hijau, ajukan kurikulum ke Wakil Direktur I lewat menu Revisi dan Pengesahan.']), `<a class="btn sm ghost" href="#periksa">Buka Pemeriksa Kurikulum</a><a class="btn sm ghost" href="#rps">RPS dan SAP</a><a class="btn sm ghost" href="#revisi">Revisi dan Pengesahan</a>`, '#6366f1')}
  ${kartuUsulan(pid, ed)}
  <div class="card" style="margin-top:14px">${head('Templat format baku', 'Agar format seragam di lima prodi', 'download', '#14b8a6')}
    <div class="filters" style="margin-top:8px"><a class="btn sm" href="assets/templat/Templat_RPS_KUREKAM.docx" download>${icon('download')} Templat RPS (Word)</a><a class="btn sm" href="assets/templat/Templat_Matriks_Kurikulum_Prodi.xlsx" download>${icon('download')} Templat matriks kurikulum (Excel)</a><a class="btn sm ghost" href="#laporan">Cetak dokumen kurikulum prodi</a></div>
    <p class="small muted" style="margin-top:8px">Templat RPS yang sudah diisi bisa diunggah kembali lewat tombol Unggah RPS dari Word. Templat matriks yang sudah diisi diimpor admin atau Kasubbag AK di Data Induk.</p></div>`;

  pasangPenetapan(el, pid);
  el.querySelectorAll('[data-uj]').forEach(b => b.onclick = async () => { const [k, id] = b.dataset.uj.split('|'); const it = usulanProdi(pid).find(x => x.k === k && x.o.id === id); if (!it) return; if (!bolehSetuju(it)) { toast('Ganti nama MK dulu di menu Mata Kuliah, lalu setujui.'); return; } await setujui([it]); rerender(); });
  const ujAll = el.querySelector('#uj-all'); if (ujAll) ujAll.onclick = async () => { const its = usulanProdi(pid).filter(bolehSetuju); if (!its.length) { toast('Tidak ada usulan yang dapat disetujui.'); return; } if (!(await tanya(`Saya sudah membaca dan memahami ${its.length} usulan ini, dan menyetujuinya sebagai isian resmi prodi. Usulan MK bernama sementara tidak ikut disetujui. Lanjutkan?`, 'Setujui semua'))) return; await setujui(its); toast(`${its.length} usulan disetujui.`); rerender(); };
  const ujHps = el.querySelector('#uj-hapus'); if (ujHps) ujHps.onclick = async () => { if (!(await tanya('Slot MK usulan yang belum dipakai (belum punya CPMK, penugasan, atau RPS) dihapus. Lanjutkan?', 'Hapus'))) return; const n = await hapusSlotKosong(pid); toast(n ? `${n} slot MK usulan dihapus.` : 'Tidak ada slot yang bisa dihapus.'); rerender(); };
  const inp = el.querySelector('#as-bidang'); if (inp) inp.onchange = () => { bidangInp = inp.value.trim(); rerender(); };
  const PESAN = { visi: 'visi dan profil lulusan', cpl: 'CPL', bk: 'BoK dan bahan kajian', kunci: 'MK kunci', slot: 'slot MK usulan', lacak: 'pemetaan', cpmk: 'CPMK dan Sub-CPMK' };
  el.querySelectorAll('[data-tk]').forEach(a => a.onclick = (e) => { e.preventDefault(); const x = aksiTahap[+a.dataset.tk]; if (x.mk) pilihMk(x.mk); location.hash = x.h; });
  el.querySelectorAll('[data-tn]').forEach(r => r.onclick = () => { const c = tindakan[+r.dataset.tn]; const mk = (c.p.items[0] || {}).mk; if (mk) pilihMk(mk); location.hash = c.p.h; });
  el.querySelectorAll('[data-gen]').forEach(b => b.onclick = async () => {
    const k = b.dataset.gen; b.disabled = true;
    try { const n = await GEN[k](pid, (inp ? inp.value.trim() : bidang)); if (n) await addLog(`Asisten kurikulum ${pid}: ${n} usulan ${PESAN[k]}`);
      toast(n ? `${n} usulan ${PESAN[k]} ditambahkan. Tinjau dan sunting di menunya.` : 'Tidak ada yang perlu ditambahkan.'); } catch (e) { console.error(e); toast('Gagal membuat usulan: ' + e.message); }
    rerender();
  });
}

/** Kartu validasi usulan: daftar usulan otomatis yang belum disetujui. */
function kartuUsulan(pid, ed) {
  const u = usulanProdi(pid);
  if (!u.length) return `<div class="card" style="margin-top:14px">${head('Validasi usulan', 'Semua isian sudah disetujui prodi', 'check', '#10b981')}</div>`;
  const per = {}; u.forEach(x => per[x.j] = (per[x.j] || 0) + 1);
  const baris = u.slice(0, 60).map(x => `<tr><td>${esc(x.j)}</td><td>${esc(x.kode)}</td><td>${esc(x.n)}</td><td>${ed ? `<button class="btn sm" data-uj="${x.k}|${esc(x.o.id)}">Setujui</button>` : ''}</td></tr>`).join('');
  return `<div class="card" style="margin-top:14px;border:2px solid #f5a524">${head('Validasi usulan: ' + u.length + ' belum disetujui', 'Kurikulum dan RPS tidak dapat diajukan sebelum semua usulan dibaca dan disetujui', 'spark', '#f5a524')}
    <p class="small" style="margin:6px 0">${Object.entries(per).map(([j, n]) => `${n} ${esc(j)}`).join(', ')}. Baca tiap isian, sunting di menunya bila perlu, lalu klik Setujui.</p>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Jenis</th><th>Kode</th><th>Isi</th><th></th></tr></thead><tbody>${baris}</tbody></table></div>
    ${u.length > 60 ? `<p class="small muted">Menampilkan 60 dari ${u.length}. Setujui yang tampil, lalu muat ulang untuk melihat sisanya.</p>` : ''}
    ${ed ? `<div class="filters" style="margin-top:10px"><button class="btn pri sm" id="uj-all">Setujui semua yang sudah saya baca</button><button class="btn sm danger" id="uj-hapus">Hapus slot MK usulan yang belum dipakai</button></div>` : ''}</div>`;
}
