/* KUREKAM · CPMK, Sub-CPMK, RPS, dan SAP */
import { S, ctx, can, save as saveApp, saveMany, remove, rerender, esc, icon, uid, openDrawer, closeDrawer, toast } from '../app.js';
import { labelKel, labelGrup } from '../kode.js';
import { APP } from '../config.js';
import { DB } from '../db.js';
import { unduhTemplat2023 } from '../templat2023.js';
import { tombolUnggahRps } from '../rpsimpor.js';
import { kosongkanRps } from '../kosongkan.js';
import { templatDokMk, templatDokKosong, imporDokMk, mkBolehDok } from '../dokmkexcel.js';
import { badanRps, berkasDocxRps, namaBerkasRps } from '../rpsdok.js';
import { adaTerjemah, terjemahRekaman, terjemahDom } from '../terjemah.js';
import { porsiInggris, porsiSapInggris, semuaIndonesia } from '../bahasa.js';
import { labelInggris } from '../tampilinggris.js';
import { buatTitikProdi } from '../pulih.js';
import { badanSap, berkasDocxSap, namaBerkasSap } from '../sapdok.js';
import { badanAcp, berkasDocxAcp, namaBerkasAcp } from '../acpdok.js';
import { urutkanCpmk } from './matrikscpmk.js';
import { templatSub, imporSub } from '../subexcel.js';
import { penyusun } from '../rumusan.js';
import { bukaAsistenRps, periksaRps } from './asisten.js';
import { alasanRps, usulanMk } from '../usulan.js';
import { kartuVerif, ikatVerif, formVerif, verifOf } from './verifrps.js';
import { bukaGeneratorDok, turunkanDok } from './dokgen.js';
import { detect, badge, ANJURAN_SMT, selisihRentang, kkoSemester } from '../bloom.js';
import { dosenTerkunci, gerbangTerbuka, PESAN_BELUM_TETAP, kodeBerikut, cpmkProdi, mkTanpaCpl, PESAN_KUNCI_CPL, INTEG, integrasiOf, byProdi, param, jpOf, sksOf, grupOf, warnaGrup, fmt, rpsOf as rpsOfReg, dosenKelasInt, dosenKelasReg, mkPunyaInt, rpsLengkap, sapLengkap, durasi } from '../rules.js';
import { TEKNIK, RUBRIK, teknikDari, kriteriaTeknik } from '../rubrik.js';
import { teksInggris } from '../inggris.js';
import { pasangLaciInggris } from '../tampilinggris-laci.js';
import { pecahBahan, gabungBahan, pecahPustaka, gabungUtama, gabungPend, opsiPustaka, pecahMateri, gabungMateri, pecahBaris, pecahIndikator, pecahMetode, METODE_DEF, daringDef, tatapDef, jamDefault, kenaliSyarat } from '../rpsisi.js';
import { kerangkaKosong, unduh, tanya, head, formDrawer, ro, prodiName, short, statusTag, stTag, bar, pctColor, opts } from './ui.js';
import { rapikanEntri, normRiset, opsiRiset, riset, ringkasIntegrasi, teksRiset, jenisInteg, kecocokan, labelRiset, BENTUK } from '../riset.js';

/* Jalur RPS: 'reg' = Reguler (rekaman utama), 'int' = Internasional (bahasa Inggris), disimpan di dalam rekaman yang sama pada field int. */
let jalur = 'reg';
pasangLaciInggris(() => jalur === 'int');
function rpsOf(S_, mkId) { const p = rpsOfReg(S_, mkId); if (jalur !== 'int' || !p) return p; return p.int ? { ...p.int, id: p.id, mk: p.mk, prodi: p.prodi, bahasa: 'en' } : undefined; }
async function save(kol, o, msg) {
  if (kol === 'rps' && jalur === 'int') { const p = rpsOfReg(S, o.mk); if (!p) return; const { id, mk, prodi, int, ...isi } = o; return saveApp('rps', { ...p, int: isi }, msg + ' (Internasional)'); }
  return saveApp(kol, o, msg);
}
const akad = (m) => !/magang|tugas akhir/i.test(m.kel);
const hintOf = (m) => (+m.P > +m.T ? 'P' : 'C');
const namaBahan = (m) => { const r = rpsOf(S, m.id); if (!r) return []; const l = (r.bahanList && r.bahanList.length ? r.bahanList : pecahBahan(r.bahan)).map(b => (b.t || '').trim()).filter(Boolean); return Array.from(new Set([...(r.kataKunci || []), ...l])); };
const mine = (m) => ctx.role !== 'dosen' || S.tugas.some(t => t.mk === m.id && t.dosen === ctx.dosen);
const live = (m) => (v) => { const b = detect(v, hintOf(m)); return b ? `${badge(b.code)} kata kerja "<b>${esc(b.verb)}</b>"${b.kabur ? ' <span class="st near">tidak terukur, ganti KKO</span>' : ''}` : (v.trim() ? badge(null) : 'Awali dengan kata kerja operasional.'); };
const liveCpmk = (m) => (v) => {
  const b = detect(v, hintOf(m)), dasar = live(m)(v), r = ANJURAN_SMT[m.smt];
  if (!b || b.d !== 'C' || !r) return dasar;
  const g = selisihRentang(b, m.smt);
  if (!g) return `${dasar} <span class="st ok">sesuai rentang semester ${m.smt} (C${r[0]}–C${r[1]})</span>`;
  const berat = Math.abs(g) >= 2;
  return `${dasar} <span class="st ${berat ? 'bad' : 'near'}">${g > 0 ? 'terlalu tinggi' : 'terlalu rendah'} untuk semester ${m.smt} (anjuran C${r[0]}–C${r[1]})${berat ? ': isi alasan di bawah' : ''}</span><div class="small" style="margin-top:4px">Contoh kata kerja yang sesuai: ${esc(kkoSemester(m.smt))}</div>`;
};
const tagRentang = (m, b) => { const g = selisihRentang(b, m.smt); return g ? `<span class="st ${Math.abs(g) >= 2 ? 'bad' : 'near'}" title="Anjuran semester ${m.smt}: C${(ANJURAN_SMT[m.smt] || [])[0]}–C${(ANJURAN_SMT[m.smt] || [])[1]}">${g > 0 ? 'terlalu tinggi' : 'terlalu rendah'} untuk smt ${m.smt}</span>` : ''; };
let sel = null, fSmt = '';
/** Memilih mata kuliah yang dibuka pada menu CPMK dan RPS (dipakai tautan di Beranda). */
export function pilihMk(id, j) { sel = id; fSmt = ''; if (j === 'reg' || j === 'int') jalur = j; }

function mkList(el, onPick, extra) {
  const list = (ctx.role === 'dosen' ? S.mk.filter(m => mine(m)) : byProdi(S.mk, ctx.prodi)).filter(akad).filter(m => !fSmt || m.smt === +fSmt).sort((a, b) => a.smt - b.smt || a.nama.localeCompare(b.nama));
  if (!sel || !list.some(m => m.id === sel)) sel = list[0] && list[0].id;
  el.innerHTML = `<div class="filters"><select class="inp" id="l-smt"><option value="">Semua semester</option>${[1, 2, 3, 4, 5, 6, 8].map(s => `<option value="${s}" ${+fSmt === s ? 'selected' : ''}>Semester ${s}</option>`).join('')}</select><span class="muted small">${list.length} MK${ctx.role === 'dosen' ? ' yang Anda ampu' : ''}</span></div>
    <div class="mklist">${list.map(m => `<div class="mkrow ${m.id === sel ? 'on' : ''}" data-id="${m.id}" style="--c:${warnaGrup(grupOf(m))}"><div><b>${esc(short(m.nama, 40))}</b><small>S${m.smt} · ${m.prodi} · ${m.T}T + ${m.P}P</small></div>${extra ? extra(m) : ''}</div>`).join('') || '<div class="empty small">Tidak ada MK.</div>'}</div>`;
  el.querySelector('#l-smt').onchange = e => { fSmt = e.target.value; rerender(); };
  el.querySelectorAll('.mkrow').forEach(r => r.onclick = () => { sel = r.dataset.id; onPick(); });
}

