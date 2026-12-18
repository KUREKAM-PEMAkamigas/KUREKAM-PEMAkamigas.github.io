/* KUREKAM · Ringkasan beban dosen: ringkasan per prodi (homebase, prodi lain, praktisi atau luar), daftar dosen satu baris
   dengan filter dan urutan, kartu per dosen (SKS dan JP teori, praktik, total), dan unduhan Excel. Hanya membaca data. */
import { S, ctx, esc, icon, openDrawer, rerender, toast } from '../app.js';
import { beban, fmt, sksWarna } from '../rules.js';
import { head, prodiTag, short, unduh, loadXLSX } from './ui.js';

let fProdi = null, fKel = '', urut = 'tinggi', cari = '';
const KEL = { internal: 'Internal homebase', lintas: 'Dosen lintas prodi', luar: 'Praktisi atau luar' };
const KL = { ok: 'JP wajar', near: 'JP di bawah minimal', bad: 'JP di atas maksimum' }, WARNA = { ok: '#10b981', near: '#f5a524', bad: '#f0616d' };
/** Penanda ganda (hanya penanda): warna menurut SKS, dan penanda JP terhadap batas kategori beban dosen. */
const penanda = (r) => { const w = sksWarna(r.nominal), k = r.kat;
  return `${tag(fmt(r.nominal, 1) + ' SKS · ' + w.t, w.c)}<div style="margin-top:3px">${tag(KL[r.k] + ' (' + r.min + ' sampai ' + r.max + ', kategori ' + k + ')', WARNA[r.k])}</div>`; };
const luar = (d) => /praktisi|luar biasa/i.test(d.status || '');
const tag = (t, c) => `<span class="tag" style="--c:${c}">${esc(t)}</span>`;

/** Kelompok dosen terhadap sebuah prodi (kosong = terhadap prodi homebase-nya sendiri). */
function kelompok(r, prodi) {
  if (luar(r.d)) return 'luar';
  if (prodi) return r.d.homebase === prodi ? 'internal' : 'lintas';
  return Array.from(r.prodi).every(p => p === r.d.homebase) ? 'internal' : 'lintas';
}
const jumlah = (items) => items.reduce((a, i) => ({ sT: a.sT + (+i.m.T || 0) * i.pT * i.kls, sP: a.sP + (+i.m.P || 0) * i.pP * i.kls, jT: a.jT + i.riilT, jP: a.jP + i.riilP, jt: a.jt + i.riil }), { sT: 0, sP: 0, jT: 0, jP: 0, jt: 0 });

function olah(par) {
  const { rows, P } = beban(S, par);
  const prodiIds = (S.prodi || []).map(p => p.id);
  const ringkas = prodiIds.map(pid => {
    const g = { internal: new Set(), lintas: new Set(), luar: new Set() }, s = { internal: [], lintas: [], luar: [] };
    rows.forEach(r => { const it = r.items.filter(i => i.m.prodi === pid); if (!it.length) return; const k = kelompok(r, pid); g[k].add(r.d.id); s[k].push(...it); });
    const tot = jumlah([].concat(s.internal, s.lintas, s.luar));
    const mk = (S.mk || []).filter(m => m.prodi === pid && m.smt <= 6 && (m.smt % 2 === 1) === (par === 'ganjil'));
    const tanpa = mk.filter(m => !S.tugas.some(t => t.mk === m.id)).length;
    return { pid, g, a: { internal: jumlah(s.internal), lintas: jumlah(s.lintas), luar: jumlah(s.luar) }, tot, tanpa, nmk: mk.length };
  }).filter(x => x.tot.jt > 0 || x.nmk);
  return { rows, P, ringkas };
}

const sel = (x, n) => `<td>${n ? `<b>${n}</b> dosen<div class="small muted">${fmt(x.sT + x.sP, 1)} SKS · ${fmt(x.jt, 1)} JP</div>` : '<span class="muted small">–</span>'}</td>`;

