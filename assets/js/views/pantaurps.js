/* KUREKAM · Pantauan RPS: tampilan lintas prodi untuk Wakil Direktur I, SPM, Akademik, Pimpinan. Hanya membaca data. */
import { S, ctx, esc, icon, toast, saveCtx, rerender } from '../app.js';
import { taAktif } from '../rules.js';
import { kpi, head, prodiTag, bar, pctColor, unduh, loadXLSX } from './ui.js';
import { pilihMk } from './ajar.js';
import { STAT, URUT_STAT, barisMk, ringkasProdi, ringkasDosen, teksGrup, excelPantau, wordPantau } from '../pantaurps.js';

let jalurP = 'dua', tab = 'prodi', fStat = '', fProdi = '', par = '', cari = '';
const tgl = () => new Date().toISOString().slice(0, 10);
const stTag = (s) => `<span class="tag" style="--c:${STAT[s][1]}">${STAT[s][0]}</span>`;

export function pantauRpsView(el) {
  if (!par) par = (S.settings && S.settings.paritas) || 'ganjil';
  /* peran Prodi hanya melihat prodinya sendiri; peran lain melihat semua prodi */
  const sendiri = ctx.role === 'prodi' && !!ctx.prodi;
  if (sendiri) fProdi = ctx.prodi;
  const dua = jalurP === 'dua', semua = barisMk(S, par, dua ? 'reg' : jalurP), rows = semua.filter(r => !sendiri || r.m.prodi === ctx.prodi), rp = ringkasProdi(S, rows), dosen = ringkasDosen(S, rows);
  const rowsInt = dua ? barisMk(S, par, 'intAll').filter(r => !sendiri || r.m.prodi === ctx.prodi) : undefined;
  /* Kaprodi: ringkasan MK dosen yang sama di prodi lain (jumlah dan persen lengkap saja, tanpa rincian) */
  if (sendiri) { const semuaD = new Map(ringkasDosen(S, semua).map(x => [x.d.id, x])); dosen.forEach(x => { const a = semuaD.get(x.d.id), L = a ? a.L.filter(r => r.m.prodi !== ctx.prodi) : []; x.lain = L.length ? { n: L.length, rata: Math.round(L.reduce((z, r) => z + r.lengkap, 0) / L.length) } : null; }); }
  /* Rekap dua jalur: RPS Internasional dihitung untuk semua MK, dosen pengampu menurut penugasan kelas C */
  const rowsI = dua ? barisMk(S, par, 'intAll').filter(r => !sendiri || r.m.prodi === ctx.prodi) : [], mapI = new Map(rowsI.map(r => [r.m.id, r])), dosenI = new Map(ringkasDosen(S, rowsI).map(x => [x.d.id, x]));
  const ringkas = (L) => { const n = {}; URUT_STAT.forEach(s => { n[s] = L.filter(r => r.st === s).length; }); const ada = L.filter(r => r.st !== 'tanpa'); return { n, nMk: L.length, rata: ada.length ? Math.round(ada.reduce((a, r) => a + r.lengkap, 0) / ada.length) : null }; };
  const rekap2 = dua ? (() => { const a = ringkas(rows), b = ringkas(rowsI), baris = (nm, x, tanpa) => `<tr><td><b>${nm}</b></td><td class="num">${x.nMk}</td><td class="num">${x.n.tanpa}</td><td class="num">${x.n.belum}</td><td class="num">${x.n.draf}</td><td class="num">${x.n.diajukan}</td><td class="num">${x.n.disahkan}</td><td>${x.rata == null ? '-' : bar(x.rata, pctColor(x.rata), '70px') + ' <b class="small">' + x.rata + '%</b>'}</td></tr>`; return `<div class="tbl-wrap" style="margin:10px 0"><table class="tbl"><thead><tr><th>Jalur RPS</th><th>MK</th><th>Belum ada pengampu</th><th>RPS belum dibuat</th><th>Draf</th><th>Diajukan</th><th>Disahkan</th><th>Rata-rata kelengkapan</th></tr></thead><tbody>${baris('RPS Reguler', a)}${baris('RPS Internasional', b)}</tbody></table></div><p class="small muted">Pada baris RPS Internasional, "Belum ada pengampu" berarti kelas C (internasional) belum ditugaskan kepada dosen pada MK itu. Kartu dan batang di bawah menunjukkan RPS Reguler; pilih jalur di atas untuk melihat RPS Internasional saja.</p>`; })() : '';
  const kurangTeks = (r) => r.kurang.length ? r.kurang.join('; ') : '';
  const stI = (r) => !r ? '-' : r.st === 'tanpa' ? '<span class="tag" style="--c:#94a3b8">Kelas C belum ditugaskan</span>' : stTag(r.st);
  const tot = {}; URUT_STAT.forEach(s => { tot[s] = rows.filter(r => r.st === s).length; });
  const bagian = (r) => (!fStat || r.st === fStat) && (!fProdi || r.m.prodi === fProdi) && (!cari || (`${r.m.kode} ${r.m.nama} ${r.pengampu.join(' ')}`).toLowerCase().includes(cari.toLowerCase()));
  const sorot = rows.filter(bagian), jl = jalurP === 'int' ? ' kelas internasional' : '';
  const kartu = URUT_STAT.map(s => `<button class="card kpi" data-fs="${s}" style="--c:${STAT[s][1]};text-align:left;cursor:pointer;${fStat === s ? 'outline:2px solid ' + STAT[s][1] : ''}"><div class="lbl">${STAT[s][0]}</div><div class="val">${tot[s]}</div><div class="meta">${rows.length ? Math.round(tot[s] / rows.length * 100) : 0}% dari ${rows.length} MK</div></button>`).join('');
  const batang = rp.map(x => `<div class="row" style="display:flex;align-items:center;gap:8px;margin:6px 0;cursor:pointer" data-fp="${x.p.id}"><div style="width:140px">${prodiTag(x.p.id)} <b class="small">${esc(x.p.nama)}</b></div>
    <div style="flex:1;display:flex;height:16px;border-radius:8px;overflow:hidden;background:#e2e8f0">${URUT_STAT.map(s => x.n[s] ? `<i title="${STAT[s][0]}: ${x.n[s]}" style="width:${x.n[s] / x.nMk * 100}%;background:${STAT[s][1]}"></i>` : '').join('')}</div>
    <div class="small" style="width:150px;text-align:right">${x.n.disahkan + x.n.diajukan} dari ${x.nMk} MK (${x.selesai}%)</div></div>`).join('');
  const legenda = URUT_STAT.map(s => `<span class="small" style="margin-right:12px"><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${STAT[s][1]}"></i> ${STAT[s][0]}</span>`).join('');
  const tabelMk = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Prodi</th><th>Smt</th><th>Mata kuliah</th><th>Pengampu</th><th>Status</th><th>${dua ? 'RPS Reguler' : 'RPS'}</th><th>Yang masih kurang${dua ? ' (Reguler)' : ''}</th>${dua ? '<th>RPS Internasional</th><th>Yang masih kurang (Internasional)</th>' : ''}<th></th></tr></thead><tbody>${sorot.map(r => `<tr><td>${prodiTag(r.m.prodi)}</td><td>${r.m.smt}</td><td>${esc(r.m.kode)} · ${esc(r.m.nama)}</td><td class="small">${r.pengampu.map(esc).join('; ') || '-'}</td><td>${stTag(r.st)}</td><td>${r.st === 'tanpa' ? '-' : bar(r.lengkap, pctColor(r.lengkap), '70px') + ' <b class="small">' + r.lengkap + '%</b>'}</td><td class="small">${esc(r.kurang.join('; ')) || '-'}</td>${dua ? (() => { const i = mapI.get(r.m.id); return `<td>${stI(i)}${i && i.st !== 'tanpa' ? ' ' + bar(i.lengkap, pctColor(i.lengkap), '60px') + ' <b class="small">' + i.lengkap + '%</b>' : ''}</td><td class="small">${i ? esc(kurangTeks(i)) || '-' : '-'}</td>`; })() : ''}<td>${r.st === 'tanpa' ? '' : `<button class="btn sm" data-buka="${r.m.id}">Buka RPS</button>`}</td></tr>`).join('') || '<tr><td colspan="${dua ? 10 : 8}" class="empty">Tidak ada MK pada saringan ini.</td></tr>'}</tbody></table></div>`;
  const dsn = dosen.filter(x => !fProdi || x.prodi.includes(fProdi));
  const tabelDsn = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Dosen</th><th>Prodi</th><th>MK</th><th>Disahkan</th><th>Diajukan</th><th>Draf</th><th>Belum dibuat</th><th>Kelengkapan${dua ? ' Reguler' : ''}</th>${dua ? '<th>Internasional (MK, kelengkapan)</th>' : ''}<th>Kategori</th><th>Skor kinerja</th><th>Yang masih kurang</th>${sendiri ? '<th>MK di prodi lain</th>' : ''}</tr></thead><tbody>${dsn.map(x => `<tr><td>${esc(x.d.nama)}</td><td>${x.prodi.map(prodiTag).join(' ')}</td><td>${x.nMk}</td><td>${x.n.disahkan}</td><td>${x.n.diajukan}</td><td>${x.n.draf}</td><td>${x.n.belum}</td><td>${bar(x.rata, pctColor(x.rata), '70px')} <b class="small">${x.rata}%</b></td>${dua ? (() => { const y = dosenI.get(x.d.id); return `<td class="small">${y ? y.nMk + ' MK, ' + y.rata + '%' : 'belum ada kelas C'}</td>`; })() : ''}<td>${x.kat}</td><td>${x.skor == null ? '-' : x.skor}</td><td class="small">${(() => { const k = x.L.filter(r => r.kurang.length).map(r => (dua ? 'Reguler ' : jalurP === 'int' ? 'Internasional ' : '') + esc(r.m.nama) + ': ' + esc(r.kurang.join(', '))); const y = dosenI.get(x.d.id); if (y) y.L.filter(r => r.kurang.length).forEach(r => k.push('Internasional ' + esc(r.m.nama) + ': ' + esc(r.kurang.join(', ')))); return k.join('<br>') || '-'; })()}</td>${sendiri ? `<td class="small">${x.lain ? x.lain.n + ' MK, lengkap ' + x.lain.rata + '%' : '-'}</td>` : ''}</tr>`).join('') || '<tr><td colspan="13" class="empty">Belum ada dosen yang ditugaskan.</td></tr>'}</tbody></table></div>`;
  el.innerHTML = `<div class="card">${head('Pantauan RPS', `Status dan kelengkapan RPS ${jalurP === 'int' ? 'kelas internasional ' : ''}${sendiri ? 'prodi ' + esc(ctx.prodi) : 'semua prodi'} · TA ${esc(taAktif(S))}`, 'audit', '#10b981',
    `<button class="btn sm" id="pr-teks">${icon('copy')} Salin ringkasan teks</button><button class="btn sm" id="pr-xls">${icon('download')} Excel</button><button class="btn sm primary" id="pr-doc">${icon('download')} Word</button>`)}
    <div class="filters" style="margin:8px 0"><select class="inp" id="pr-jalur" style="width:auto"><option value="dua" ${jalurP === 'dua' ? 'selected' : ''}>Reguler dan Internasional (rekap)</option><option value="reg" ${jalurP === 'reg' ? 'selected' : ''}>RPS Reguler</option><option value="int" ${jalurP === 'int' ? 'selected' : ''}>RPS Kelas Internasional</option></select>
      <select class="inp" id="pr-par" style="width:auto">${[['ganjil', 'Semester ganjil'], ['genap', 'Semester genap'], ['semua', 'Semua semester']].map(([v, t]) => `<option value="${v}" ${v === par ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <select class="inp" id="pr-prodi" style="width:auto" ${sendiri ? 'disabled' : ''}><option value="">Semua prodi</option>${rp.map(x => `<option value="${x.p.id}" ${x.p.id === fProdi ? 'selected' : ''}>${esc(x.p.nama)}</option>`).join('')}</select>
      <input class="inp" id="pr-cari" placeholder="Cari mata kuliah atau dosen" value="${esc(cari)}" style="flex:1;min-width:160px">
      ${fStat || (fProdi && !sendiri) || cari ? `<button class="btn sm" id="pr-reset">Tampilkan semua</button>` : ''}</div>
    ${rekap2}<div class="grid g4" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">${kartu}</div>
    <div style="margin-top:14px">${batang}<div style="margin-top:6px">${legenda}</div></div></div>
    <div class="filters" style="margin-top:14px"><div class="seg"><button data-tab="mk" class="${tab === 'mk' ? 'on' : ''}">Daftar mata kuliah (${sorot.length})</button><button data-tab="dosen" class="${tab === 'dosen' ? 'on' : ''}">Daftar dosen (${dsn.length})</button></div></div>
    <div class="card" style="margin-top:8px">${tab === 'dosen' ? tabelDsn : tabelMk}</div>`;
  const ulang = () => pantauRpsView(el);
  el.querySelectorAll('[data-fs]').forEach(b => b.onclick = () => { fStat = fStat === b.dataset.fs ? '' : b.dataset.fs; tab = 'mk'; ulang(); });
  el.querySelectorAll('[data-fp]').forEach(b => b.onclick = () => { fProdi = fProdi === b.dataset.fp ? '' : b.dataset.fp; tab = 'mk'; ulang(); });
  el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; ulang(); });
  el.querySelector('#pr-jalur').onchange = (e) => { jalurP = e.target.value; ulang(); };
  el.querySelector('#pr-par').onchange = (e) => { par = e.target.value; ulang(); };
  el.querySelector('#pr-prodi').onchange = (e) => { fProdi = e.target.value; ulang(); };
  el.querySelector('#pr-cari').onchange = (e) => { cari = e.target.value.trim(); ulang(); };
  const rs = el.querySelector('#pr-reset'); if (rs) rs.onclick = () => { fStat = ''; fProdi = sendiri ? ctx.prodi : ''; cari = ''; ulang(); };
  el.querySelectorAll('[data-buka]').forEach(b => b.onclick = () => { const r = rows.find(x => x.m.id === b.dataset.buka); if (r) { ctx.prodi = r.m.prodi; saveCtx(); } pilihMk(b.dataset.buka); location.hash = '#rps'; });
  el.querySelector('#pr-teks').onclick = async () => { const t = teksGrup(S, par, rp, dosen, jl); try { await navigator.clipboard.writeText(t); toast('Ringkasan teks disalin. Tempel ke grup WhatsApp.'); } catch (e) { prompt('Salin teks berikut', t); } };
  el.querySelector('#pr-xls').onclick = async () => { try { const X = await loadXLSX(), wb = excelPantau(X, S, par, rows, rp, dosen, rowsInt); const buf = X.write(wb, { bookType: 'xlsx', type: 'array' }); unduh(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `pantauan-rps${jalurP === 'int' ? '-internasional' : ''}-${tgl()}.xlsx`); } catch (e) { toast('Gagal membuat Excel: ' + e.message); } };
  el.querySelector('#pr-doc').onclick = async () => { try { const blob = await wordPantau(S, par, rows, rp, dosen, jl, rowsInt); unduh(blob, `pantauan-rps${jalurP === 'int' ? '-internasional' : ''}-${tgl()}.docx`); } catch (e) { toast('Gagal membuat Word: ' + e.message); } };
}