/* ================= CPMK & Sub-CPMK ================= */
export function cpmkView(el) {
  jalur = 'reg';
  el.innerHTML = `<div class="grid g-12 split-mk"><div class="card" id="left"></div><div id="right"></div></div>`;
  const draw = () => {
    mkList(el.querySelector('#left'), draw, m => { const n = S.cpmk.filter(c => c.mk === m.id).length, s = S.sub.filter(c => c.mk === m.id).length; return `<span class="tag" style="--c:${n ? '#10b981' : '#f0616d'}">${n} CPMK · ${s} Sub</span>`; });
    const m = S.mk.find(x => x.id === sel); const R = el.querySelector('#right');
    if (!m) { R.innerHTML = S.mk.length ? '<div class="card empty">Pilih mata kuliah.</div>' : kerangkaKosong('CPMK &amp; Sub-CPMK', ['No', 'Kode CPMK', 'Rumusan CPMK', 'CPL', 'Sub-CPMK', 'Bobot'], 'Belum ada mata kuliah pada kurikulum ini. Prodi menyiapkan MK (Excel Kurikulum 2023 atau menu Penyusunan) dan menugaskan dosen; di Kurikulum 2023 dosen juga dapat langsung <b>Unggah RPS (Word)</b> di menu RPS &amp; SAP.'); return; }
    if (ctx.role === 'dosen' && !gerbangTerbuka(S, m.prodi)) { R.innerHTML = `<div class="card">${head(esc(m.nama), 'Belum dapat diisi', 'audit', '#10b981', ro())}<div class="ribbon bad">${icon('alert')} <b>Menunggu penetapan prodi.</b> ${PESAN_BELUM_TETAP}</div></div>`; return; }
    if (mkTanpaCpl(m)) { R.innerHTML = `<div class="card">${head(esc(m.nama), `Semester ${m.smt} · ${m.T}T + ${m.P}P · CPL dibebankan: belum ada`, 'spark', '#0ea5e9', ro())}<div class="ribbon bad">${icon('alert')} <b>Belum dapat diisi.</b> ${PESAN_KUNCI_CPL}</div></div>`; return; }
    const edS = can('rps', { prodi: m.prodi, mk: m.id }), edC = can('susun', m) || edS;
    const rr = rpsOf(S, m.id), bkl = rr ? (rr.bahanList && rr.bahanList.length ? rr.bahanList : pecahBahan(rr.bahan)) : [];
    const kodeS = (id) => ((S.sub.find(x => x.id === id) || {}).kode || '').replace(/^sub-cpmk/i, 'S');
    const bkHtml = `<h3 style="margin:22px 0 6px">Bahan kajian</h3><div class="small muted" style="margin-bottom:8px">Diisi setelah Sub-CPMK. Kata kunci dan pustaka diisi di menu Deskripsi Singkat MK dan dipakai generator di sini.${rr && (rr.kataKunci || []).length ? '' : ' <b>Kata kunci belum diisi</b>, sehingga generator belum dapat mengusulkan.'}</div>
      ${bkl.length ? bkl.map((b, i) => `<div class="sub"><span class="small muted">${i + 1}.</span><span>${esc(b.t)}</span><span>${(b.sub || []).map(id => `<span class="st ok">${esc(kodeS(id))}</span>`).join(' ') || '<span class="st near">belum dipetakan</span>'}</span></div>`).join('') : '<div class="empty">Belum ada bahan kajian.</div>'}
      ${edS ? `<div class="filters" style="margin-top:8px"><button class="btn sm pri" id="ed-bk">${icon('edit')} ${bkl.length ? 'Ubah' : 'Isi'} bahan kajian</button></div>` : ''}`;
    const cp = S.cpmk.filter(c => c.mk === m.id).sort((a, b) => String(a.kode).localeCompare(String(b.kode), 'id', { numeric: true })), cplMk = (m.cpl || []).map(id => S.cpl.find(c => c.id === id)).filter(Boolean);
    const tot = S.sub.filter(s => s.mk === m.id).reduce((a, s) => a + (+s.bobot || 0), 0);
    R.innerHTML = `<div class="card">${head(esc(m.nama), `${m.inti ? 'Mata kuliah inti · ' : ''}Semester ${m.smt} · ${m.T}T + ${m.P}P · CPL dibebankan: ${cplMk.map(c => c.kode).join(', ') || 'belum ada'}`, 'spark', '#0ea5e9', edC ? `<button class="btn sm" id="sx-mk" title="Template Excel Sub-CPMK untuk MK ini">${icon('download')} Template MK</button>${ctx.role !== 'dosen' ? `<button class="btn sm" id="sx-prodi" title="Template Excel Sub-CPMK seluruh MK prodi">${icon('download')} Template prodi</button>` : ''}<button class="btn sm" id="sx-imp">${icon('upload')} Impor Excel</button><input type="file" id="sx-file" accept=".xlsx,.xls" style="display:none"><button class="btn pri sm" id="add-c">${icon('plus')} CPMK</button>` : ro())}
      <div class="cplbox">${cplMk.map(c => `<div><span class="tag" style="--c:#0ea5e9">${c.kode}</span> ${esc(c.teks)} ${badge((detect(c.teks, c.ranah === 'S' ? 'A' : 'C') || {}).code)}</div>`).join('')}</div>
      ${cp.map(c => { const b = detect(c.teks, hintOf(m)); const ss = S.sub.filter(s => s.cpmk === c.id).sort((a, b) => String(a.kode).localeCompare(String(b.kode), 'id', { numeric: true })); return `<div class="cpmk"><div class="cpmk-h" data-c="${c.id}"><span class="orbsm">${c.kode.replace('CPMK', 'C')}</span><div><b>${esc(c.teks)}</b><div class="small muted">Mendukung ${(c.cpl || []).map(id => (S.cpl.find(x => x.id === id) || {}).kode).join(', ') || '–'} · PI: ${(S.pi || []).filter(p => (p.cpmk || []).includes(c.id)).map(p => p.kode).join(', ') || (m.inti ? '<span class="st bad">belum ada</span>' : '–')}</div></div>${b ? badge(b.code) : badge(null)} ${b ? tagRentang(m, b) : ''}${edC ? `<span class="aksi"><button class="btn sm btn-ic" data-ec="${c.id}">${icon('edit')} Alasan${c.usul ? ' / rumusan' : ''}</button><button class="btn sm btn-ic danger" data-dc="${c.id}">${icon('trash')} Lepas dari MK</button></span>` : ''}</div>
        <div class="subs">${ss.map(s => { const sb = detect(s.teks, 'C'); return `<div class="sub" data-s="${s.id}"><span class="small muted">${s.kode}</span><span>${esc(s.teks)}</span>${sb ? badge(sb.code) : badge(null)}<b>${fmt(s.bobot)}%</b>${edC ? `<span class="aksi"><button class="btn sm btn-ic" data-es="${s.id}">${icon('edit')} Ubah</button><button class="btn sm btn-ic danger" data-ds="${s.id}">${icon('trash')} Hapus</button></span>` : ''}</div>`; }).join('')}
        ${edC ? `<button class="btn ghost sm" data-adds="${c.id}">${icon('plus')} Sub-CPMK</button>` : ''}</div></div>`; }).join('') || '<div class="empty">Belum ada CPMK.</div>'}
      <div class="filters" style="margin-top:12px"><span class="st ${Math.abs(tot - 100) < 0.5 ? 'ok' : tot ? 'near' : 'na'}">Total bobot Sub-CPMK: ${fmt(tot)}%</span><span class="note">Level Sub-CPMK tidak boleh melampaui CPMK induknya, dan CPMK tidak melampaui CPL.</span></div>${bkHtml}</div>`;
    /* CPMK dipilih dari bank prodi (turunan CPL pada MK ini); dosen dapat mengusulkan CPMK baru di bawah salah satu CPL MK-nya */
    const bank = cpmkProdi(S, m.prodi).filter(g => (m.cpl || []).includes(g.cpl) && !cp.some(k => g.rec.some(r => r.id === k.id)));
    const cplTeks = (id) => (S.cpl.find(c => c.id === id) || {}).teks || '';
    const penyCpmk = penyusun({ jenis: 'cpmk', ranah: (cplMk[0] || {}).ranah, prak: +m.P > +m.T, smt: m.smt, konteks: namaBahan(m), basis: () => { const sel = document.querySelector('.drawer [name="cplBaru"]'); return cplTeks(sel ? sel.value : (cplMk[0] || {}).id); } });
    const cForm = () => formDrawer({ title: 'Tambah CPMK pada ' + m.nama, sub: 'Pilih CPMK yang sesuai dari daftar prodi, atau usulkan yang baru', obj: { pilih: [], cplBaru: cplMk[0] && cplMk[0].id },
      fields: [{ k: 'pilih', label: 'CPMK prodi yang dimuat MK ini (turunan dari CPL MK ini, boleh lebih dari satu)', type: 'multi', opts: bank.map(g => ({ v: g.kunci, t: `${g.kode} · ${short(g.teks, 70)}`, title: g.teks })), help: bank.length ? 'Kode CPMK sama di semua mata kuliah yang memuatnya.' : 'Belum ada CPMK prodi yang tersisa untuk CPL mata kuliah ini. Usulkan CPMK baru di bawah.' },
        { k: 'cplBaru', label: 'Usulan CPMK baru: diturunkan dari CPL', type: 'select', opts: cplMk.map(c => ({ v: c.id, t: `${c.kode} · ${short(c.teks, 60)}` })) },
        penyCpmk.field,
        { k: 'teks', label: 'Usulan CPMK baru: rumusan (kosongkan bila hanya memilih)', type: 'textarea', rows: 3, live: liveCpmk(m) }],
      onOpen: (dr) => penyCpmk.pasang(dr),
      onSave: async (o) => {
        if (!(o.pilih || []).length && !o.teks) return 'Pilih CPMK dari daftar atau tulis usulan CPMK baru.';
        const baru = [];
        (o.pilih || []).forEach(k => { const g = bank.find(y => y.kunci === k); if (g) baru.push({ id: uid(m.id + '-CPMK'), mk: m.id, prodi: m.prodi, kode: g.kode, teks: g.teks, cpl: [g.cpl] }); });
        if (o.teks) baru.push({ id: uid(m.id + '-CPMK'), mk: m.id, prodi: m.prodi, kode: kodeBerikut(S, 'cpmk', m.prodi, { pakai: [] }), teks: o.teks, cpl: [o.cplBaru], ...(can('susun', m) ? {} : { usul: true }) });
        await saveMany('cpmk', baru, `Tambah CPMK pada ${m.nama}`); if (can('susun', m)) await urutkanCpmk(m.prodi); draw();
      } });
    const penyEdit = (x) => { const cl = S.cpl.find(c => c.id === (x.cpl || [])[0]) || {}; return penyusun({ jenis: 'cpmk', ranah: cl.ranah, prak: +m.P > +m.T, smt: m.smt, konteks: namaBahan(m), basis: () => cl.teks }); };
    const cEdit = (x) => { const py = penyEdit(x); return formDrawer({ title: 'Ubah ' + x.kode, sub: m.nama, obj: x, onOpen: (dr) => { if (dr.querySelector('#rm-lv')) py.pasang(dr); },
      fields: [...(x.usul || can('susun', m) && !S.cpmk.some(k => k.id !== x.id && k.kode === x.kode) ? [penyEdit(x).field, { k: 'teks', label: 'Rumusan CPMK', type: 'textarea', live: liveCpmk(m) }] : []), { k: 'alasanLevel', label: 'Alasan bila level di luar rentang semester (hanya bila perlu)', type: 'textarea', rows: 2, ph: 'Kosongkan bila level sudah sesuai', help: `Rentang anjuran semester ${m.smt}: ${ANJURAN_SMT[m.smt] ? 'C' + ANJURAN_SMT[m.smt][0] + '–C' + ANJURAN_SMT[m.smt][1] : '–'}. Selisih 2 level atau lebih dari rentang wajib diberi alasan agar RPS dapat diajukan. Rumusan CPMK yang dipakai banyak mata kuliah diubah oleh prodi di menu Matriks CPL–CPMK.` }],
      onSave: async (o) => { await save('cpmk', o, `Simpan ${o.kode} ${m.nama}`); draw(); } }); };
    const penyS = (x) => { const par = S.cpmk.find(c => c.id === x.cpmk) || {}, b = detect(par.teks || '', 'C'); return penyusun({ jenis: 'sub', ranah: 'K', prak: +m.P > +m.T, smt: m.smt, topik: ((rpsOf(S, m.id) || {}).kataKunci || []), pakai: () => S.sub.filter(q => q.mk === m.id && q.id !== x.id).map(q => q.teks), basis: () => par.teks, batas: b ? b.code : null }); };
    const sForm = (x) => formDrawer({ title: x.id ? 'Ubah ' + x.kode : 'Sub-CPMK baru', sub: m.nama, obj: x,
      fields: [{ k: 'kode', label: 'Kode', type: 'kode', ph: x.kode }, penyS(x).field, { k: 'teks', label: 'Rumusan Sub-CPMK (kemampuan akhir tahap belajar)', type: 'textarea', live: live({ T: 1, P: 0 }) }, { k: 'indikatorAcuan', label: 'Indikator acuan (satu per baris, sesuai batas di Parameter; dosen memakainya sebagai isian awal RPS)', type: 'textarea' }],
      onOpen: (dr) => penyS(x).pasang(dr),
      onSave: async (o) => { if (!o.teks) return 'Rumusan wajib diisi.'; o.kode = o.kode || kodeBerikut(S, 'sub', m.prodi, { cpmk: S.cpmk.find(c => c.id === x.cpmk) }); o.id = o.id || uid(x.cpmk + '-S'); o.mk = m.id; o.prodi = m.prodi; o.bobot = +x.bobot || 0; const baruSub = !x.id; await save('sub', o, `Simpan ${o.kode} ${m.nama}`); if (baruSub) { const rr = rpsOf(S, m.id); if (rr) { let ubah = false; rr.pertemuan.forEach(p => { if (p.ujian && !(p.sub || []).includes(o.id)) { p.sub = [...(p.sub || []), o.id]; ubah = true; } }); if (ubah) await save('rps', rr, `Sub-CPMK baru masuk UTS dan UAS ${m.nama}`); } } draw(); },
      onDelete: x.id ? async () => { await remove('sub', x.id, `Hapus ${x.kode}`); draw(); } : null });
    const bkBtn = R.querySelector('#ed-bk');
    if (bkBtn) bkBtn.onclick = () => {
      const subs = S.sub.filter(x => x.mk === m.id).sort((a, b) => String(a.kode).localeCompare(String(b.kode), 'id', { numeric: true }));
      const subOpt = subs.map(x => ({ v: x.id, t: x.kode.replace(/^sub-cpmk/i, 'S'), title: x.teks }));
      const base = rpsOf(S, m.id) || blankRps(m), usul0 = usulBahan(m, base, subs), bkMk = usulBkMk(m, base, subs), usul = [...bkMk, ...usul0.filter(u => !bkMk.some(q => q.t.toLowerCase() === String(u.t).toLowerCase()))];
      formDrawer({ title: 'Bahan kajian', sub: `${m.nama} · semester ${m.smt}`, obj: { _bahan: (base.bahanList && base.bahanList.length ? base.bahanList : pecahBahan(base.bahan)) }, full: true,
        fields: [{ k: '_bahan', label: 'Bahan kajian (satu kotak per nomor; boleh ditambah, diubah, atau dihapus)', type: 'listsub', tambah: 'Tambah bahan kajian', sub: subOpt, ph: 'Tulis satu bahan kajian', paket: usul, paketLabel: bkMk.length ? 'Usulkan dari bahan kajian MK dan kata kunci' : 'Usulkan dari kata kunci', help: usul.length ? (bkMk.length ? `Bahan kajian yang dimuat MK ini di Peta kurikulum (${bkMk.map(x => x.t).join('; ')}) ikut diusulkan, lengkap dengan Sub-CPMK yang sejalan menurut CPL-nya. ` : '') + 'Tombol Usulkan mengelompokkan kata kunci dan pustaka dari menu Deskripsi Singkat MK menurut Sub-CPMK. Sunting hasilnya. Klik Sub-CPMK di bawah tiap kotak untuk memetakan.' : 'Isi kata kunci (dan pastikan Sub-CPMK ada) agar tombol usulan tersedia. Klik Sub-CPMK di bawah tiap kotak untuk memetakan.' }],
        onSave: async (o) => {
          const r2 = { ...(rpsOf(S, m.id) || blankRps(m)) }; r2.bahanList = (o._bahan || []).filter(b => String(b.t || '').trim()); r2.bahan = gabungBahan(r2.bahanList);
          turunkanDok(r2); await save('rps', r2, `Bahan kajian ${m.nama}`); draw();
        } });
    };
    const sxm = R.querySelector('#sx-mk'), sxp = R.querySelector('#sx-prodi'), sxi = R.querySelector('#sx-imp'), sxf = R.querySelector('#sx-file');
    if (sxm) sxm.onclick = () => templatSub(m.prodi, [m.id], 'Template', m.kode).catch(e => toast('Template gagal: ' + e.message));
    if (sxp) sxp.onclick = () => templatSub(m.prodi, null).catch(e => toast('Template gagal: ' + e.message));
    if (sxi) { sxi.onclick = () => { sxf.value = ''; sxf.click(); }; sxf.onchange = () => { const f = sxf.files[0]; if (f) imporSub(f, m.prodi).catch(e => toast('Impor gagal: ' + e.message)); }; }
    const ac = R.querySelector('#add-c'); if (ac) ac.onclick = () => cForm();
    if (edC) {
      R.querySelectorAll('[data-ec]').forEach(b => b.onclick = () => cEdit({ ...S.cpmk.find(c => c.id === b.dataset.ec) }));
      R.querySelectorAll('[data-dc]').forEach(b => b.onclick = async () => { const c = S.cpmk.find(x => x.id === b.dataset.dc); if (!(await tanya(`Lepaskan ${c.kode} dari mata kuliah ini beserta Sub-CPMK di bawahnya? CPMK tetap ada di daftar prodi.`, 'Lepas'))) return; for (const s of S.sub.filter(s => s.cpmk === c.id)) await remove('sub', s.id); await remove('cpmk', c.id, `Lepas ${c.kode} dari ${m.nama}`); if (can('susun', m)) await urutkanCpmk(m.prodi); draw(); });
      R.querySelectorAll('[data-es]').forEach(b => b.onclick = () => sForm({ ...S.sub.find(c => c.id === b.dataset.es) }));
      R.querySelectorAll('[data-ds]').forEach(b => b.onclick = async () => { const c = S.sub.find(x => x.id === b.dataset.ds); if (!(await tanya(`Hapus ${c.kode}?`, 'Hapus'))) return; await remove('sub', c.id, `Hapus ${c.kode}`); draw(); });
      R.querySelectorAll('[data-adds]').forEach(b => b.onclick = () => { const c = S.cpmk.find(x => x.id === b.dataset.adds); sForm({ cpmk: c.id, kode: kodeBerikut(S, 'sub', m.prodi, { cpmk: c }), bobot: 0 }); });
    }
  };
  draw();
}

