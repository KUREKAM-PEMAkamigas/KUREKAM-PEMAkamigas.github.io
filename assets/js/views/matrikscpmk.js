/* KUREKAM · Matriks CPL-CPMK-MK tingkat prodi (meniru lembar 13 sampai 15 Excel OBE).
   Prodi merumuskan CPMK sebagai turunan CPL (urut Sikap sampai Keterampilan khusus), lalu memetakan MK ke CPMK.
   Satu CPMK boleh dipakai banyak MK, dan satu MK boleh memuat banyak CPMK. */
import { sinkronUsulanProdi } from '../sinkronusulan.js';
import { S, ctx, can, save, saveMany, remove, rerender, esc, icon, uid, toast, replaceData, addLog } from '../app.js';
import { titikOtomatis, buatTitikProdi } from '../pulih.js';
import { templatCpmk, imporCpmk } from '../mkexcel.js';
import { RANAH_CPL, byProdi, cpmkProdi, rencanaCpmk, param, bokStandarProdi } from '../rules.js';
import { detect, badge } from '../bloom.js';
import { penyusun } from '../rumusan.js';
import { head, formDrawer, ro, tanya, short, pratinjau, loadXLSX } from './ui.js';

const WARNA = { S: '#10b981', P: '#0ea5e9', KU: '#8b5cf6', KK: '#f5a524' };
const akad = (m) => !/magang|tugas akhir/i.test(m.kel || '');
const kodeMk = (id) => (S.mk.find(m => m.id === id) || {}).kode || id;

/** Menomori ulang CPMK dan Sub-CPMK menurut urutan CPL dan menyimpan kode yang berubah. */
export async function urutkanCpmk(pid) {
  const r = rencanaCpmk(S, pid);
  if (r.cpmk.length) await saveMany('cpmk', r.cpmk, `Urutkan kode CPMK menurut CPL (${pid})`);
  if (r.sub.length) await saveMany('sub', r.sub);
}

const VERBA = { S: [], P: ['mengidentifikasi'], KU: ['menjelaskan'], KK: ['menjelaskan', 'menerapkan'] };
/** Contoh matriks dari CPL dan MK yang ada: tiap CPL diturunkan menjadi beberapa CPMK, lalu MK pemilik CPL dibagi ke CPMK menurut semester. */
async function bangunContoh(pid) {
  const cpl = byProdi(S.cpl, pid), mk = byProdi(S.mk, pid).filter(akad), lama = { cpmk: byProdi(S.cpmk, pid), sub: byProdi(S.sub, pid), rps: S.rps.filter(r => r.prodi === pid) };
  const resmi = lama.rps.filter(r => r.status && r.status !== 'draf').length;
  if (!cpl.length) { toast('Belum ada CPL.'); return; }
  if (!(await tanya(`Isian CPMK, Sub-CPMK, dan RPS lama prodi ini (${lama.cpmk.length} CPMK, ${lama.sub.length} Sub-CPMK, ${lama.rps.length} RPS${resmi ? `, termasuk ${resmi} RPS yang sudah diajukan atau disahkan` : ''}) dihapus, lalu matriks CPL-CPMK-MK disusun ulang sebagai contoh dari CPL dan mata kuliah yang ada. Lanjutkan?`, 'Susun ulang'))) return;
  await titikOtomatis('Sebelum menyusun contoh CPMK ' + pid);
  await buatTitikProdi(pid, 'Sebelum menyusun contoh CPMK ' + pid, 'sebelum');
  for (const x of lama.sub) await remove('sub', x.id);
  for (const x of lama.cpmk) await remove('cpmk', x.id);
  for (const x of lama.rps) await remove('rps', x.id);
  const pis = (S.pi || []).filter(p => p.prodi === pid && (p.cpmk || []).length); if (pis.length) await saveMany('pi', pis.map(p => ({ ...p, cpmk: [] })));
  const baruC = [], baruS = [];
  cpl.forEach(c => {
    const kata = String(c.teks || '').trim().split(/\s+/), vc = (kata.shift() || 'menerapkan').toLowerCase(), objek = kata.join(' ').replace(/[.]+$/, ''), vs = [...(VERBA[c.ranah] || []).filter(v => v !== vc), vc];
    const pemilik = mk.filter(m => (m.cpl || []).includes(c.id)).sort((a, b) => a.smt - b.smt || a.nama.localeCompare(b.nama));
    vs.forEach((v, i) => {
      const teks = `Mampu ${v} ${objek}.`;
      pemilik.filter((_, j) => Math.min(vs.length - 1, Math.floor(j * vs.length / Math.max(1, pemilik.length))) === i).forEach(m => {
        const id = uid(m.id + '-CPMK'); baruC.push({ id, mk: m.id, prodi: pid, kode: '', teks, cpl: [c.id] });
        [`Mampu menjelaskan dasar ${objek}.`, `Mampu ${v} ${objek} pada ${m.nama}.`].forEach((t, k) => baruS.push({ id: uid(id + '-S'), cpmk: id, mk: m.id, prodi: pid, kode: '', teks: t, bobot: 50 }));
      });
    });
  });
  await saveMany('cpmk', baruC); await saveMany('sub', baruS); await urutkanCpmk(pid);
  toast(`Contoh disusun: ${cpmkProdi(S, pid).length} CPMK dan ${baruS.length} Sub-CPMK.`);
}