export function rekapHtml(par) {
  const { rows, P, ringkas } = olah(par);
  if (fProdi === null) fProdi = ctx.role === 'prodi' && ctx.prodi ? ctx.prodi : '';
  const aktif = rows.filter(r => r.items.length);
  let daftar = aktif.filter(r => !fProdi || r.prodi.has(fProdi)).map(r => { const it = fProdi ? r.items.filter(i => i.m.prodi === fProdi) : r.items; return { r, kel: kelompok(r, fProdi), here: jumlah(it) }; });
  daftar = daftar.filter(x => !fKel || x.kel === fKel).filter(x => !cari || String(x.r.d.nama).toLowerCase().includes(cari.toLowerCase()));
  daftar.sort((a, b) => urut === 'rendah' ? a.r.riil - b.r.riil : urut === 'nama' ? String(a.r.d.nama).localeCompare(String(b.r.d.nama), 'id') : b.r.riil - a.r.riil);
  const prodiOpsi = (S.prodi || []).map(p => `<option value="${esc(p.id)}" ${p.id === fProdi ? 'selected' : ''}>${esc(p.id)}</option>`).join('');
  return `
  <div class="card" style="margin-top:18px">${head('Ringkasan per prodi', `Semester ${par}. Tiap sel: jumlah dosen, SKS (SKS kurikulum × kelas), dan JP total per minggu untuk MK di prodi itu.`, 'layers', '#14b8a6')}
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Prodi</th><th>Dosen homebase prodi ini</th><th>Dosen homebase prodi lain</th><th>Praktisi dan dosen luar</th><th>Total</th><th class="num">MK belum berpengampu</th></tr></thead><tbody>
  ${ringkas.map(x => `<tr><td>${prodiTag(x.pid)}</td>${sel(x.a.internal, x.g.internal.size)}${sel(x.a.lintas, x.g.lintas.size)}${sel(x.a.luar, x.g.luar.size)}${sel(x.tot, x.g.internal.size + x.g.lintas.size + x.g.luar.size)}<td class="num">${x.tanpa ? tag(x.tanpa + ' dari ' + x.nmk, '#f5a524') : x.nmk ? tag('Lengkap', '#10b981') : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">Belum ada data.</td></tr>'}
  </tbody></table></div></div>
  <div class="card" style="margin-top:18px">${head('Daftar dosen', `${daftar.length} dosen${fProdi ? ' mengajar di prodi ' + esc(fProdi) : ' di semua prodi'}. Ketuk baris untuk kartu dosen. Penanda SKS: merah di atas 16, oranye 12 sampai 16, hijau 9 sampai 12, biru 6 sampai 9, abu-abu di bawah 6. Batas JP mengikuti kategori beban dosen. Semuanya hanya penanda.`, 'user', '#f5a524')}
  <div class="filters">
    <select class="inp" id="rb-prodi"><option value="">Semua prodi</option>${prodiOpsi}</select>
    <select class="inp" id="rb-kel"><option value="">Semua kelompok</option>${Object.keys(KEL).map(k => `<option value="${k}" ${k === fKel ? 'selected' : ''}>${KEL[k]}</option>`).join('')}</select>
    <select class="inp" id="rb-urut"><option value="tinggi" ${urut === 'tinggi' ? 'selected' : ''}>Beban tertinggi dulu</option><option value="rendah" ${urut === 'rendah' ? 'selected' : ''}>Beban terendah dulu</option><option value="nama" ${urut === 'nama' ? 'selected' : ''}>Nama A sampai Z</option></select>
    <input class="inp" id="rb-cari" placeholder="Cari nama dosen" value="${esc(cari)}">
    <button class="btn sm" id="rb-xl">${icon('download')} Unduh Excel rekap</button>
  </div>
  <div class="tbl-wrap" style="max-height:620px"><table class="tbl"><thead><tr><th>Dosen</th><th>Homebase</th><th>Kelompok</th><th class="num">MK</th><th class="num">SKS teori</th><th class="num">SKS praktik</th><th class="num">JP teori</th><th class="num">JP praktik</th><th class="num">JP total</th>${fProdi ? `<th class="num">JP di ${esc(fProdi)}</th>` : ''}<th>Penanda SKS dan JP</th></tr></thead><tbody>
  ${daftar.map(({ r, kel, here }) => `<tr class="click" data-rb="${esc(r.d.id)}"><td><b>${esc(r.d.nama)}</b></td><td>${r.d.homebase === 'Bersama' ? '<span class="tag">Bersama</span>' : prodiTag(r.d.homebase)}</td><td class="small">${KEL[kel]}</td><td class="num">${new Set(r.items.map(i => i.m.id)).size}</td><td class="num">${fmt(jumlah(r.items).sT, 1)}</td><td class="num">${fmt(jumlah(r.items).sP, 1)}</td><td class="num">${fmt(r.riilT, 1)}</td><td class="num">${fmt(r.riilP, 1)}</td><td class="num"><b>${fmt(r.riil, 1)}</b></td>${fProdi ? `<td class="num">${fmt(here.jt, 1)}</td>` : ''}<td>${kel === 'luar' ? tag('Tidak dinilai', '#94a3b8') : penanda(r)}</td></tr>`).join('') || `<tr><td colspan="${fProdi ? 11 : 10}" class="muted">Tidak ada dosen yang sesuai.</td></tr>`}
  </tbody></table></div></div>`;
}

function kartu(id, par) {
  const { rows, P } = beban(S, par), r = rows.find(x => x.d.id === id); if (!r) return;
  const t = jumlah(r.items), items = r.items.slice().sort((a, b) => a.m.prodi.localeCompare(b.m.prodi) || a.m.smt - b.m.smt);
  const st = luar(r.d) ? tag('Tidak dinilai terhadap batas dosen tetap', '#94a3b8') : penanda(r);
  openDrawer(`<div class="card-h"><span class="ico-badge" style="--c:#f5a524">${icon('user')}</span><div><h3>${esc(r.d.nama)}</h3><div class="sub">Homebase ${esc(r.d.homebase || '-')} · semester ${par} · ${st}</div></div><div class="sp"></div><button class="btn ghost" data-close>${icon('close')}</button></div>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Mata kuliah</th><th>Prodi</th><th class="num">Kelas</th><th class="num">SKS teori</th><th class="num">SKS praktik</th><th class="num">JP teori</th><th class="num">JP praktik</th><th class="num">JP total</th></tr></thead><tbody>
  ${items.map(i => `<tr><td>${esc(short(i.m.nama, 44))}<div class="small muted">smt ${i.m.smt}</div></td><td>${prodiTag(i.m.prodi)}</td><td class="num">${fmt(i.kls)}</td><td class="num">${fmt((+i.m.T || 0) * i.pT * i.kls, 1)}</td><td class="num">${fmt((+i.m.P || 0) * i.pP * i.kls, 1)}</td><td class="num">${fmt(i.riilT, 1)}</td><td class="num">${fmt(i.riilP, 1)}</td><td class="num"><b>${fmt(i.riil, 1)}</b></td></tr>`).join('') || '<tr><td colspan="8" class="muted">Belum ada penugasan semester ini.</td></tr>'}
  <tr><td colspan="3"><b>Jumlah</b></td><td class="num"><b>${fmt(t.sT, 1)}</b></td><td class="num"><b>${fmt(t.sP, 1)}</b></td><td class="num"><b>${fmt(t.jT, 1)}</b></td><td class="num"><b>${fmt(t.jP, 1)}</b></td><td class="num"><b>${fmt(t.jt, 1)}</b></td></tr>
  </tbody></table></div>
  <p class="small muted">SKS = SKS kurikulum × porsi × kelas. JP per minggu = (SKS teori × ${P.menitTeori} menit + SKS praktik × durasi praktik) ÷ ${(S.settings.jp && S.settings.jp.dur) || 60} menit. Batas JP kategori ${r.kat}: ${r.min} sampai ${r.max} per minggu. Warna SKS: di atas 16 merah, 12 sampai 16 oranye, 9 sampai 12 hijau, 6 sampai 9 biru, di bawah 6 abu-abu. Semuanya hanya penanda.</p>`, null, true);
}

export function rekapBind(el, par) {
  const ubah = (sl, fn) => { const e = el.querySelector(sl); if (e) e.onchange = () => { fn(e.value); rerender(); }; };
  ubah('#rb-prodi', v => { fProdi = v; }); ubah('#rb-kel', v => { fKel = v; }); ubah('#rb-urut', v => { urut = v; });
  const c = el.querySelector('#rb-cari'); if (c) c.onchange = () => { cari = c.value.trim(); rerender(); };
  el.querySelectorAll('[data-rb]').forEach(tr => tr.onclick = () => kartu(tr.dataset.rb, par));
  const xl = el.querySelector('#rb-xl'); if (xl) xl.onclick = async () => {
    try {
      const X = await loadXLSX(), { rows, ringkas } = olah(par), wb = X.utils.book_new();
      const a1 = [['Prodi', 'Dosen homebase prodi ini', 'SKS', 'JP', 'Dosen homebase prodi lain', 'SKS', 'JP', 'Praktisi atau luar', 'SKS', 'JP', 'Total dosen', 'Total SKS', 'Total JP', 'MK belum berpengampu']]
        .concat(ringkas.map(x => [x.pid, x.g.internal.size, +(x.a.internal.sT + x.a.internal.sP).toFixed(2), +x.a.internal.jt.toFixed(2), x.g.lintas.size, +(x.a.lintas.sT + x.a.lintas.sP).toFixed(2), +x.a.lintas.jt.toFixed(2), x.g.luar.size, +(x.a.luar.sT + x.a.luar.sP).toFixed(2), +x.a.luar.jt.toFixed(2), x.g.internal.size + x.g.lintas.size + x.g.luar.size, +(x.tot.sT + x.tot.sP).toFixed(2), +x.tot.jt.toFixed(2), x.tanpa]));
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(a1), 'Ringkasan prodi');
      const a2 = [['Dosen', 'Homebase', 'Kelompok', 'MK', 'SKS teori', 'SKS praktik', 'JP teori', 'JP praktik', 'JP total', 'Status']]
        .concat(rows.filter(r => r.items.length).sort((a, b) => b.riil - a.riil).map(r => { const t = jumlah(r.items); return [r.d.nama, r.d.homebase, KEL[kelompok(r, '')], new Set(r.items.map(i => i.m.id)).size, +t.sT.toFixed(2), +t.sP.toFixed(2), +t.jT.toFixed(2), +t.jP.toFixed(2), +t.jt.toFixed(2), luar(r.d) ? 'Tidak dinilai' : KL[r.k]]; }));
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(a2), 'Daftar dosen');
      const a3 = [['Dosen', 'Homebase', 'Prodi MK', 'Semester', 'Mata kuliah', 'Kelas', 'SKS teori', 'SKS praktik', 'JP teori', 'JP praktik', 'JP total']];
      rows.forEach(r => r.items.forEach(i => a3.push([r.d.nama, r.d.homebase, i.m.prodi, i.m.smt, i.m.nama, i.kls, +((+i.m.T || 0) * i.pT * i.kls).toFixed(2), +((+i.m.P || 0) * i.pP * i.kls).toFixed(2), +i.riilT.toFixed(2), +i.riilP.toFixed(2), +i.riil.toFixed(2)])));
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(a3), 'Rincian MK');
      unduh(new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })]), `Rekap_Beban_Dosen_${par}.xlsx`);
    } catch (e) { toast('Gagal membuat berkas: ' + e.message); }
  };
}