/* ================= RPS & SAP ================= */
export function blankRps(m) {
  const ss = S.sub.filter(s => s.mk === m.id); const prak = m.P > m.T;
  return { id: m.id, mk: m.id, prodi: m.prodi, deskripsi: '', pustaka: '', penelitian: '', pkm: '', status: 'draf', pertemuan: Array.from({ length: 16 }, (_, i) => { const w = i + 1; if (w === 8 || w === 16) return { m: w, ujian: w === 8 ? 'UTS' : 'UAS', sub: ss.map(s => s.id), materi: w === 8 ? 'Ujian Tengah Semester' : 'Ujian Akhir Semester', metode: prak ? 'Ujian praktik' : 'Ujian tertulis', asesmen: prak ? 'Unjuk kerja' : 'Tes tertulis', bobot: w === 8 ? 20 : 25, sap: {} }; return { m: w, sub: [], materi: '', metode: '', asesmen: '', bobot: 0, integ: '', integUraian: '', sap: {} }; }) };
}
/** Tombol Excel untuk paket dokumen MK (Deskripsi, RPS, SAP): templat MK terpilih, templat semua MK yang boleh diisi, dan unggah. */
function tombolExcelDok(wadah) {
  if (!wadah) return;
  const pid = ctx.prodi;
  wadah.insertAdjacentHTML('beforeend', `<button class="btn sm" id="dx-templat" title="Berisi hanya MK yang sedang dipilih di daftar, beserta isian yang sudah ada">${icon('download')} Templat Excel</button><button class="btn sm" id="dx-semua" title="Berisi semua MK yang boleh Anda isi, masing-masing dalam lembar yang sama">${icon('download')} Semua MK</button><button class="btn pri sm" id="dx-imp">${icon('upload')} Unggah Excel</button><input type="file" id="dx-file" accept=".xlsx,.xls" hidden>`);
  if (dosenTerkunci(S, ctx.role, ctx.dosen)) { ['#dx-imp'].forEach(q => { const b = wadah.querySelector(q); if (b) { b.disabled = true; b.title = 'Menunggu penetapan kurikulum oleh prodi'; } }); wadah.insertAdjacentHTML('beforeend', '<span class="small" style="color:#b45309;flex-basis:100%">Unggah dibuka setelah prodi menetapkan kurikulum. Templat tetap dapat diunduh sebagai contoh format.</span>'); }
  const gagal = (e) => { console.error(e); toast('Gagal: ' + (e.message || e)); };
  const boleh = () => mkBolehDok(pid);
  wadah.querySelector('#dx-templat').onclick = () => { const l = boleh(), m = l.find(x => x.id === sel) || l[0]; if (!m) return templatDokMk(pid, []).catch(gagal); templatDokMk(pid, [m.id], 'Template', (m.kode || m.nama).replace(/[^\w.-]+/g, '_')).catch(gagal); };
  wadah.querySelector('#dx-semua').onclick = () => templatDokMk(pid, boleh().map(m => m.id)).catch(gagal);
  const f = wadah.querySelector('#dx-file'); wadah.querySelector('#dx-imp').onclick = () => { f.value = ''; f.click(); };
  f.onchange = () => { if (f.files[0]) imporDokMk(f.files[0], pid).catch(gagal); };
}
export function rpsView(el) {
  el.innerHTML = `<div class="filters" id="rps-unggah" style="margin-bottom:12px"></div><div class="filters" id="rps-jalur" style="margin-bottom:12px"></div><div class="grid g-12 split-mk"><div class="card" id="left"></div><div id="right"></div></div>`;
  const draw = () => {
    el.querySelector('#rps-jalur').innerHTML = `<div class="seg"><button data-j="reg" class="${jalur === 'reg' ? 'on' : ''}">RPS Reguler</button><button data-j="int" class="${jalur === 'int' ? 'on' : ''}">RPS Kelas Internasional (bahasa Inggris)</button></div>`;
    el.querySelectorAll('#rps-jalur [data-j]').forEach(b => b.onclick = () => { jalur = b.dataset.j; draw(); });
    mkList(el.querySelector('#left'), draw, m => { const r = rpsOf(S, m.id); return statusTag(r ? r.status : ''); });
    const m = S.mk.find(x => x.id === sel); const R = el.querySelector('#right');
    if (!m) {
      const ada = (ctx.role === 'dosen' ? S.mk.filter(x => mine(x)) : byProdi(S.mk, ctx.prodi)).filter(akad).length;
      if (ada) { R.innerHTML = '<div class="card empty">Pilih mata kuliah.</div>'; return; }
      const kapProdi = ['prodi', 'admin', 'developer'].includes(ctx.role), k23 = DB.kurikulum === '2023';
      R.innerHTML = `<div class="card">${head('Belum ada mata kuliah', 'Langkah yang perlu dilakukan', 'audit', '#10b981')}<div class="small" style="line-height:1.7">
        ${kapProdi ? `<ol style="margin:6px 0 10px 18px"><li>Siapkan data kurikulum prodi: ${k23 ? 'unduh <b>Templat Excel Kurikulum 2023</b> di bawah, isi, lalu unggah di Data Induk &gt; Impor &gt; Impor Tabel OBE.' : 'isi CPL, CPMK, Sub-CPMK, dan MK di menu Penyusunan, lalu Tetapkan kurikulum prodi.'}</li><li>Tugaskan dosen pada tiap MK di menu <b>Beban &amp; Penugasan</b>.</li><li>Dosen kemudian mengunggah RPS Word atau memakai templat Excel dokumen MK dari halaman ini.</li></ol>
        <div class="filters">${k23 ? `<button class="btn pri sm" id="e-t23">${icon('download')} Templat Excel Kurikulum 2023</button>` : ''}</div>`
        : (k23 ? `<ol style="margin:6px 0 10px 18px"><li>Klik <b>Unggah RPS (Word)</b> di atas. Mata kuliahnya dibuat otomatis dari RPS sebagai usulan, dan Anda tercatat sebagai pengampu.</li><li>Prodi kemudian meninjau MK usulan dan CPMK Anda.</li><li>Tanpa RPS Word, Anda dapat memakai <b>Templat Excel</b> di atas sebagai panduan.</li></ol>` : `<ol style="margin:6px 0 10px 18px"><li>Prodi menyiapkan data kurikulum dan mata kuliah.</li><li>Prodi menugaskan Anda pada MK di menu Beban &amp; Penugasan; MK itu lalu muncul di daftar ini.</li><li>Setelah itu Anda dapat mengunggah RPS Word, atau mengisi lewat templat Excel.</li></ol>`)}</div></div>
      <div class="card" style="margin-top:12px;opacity:.85"><div class="grid g-4" style="gap:10px;margin-bottom:10px">${['RPS terisi', 'SAP terisi', 'Total bobot asesmen', 'Sub-CPMK belum terjadwal'].map(t => `<div class="card" style="padding:10px"><div class="muted small">${t}</div><b style="font-size:20px">${t === 'Total bobot asesmen' ? '0%' : t.startsWith('Sub') ? '0' : '0%'}</b></div>`).join('')}</div>
      <div class="muted small" style="margin-bottom:6px">Contoh tampilan RPS (kosong): tabel akan terisi setelah RPS diunggah atau dibuat.</div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Mg</th><th>Sub-CPMK</th><th>Indikator</th><th>Kriteria &amp; teknik</th><th>Tatap muka</th><th>Daring</th><th>Materi Pembelajaran</th><th class="num">Bobot</th><th>Integrasi</th><th>SAP</th></tr></thead><tbody>${Array.from({ length: 3 }, (_, i) => `<tr class="muted"><td>${i + 1}</td><td colspan="9">belum ada data</td></tr>`).join('')}</tbody></table></div></div>`;
      const t = R.querySelector('#e-t23'); if (t) t.onclick = () => unduhTemplat2023(ctx.prodi || 'TP').catch(e => toast('Templat gagal dibuat: ' + (e.message || e)));
      return;
    }
    if (ctx.role === 'dosen' && !gerbangTerbuka(S, m.prodi)) { R.innerHTML = `<div class="card">${head(esc(m.nama), 'RPS belum dapat diisi', 'audit', '#10b981', ro())}<div class="ribbon bad">${icon('alert')} <b>Menunggu penetapan prodi.</b> ${PESAN_BELUM_TETAP}</div></div>`; return; }
    if (mkTanpaCpl(m)) { R.innerHTML = `<div class="card">${head(esc(m.nama), 'RPS belum dapat diisi', 'audit', '#10b981', ro())}<div class="ribbon bad">${icon('alert')} <b>RPS terkunci.</b> ${PESAN_KUNCI_CPL}</div></div>`; return; }
    if (jalur === 'int' && !mkPunyaInt(S, m.id)) { R.innerHTML = `<div class="card">${head(esc(m.nama), 'RPS Kelas Internasional', 'audit', '#0ea5e9')}<div class="empty">Mata kuliah ini belum punya kelas internasional pada penugasan. Prodi menandainya di menu Beban &amp; Penugasan, kolom "berapa kelas internasional" pada penugasan dosen.</div></div>`; return; }
    const intBolehI = ctx.role !== 'dosen' || (jalur === 'int' ? dosenKelasInt(S, m.id).includes(ctx.dosen) : (dosenKelasReg(S, m.id).includes(ctx.dosen) || !dosenKelasInt(S, m.id).includes(ctx.dosen)));
    const P = param(S), r = rpsOf(S, m.id), ed = intBolehI && can('rps', { prodi: m.prodi, mk: m.id }) && (!r || r.status !== 'disahkan' || ctx.role === 'prodi' || ['admin', 'developer'].includes(ctx.role));
    const subs = S.sub.filter(s => s.mk === m.id), peng = S.tugas.filter(t => t.mk === m.id).map(t => (S.dosen.find(d => d.id === t.dosen) || {}).nama).filter(Boolean);
    if (jalur === 'int' && !r) {
      const p = rpsOfReg(S, m.id), edI = intBolehI && can('rps', { prodi: m.prodi, mk: m.id });
      R.innerHTML = `<div class="card">${head(esc(m.nama), 'RPS Kelas Internasional belum dibuat', 'audit', '#0ea5e9')}<div class="empty">${p ? (edI ? 'RPS Internasional dipakai pada kelas internasional dan ditulis dalam bahasa Inggris. Tombol di bawah menyalin seluruh isi RPS Reguler (struktur, pekan, dan penilaian), lalu isinya diterjemahkan oleh dosen pengampu.<br><button class="btn pri" id="int-salin" style="margin-top:10px">' + icon('plus') + ' Salin dari RPS Reguler</button>' + (adaTerjemah() ? ' <button class="btn vio" id="int-terj" style="margin-top:10px">' + icon('spark') + ' Salin dan terjemahkan otomatis</button>' : '') : 'RPS Internasional belum dibuat oleh dosen pengampu.') : 'Buat RPS Reguler terlebih dahulu, karena RPS Internasional disalin dari RPS Reguler.'}</div></div>`;
      const b = R.querySelector('#int-salin');
      if (b) b.onclick = async () => { const { int, id, mk, prodi, sapStatus, acpStatus, sapOleh, sapTgl, tgl, sumber, unggahDosen, oleh, ...isi } = JSON.parse(JSON.stringify(p)); await saveApp('rps', { ...p, int: { ...isi, status: 'draf' } }, `Salin RPS Reguler menjadi RPS Internasional ${m.nama}`); toast('RPS Internasional dibuat dari RPS Reguler. Terjemahkan isinya ke bahasa Inggris.'); draw(); };
      const bt = R.querySelector('#int-terj');
      if (bt) bt.onclick = async () => { const { int, id, mk, prodi, sapStatus, acpStatus, sapOleh, sapTgl, tgl, sumber, unggahDosen, oleh, ...isi } = JSON.parse(JSON.stringify(p)); bt.disabled = true; try { const t = await terjemahRekaman({ ...isi, status: 'draf' }, (a, z) => { bt.textContent = `Menerjemahkan ${a} dari ${z}…`; }); await saveApp('rps', { ...p, int: t }, `Salin dan terjemahkan RPS Reguler menjadi RPS Internasional ${m.nama}`); toast('RPS Internasional dibuat dan diterjemahkan otomatis. Mohon dikoreksi dosen pengampu.'); } catch (e) { console.error(e); toast('Terjemahan gagal: ' + e.message); } draw(); };
      return;
    }
    if (!r) { R.innerHTML = `<div class="card">${head(esc(m.nama), 'RPS belum dibuat', 'audit', '#10b981')}<div class="empty">${subs.length ? '' : 'Lengkapi CPMK dan Sub-CPMK terlebih dahulu. '}${ed ? `<br><div class="filters" style="justify-content:center;margin-top:10px"><button class="btn pri" id="mk-rps">${icon('plus')} Buat RPS kosong 16 pertemuan</button><button class="btn vio" id="mk-gen">${icon('spark')} Buat draf otomatis dengan Asisten RPS</button></div><div class="small muted" style="margin-top:8px">Punya RPS lama? Pakai tombol Unggah RPS dari Word di atas, lalu lengkapi kekurangannya dengan Asisten RPS.</div>` : 'Dosen pengampu belum menyusun RPS.'}</div></div>`; const b = R.querySelector('#mk-rps'); if (b) b.onclick = async () => { await save('rps', blankRps(m), `Buat RPS ${m.nama}`); draw(); }; const gb = R.querySelector('#mk-gen'); if (gb) gb.onclick = () => bukaAsistenRps(m, draw, blankRps); return; }
    const lk = rpsLengkap(r) * (jalur === 'int' ? porsiInggris(r) : 1), sp = sapLengkap(r) * (jalur === 'int' ? porsiSapInggris(r) : 1), bobot = r.pertemuan.reduce((a, p) => a + (+p.bobot || 0), 0);
    const cover = subs.filter(s => !r.pertemuan.some(p => (p.sub || []).includes(s.id)));
    const ri = ringkasIntegrasi(S, m, r), nPert = r.pertemuan.length, salahJml = nPert !== 16;
    const kotakRiset = ri.entri.length ? `<b>Penelitian:</b> ${esc(teksRiset(S, ri.entri, 'Penelitian')) || '–'}<br><b>PKM:</b> ${esc(teksRiset(S, ri.entri, 'PKM')) || '–'}${ri.bad.length ? `<br><span class="st bad">${ri.bad.length} belum sesuai dengan materi</span>` : ''}${ri.near.length ? ` <span class="st near">${ri.near.length} perlu dicek</span>` : ''}` : ((r.penelitian || r.pkm) ? `<b>Penelitian:</b> ${esc(r.penelitian) || '–'}<br><b>PKM:</b> ${esc(r.pkm) || '–'}<br><span class="st near">Judul lama bebas, belum terhubung ke daftar.</span>${ed ? ` <button class="btn sm pri" id="pindah">Pindahkan ke daftar dan hubungkan</button>` : ''}` : '<span class="muted">Belum ada. Klik pertemuan, lalu pilih penelitian atau PKM dari daftar.</span>');
    const cellInteg = (p) => { if (p.ujian) return '<span class="muted">–</span>'; const ids = p.riset || []; if (ids.length) return ids.map(id => { const e = riset(S, id); if (!e) return ''; const c = kecocokan(S, m, r, p, e); return `<div class="small"><span class="tag" style="--c:${e.jenis === 'PKM' ? '#f5a524' : '#8b5cf6'}">${e.jenis}</span> ${esc(short(e.judul, 50))} ${stTag(c.k, c.k === 'ok' ? 'Sesuai' : c.k === 'near' ? 'Perlu dicek' : 'Belum sesuai')}<div class="muted">${esc(c.t)}</div></div>`; }).join(''); return p.integ ? `<span class="tag" style="--c:${p.integ === 'PKM' ? '#f5a524' : '#8b5cf6'}">${p.integ}</span> <span class="small muted">pilih dari daftar</span>` : '<span class="muted">–</span>'; };
    R.innerHTML = `<div class="card">${head(esc(m.nama), `Semester ${m.smt} · ${m.T}T + ${m.P}P · ${fmt(jpOf(m, P), 2)} jam/minggu · Pengampu: ${esc(peng.join(', ') || 'belum ditugaskan')}`, 'audit', '#10b981', statusTag(r.status))}
      <div class="grid g4 mini">${jalur === 'int' && semuaIndonesia(r) ? '<div><small>RPS terisi</small><b>-</b><span class="small muted">isi masih berbahasa Indonesia</span></div><div><small>SAP terisi</small><b>-</b></div>' : `<div><small>RPS terisi</small><b>${fmt(lk)}%</b>${bar(lk, pctColor(lk))}</div><div><small>SAP terisi</small><b>${fmt(sp)}%</b>${bar(sp, pctColor(sp))}</div>`}<div><small>Total bobot asesmen</small><b style="color:${Math.abs(bobot - 100) < 1 ? '#047857' : '#b45309'}">${fmt(bobot, 1)}%</b></div><div><small>Sub-CPMK belum terjadwal</small><b style="color:${cover.length ? '#b42335' : '#047857'}">${cover.length}</b></div></div>
      <div class="grid g3 mini" style="margin-top:10px"><div><small>Integrasi penelitian atau PKM (opsional)</small><b style="color:#475569">${integrasiOf(r) ? integrasiOf(r) + ' pertemuan' : 'Tidak ada integrasi'}</b></div><div style="grid-column:span 2"><small>Penelitian dan PKM yang diintegrasikan (otomatis dari pilihan di pertemuan)</small><div class="small">${kotakRiset}</div></div></div>
      ${salahJml ? `<div class="ribbon bad" style="margin-top:12px">${icon('alert')} <b>RPS belum sesuai: jumlah pertemuan ${nPert}, seharusnya 16.</b> RPS ini belum dapat diajukan atau disahkan. ${nPert > 16 ? `Hapus ${nPert - 16} pertemuan yang berlebih: klik pertemuannya, lalu tombol <b>Hapus</b> di bagian bawah. Nomor pertemuan menyesuaikan otomatis.` : 'Lengkapi sampai 16 pertemuan.'}</div>` : ''}
      ${alasanRps(m, r) ? `<div style="margin-top:12px;background:#fef3c7;border:1px solid #f59e0b;border-radius:10px;padding:10px 12px"><b>Validasi usulan.</b> RPS belum dapat diajukan atau disahkan: ${esc(alasanRps(m, r))}.${r && r.usulTinjau && ed ? ` Baca seluruh pertemuan, sunting bila perlu, lalu <button class="btn sm pri" id="tinjau">Saya sudah membaca dan menyetujui isi RPS</button>` : ''}${usulanMk(m.id).length ? ' Usulan CPMK dan Sub-CPMK disetujui Prodi di Asisten Kurikulum.' : ''}</div>` : ''}
      ${kartuVerif(m)}
      <div class="filters" style="margin-top:12px">
        ${ed ? `<button class="btn sm" id="ed-info">${icon('edit')} Jam tugas</button>` : ''}
        <button class="btn sm vio" id="asis">${icon('spark')} Asisten RPS${(() => { const k = periksaRps(m, r).filter(c => c.k !== 'ok').length; return k ? ` · ${k} saran` : ''; })()}</button>${jalur === 'int' && ed && adaTerjemah() ? `<button class="btn sm vio" id="terj-int">${icon('spark')} Terjemahkan isi ke Inggris</button>` : ''}${ed && r && (r.status === 'draf' || !r.status || ctx.role !== 'dosen') && r.status !== 'disahkan' ? `<button class="btn sm danger" id="kos-rps" title="Kembalikan RPS ini ke kerangka kosong agar dapat diunggah atau diisi dari awal (titik pulih dibuat lebih dulu)">${icon('trash')} Kosongkan RPS</button>` : ''}
        <button class="btn sm vio" id="gen-dok">${icon('spark')} Generator SAP & ACP${(r.sapStatus === 'disahkan' ? '' : ' · SAP ' + (r.sapStatus || 'draf')) + (r.acpStatus === 'disahkan' ? '' : ' · ACP ' + (r.acpStatus || 'draf'))}</button>
        <button class="btn sm" id="print">${icon('download')} Unduh RPS</button>
        <button class="btn sm" id="print-sap">${icon('download')} Unduh SAP</button>
        <button class="btn sm" id="print-acp">${icon('download')} Unduh ACP</button>
        <button class="btn sm" id="unduh-paket">${icon('download')} Unduh paket (RPS + SAP + ACP)</button>
        <button class="btn sm" id="kirim-email">${icon('upload')} Kirim ke email</button>
        ${ed && r.status === 'draf' && can('rps', { prodi: m.prodi, mk: m.id }) ? (() => { const bad = periksaRps(m, r).filter(c => c.k === 'bad'); return `<button class="btn vio sm" id="aju" ${bad.length ? `disabled title="Belum bisa diajukan: ${esc(bad.map(c => c.butir).join('; '))}"` : ''}>${icon('upload')} Ajukan ke kaprodi</button>${bad.length ? `<span class="small" style="color:#b42335;align-self:center">Ajukan belum aktif: ${bad.length} butir belum sesuai (${esc(bad.map(c => c.butir).join('; '))}). Buka Asisten RPS lalu klik tombol Perbaiki di.</span>` : ''}`; })() : ''}
        ${r.status === 'diajukan' && can('sahkanRps', m) ? `<button class="btn pri sm" id="sah">${icon('check')} Sahkan RPS</button><button class="btn sm danger" id="tolak">Kembalikan ke dosen</button>` : ''}
        ${r.status === 'disahkan' && can('sahkanRps', m) ? `<button class="btn sm danger" id="batal">Batalkan pengesahan</button>` : ''}
        ${!ed ? ro() : ''}</div>
      <div class="rps-cq"><div class="tbl-wrap" style="max-height:560px;margin-top:8px"><table class="tbl"><thead><tr><th>Mg</th><th>Sub-CPMK</th><th>Indikator</th><th>Kriteria &amp; teknik</th><th>Tatap muka</th><th>Daring</th><th>Materi Pembelajaran</th><th class="num">Bobot</th><th>Integrasi</th><th>SAP</th></tr></thead><tbody>
      ${r.pertemuan.map((p, i) => { const pl = 'white-space:pre-line;min-width:150px'; const subTxt = (p.sub || []).map(id => S.sub.find(s => s.id === id)).filter(Boolean).map(s => `<b>${esc(s.kode.replace(/^sub-cpmk/i, 'S'))}</b>`).join(', '); const ind = pecahIndikator(p.indikator).map((t, k) => `${p.m}.${k + 1} ${t}`).join('\n'); const mt = pecahMateri(p.materi); return `<tr class="${p.ujian ? 'locked' : ''} ${ed ? 'click' : ''}" data-i="${i}"><td class="num" data-l="Pertemuan"><b>${p.m}</b></td><td class="small" data-l="Sub-CPMK">${subTxt}</td><td class="small" data-l="Indikator" style="${pl}">${esc(ind) || '<span class="muted">–</span>'}</td><td class="small" data-l="Kriteria dan teknik" style="${pl}">${(() => { const kt = kriteriaTeknik(p.asesmen); return kt.teknik.length ? (r.bahasa === 'en' ? `<b>Criteria:</b> ${esc(teksInggris(kt.kriteria.join(', ')))}\n<b>Technique:</b> ${esc(teksInggris(kt.teknik.join(', ')))}` : `<b>Kriteria:</b> ${esc(kt.kriteria.join(', '))}\n<b>Teknik:</b> ${esc(kt.teknik.join(', '))}`) : (esc(p.asesmen) || '<span class="muted">–</span>'); })()}</td><td class="small" data-l="Tatap muka" style="${pl}">${esc(p.tatap || (p.metode ? 'Metode: ' + p.metode : '')) || '<span class="st bad">belum diisi</span>'}</td><td class="small" data-l="Daring" style="${pl}">${esc(p.daring) || '<span class="muted">–</span>'}</td><td data-l="Materi" style="${pl};min-width:220px">${p.ujian ? `<span class="tag" style="--c:#8b5cf6">${p.ujian}</span> ` : ''}${esc(mt.isi) || '<span class="st bad">belum diisi</span>'}${mt.pus.length ? `<div class="small muted">Pustaka: ${mt.pus.map(x => esc(`(${x.n})${x.bab ? ' ' + x.bab : ''}`)).join(', ')}</div>` : ''}</td><td class="num" data-l="Bobot">${fmt(p.bobot, 1)}%</td><td class="small" data-l="Integrasi">${cellInteg(p)}</td><td data-l="SAP">${(() => { const ada = p.ujian ? (p.sap && p.sap.soal) : (p.sap && p.sap.inti), t = ada ? '<span class="st ok">ada</span>' : '<span class="st na">kosong</span>'; return ed ? `<button class="btn sm" data-sap="${i}" title="Isi SAP pertemuan ini">${t} Isi</button>` : t; })()}</td></tr>`; }).join('')}
      </tbody></table></div></div></div>`;
    if (jalur === 'int') labelInggris(R, r);
    const q = (s) => R.querySelector(s);
    if (ed) {
      q('#ed-info').onclick = () => {
        const tmPert = (+m.T || 0) * P.menitTeori + (+m.P || 0) * durasi(m, P), jd = jamDefault(m, tmPert);
        const obj = { ...r, jamTerstruktur: r.jamTerstruktur == null ? jd.terstruktur : r.jamTerstruktur, jamMandiri: r.jamMandiri == null ? jd.mandiri : r.jamMandiri };
        formDrawer({ title: 'Jam tugas mahasiswa', sub: `${m.nama} · semester ${m.smt} · ${m.T}T + ${m.P}P`, obj, full: true,
          fields: [{ k: 'jamTerstruktur', label: 'Tugas terstruktur (menit per semester) · wajib', type: 'number' }, { k: 'jamMandiri', label: 'Tugas mandiri (menit per semester) · wajib', type: 'number' }, { k: 'jamTerbimbing', label: 'Tugas terbimbing (menit per semester, boleh kosong)', type: 'number' },
            { k: '_jam', type: 'html', html: `<div class="jamtot" id="jam-tot"></div><button type="button" class="btn sm" id="jam-auto" style="margin-top:8px">${icon('spark')} Isi ulang otomatis (170 menit × 16 per SKS)</button>` }],
          onOpen: (dr) => {
            const g = (n) => +dr.querySelector(`[name="${n}"]`).value || 0, el = dr.querySelector('#jam-tot');
            const up = () => { const tot = jd.tm + g('jamTerstruktur') + g('jamMandiri') + g('jamTerbimbing'), sel = tot - jd.target; el.innerHTML = `Tatap muka 16 pertemuan <b>${fmt(jd.tm)}</b> menit + tugas = <b>${fmt(tot)} menit (${fmt(tot / 60, 1)} jam)</b>. Target ${jd.sks} SKS × 170 menit × 16 pertemuan = ${fmt(jd.target)} menit (${fmt(jd.target / 60, 1)} jam). ${Math.abs(sel) <= 30 ? '<span class="st ok">Sesuai</span>' : `<span class="st near">${sel > 0 ? 'Lebih' : 'Kurang'} ${fmt(Math.abs(sel))} menit</span>`}`; };
            dr.querySelectorAll('[name^="jam"]').forEach(i => i.addEventListener('input', up));
            dr.querySelector('#jam-auto').onclick = () => { dr.querySelector('[name="jamTerstruktur"]').value = jd.terstruktur; dr.querySelector('[name="jamMandiri"]').value = jd.mandiri; up(); };
            up();
          },
          onSave: async (o) => {
            if (o.jamTerstruktur == null || o.jamMandiri == null) return 'Tugas terstruktur dan tugas mandiri wajib diisi (menit per semester).';
            ['_jam'].forEach(k => delete o[k]);
            turunkanDok(o); await save('rps', o, `Ubah deskripsi RPS ${m.nama}`); draw();
          } });
      };
      R.querySelectorAll('[data-sap]').forEach(bt => bt.onclick = (ev) => {
        ev.stopPropagation();
        const i = +bt.dataset.sap, p = r.pertemuan[i], pm = pecahMateri(p.materi), ind = pecahIndikator(p.indikator);
        const subTeks = (p.sub || []).map(id => S.sub.find(x => x.id === id)).filter(Boolean);
        const ring = `<div class="subinfo"><div class="small muted">Dasar dari RPS pertemuan ini (diubah di lembar Pertemuan, bukan di sini)</div>${subTeks.map(x => `<div class="si"><b>${esc(x.kode.replace(/^sub-cpmk/i, 'S'))}</b> · ${esc(x.teks)}</div>`).join('') || '<div class="si">Sub-CPMK belum dipilih di RPS.</div>'}${ind.length ? `<div class="si"><b>Indikator</b><br>${ind.map((t, k) => `${p.m}.${k + 1} ${esc(t)}`).join('<br>')}</div>` : ''}<div class="si"><b>Materi</b><br>${esc(pm.isi || '(belum diisi)').replace(/\n/g, '<br>')}</div></div>`;
        const obj = { judul: p.judul || '', ...Object.fromEntries(Object.entries(p.sap || {}).map(([k, v]) => ['sap_' + k, v])) };
        formDrawer({ title: `SAP Pertemuan ${p.m}${p.ujian ? ' · ' + p.ujian : ''}`, sub: m.nama, obj, full: true,
          fields: [{ k: '_ring', type: 'html', html: ring }, { k: 'judul', label: 'Judul topik SAP (boleh kosong, terisi dari poin pertama materi)', full: true },
            ...(p.ujian ? [{ k: 'sap_soal', label: 'Butir soal ujian atau ringkasan kisi-kisi (satu per baris)', type: 'textarea', rows: 6 }] : [{ k: 'sap_pendahuluan', label: 'Pendahuluan', type: 'textarea', rows: 3 }, { k: 'sap_inti', label: 'Kegiatan inti', type: 'textarea', rows: 6 }, { k: 'sap_penutup', label: 'Penutup', type: 'textarea', rows: 3 }, { k: 'sap_media', label: 'Media dan alat (satu per baris)', type: 'textarea', rows: 3 }, { k: 'sap_soal', label: 'Butir soal atau penugasan non tes (satu per baris)', type: 'textarea', rows: 3 }])],
          onSave: async (o) => { const sap = {}; Object.keys(o).filter(k => k.startsWith('sap_')).forEach(k => { sap[k.slice(4)] = o[k]; }); r.pertemuan[i] = { ...p, judul: o.judul, sap }; if (r.status === 'disahkan') r.status = 'draf'; turunkanDok(r); await save('rps', r, `Ubah SAP ${m.nama} pertemuan ${p.m}`); draw(); } });
      });
      R.querySelectorAll('tr.click').forEach(tr => tr.onclick = () => {
        const i = +tr.dataset.i, p = r.pertemuan[i];
        const tmP = (+m.T || 0) * P.menitTeori + (+m.P || 0) * durasi(m, P), pm = pecahMateri(p.materi), opsPus = opsiPustaka(r);
        const infoSub = (ids) => ids.length ? ids.map(id => { const s = S.sub.find(x => x.id === id); if (!s) return ''; const c = S.cpmk.find(x => x.id === s.cpmk); return `<div class="si"><b>${esc(s.kode.replace(/^sub-cpmk/i, 'S'))}</b>${c ? ' · ' + esc(c.kode) : ''}${s.bobot != null ? ` · bobot ${fmt(s.bobot, 1)}%` : ''}<br>${esc(s.teks)}${s.indikatorAcuan ? `<br><b>Indikator acuan prodi:</b> ${esc(String(s.indikatorAcuan).split(/\n+/).filter(Boolean).join('; '))}` : ''}</div>`; }).join('') + `<div class="small muted">Pastikan materi, metode, dan indikator di bawah sesuai dengan rumusan Sub-CPMK ini.</div>` : '<div class="small muted">Klik Sub-CPMK untuk melihat isinya.</div>';
        const flat = { ...p, ...Object.fromEntries(Object.entries(p.sap || {}).map(([k, v]) => ['sap_' + k, v])), _isi: pm.isi, _pus: pm.pus, _indikator: pecahIndikator(p.indikator).length ? pecahIndikator(p.indikator) : (p.sub || []).flatMap(id => pecahBaris((S.sub.find(x => x.id === id) || {}).indikatorAcuan || '')), _tatap: pecahBaris(p.tatap), _daring: pecahBaris(p.daring), _teknik: teknikDari(p.asesmen).map(x => x.id) };
        formDrawer({ title: `Pertemuan ${p.m}${p.ujian ? ' · ' + p.ujian : ''}`, sub: `${m.nama} · durasi tatap muka ${m.T ? m.T * P.menitTeori + ' menit teori' : ''}${m.T && m.P ? ' + ' : ''}${m.P ? m.P * durasi(m, P) + ' menit praktik' : ''}`, obj: flat, full: true,
          fields: [{ k: 'sub', label: '1. Sub-CPMK yang dicapai', type: 'multi', opts: subs.map(s => ({ v: s.id, t: s.kode.replace(/^sub-cpmk/i, 'S'), title: s.teks })), info: infoSub },
            { k: '_indikator', label: '2. Indikator penilaian (satu kotak per indikator; tiga per Sub-CPMK, nomor otomatis)', type: 'list', nomor: (i) => `${p.m}.${i + 1}`, tambah: 'Tambah indikator', ph: 'Misalnya: Ketepatan menjelaskan struktur dan cara kerja JFET' },
            { k: '_teknik', label: '3. Teknik asesmen (pilih; kriteria atau rubrik mengikuti otomatis)', type: 'multi', opts: TEKNIK.map(x => ({ v: x.id, t: `${x.nama} · Rubrik ${x.rubrik}`, title: `${x.nama} dinilai dengan Rubrik ${x.rubrik} (${RUBRIK[x.rubrik].judul})` })), info: (ids) => ids.length ? `<div class="si"><b>Kriteria:</b> ${ids.map(id => { const x = TEKNIK.find(t => t.id === id); return esc(`Rubrik ${x.rubrik} (${x.rubrik === 'K1' ? 'Ujian Tulis' : x.nama})`); }).join(', ')}<br><b>Teknik:</b> ${ids.map(id => esc(TEKNIK.find(t => t.id === id).nama)).join(', ')}</div>` : '<div class="small muted">Teknik adalah cara menilai (misalnya tes tulis, laporan). Kriteria adalah rubrik penilaian yang dipakai untuk teknik itu, jadi cukup memilih teknik.</div>' },
            { k: '_tatap', label: '4. Tatap muka (bentuk, metode, alokasi waktu TM, penugasan PT)', type: 'list', paket: tatapDef(m, P, durasi(m, P), p.ujian ? 0 : p.m), quick: [...tatapDef(m, P, durasi(m, P), p.ujian ? 0 : p.m), ...METODE_DEF.map(x => `Metode: ${x}`)], nomor: false, tambah: 'Tambah isian sendiri', ph: 'Misalnya: Bentuk: Kuliah Offline' },
            { k: '_daring', label: '5. Daring (bila ada)', type: 'list', paket: daringDef(m, P, durasi(m, P), p.ujian ? 0 : p.m), quick: daringDef(m, P, durasi(m, P), p.ujian ? 0 : p.m), nomor: false, tambah: 'Tambah isian sendiri', ph: 'Misalnya: Bentuk: Kuliah Tatap Maya' },
            { k: '_isi', label: '6. Materi Pembelajaran', type: 'textarea', rows: 8, help: 'Ketik, atau tempel dari RPS lama. Pustaka dipilih di kotak berikutnya, tidak perlu diketik di sini.' },
            { k: '_pus', label: '7. Daftar pustaka pertemuan ini (pilih dari daftar pustaka, lalu tulis babnya)', type: 'listpus', opts: opsPus, tambah: 'Tambah pustaka', nomor: false, help: opsPus.length ? '' : 'Daftar pustaka belum ada. Isi dulu di tombol Deskripsi & pustaka.' },
            { k: 'bobot', label: '8. Bobot penilaian (%)', type: 'number', step: '0.1' },
            ...(p.ujian ? [] : [{ k: 'riset', label: '9. Penelitian atau PKM yang diintegrasikan (pilih dari daftar pengampu)', type: 'multi', opts: opsiRiset(S, m).map(e => ({ v: e.id, t: `${e.jenis}: ${short(e.judul, 60)}${e.tahun ? ' (' + e.tahun + ')' : ''}`, title: labelRiset(S, e) })) },
              { k: 'bentuk', label: '10. Integrasi: dipakai sebagai', type: 'select', opts: [{ v: '', t: 'Pilih bentuk' }, ...BENTUK.map(v => ({ v, t: v })), { v: 'Lainnya', t: 'Lainnya (tulis sendiri)' }] }, { k: 'bentukLain', label: 'Bila memilih Lainnya, tulis bentuknya', ph: 'Contoh: Materi pengayaan, tugas proyek akhir' },
              ...(p.integ && !(p.riset || []).length ? [{ k: 'integ', label: 'Penandaan lama tanpa judul (ganti dengan pilihan dari daftar, atau kosongkan)', type: 'select', opts: INTEG.map(v => ({ v, t: v || 'Tidak ada' })) }] : []),
              { k: 'integUraian', label: 'Kaitan dengan materi (boleh kosong, terisi otomatis dari pilihan penelitian atau PKM)', type: 'textarea', rows: 2 }]),
            { k: '_sapnote', type: 'html', html: `<div class="ribbon info">${icon('info')} <span><b>SAP diisi terpisah</b> lewat tombol pada kolom SAP di tabel RPS. Judul, Sub-CPMK, indikator, dan materi di sini otomatis menjadi dasar SAP, jadi tidak perlu diisi dua kali.</span></div>` }],
          onDelete: nPert > 16 ? async () => { r.pertemuan.splice(i, 1); r.pertemuan.forEach((x, k) => { x.m = k + 1; }); if (r.status === 'disahkan') r.status = 'draf'; turunkanDok(r); await save('rps', r, `Hapus pertemuan ${p.m} dari RPS ${m.nama}`); draw(); } : null,
          extra: p.ujian || opsiRiset(S, m).length ? '' : `<div class="ribbon info" style="margin-top:10px">${icon('info')} Daftar penelitian atau PKM pengampu masih kosong. Isi dulu di menu <a href="#riset"><b>Penelitian & PKM Dosen</b></a> (bisa unggah Excel), lalu kembali ke sini.</div>`,
          onSave: async (o) => { o.materi = gabungMateri(o._isi, o._pus); { const mt = (o._tatap || []).map(l => (l.match(/^(?:bentuk|metode)\s*:\s*(.+)$/i) || [])[1]).filter(Boolean); if (mt.length) o.metode = mt.join('; '); } o.indikator = (o._indikator || []).join('\n'); o.tatap = (o._tatap || []).join('\n'); o.daring = (o._daring || []).join('\n'); if ((o._teknik || []).length) o.asesmen = o._teknik.map(id => TEKNIK.find(t => t.id === id).nama).join(', '); else if (teknikDari(p.asesmen).length) o.asesmen = ''; ['_teknik', '_isi', '_pus', '_indikator', '_tatap', '_daring'].forEach(k => delete o[k]); const sap = {}; Object.keys(o).filter(k => k.startsWith('sap_')).forEach(k => { sap[k.slice(4)] = o[k]; delete o[k]; }); if ((o.riset || []).length) { o.integ = jenisInteg(S, o.riset); if (!String(o.integUraian || '').trim()) { const e0 = riset(S, o.riset[0]); o.integUraian = `${(o.bentuk === 'Lainnya' ? (o.bentukLain || 'Lainnya') : o.bentuk) || 'Bahan ajar'}: ${e0 ? e0.judul : ''}${o.riset.length > 1 ? ` dan ${o.riset.length - 1} lainnya` : ''}.`; } } else if (p.riset && p.riset.length && !('integ' in o && o.integ)) o.integ = '';
            r.pertemuan[i] = { ...o, sap, m: p.m, ujian: p.ujian }; { const r2 = ringkasIntegrasi(S, m, r); if (r2.entri.length) { r.penelitian = teksRiset(S, r2.entri, 'Penelitian'); r.pkm = teksRiset(S, r2.entri, 'PKM'); } } if (r.status === 'disahkan') r.status = 'draf'; turunkanDok(r); await save('rps', r, `Ubah RPS ${m.nama} pertemuan ${p.m}`); draw(); } });
      });
    }
    const pd = q('#pindah'); if (pd) pd.onclick = async () => {
      const pemilik = ctx.role === 'dosen' ? ctx.dosen : ((S.tugas.find(t => t.mk === m.id) || {}).dosen || '');
      if (!pemilik) { toast('MK ini belum punya dosen pengampu. Tetapkan dulu di Penugasan dan Beban Dosen.'); return; }
      const baru = [], pecah = (t, jenis) => String(t || '').split(/[;\n]+/).map(x => x.trim()).filter(Boolean).forEach(j => { const e = rapikanEntri({ dosen: pemilik, jenis, judul: j, tahun: (j.match(/(19|20)\d{2}/) || [])[0] }); const ada = (S.riset || []).concat(baru).find(x => x.dosen === pemilik && normRiset(x.judul) === normRiset(e.judul)); if (!ada) baru.push({ ...e, id: uid('RS') + baru.length }); });
      pecah(r.penelitian, 'Penelitian'); pecah(r.pkm, 'PKM');
      if (baru.length) await saveMany('riset', baru, `Pindahkan judul lama RPS ${m.nama} ke daftar penelitian dan PKM`);
      const semua = (S.riset || []).filter(e => e.dosen === pemilik);
      const kenal = (j) => { const x = rapikanEntri({ judul: j }); return semua.find(e => normRiset(e.judul) === normRiset(x.judul)); };
      const ids = { Penelitian: String(r.penelitian || '').split(/[;\n]+/).map(kenal).filter(Boolean).map(e => e.id), PKM: String(r.pkm || '').split(/[;\n]+/).map(kenal).filter(Boolean).map(e => e.id) };
      r.pertemuan.forEach(x => { if (x.ujian || !x.integ || (x.riset || []).length) return; const w = []; if (/Penelitian/.test(x.integ) && ids.Penelitian[0]) w.push(ids.Penelitian[0]); if (/PKM/.test(x.integ) && ids.PKM[0]) w.push(ids.PKM[0]); if (w.length) x.riset = w; });
      const r2 = ringkasIntegrasi(S, m, r), r2n = r2.entri.length; r.penelitian = teksRiset(S, r2.entri, 'Penelitian'); r.pkm = teksRiset(S, r2.entri, 'PKM');
      await save('rps', r, `Hubungkan integrasi RPS ${m.nama} ke daftar`); toast(r2n ? 'Judul lama dipindahkan ke daftar dan dihubungkan ke pertemuan yang sudah ditandai.' : 'Judul lama dipindahkan ke daftar. Klik pertemuan, lalu pilih dari daftar.'); draw();
    };
    const tj = q('#tinjau'); if (tj) tj.onclick = async () => { if (!(await tanya('Saya sudah membaca seluruh isi RPS ini, memahaminya, dan menyetujuinya sebagai isian resmi.', 'Setujui'))) return; r.usulTinjau = false; await save('rps', r, `Setujui isi usulan RPS ${m.nama}`); draw(); };
    const aju = q('#aju'); if (aju) aju.onclick = async () => { const badAju = periksaRps(m, r).filter(c => c.k === 'bad'); if (badAju.length) { toast('Belum bisa diajukan: ' + badAju.map(c => c.butir).join('; ') + '.'); return; } const al = alasanRps(m, r); if (al) { toast('Belum bisa diajukan: ' + al + '.'); return; } if (salahJml) { toast(`Jumlah pertemuan ${nPert}, seharusnya 16. Perbaiki dulu.`); return; } if (lk < 99) { toast('Lengkapi 16 pertemuan sebelum mengajukan.'); return; } for (const v of verifOf(m.id).filter(x => x.status === 'perbaiki')) await save('jadwal', { ...v, status: 'diperbaiki', tglPerbaikan: new Date().toISOString().slice(0, 10) });
      r.status = 'diajukan'; r.tgl = new Date().toISOString().slice(0, 10); await save('rps', r, `Ajukan RPS ${m.nama}`); draw(); };
    const sah = q('#sah'); if (sah) sah.onclick = async () => { const al = alasanRps(m, r); if (al) { toast('Belum bisa disahkan: ' + al + '.'); return; } if (salahJml) { toast(`Jumlah pertemuan ${nPert}, seharusnya 16. Kembalikan ke dosen untuk diperbaiki.`); return; } r.status = 'disahkan'; r.oleh = 'Kaprodi ' + m.prodi; r.tgl = new Date().toISOString().slice(0, 10); await save('rps', r, `Sahkan RPS ${m.nama}`); draw(); };
    const bt = q('#batal'); if (bt) bt.onclick = async () => { if (!(await tanya(`Pengesahan RPS ${m.nama} dibatalkan dan statusnya kembali menjadi draf, sehingga dosen dapat merevisi. Lanjutkan?`, 'Batalkan pengesahan'))) return; r.status = 'draf'; r.oleh = ''; r.tgl = ''; await save('rps', r, `Batalkan pengesahan RPS ${m.nama}`); draw(); };
    const tl = q('#tolak'); if (tl) tl.onclick = () => formVerif(m, { statusAwal: 'perbaiki', wajib: true, judul: 'Kembalikan RPS ke dosen: tulis alasannya', onDone: async (o) => { if (o.status === 'perbaiki') { r.status = 'draf'; await save('rps', r, `Kembalikan RPS ${m.nama} ke dosen`); } draw(); } });
    ikatVerif(R, m, draw);
    q('#print').onclick = () => cetakRps(m, r);
    q('#print-sap').onclick = () => cetakDok('Satuan Acara Pembelajaran (SAP)', badanSap(m, r, true), () => berkasDocxSap(m, r), namaBerkasSap(m, r));
    q('#print-acp').onclick = () => cetakDok('Analisis Capaian Pembelajaran (ACP)', badanAcp(m, r, true), () => berkasDocxAcp(m, r), namaBerkasAcp(m, r));
    q('#kirim-email').onclick = () => {
      const daftar = (ctx.role === 'dosen' ? S.mk.filter(x => mine(x)) : byProdi(S.mk, ctx.prodi)).filter(akad).filter(x => { const rr = rpsOf(S, x.id); return rr && rpsLengkap(rr) > 0; });
      formDrawer({ title: 'Kirim RPS dan SAP ke email', sub: 'Setiap mata kuliah dikirim sebagai satu email berisi RPS (Word), SAP (Word), dan Excel dokumen MK. Penerima: Wadir I, akun Anda, dan Kaprodi.', obj: { pilih: daftar.some(x => x.id === m.id) ? [m.id] : [] },
        fields: [{ k: 'pilih', label: `Pilih mata kuliah (${daftar.length} MK yang sudah terisi)`, type: 'multi', opts: daftar.map(x => ({ v: x.id, t: `${x.kode} ${x.nama} (${Math.round(rpsLengkap(rpsOf(S, x.id)))}%)` })), full: true, help: 'Untuk mengirim semua, centang semua MK.' }],
        onSave: async (o) => {
          const ids = o.pilih || []; if (!ids.length) return 'Pilih sedikitnya satu mata kuliah.';
          const { kirimManual } = await import('../kirimemail.js');
          toast(`Mengirim ${ids.length} email, mohon tunggu.`);
          try { const h = await kirimManual(ids, (i, n, mm) => toast(`Mengirim ${i} dari ${n}: ${mm.kode}`)); toast(h.ok ? `${h.n} email dikirim${h.lewat ? `, ${h.lewat} dilewati karena RPS kosong` : ''}. Cek kotak masuk dan folder Spam beberapa menit lagi.` : h.alasan); } catch (e) { console.error(e); return 'Pengiriman gagal: ' + (e.message || e); }
        } });
    };
    q('#unduh-paket').onclick = async () => { try { unduh(await berkasDocxRps(m, r), namaBerkasRps(m, r)); await new Promise(z => setTimeout(z, 400)); unduh(await berkasDocxSap(m, r), namaBerkasSap(m, r)); await new Promise(z => setTimeout(z, 400)); unduh(await berkasDocxAcp(m, r), namaBerkasAcp(m, r)); toast('Tiga berkas Word diunduh: RPS, SAP, dan ACP.'); } catch (e) { console.error(e); toast('Berkas Word gagal dibuat. ' + e.message); } };
    q('#asis').onclick = () => bukaAsistenRps(m, draw, blankRps);
    { const tb = q('#terj-int'); if (tb) tb.onclick = async () => { if (!(await tanya('Isi teks RPS Internasional ini akan diterjemahkan otomatis ke bahasa Inggris dan menggantikan teks yang ada. Titik pulih dibuat lebih dulu. Lanjutkan?', 'Terjemahkan'))) return; tb.disabled = true; try { await buatTitikProdi(m.prodi, 'Sebelum terjemahan otomatis RPS ' + m.nama).catch(() => {}); const t = await terjemahRekaman(r, (a, z) => { tb.textContent = `Menerjemahkan ${a} dari ${z}…`; }); await save('rps', { ...r, ...t, status: 'draf' }, `Terjemahkan otomatis RPS Internasional ${m.nama}`); toast('Terjemahan selesai. Mohon dikoreksi dosen pengampu.'); } catch (e) { console.error(e); toast('Terjemahan gagal: ' + e.message); } draw(); }; }
    const kr = q('#kos-rps'); if (kr) kr.onclick = async () => { const t = await kosongkanRps(m); if (t) toast(t); rerender(); };
    q('#gen-dok').onclick = () => bukaGeneratorDok(m, draw);
  };
  tombolUnggahRps(el, draw); tombolExcelDok(el.querySelector('#rps-unggah'));
  draw();
}