export function cpmkMatriksView(el) {
  const pid = ctx.prodi, ed = can('susun'), cpl = byProdi(S.cpl, pid), grup = cpmkProdi(S, pid), mkAll = byProdi(S.mk, pid).filter(akad);
  const tanpa = cpl.filter(c => !grup.some(g => g.cpl === c.id));
  const bagian = (c) => {
    const gs = grup.filter(g => g.cpl === c.id), w = WARNA[c.ranah] || '#64748b', b = detect(c.teks, c.ranah === 'S' ? 'A' : 'C');
    return `<div class="card" style="margin-top:14px;border-left:4px solid ${w}">${head(`${c.kode} · ${RANAH_CPL[c.ranah] || c.ranah}`, esc(c.teks), 'target', w, ed ? `<button class="btn pri sm" data-baru="${c.id}">${icon('plus')} CPMK</button>` : '')}
      ${gs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>CPMK</th><th>Rumusan CPMK</th><th>Bloom</th><th>Mata kuliah yang memuat</th></tr></thead><tbody>${gs.map(g => { const bb = detect(g.teks, 'C'); return `<tr class="${ed ? 'click' : ''}" data-k="${esc(g.kunci)}"><td><b>${g.kode}</b></td><td>${esc(g.teks)}</td><td>${bb ? badge(bb.code) : badge(null)}</td><td class="small">${g.rec.map(r => `<span class="tag" style="--c:${w}">${esc(kodeMk(r.mk))}</span>`).join(' ')} <span class="muted">${g.rec.length} MK</span>${g.rec.length > 6 ? ` <span class="st near" title="Dipakai lebih dari 6 mata kuliah. Pertimbangkan memecah CPMK agar lebih spesifik.">terlalu umum</span>` : ''}</td></tr>`; }).join('')}</tbody></table></div>` : `<div class="empty small">Belum ada CPMK untuk ${c.kode}.${ed ? ' Klik tombol CPMK di kanan atas.' : ''}</div>`}</div>`;
  };
  /* Kurikulum 2023: CPMK yang diisi dosen lewat unggah RPS menjadi usulan yang ditinjau prodi. */
  const usulanDosen = byProdi(S.cpmk, pid).filter(c => c.dosenIsi).sort((x, y) => String(x.mk).localeCompare(String(y.mk)) || String(x.kode).localeCompare(String(y.kode), 'id', { numeric: true }));
  const kartuUsulan = usulanDosen.length ? `<div class="card" style="margin-top:14px;border-left:4px solid #f59e0b">${head('Usulan CPMK dari dosen', `${usulanDosen.length} CPMK diisi dosen dari RPS, menunggu peninjauan prodi`, 'link', '#f59e0b', ed ? `<button class="btn sm" id="us-sinkron" title="Usulan yang rumusan atau kodenya sama dengan Sub-CPMK prodi diganti otomatis, RPS dosen ikut diperbarui">${icon('loop')} Sinkronkan dengan Sub-CPMK prodi</button>` : '')}
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Mata kuliah</th><th>CPMK</th><th>Rumusan</th><th>Sub-CPMK</th><th></th></tr></thead><tbody>${usulanDosen.map(c => { const m = S.mk.find(x => x.id === c.mk) || {}; return `<tr><td class="small"><b>${esc(m.kode || '')}</b> ${esc(short(m.nama || '', 34))}</td><td><b>${esc(c.kode)}</b></td><td>${esc(c.teks)}</td><td class="small">${S.sub.filter(x => x.cpmk === c.id).length}</td><td style="white-space:nowrap">${ed ? `<button class="btn pri sm" data-us-ok="${c.id}">Setujui</button> <button class="btn sm" data-us-gab="${c.id}">Gabungkan</button> <button class="btn sm" data-us-ubah="${c.id}">Ubah</button> <button class="btn sm danger" data-us-tolak="${c.id}">Tolak</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>
    <p class="note">Setujui = menjadi CPMK prodi. Gabungkan = Sub-CPMK dipindah ke CPMK lain pada mata kuliah yang sama, lalu usulan ini dihapus. Tolak = usulan dan Sub-CPMK-nya dihapus.</p></div>` : '';
  el.innerHTML = `<div class="card">${head('Matriks CPL, CPMK, dan mata kuliah', `${prodiNama()} · mengikuti lembar 13 sampai 15 Excel OBE`, 'link', '#f472b6', ed ? `<button class="btn sm" id="cpmk-tpl">${icon('download')} Templat / Ekspor</button> <button class="btn sm" id="cpmk-imp">${icon('upload')} Impor Excel</button><input type="file" id="cpmk-file" accept=".xlsx,.xls" hidden> <button class="btn sm" id="contoh">${icon('spark')} Susun contoh dari CPL dan MK</button><button class="btn sm" id="urut">${icon('loop')} Urutkan kode</button>` : ro())}
    <div class="filters"><span class="st ${tanpa.length ? 'bad' : 'ok'}">${tanpa.length ? `${tanpa.length} CPL belum punya CPMK: ${tanpa.map(c => c.kode).join(', ')}` : 'Semua CPL sudah punya CPMK'}</span><span class="st na">${grup.length} CPMK</span></div>
    <p class="note">Urutan kerja: (1) CPL, (2) matriks CPL dan mata kuliah di menu Mata Kuliah &amp; SKS, (3) CPMK diturunkan dari CPL di halaman ini dan dipetakan ke mata kuliah (satu CPMK boleh dipakai banyak mata kuliah), (4) dosen memilih CPMK yang sesuai, menyusun Sub-CPMK, indikator, dan RPS, (5) kaprodi dan SPM memvalidasi. Kode CPMK mengikuti urutan CPL: dimulai dari Sikap sampai Keterampilan khusus.</p></div>
    ${kartuUsulan}
    ${cpl.map(bagian).join('') || `<div class="card"><div class="empty">Belum ada CPL. Susun CPL di menu Capaian Pembelajaran Lulusan, atau unggah Excel kurikulum prodi.</div><div class="tbl-wrap" style="opacity:.85"><table class="tbl"><thead><tr><th>CPL</th><th>CPMK prodi</th><th>Rumusan</th><th>MK pengampu</th><th>Sub-CPMK</th></tr></thead><tbody><tr class="muted"><td colspan="5">belum ada data</td></tr></tbody></table></div></div>`}`;
  if (ed) {
    const cp = (id) => S.cpmk.find(x => x.id === id);
    const bs = el.querySelector('#us-sinkron'); if (bs) bs.onclick = async () => { const t = await sinkronUsulanProdi(pid); toast(t || 'Belum ada usulan yang rumusan atau kodenya sama dengan Sub-CPMK prodi. Tinjau satu per satu: Setujui, Gabungkan, Ubah, atau Tolak.'); rerender(); };
    el.querySelectorAll('[data-us-ok]').forEach(b => b.onclick = async () => { const c = cp(b.dataset.usOk), n = { ...c }; delete n.dosenIsi; await save('cpmk', n, `Setujui usulan CPMK dosen ${c.kode}`); for (const x of S.sub.filter(x => x.cpmk === c.id && x.dosenIsi)) { const y = { ...x }; delete y.dosenIsi; await save('sub', y); } toast('Usulan disetujui.'); rerender(); });
    el.querySelectorAll('[data-us-tolak]').forEach(b => b.onclick = async () => { const c = cp(b.dataset.usTolak); if (!(await tanya(`Tolak usulan ${c.kode} beserta Sub-CPMK-nya?`, 'Tolak'))) return; for (const x of S.sub.filter(x => x.cpmk === c.id)) await remove('sub', x.id); await remove('cpmk', c.id, `Tolak usulan CPMK dosen ${c.kode}`); rerender(); });
    el.querySelectorAll('[data-us-ubah]').forEach(b => b.onclick = () => { const c = cp(b.dataset.usUbah); formDrawer({ title: 'Ubah usulan ' + c.kode, sub: 'Rumusan diperbaiki, lalu disetujui bila sudah sesuai', obj: { teks: c.teks }, fields: [{ k: 'teks', label: 'Rumusan CPMK', type: 'textarea', rows: 3 }], onSave: async (o) => { if (!o.teks) return 'Rumusan wajib diisi.'; await save('cpmk', { ...c, teks: o.teks }, `Ubah usulan CPMK dosen ${c.kode}`); rerender(); } }); });
    el.querySelectorAll('[data-us-gab]').forEach(b => b.onclick = () => { const c = cp(b.dataset.usGab), lain = S.cpmk.filter(x => x.mk === c.mk && x.id !== c.id); if (!lain.length) { toast('Tidak ada CPMK lain pada mata kuliah ini untuk digabungkan. Pakai Setujui atau Ubah.'); return; }
      formDrawer({ title: 'Gabungkan ' + c.kode, sub: 'Sub-CPMK dipindah ke CPMK tujuan, usulan ini dihapus', obj: { tujuan: lain[0].id }, fields: [{ k: 'tujuan', label: 'CPMK tujuan (mata kuliah yang sama)', type: 'select', opts: lain.map(x => ({ v: x.id, t: `${x.kode} · ${short(x.teks, 80)}` })) }],
        onSave: async (o) => { for (const x of S.sub.filter(x => x.cpmk === c.id)) { const y = { ...x, cpmk: o.tujuan }; delete y.dosenIsi; await save('sub', y); } await remove('cpmk', c.id, `Gabungkan usulan CPMK dosen ${c.kode}`); toast('Digabungkan.'); rerender(); } }); });
  }
  if (!ed) return;
  const form = (g, c) => {
    const opsiMk = mkAll.filter(m => (m.cpl || []).includes(c.id) || (g && g.rec.some(r => r.mk === m.id))).sort((a, b) => a.smt - b.smt || a.nama.localeCompare(b.nama));
    const x = g ? { kode: g.kode, teks: g.teks, cpl: c.id, mk: g.rec.map(r => r.mk) } : { cpl: c.id, mk: [] };
    const py = penyusun({ jenis: 'cpmk', ranah: c.ranah, prak: false, smt: 0, konteks: [], basis: () => c.teks });
    formDrawer({ onOpen: (dr) => py.pasang(dr), title: g ? 'Ubah ' + g.kode : 'CPMK baru untuk ' + c.kode, sub: short(c.teks, 120), obj: x,
      fields: [{ k: 'kode', label: 'Kode', type: 'kode', ph: g ? g.kode : 'otomatis menurut urutan CPL' }, py.field, { k: 'teks', label: 'Rumusan CPMK (turunan dari ' + c.kode + ')', type: 'textarea', rows: 3, live: (v) => { const b = detect(v, 'C'); return b ? `${badge(b.code)} kata kerja "<b>${esc(b.verb)}</b>"` : (v.trim() ? badge(null) : 'Awali dengan kata kerja operasional.'); } },
        { k: 'mk', label: 'Mata kuliah yang memuat CPMK ini (hanya MK yang dibebani ' + c.kode + ')', type: 'multi', opts: opsiMk.map(m => ({ v: m.id, t: `${m.kode} · ${short(m.nama, 34)} (S${m.smt})`, title: m.nama })), help: opsiMk.length ? 'Satu CPMK boleh dipakai banyak mata kuliah.' : 'Belum ada mata kuliah yang dibebani ' + c.kode + '. Bebankan dulu di menu Mata Kuliah & SKS.' }],
      onSave: async (o) => {
        if (!o.teks) return 'Rumusan wajib diisi.'; if (!(o.mk || []).length) return 'Pilih minimal satu mata kuliah. Bebankan ' + c.kode + ' pada mata kuliah dulu bila daftar kosong.';
        const ada = g ? g.rec : [], pilih = new Set(o.mk);
        const lepas = ada.filter(r => !pilih.has(r.mk)); const subLepas = S.sub.filter(s => lepas.some(r => r.id === s.cpmk));
        for (const s of subLepas) await remove('sub', s.id);
        for (const r of lepas) await remove('cpmk', r.id, `Lepas ${r.kode} dari ${kodeMk(r.mk)}`);
        const tetap = ada.filter(r => pilih.has(r.mk)).map(r => ({ ...r, teks: o.teks })); if (tetap.length) await saveMany('cpmk', tetap, `Ubah rumusan ${g.kode}`);
        const baru = o.mk.filter(id => !ada.some(r => r.mk === id)).map(id => { const m = S.mk.find(y => y.id === id); return { id: uid(id + '-CPMK'), mk: id, prodi: pid, kode: g ? g.kode : '', teks: o.teks, cpl: [c.id] }; });
        if (baru.length) await saveMany('cpmk', baru, `Tambah CPMK ${o.teks.slice(0, 30)}`);
        await urutkanCpmk(pid); rerender();
      },
      onDelete: g ? async () => { for (const r of g.rec) { for (const s of S.sub.filter(s => s.cpmk === r.id)) await remove('sub', s.id); await remove('cpmk', r.id); } await urutkanCpmk(pid); rerender(); } : null });
  };
  el.querySelectorAll('[data-baru]').forEach(b => b.onclick = () => form(null, cpl.find(c => c.id === b.dataset.baru)));
  el.querySelectorAll('tr.click').forEach(r => r.onclick = () => { const g = grup.find(y => y.kunci === r.dataset.k); form(g, cpl.find(c => c.id === g.cpl) || cpl[0]); });
  el.querySelector('#urut').onclick = async () => { await urutkanCpmk(pid); toast('Kode CPMK dan Sub-CPMK diurutkan menurut CPL.'); rerender(); };
  { const bt = el.querySelector('#cpmk-tpl'), bi = el.querySelector('#cpmk-imp'), fi = el.querySelector('#cpmk-file'); if (bt) { bt.onclick = () => templatCpmk(pid).catch(e => toast('Templat gagal: ' + e.message)); bi.onclick = () => { fi.value = ''; fi.click(); }; fi.onchange = () => { const f = fi.files[0]; if (f) imporCpmk(f, pid).catch(e => toast('Impor gagal: ' + e.message)); }; } }
  el.querySelector('#contoh').onclick = async () => { await bangunContoh(pid); rerender(); };
}
const prodiNama = () => (S.prodi.find(p => p.id === ctx.prodi) || {}).nama || ctx.prodi;
