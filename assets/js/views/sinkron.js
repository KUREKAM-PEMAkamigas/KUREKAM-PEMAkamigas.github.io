/* KUREKAM · Sinkronisasi beban dosen lintas prodi: melihat beban dosen semua prodi, prodi meminta dosen homebase lain mengajar,
   prodi homebase menyetujui atau menolak; persetujuan otomatis membentuk penugasan. Semua prodi dapat melihat rincian MK dosen lintas prodi (hanya baca) dan daftar MK yang belum berpengampu; mengubah penugasan tetap lewat prodi pemilik atau permintaan. Batas beban hanya penanda, tidak mengunci. */
import { S, ctx, save, rerender, esc, icon, uid, toast, addLog } from '../app.js';
import { prodiAktif, gerbangTerbuka, PESAN_BELUM_TETAP, beban, bebanTugas, mkTanpaPengampu, param, fmt, kelasOf, taAktif, byProdi } from '../rules.js';
import { head, formDrawer, prodiTag, short, unduh } from './ui.js';

let tab = 'dosen', fHome = '', hanyaSisa = false;
const KL = { ok: 'Wajar', near: 'Di bawah batas bawah', bad: 'Di atas penanda' }, WARNA = { ok: '#10b981', near: '#f5a524', bad: '#f0616d' };
const STAT = { diajukan: ['Menunggu keputusan', '#f5a524'], disetujui: ['Disetujui', '#10b981'], ditolak: ['Ditolak', '#f0616d'] };
const par = () => S.settings.paritas || 'ganjil';
const namaD = (id) => (S.dosen.find(d => d.id === id) || {}).nama || id;
const homeD = (id) => (S.dosen.find(d => d.id === id) || {}).homebase || '';
const bolehMinta = () => ['prodi', 'admin', 'developer'].includes(ctx.role);
const bolehPutus = (q) => ['admin', 'developer', 'wadir'].includes(ctx.role) || (ctx.role === 'prodi' && ctx.prodi && homeD(q.dosen) === ctx.prodi);
const lihatSemua = () => ['prodi', 'admin', 'developer', 'wadir', 'spm', 'akademik', 'pimpinan', 'penyusun'].includes(ctx.role);

/** Beban dosen bila tugas hipotetik ditambahkan (JP riil per minggu). */
function simulasi(dosenId, t) {
  const P = param(S), { rows } = beban(S, 'ganjil'), { rows: rg } = beban(S, 'genap');
  const b = bebanTugas(S, t, P); if (!b) return null;
  const r = (b.ganjil ? rows : rg).find(x => x.d.id === dosenId); const kini = r ? r.riil : 0;
  return { kini, tambah: b.riil, setelah: kini + b.riil, melebihi: kini + b.riil > P.bebanRiilMax, max: P.bebanRiilMax };
}