function cetakDok(judul, badan, buatWord, nama) {
  openDrawer(`<div class="no-print filters"><button class="btn pri" id="rep-doc">${icon('download')} Unduh Word</button><button class="btn ghost" data-close>Tutup</button></div>
  <div class="report rps-doc" id="rep" title="${esc(judul)}">${badan}</div>`, (dr) => {
    dr.querySelector('#rep-doc').onclick = async () => { try { unduh(await buatWord(), nama); } catch (e) { console.error(e); toast('Berkas Word gagal dibuat. ' + e.message); } };
  }, true);
}

function cetakRps(m, r) {
  openDrawer(`<div class="no-print filters"><button class="btn pri" id="rep-doc">${icon('download')} Unduh Word (format templat)</button><button class="btn ghost" data-close>Tutup</button></div>
  <div class="report rps-doc" id="rep">${badanRps(m, r, true)}</div>`, (dr) => {
    dr.querySelector('#rep-doc').onclick = async () => { try { unduh(await berkasDocxRps(m, r), namaBerkasRps(m, r)); } catch (e) { console.error(e); toast('Berkas Word gagal dibuat. ' + e.message); } };
    if (r && r.bahasa === 'en' && adaTerjemah()) {
      const rep = dr.querySelector('#rep'), info = document.createElement('div');
      info.className = 'small muted no-print'; info.style.margin = '6px 0'; info.textContent = 'Menerjemahkan sisa teks berbahasa Indonesia ke bahasa Inggris...';
      rep.parentNode.insertBefore(info, rep);
      terjemahDom(rep).then(n => { info.textContent = n ? 'Sisa teks berbahasa Indonesia telah diterjemahkan otomatis (' + n + ' bagian). Periksa kembali sebelum disahkan.' : ''; }).catch(() => { info.textContent = 'Terjemahan otomatis gagal. Isi tetap berbahasa Indonesia.'; });
    }
  }, true);
  void closeDrawer;
}



/** Usulan bahan kajian dari Peta kurikulum: bahan kajian (BK) yang dimuat MK ini dan belum ada di daftar RPS. Sub-CPMK dipetakan lewat CPL yang sama (CPMK -> CPL). Hanya usulan. */
export function usulBkMk(m, r, subs) {
  const ada = new Set(((r && ((r.bahanList && r.bahanList.length) ? r.bahanList : pecahBahan(r.bahan))) || []).map(b => String(b.t || '').trim().toLowerCase()));
  const cmk = S.cpmk.filter(c => c.mk === m.id);
  return (m.bk || []).map(id => S.bk.find(b => b.id === id)).filter(Boolean).filter(b => !ada.has(String(b.nama).trim().toLowerCase())).map(b => {
    const cp = new Set(b.cpl || []);
    const sub = subs.filter(x => { const c = cmk.find(q => q.id === x.cpmk); return c && [].concat(c.cpl || []).some(id => cp.has(id)); }).map(x => x.id);
    return { t: b.nama, sub };
  });
}
/** Usulan bahan kajian: kata kunci dikelompokkan menurut Sub-CPMK (kemiripan kata, sisanya bergilir). Hanya usulan. */
export function usulBahan(m, r, subs) {
  const kunci = ((r && r.kataKunci) || []).map(x => String(x).trim()).filter(Boolean);
  if (!kunci.length || !subs.length) return [];
  const tok = (t) => String(t).toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 3);
  const grup = subs.map(() => []);
  const sisa = [];
  kunci.forEach(k => { const tk = tok(k); let best = -1, bi = -1; subs.forEach((x, i) => { const ts = tok(x.teks); const sc = tk.filter(w => ts.some(y => y.startsWith(w.slice(0, 5)) || w.startsWith(y.slice(0, 5)))).length; if (sc > best) { best = sc; bi = i; } }); if (best > 0) grup[bi].push(k); else sisa.push(k); });
  let g = 0; sisa.forEach(k => { const i = grup.findIndex(a => !a.length); if (i >= 0) grup[i].push(k); else { grup[g % grup.length].push(k); g++; } });
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const pustaka = pecahPustaka(r.pustaka, r.pustakaPendukung).utama.filter(Boolean);
  return grup.map((a, i) => a.length ? { t: `${cap(a.join(', '))}: konsep, karakteristik, dan penerapannya${pustaka.length ? ` (acuan: pustaka (1))` : ''}`, sub: [subs[i].id] } : null).filter(Boolean);
}