export default function sinkronView(el) {
  if (!lihatSemua()) { el.innerHTML = '<div class="card"><p>Menu ini untuk pengguna prodi dan pimpinan.</p></div>'; return; }
  const { rows, P } = beban(S, par());
  const homes = Array.from(new Set(S.dosen.map(d => d.homebase))).filter(Boolean);
  const daftar = rows.filter(r => !fHome || r.d.homebase === fHome).filter(r => !hanyaSisa || r.riil < P.bebanRiilMax).sort((a, b) => a.riil - b.riil);
  const minta = (S.minta || []).slice().sort((a, b) => String(b.t).localeCompare(String(a.t)));
  const tampil = minta.filter(q => ctx.role !== 'prodi' || q.prodiMinta === ctx.prodi || homeD(q.dosen) === ctx.prodi);
  const tunggu = tampil.filter(q => q.status === 'diajukan' && bolehPutus(q)).length;
  const lengkap = prodiAktif(S).map(p => { const mk = byProdi(S.mk, p.id).filter(m => m.smt <= 8 && (m.smt % 2 === 1) === (par() === 'ganjil')), tanpa = mkTanpaPengampu(S, par()).filter(m => m.prodi === p.id).length; return { id: p.id, n: mk.length, pct: mk.length ? Math.round((mk.length - tanpa) / mk.length * 100) : 0 }; }).filter(x => x.n);
  const rendah = lengkap.filter(x => x.pct < 80);
  /* Penugasan lintas prodi: dosen homebase satu prodi ditugaskan pada MK prodi lain. Langsung berlaku; homebase dapat mengajukan keberatan (tidak mengunci). */
  const lintasTugas = S.tugas.map(t => { const m = S.mk.find(x => x.id === t.mk), d = S.dosen.find(x => x.id === t.dosen); return m && d ? { t, m, d } : null; })
    .filter(x => x && x.d.homebase && x.d.homebase !== 'Bersama' && x.d.homebase !== x.m.prodi && (x.m.smt % 2 === 1) === (par() === 'ganjil'))
    .filter(x => ctx.role !== 'prodi' || x.d.homebase === ctx.prodi || x.m.prodi === ctx.prodi)
    .sort((a, b) => a.d.homebase.localeCompare(b.d.homebase) || a.d.nama.localeCompare(b.d.nama));
  const keberatanN = lintasTugas.filter(x => x.t.keberatan).length;
  const bolehKeberatan = (x) => ['admin', 'developer', 'wadir'].includes(ctx.role) || (ctx.role === 'prodi' && ctx.prodi === x.d.homebase);
  const rowsById = Object.fromEntries(rows.map(r => [r.d.id, r]));
  const kosong = mkTanpaPengampu(S, par()).slice().sort((a, b) => a.prodi.localeCompare(b.prodi) || a.smt - b.smt);
  el.innerHTML = `
  ${rendah.length ? `<div class="ribbon warn" style="display:block;margin-bottom:10px">${icon('alert')} <b>Data penugasan belum lengkap di ${rendah.map(x => `${esc(x.id)} (${x.pct}%)`).join(', ')}.</b> Selama penugasan belum diisi, JP total dosen tampak lebih rendah dari kenyataan dan sisa kapasitasnya tampak lebih besar. Gunakan angka di bawah sebagai perkiraan awal, dan ajukan permintaan hanya setelah prodi pemilik dosen mengisi penugasannya.</div>` : ''}
  <div class="ribbon info">${icon('info')} <span><b>Sinkronisasi beban dosen antar prodi.</b> Lihat total JP per minggu seluruh dosen (penanda wajar ${P.bebanRiilMin} sampai ${P.bebanRiilMax} JP; batas bawah dapat diatur khusus per dosen), lalu ajukan permintaan agar dosen homebase prodi lain mengajar di prodi Bapak/Ibu. Prodi homebase dosen yang menyetujui; setelah disetujui, penugasan terbentuk otomatis. Rincian MK dosen di semua prodi dapat dilihat untuk koordinasi (hanya baca). Batas beban hanya penanda dan tidak mengunci penugasan.</span></div>
  <div class="filters" style="margin-top:12px">
    <div class="seg"><button data-p="ganjil" class="${par() === 'ganjil' ? 'on' : ''}">Semester ganjil</button><button data-p="genap" class="${par() === 'genap' ? 'on' : ''}">Semester genap</button></div>
    <div class="seg"><button data-t="dosen" class="${tab === 'dosen' ? 'on' : ''}">Beban dosen lintas prodi</button><button data-t="lintas" class="${tab === 'lintas' ? 'on' : ''}">Dosen kami di prodi lain (${lintasTugas.length}${keberatanN ? ', ' + keberatanN + ' keberatan' : ''})</button><button data-t="kosong" class="${tab === 'kosong' ? 'on' : ''}">MK belum berpengampu (${kosong.length})</button><button data-t="minta" class="${tab === 'minta' ? 'on' : ''}">Permintaan${tunggu ? ` (${tunggu} menunggu)` : ''}</button></div>
  </div>
  ${tab === 'lintas' ? `
  <div class="card">${head('Penugasan dosen lintas prodi', `Semester ${par()}. Penugasan langsung berlaku dan terhitung pada beban dosen. Kaprodi homebase dapat mengajukan keberatan; penugasan tidak terkunci, keputusan akhir dibahas bersama Wadir I dan Akademik.`, 'link', '#8b5cf6')}
  <div class="tbl-wrap" style="max-height:640px"><table class="tbl"><thead><tr><th>Dosen</th><th>Homebase</th><th>Mengajar di</th><th>Mata kuliah</th><th class="num">Kelas</th><th class="num">JP MK ini</th><th class="num">JP total dosen</th><th>Status</th><th></th></tr></thead><tbody>
  ${lintasTugas.map(x => { const b = bebanTugas(S, x.t, P), r = rowsById[x.d.id], k = x.t.keberatan;
    return `<tr><td><b>${esc(x.d.nama)}</b></td><td>${prodiTag(x.d.homebase)}</td><td>${prodiTag(x.m.prodi)}</td><td>${esc(short(x.m.nama, 40))} <span class="muted small">smt ${x.m.smt}</span></td><td class="num">${x.t.kelas || 0}</td><td class="num">${b ? fmt(b.riil, 1) : ''}</td><td class="num">${r ? fmt(r.riil, 1) : ''} ${r ? `<span class="tag" style="--c:${WARNA[r.k]}">${KL[r.k]}</span>` : ''}</td><td class="small">${k ? `<span class="tag" style="--c:#f0616d">Keberatan homebase</span><div>${esc(k.alasan || '')}</div><div class="muted">${esc(k.oleh || '')} · ${esc(String(k.t || '').slice(0, 10))}</div>` : '<span class="muted">Berlaku</span>'}</td>
    <td>${bolehKeberatan(x) ? (k ? `<button class="btn sm" data-cabut="${x.t.id}">Cabut keberatan</button>` : `<button class="btn sm danger" data-keb="${x.t.id}">Ajukan keberatan</button>`) : ''}</td></tr>`; }).join('') || '<tr><td colspan="9" class="muted">Belum ada penugasan dosen lintas prodi pada semester ini.</td></tr>'}
  </tbody></table></div></div>` : tab === 'kosong' ? `
  <div class="card">${head('Mata kuliah yang belum punya pengampu', `Semester ${par()}, semua prodi. Prodi lain dapat menawarkan dosen yang bebannya masih ringan lewat permintaan.`, 'alert', '#f5a524')}
  <div class="tbl-wrap" style="max-height:640px"><table class="tbl"><thead><tr><th>Prodi</th><th>Smt</th><th>Mata kuliah</th><th class="num">SKS (T+P)</th></tr></thead><tbody>${kosong.map(m => `<tr><td>${prodiTag(m.prodi)}</td><td>${m.smt}</td><td>${esc(m.nama)}</td><td class="num">${m.T || 0}+${m.P || 0}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Semua MK sudah punya pengampu.</td></tr>'}</tbody></table></div></div>` : tab === 'dosen' ? `
  <div class="filters"><select class="inp" id="f-home"><option value="">Semua homebase</option>${homes.map(h => `<option ${h === fHome ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select>
    <label class="small"><input type="checkbox" id="f-sisa" ${hanyaSisa ? 'checked' : ''}> Hanya yang masih punya sisa kapasitas</label>
    <button class="btn sm" id="x-csv">${icon('download')} Unduh untuk rapat sinkronisasi (CSV)</button></div>
  <div class="card">${head('Beban dosen semua prodi', `Semester ${par()}, diurutkan dari beban terendah. JP total = seluruh prodi tempat dosen mengajar.`, 'user', '#14b8a6')}
  <div class="tbl-wrap" style="max-height:640px"><table class="tbl"><thead><tr><th>Dosen</th><th>Homebase</th><th class="num">JP total</th><th>Beban per prodi (JP)</th><th>Rincian MK (hanya baca)</th><th class="num">Sisa</th><th>Status</th><th></th></tr></thead><tbody>
  ${daftar.map(r => { const per = {}; r.items.forEach(i => { per[i.m.prodi] = (per[i.m.prodi] || 0) + i.riil; }); const sisa = P.bebanRiilMax - r.riil;
    return `<tr><td><b>${esc(r.d.nama)}</b>${r.d.tugasStruktural || (r.d.kategoriBeban && r.d.kategoriBeban !== 'A') ? `<div class="small muted">Tugas tambahan: ${esc(r.d.tugasStruktural || '')}${r.d.kategoriBeban && r.d.kategoriBeban !== 'A' ? ` (kategori ${esc(r.d.kategoriBeban)})` : ''}</div>` : ''}</td><td>${prodiTag(r.d.homebase)}</td><td class="num">${fmt(r.riil, 1)}</td><td>${Object.keys(per).map(p => `<span class="tag" style="--c:#0ea5e9">${esc(p)} ${fmt(per[p], 1)}</span>`).join(' ') || '<span class="muted">belum ada penugasan</span>'}</td><td class="small">${r.items.length ? `<details><summary>${new Set(r.items.map(i => i.m.id)).size} MK</summary>${r.items.map(i => `<div>${prodiTag(i.m.prodi)} ${esc(short(i.m.nama, 38))} <span class="muted">smt ${i.m.smt}, ${fmt(i.kls)} kelas, ${fmt(i.riil, 1)} JP</span></div>`).join('')}</details>` : ''}</td><td class="num">${sisa > 0 ? fmt(sisa, 1) : '0'}</td><td>${r.items.length ? `<span class="tag" style="--c:${WARNA[r.k]}">${KL[r.k]}</span>` : '<span class="tag" style="--c:#94a3b8">Belum ada data</span>'}</td><td>${bolehMinta() && r.d.homebase !== ctx.prodi ? `<button class="btn sm" data-minta="${esc(r.d.id)}">Minta mengajar</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="8" class="muted">Tidak ada dosen yang sesuai filter.</td></tr>'}
  </tbody></table></div></div>` : `
  <div class="filters">${bolehMinta() ? `<button class="btn pri" data-minta="">${icon('plus')} Ajukan permintaan dosen</button>` : ''}</div>
  <div class="card">${head('Permintaan penugasan lintas prodi', 'Prodi peminta mengajukan, prodi homebase dosen memutuskan.', 'link', '#8b5cf6')}
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Waktu</th><th>Prodi peminta</th><th>Mata kuliah</th><th>Dosen (homebase)</th><th class="num">Beban setelah</th><th>Status</th><th>Catatan</th><th></th></tr></thead><tbody>
  ${tampil.map(q => { const m = S.mk.find(x => x.id === q.mk) || {}, st = STAT[q.status] || STAT.diajukan;
    return `<tr><td class="small">${esc(String(q.t || '').slice(0, 10))}</td><td>${prodiTag(q.prodiMinta)}</td><td>${esc(short(m.nama || q.mk, 40))}</td><td>${esc(namaD(q.dosen))} ${prodiTag(homeD(q.dosen))}</td><td class="num">${q.setelah != null ? fmt(q.setelah, 1) + (q.melebihi ? ' ⚠' : '') : ''}</td><td><span class="tag" style="--c:${st[1]}">${st[0]}</span></td><td class="small">${esc(q.catatan || '')}${q.jawab && q.jawab.catatan ? `<br><i>Jawaban: ${esc(q.jawab.catatan)}</i>` : ''}</td>
    <td>${q.status === 'diajukan' && bolehPutus(q) ? `<button class="btn sm pri" data-ok="${q.id}">Setujui</button> <button class="btn sm" data-no="${q.id}">Tolak</button>` : ''}${q.status === 'diajukan' && bolehMinta() && q.prodiMinta === ctx.prodi ? `<button class="btn sm" data-batal="${q.id}">Batalkan</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="8" class="muted">Belum ada permintaan.</td></tr>'}
  </tbody></table></div></div>`}`;

  el.querySelectorAll('[data-p]').forEach(b => b.onclick = async () => { S.settings.paritas = b.dataset.p; const { saveSettings } = await import('../app.js'); await saveSettings(); rerender(); });
  el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; rerender(); });
  const fh = el.querySelector('#f-home'); if (fh) fh.onchange = () => { fHome = fh.value; rerender(); };
  const fs = el.querySelector('#f-sisa'); if (fs) fs.onchange = () => { hanyaSisa = fs.checked; rerender(); };
  const cs = el.querySelector('#x-csv'); if (cs) cs.onclick = () => {
    const baris = [['Dosen', 'Homebase', 'JP total', 'Sisa kapasitas', 'Status', 'Beban per prodi'].join(';')].concat(daftar.map(r => { const per = {}; r.items.forEach(i => { per[i.m.prodi] = (per[i.m.prodi] || 0) + i.riil; }); return [r.d.nama, r.d.homebase, fmt(r.riil, 1), fmt(Math.max(0, P.bebanRiilMax - r.riil), 1), KL[r.k], Object.keys(per).map(p => p + ' ' + fmt(per[p], 1)).join(', ')].join(';'); }));
    unduh(new Blob(['﻿' + baris.join('\n')], { type: 'text/csv' }), `Sinkronisasi_Beban_Dosen_${par()}.csv`); };
  el.querySelectorAll('[data-keb]').forEach(b => b.onclick = () => { const t = S.tugas.find(x => x.id === b.dataset.keb); if (!t) return; const m = S.mk.find(x => x.id === t.mk) || {};
    formDrawer({ title: 'Ajukan keberatan homebase', sub: `${namaD(t.dosen)} ditugaskan pada ${m.nama} (${m.prodi}). Penugasan tetap berlaku sampai diputuskan bersama.`, obj: { alasan: '' }, fields: [{ k: 'alasan', label: 'Alasan keberatan', type: 'textarea' }],
      onSave: async (o) => { if (!String(o.alasan || '').trim()) return 'Alasan wajib diisi.'; await save('tugas', { ...t, keberatan: { oleh: ctx.nama || ctx.role, t: new Date().toISOString(), alasan: o.alasan.trim() } }, `Keberatan homebase atas penugasan ${namaD(t.dosen)} pada ${m.nama}`); toast('Keberatan tercatat dan terlihat oleh prodi peminta, Wadir I dan Akademik.'); rerender(); } }); });
  el.querySelectorAll('[data-cabut]').forEach(b => b.onclick = async () => { const t = S.tugas.find(x => x.id === b.dataset.cabut); if (!t) return; const n = { ...t }; delete n.keberatan; await save('tugas', n, `Cabut keberatan homebase atas penugasan ${namaD(t.dosen)}`); rerender(); });
  el.querySelectorAll('[data-minta]').forEach(b => b.onclick = () => formMinta(b.dataset.minta));
  el.querySelectorAll('[data-ok]').forEach(b => b.onclick = () => putus(b.dataset.ok, true));
  el.querySelectorAll('[data-no]').forEach(b => b.onclick = () => putus(b.dataset.no, false));
  el.querySelectorAll('[data-batal]').forEach(b => b.onclick = async () => { const q = S.minta.find(x => x.id === b.dataset.batal); if (!q) return; await save('minta', { ...q, status: 'ditolak', jawab: { oleh: ctx.nama || ctx.role, t: new Date().toISOString(), catatan: 'Dibatalkan oleh prodi peminta' } }, `Batalkan permintaan dosen ${namaD(q.dosen)}`); rerender(); });
}

function formMinta(dosenId) {
  const prodiMinta = ctx.role === 'prodi' ? ctx.prodi : '';
  const mkOpsi = (ctx.role === 'prodi' ? byProdi(S.mk, ctx.prodi) : S.mk).filter(m => m.smt <= 8 && (m.smt % 2 === 1) === (par() === 'ganjil'));
  const x = { dosen: dosenId || '', mk: '', kelas: 0, porsiT: 1, porsiP: 1, catatan: '' };
  const dosenOpsi = S.dosen.filter(d => !prodiMinta || d.homebase !== prodiMinta);
  formDrawer({ title: 'Ajukan permintaan dosen', sub: 'Prodi homebase dosen akan memutuskan. Beban dosen setelah disetujui dihitung otomatis.', obj: x,
    fields: [{ k: 'mk', label: 'Mata kuliah di prodi Bapak/Ibu', type: 'select', opts: mkOpsi.map(m => ({ v: m.id, t: `${m.prodi} · smt ${m.smt} · ${short(m.nama, 50)} (${m.T}T+${m.P}P)` })) },
      { k: 'dosen', label: 'Dosen yang diminta (homebase prodi lain)', type: 'select', opts: dosenOpsi.map(d => ({ v: d.id, t: `${d.nama} (${d.homebase})` })) },
      { k: 'kelas', label: 'Jumlah kelas yang diminta diampu (0 = semua kelas MK ini)', type: 'number' },
      { k: 'porsiT', label: 'Porsi teori yang diampu (0 sampai 1)', type: 'number', step: '0.25' }, { k: 'porsiP', label: 'Porsi praktik yang diampu (0 sampai 1)', type: 'number', step: '0.25' },
      { k: 'catatan', label: 'Alasan atau catatan untuk prodi homebase', type: 'textarea' }],
    onSave: async (o) => {
      const m = S.mk.find(v => v.id === o.mk), d = S.dosen.find(v => v.id === o.dosen); if (!m || !d) return 'Pilih mata kuliah dan dosen.';
      const kelas = +o.kelas || kelasOf(S, m.prodi, m.smt), pT = o.porsiT === '' ? 1 : +o.porsiT, pP = o.porsiP === '' ? 1 : +o.porsiP;
      if (pT < 0 || pT > 1 || pP < 0 || pP > 1) return 'Porsi harus antara 0 dan 1.';
      if (S.minta.some(q => q.status === 'diajukan' && q.mk === m.id && q.dosen === d.id)) return 'Permintaan yang sama masih menunggu keputusan.';
      const sim = simulasi(d.id, { mk: m.id, dosen: d.id, kelas, porsiT: pT, porsiP: pP });
      const q = { id: uid('Q'), ta: taAktif(S), mk: m.id, prodiMinta: m.prodi, dosen: d.id, homebase: d.homebase, kelas, porsiT: pT, porsiP: pP, catatan: o.catatan || '', status: 'diajukan', oleh: ctx.nama || ctx.role, t: new Date().toISOString(), setelah: sim ? +sim.setelah.toFixed(2) : null, melebihi: sim ? sim.melebihi : false };
      await save('minta', q, `Permintaan dosen ${d.nama} (homebase ${d.homebase}) mengajar ${m.nama} di prodi ${m.prodi}`);
      toast(sim && sim.melebihi ? `Permintaan terkirim. Perhatian: beban dosen menjadi ${fmt(sim.setelah, 1)} JP, melebihi ${sim.max} JP.` : 'Permintaan terkirim ke prodi homebase dosen.'); tab = 'minta'; rerender(); } });
}

function putus(id, setuju) {
  const q = S.minta.find(x => x.id === id); if (!q || !bolehPutus(q)) return;
  const m = S.mk.find(x => x.id === q.mk) || {}, d = S.dosen.find(x => x.id === q.dosen) || {};
  const sim = simulasi(q.dosen, { mk: q.mk, dosen: q.dosen, kelas: q.kelas, porsiT: q.porsiT, porsiP: q.porsiP });
  formDrawer({ title: setuju ? 'Setujui permintaan' : 'Tolak permintaan', sub: `${d.nama} mengajar ${m.nama} di prodi ${q.prodiMinta}.${sim ? ` Beban dosen kini ${fmt(sim.kini, 1)} JP, setelah ${fmt(sim.setelah, 1)} JP (batas ${sim.max}).` : ''}`, obj: { catatan: '' },
    fields: [{ k: 'catatan', label: 'Catatan untuk prodi peminta', type: 'textarea' }],
    onSave: async (o) => {
      if (setuju) {
        if (!['admin', 'developer'].includes(ctx.role) && !gerbangTerbuka(S, m.prodi)) return PESAN_BELUM_TETAP;
        const t = { id: uid('T-' + m.id), ta: q.ta || taAktif(S), mk: q.mk, prodi: m.prodi, dosen: q.dosen, kelas: q.kelas, porsiT: q.porsiT, porsiP: q.porsiP, koordinator: false, minta: q.id };
        await save('tugas', t, `Penugasan dari permintaan lintas prodi: ${d.nama} mengajar ${m.nama}`);
        await save('minta', { ...q, status: 'disetujui', tugas: t.id, jawab: { oleh: ctx.nama || ctx.role, t: new Date().toISOString(), catatan: o.catatan || '' } }, `Setujui permintaan dosen ${d.nama} di prodi ${q.prodiMinta}`);
        toast('Disetujui. Penugasan sudah terbentuk di Beban & Penugasan.');
      } else {
        await save('minta', { ...q, status: 'ditolak', jawab: { oleh: ctx.nama || ctx.role, t: new Date().toISOString(), catatan: o.catatan || '' } }, `Tolak permintaan dosen ${d.nama} di prodi ${q.prodiMinta}`);
        toast('Permintaan ditolak.');
      }
      rerender(); } });
}
void addLog;