/* ================= Deskripsi Singkat Mata Kuliah (sumber isian untuk generator) ================= */
const bagianDesk = (r) => {
  const kunci = (r && r.kataKunci) || [], pu = pecahPustaka(r && r.pustaka, r && r.pustakaPendukung);
  return [
    ['Deskripsi singkat', !!String((r && r.deskripsi) || '').trim() && !/^diisi dosen/i.test(r.deskripsi), 'wajib'],
    ['Kata kunci topik (minimal 5)', kunci.length >= 5, 'wajib'],
    ['Pustaka utama (minimal 1)', pu.utama.filter(x => String(x).trim()).length >= 1, 'wajib'],
  ];
};
export const deskLengkap = (r) => bagianDesk(r).every(b => b[1]);
/** Draf deskripsi dari nama MK, kata kunci, dan CPL. Hanya usulan; dosen menyunting. */
export function susunDeskripsi(m, kunci) {
  const cpl = (m.cpl || []).map(id => S.cpl.find(c => c.id === id)).filter(Boolean).filter(c => c.ranah !== 'S');
  const klas = (+m.P > +m.T) ? 'praktik' : 'teori';
  const daftar = kunci.filter(Boolean); const kk = daftar.length > 1 ? daftar.slice(0, -1).join(', ') + ', dan ' + daftar[daftar.length - 1] : daftar[0] || '';
  let t = `${m.nama} adalah mata kuliah ${klas} yang diberikan pada semester ${m.smt} dengan bobot ${m.T} SKS teori dan ${m.P} SKS praktik.`;
  if (kk) t += ` Cakupan mata kuliah meliputi ${kk}.`;
  const c0 = cpl[0]; if (c0 && c0.teks) t += ` Mata kuliah ini mendukung capaian lulusan: ${c0.teks.replace(/[.\s]+$/, '')}.`;
  return t;
}
export function deskView(el) {
  jalur = 'reg';
  el.innerHTML = `<div class="filters" id="dk-excel" style="margin-bottom:12px"></div><div class="grid g-12 split-mk"><div class="card" id="left"></div><div id="right"></div></div>`;
  const draw = () => {
    mkList(el.querySelector('#left'), draw, m => { const r = rpsOf(S, m.id); return deskLengkap(r) ? '<span class="st ok">lengkap</span>' : '<span class="st near">belum</span>'; });
    const m = S.mk.find(x => x.id === sel), R = el.querySelector('#right');
    if (!m) { R.innerHTML = S.mk.length ? '<div class="card empty">Pilih mata kuliah.</div>' : kerangkaKosong('Deskripsi singkat MK', ['No', 'Kode MK', 'Nama MK', 'Deskripsi singkat', 'Kata kunci', 'Pustaka utama'], 'Belum ada mata kuliah pada kurikulum ini. Prodi menyiapkan MK (Excel Kurikulum 2023 atau menu Penyusunan) dan menugaskan dosen; di Kurikulum 2023 dosen juga dapat langsung <b>Unggah RPS (Word)</b> di menu RPS &amp; SAP.'); return; }
    if (ctx.role === 'dosen' && !gerbangTerbuka(S, m.prodi)) { R.innerHTML = `<div class="card">${head(esc(m.nama), 'Belum dapat diisi', 'audit', '#10b981', ro())}<div class="ribbon bad">${icon('alert')} <b>Menunggu penetapan prodi.</b> ${PESAN_BELUM_TETAP}</div></div>`; return; }
    if (mkTanpaCpl(m)) { R.innerHTML = `<div class="card">${head(esc(m.nama), 'Belum dapat diisi', 'audit', '#10b981', ro())}<div class="ribbon bad">${icon('alert')} <b>Terkunci.</b> ${PESAN_KUNCI_CPL}</div></div>`; return; }
    const r = rpsOf(S, m.id), ed = can('rps', { prodi: m.prodi, mk: m.id }) && (!r || r.status !== 'disahkan' || ctx.role === 'prodi' || ['admin', 'developer'].includes(ctx.role));
    const bg = bagianDesk(r), lengkap = bg.every(b => b[1]);
    const nCp = S.cpmk.filter(c => c.mk === m.id).length, nSub = S.sub.filter(x => x.mk === m.id).length;
    const langkah = [['1', 'Deskripsi singkat MK', lengkap, '#deskmk'], ['2', 'CPMK dan Sub-CPMK', nCp && nSub, '#cpmk'], ['3', 'Bahan kajian', r && ((r.bahanList || []).length || String(r.bahan || '').trim()), '#cpmk'], ['4', 'RPS dan SAP', r && rpsLengkap(r) >= 90, '#rps']];
    const pu = pecahPustaka(r && r.pustaka, r && r.pustakaPendukung), kunci = (r && r.kataKunci) || [];
    const syarat = (r && r.syaratIds || []).map(id => (S.mk.find(x => x.id === id) || {}).nama).filter(Boolean);
    R.innerHTML = `<div class="card">${head(esc(m.nama), `Semester ${m.smt} · ${m.T}T + ${m.P}P · isi dulu sebelum menyusun CPMK, Sub-CPMK, bahan kajian, dan RPS`, 'audit', '#10b981')}
      <div class="langkah">${langkah.map(l => `<a class="lk ${l[2] ? 'ok' : ''}" href="${l[3]}"><b>${l[0]}</b> ${l[1]}<small>${l[2] ? 'terisi' : 'belum'}</small></a>`).join('')}</div>
      <div class="ribbon" style="margin-top:12px">Isian di halaman ini adalah <b>substansi mata kuliah</b>. Generator memakainya untuk menyusun usulan CPMK, Sub-CPMK, bahan kajian, indikator, dan materi. Makin tegas kata kunci dan pustakanya, makin tepat usulannya.</div>
      <div class="dsk">${bg.map(b => `<span class="st ${b[1] ? 'ok' : 'bad'}">${b[1] ? '✓' : '✗'} ${b[0]}</span>`).join(' ')}</div>
      <h4 class="dsk-h">Deskripsi singkat</h4><div class="dsk-t">${r && r.deskripsi ? esc(r.deskripsi) : '<span class="muted">Belum diisi.</span>'}</div>
      <h4 class="dsk-h">Kata kunci topik</h4><div>${kunci.length ? kunci.map(k => `<span class="cp on" style="cursor:default">${esc(k)}</span>`).join(' ') : '<span class="muted">Belum diisi.</span>'}</div>
      <h4 class="dsk-h">Pustaka utama</h4><div class="dsk-t">${pu.utama.filter(Boolean).map((x, i) => `(${i + 1}) ${esc(x)}`).join('<br>') || '<span class="muted">Belum diisi.</span>'}</div>
      <h4 class="dsk-h">Pustaka pendukung</h4><div class="dsk-t">${pu.pend.filter(Boolean).map((x, i) => `(S${i + 1}) ${esc(x)}`).join('<br>') || '<span class="muted">Boleh kosong.</span>'}</div>
      <h4 class="dsk-h">Mata kuliah syarat</h4><div class="dsk-t">${syarat.length ? esc(syarat.join('; ')) : '<span class="muted">Tidak ada.</span>'}</div>
      <div class="filters" style="margin-top:14px">${ed ? `<button class="btn pri" id="ed-desk">${icon('edit')} ${lengkap ? 'Ubah' : 'Isi'} deskripsi singkat MK</button>` : '<span class="muted small">Hanya prodi dan dosen pengampu yang dapat mengisi.</span>'}</div></div>`;
    if (!ed) return;
    R.querySelector('#ed-desk').onclick = () => {
      const kandidat = S.mk.filter(x => x.id !== m.id && +x.smt <= +m.smt && x.prodi === m.prodi).sort((x, y) => (+x.smt - +y.smt) || String(x.nama).localeCompare(y.nama));
      const base = r || blankRps(m);
      const idSyarat = (base.syaratIds && base.syaratIds.length ? base.syaratIds : kenaliSyarat(base.syarat, kandidat)).filter(id => kandidat.some(x => x.id === id));
      const pu2 = pecahPustaka(base.pustaka, base.pustakaPendukung), lamaSyarat = String(base.syarat || '').trim() && !idSyarat.length;
      const isi = (a, n) => (a.length >= n ? a : [...a, ...Array(n - a.length).fill('')]);
      const obj = { ...base, _kunci: isi(kunci, 5), _syarat: idSyarat, _pusU: isi(pu2.utama, 1), _pusP: pu2.pend };
      formDrawer({ title: 'Deskripsi singkat mata kuliah', sub: `${m.nama} · semester ${m.smt} · ${m.T}T + ${m.P}P`, obj, full: true,
        fields: [
          { k: '_kunci', label: '1. Kata kunci topik (satu kotak per istilah; minimal 5, wajib)', type: 'list', tambah: 'Tambah kata kunci', nomor: (i) => `${i + 1}.`, ph: 'Contoh: dioda penyearah', help: 'Tulis istilah inti materi mata kuliah. Ini bahan utama generator.' },
          { k: '_pusU', label: '2. Pustaka utama (minimal 1, wajib; nomor otomatis)', type: 'list', tambah: 'Tambah pustaka utama', nomor: (i) => `(${i + 1})`, ph: 'Penulis, tahun, judul, edisi, penerbit', help: 'Aplikasi tidak mengarang pustaka. Tulis buku atau standar yang benar-benar dipakai.' },
          { k: '_pusP', label: '3. Pustaka pendukung (boleh kosong)', type: 'list', tambah: 'Tambah pustaka pendukung', nomor: (i) => `(S${i + 1})`, ph: 'Penulis, tahun, judul, penerbit atau tautan' },
          { k: '_syarat', label: '4. Mata kuliah syarat (opsional; klik untuk memilih)', type: 'multi', opts: kandidat.map(x => ({ v: x.id, t: `${x.nama} (smt ${x.smt})`, title: `${x.kode} · ${x.nama}` })), help: lamaSyarat ? `Isian lama: “${esc(base.syarat)}”. Pilih ulang dari daftar; bila tidak memilih, isian lama dipertahankan.` : 'Kosongkan bila tidak ada.' },
          { k: '_gen', type: 'html', label: 'Penyusun draf deskripsi', html: `<button type="button" class="btn sm vio" id="dk-gen">${icon('spark')} Susun draf deskripsi dari isian di atas</button> <span class="small muted" id="dk-ket">Kosongkan kotak deskripsi dulu bila ingin menyusun ulang.</span>` },
          { k: 'deskripsi', label: '5. Deskripsi singkat mata kuliah (3 sampai 5 kalimat, wajib)', type: 'textarea', rows: 7 }],
        onOpen: (dr) => {
          const ta = dr.querySelector('textarea[name="deskripsi"]'), ket = dr.querySelector('#dk-ket');
          dr.querySelector('#dk-gen').onclick = () => {
            if (ta.value.trim()) { ket.textContent = 'Deskripsi sudah terisi. Kosongkan dulu bila ingin menyusun ulang.'; return; }
            const kk = Array.from(dr.querySelectorAll('[data-list="_kunci"] textarea, [data-list="_kunci"] input')).map(i => i.value.trim()).filter(Boolean);
            if (kk.length < 2) { ket.textContent = 'Isi kata kunci dulu (minimal 2 istilah).'; return; }
            ta.value = susunDeskripsi(m, kk);
            ta.dispatchEvent(new Event('input', { bubbles: true })); ket.textContent = 'Draf dibuat. Sunting agar sesuai mata kuliah.';
          };
        },
        onSave: async (o) => {
          const kk = (o._kunci || []).map(x => String(x).trim()).filter(Boolean), pu3 = (o._pusU || []).map(x => String(x).trim()).filter(Boolean);
          const r2 = { ...(rpsOf(S, m.id) || blankRps(m)) };
          r2.deskripsi = o.deskripsi || ''; r2.kataKunci = kk;
          r2.pustaka = gabungUtama(pu3); r2.pustakaPendukung = gabungPend((o._pusP || []).filter(x => String(x).trim()));
          r2.syaratIds = o._syarat || []; if (r2.syaratIds.length) r2.syarat = r2.syaratIds.map(id => (kandidat.find(x => x.id === id) || {}).nama).filter(Boolean).join('; '); else if (!lamaSyarat) r2.syarat = '';
          turunkanDok(r2); await save('rps', r2, `Deskripsi singkat ${m.nama}`); draw();
          const sisa = bagianDesk(r2).filter(b => !b[1]).map(b => b[0]); if (sisa.length) toast('Tersimpan. Masih wajib: ' + sisa.join(', ') + '.');
        } });
    };
  };
  tombolExcelDok(el.querySelector('#dk-excel'));
  draw();
}
