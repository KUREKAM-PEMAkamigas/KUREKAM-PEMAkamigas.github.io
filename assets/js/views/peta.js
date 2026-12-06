/* KUREKAM · Peta kurikulum dan matriks keterlacakan */
import { S, ctx, can, save, saveMany, saveSettings, addLog, rerender, esc, icon, toast } from '../app.js';
import { labelKel, labelGrup } from '../kode.js';
import { GRUP, BUTIR_IABEE, PARAM_DEFAULT } from '../config.js';
import { chart, AX, PAL } from '../charts.js';
import { byProdi, struktur, param, jpOf, sksOf, grupOf, warnaGrup, fmt, jpRange, trace, iabeeOf } from '../rules.js';
import { head, ro, prodiName, short, pratinjau, formDrawer } from './ui.js';
import { auditPeta, simulasiPraktikR, dukunganBkCpl, NAMA_TINGKAT } from '../auditcpl.js';

/* Keadaan tombol Tinjau pada panel audit: saring = daftar MK yang ditampilkan; fokus = sasaran gulir dan sorot setelah gambar ulang. */
let saring = null, fokus = null, tinjauHash = '', pandu = null, panduJudul = '';
const LABEL_BATAS = { sebarMaxMk: 'maksimal MK untuk CPL Sikap dan komunikasi', sebarMaxBobot: 'maksimal bobot CPL Sikap dan komunikasi (%)', intiMinTiap: 'minimal bobot tiap CPL keahlian utama (%)', intiMinTotal: 'minimal total bobot CPL keahlian utama (%)', bkSelisih: 'selisih bobot CPL dan dukungan bahan kajian (poin)', praktikRSmt: 'praktikum level R mulai semester' };
import { IRM, NAMA_IRM, irmOf, bobotAntarCpl, porsiCplMk, dasarPorsi, modeCplOf, skorK, bobotRps } from '../bobotcpl.js';

export function petaView(el) {
  const P = param(S), R = struktur(S, ctx.prodi), mk = byProdi(S.mk, ctx.prodi), ed = can('susun');
  const cell = (s) => {
    const k = P.kerangka[s], x = R.smt[s], jr = jpRange(P, s);
    const ok = x.sks === k[0] && (k[1] == null || (x.T >= k[1] && x.T <= k[2] && x.P >= k[3] && x.P <= k[4]));
    return `<div class="pcol" data-smt="${s}"><div class="pcol-h ${ok ? 'ok' : 'bad'}"><b>Semester ${s}</b><span>${x.sks}/${k[0]} SKS</span><small>T ${x.T}${k[1] != null ? ` (${k[1]}–${k[2]})` : ''} · P ${x.P}${k[3] != null ? ` (${k[3]}–${k[4]})` : ''}</small><small>${x.n} MK · ${fmt(x.jp, 1)} JP/mg${jr ? ` (${fmt(jr[0], 0)}–${fmt(jr[1], 0)})` : ''}</small></div>
      <div class="pcol-b">${x.mk.sort((a, b) => (b.kunci ? 1 : 0) - (a.kunci ? 1 : 0)).map(m => `<div class="mkc ${m.kunci ? 'lock' : ''}" draggable="${ed && !m.kunci}" data-id="${m.id}" style="--c:${warnaGrup(grupOf(m))}" title="${esc(m.nama)} · ${esc(labelKel(m.kel))}"><b>${esc(short(m.nama, 44))}</b><span>${m.T}T + ${m.P}P · ${fmt(jpOf(m, P), 1)} JP${m.kunci ? ' · kunci' : ''}</span></div>`).join('')}</div></div>`;
  };
  el.innerHTML = `
  <div class="card">${head('Peta kurikulum ' + ctx.prodi, prodiName() + (ed ? ' · seret kartu MK ruang prodi untuk memindah semester' : ''), 'grid4', '#6366f1', `<div class="legend">${Object.entries(GRUP).map(([g, v]) => `<span><i class="dot" style="--c:${v.c}"></i>${labelGrup(g)}</span>`).join('')}</div>${ed ? '' : ro()}`)}
    <div class="peta">${[1, 2, 3, 4, 5, 6, 7, 8].map(cell).join('')}</div>
  </div>
  <div class="card" style="margin-top:18px">${head('Teori, praktik, dan JP per semester', 'Batang = SKS teori dan praktik (sumbu kiri). Garis = JP per minggu (sumbu kanan). Porsi praktik naik bertahap; JP menjaga mahasiswa full day di kampus.', 'pulse', '#10b981')}<div class="chart lg" id="c-tp"></div></div>
  <div class="card" style="margin-top:18px">${head('Alur prasyarat', 'Garis menghubungkan MK prasyarat ke MK lanjutannya. Kolom = semester.', 'link', '#f472b6')}<div class="chart" id="c-pre"></div></div>
  <div class="card" style="margin-top:18px">${head('Jaringan CPL → bahan kajian → mata kuliah', 'Lebar pita = SKS. Sentuh atau arahkan kursor untuk menelusuri dukungan suatu CPL.', 'layers', '#8b5cf6')}<div class="chart" style="height:600px" id="c-san"></div></div>`;

  kartuBobotCpl(el, mk, ed);
  const sm = [1, 2, 3, 4, 5, 6, 7, 8];
  chart(el.querySelector('#c-tp'), { tooltip: { trigger: 'axis' }, legend: { top: 0 }, grid: { left: 8, right: 8, top: 34, bottom: 8, containLabel: true },
    xAxis: { type: 'category', data: sm.map(s => 'S' + s), ...AX }, yAxis: [{ type: 'value', name: 'SKS', ...AX }, { type: 'value', name: 'JP/mg', ...AX, splitLine: { show: false } }],
    series: [{ name: 'Teori', type: 'bar', stack: 'a', barWidth: 26, data: sm.map(s => R.smt[s].T), itemStyle: { color: '#0ea5e9' } }, { name: 'Praktik', type: 'bar', stack: 'a', data: sm.map(s => R.smt[s].P), itemStyle: { color: '#10b981', borderRadius: [8, 8, 0, 0] } },
      { name: 'JP per minggu', type: 'line', yAxisIndex: 1, smooth: true, symbolSize: 8, data: sm.map(s => +R.smt[s].jp.toFixed(1)), lineStyle: { width: 3, color: '#8b5cf6' }, itemStyle: { color: '#8b5cf6' } }] });

  const withPre = mk.filter(m => (m.prasyarat || []).length || mk.some(x => (x.prasyarat || []).includes(m.id)));
  const cnt = {};
  const baris = new Map();
  withPre.sort((a, b) => a.smt - b.smt || a.nama.localeCompare(b.nama)).forEach(m => { cnt[m.smt] = (cnt[m.smt] || 0) + 1; baris.set(m.id, cnt[m.smt]); });
  const smtAda = Array.from(new Set(withPre.map(m => m.smt))).sort((a, b) => a - b), kol = Object.fromEntries(smtAda.map((s, i) => [s, i]));
  const pre = el.querySelector('#c-pre'), maxRow = Math.max(1, ...Object.values(cnt)), nS = Math.max(1, smtAda.length);
  /* Layar lebar: kolom = semester. Layar sempit: baris = semester, agar semua terlihat tanpa geser. */
  const W = pre.clientWidth || 360, tegak = W < 760;
  const sel = tegak ? (W - 40) / maxRow : (W - 60) / nS, RH = tegak ? 96 : 74;
  pre.style.height = (tegak ? nS * RH + 40 : Math.max(260, maxRow * RH + 80)) + 'px';
  const pos = (m) => tegak ? { x: (baris.get(m.id) - 1) * sel, y: kol[m.smt] * RH } : { x: kol[m.smt] * sel, y: (baris.get(m.id) - 1) * RH };
  if (!withPre.length) pre.outerHTML = '<div class="empty small">Belum ada MK yang memiliki prasyarat.</div>';
  else chart(pre, { tooltip: { formatter: (q) => q.dataType === 'node' && q.data.full ? `${esc(q.data.full)}<br>Semester ${q.data.smt}` : '' },
    series: [{ type: 'graph', layout: 'none', roam: false, left: tegak ? 64 : 30, right: tegak ? 24 : 30, top: tegak ? 20 : 44, bottom: tegak ? 44 : 40,
      labelLayout: (q) => { const cw = pre.clientWidth || W, r = q.labelRect; let dx = 0; if (r.x < 4) dx = 4 - r.x; else if (r.x + r.width > cw - 4) dx = cw - 4 - (r.x + r.width); return dx ? { dx } : {}; },
      label: { show: true, position: 'bottom', distance: 3, fontSize: tegak ? 9.5 : 10, color: '#3b4760', width: Math.min(tegak ? 96 : 130, Math.max(52, sel - 16)), overflow: 'break', lineHeight: tegak ? 11 : 12, formatter: (q) => short(q.data.full, tegak ? 28 : 34) },
      edgeSymbol: ['none', 'arrow'], edgeSymbolSize: 6, lineStyle: { color: '#94a3b8', curveness: 0.15, width: 1.3, opacity: .8 }, emphasis: { focus: 'adjacency' },
      data: withPre.map(m => ({ id: m.id, name: m.id, full: m.nama, smt: m.smt, ...pos(m), symbolSize: 9 + sksOf(m) * 2, itemStyle: { color: warnaGrup(grupOf(m)) } }))
        .concat(smtAda.map(s => ({ id: 'smt' + s, name: 'smt' + s, smt: s, x: tegak ? -54 : kol[s] * sel, y: tegak ? kol[s] * RH : -RH * 0.6, symbolSize: 0, label: { show: true, position: 'inside', width: 60, fontWeight: 700, fontSize: 11, color: '#6366f1', formatter: () => tegak ? 'Smt ' + s : 'Semester ' + s } }))),
      links: withPre.flatMap(m => (m.prasyarat || []).filter(p => withPre.some(x => x.id === p)).map(p => ({ source: p, target: m.id }))) }] });

  const cpl = byProdi(S.cpl, ctx.prodi), bk = byProdi(S.bk, ctx.prodi);
  const nodes = [], links = [], seen = new Set();
  const add = (name, c, depth) => { if (!seen.has(name)) { seen.add(name); nodes.push({ name, depth, itemStyle: { color: c } }); } };
  cpl.forEach((c, i) => add(c.kode, PAL[i % PAL.length], 0));
  bk.forEach(b => { add(b.kode + ' ' + short(b.nama, 26), '#8b5cf6', 1); (b.cpl || []).forEach(id => { const c = cpl.find(x => x.id === id); if (!c) return; const v = mk.filter(m => (m.bk || []).includes(b.id) && (m.cpl || []).includes(id)).reduce((a, m) => a + sksOf(m), 0); if (v > 0) links.push({ source: c.kode, target: b.kode + ' ' + short(b.nama, 26), value: v }); }); });
  const smtName = (s) => 'MK semester ' + s;
  sm.forEach(s => add(smtName(s), '#10b981', 2));
  bk.forEach(b => sm.forEach(s => { const v = mk.filter(m => m.smt === s && (m.bk || []).includes(b.id)).reduce((a, m) => a + sksOf(m), 0); if (v > 0) links.push({ source: b.kode + ' ' + short(b.nama, 26), target: smtName(s), value: v }); }));
  const used = new Set(links.flatMap(l => [l.source, l.target]));
  const sanEl = el.querySelector('#c-san'), sempitSan = (sanEl.clientWidth || 360) < 700;
  chart(sanEl, { tooltip: { trigger: 'item' }, series: [{ type: 'sankey', data: nodes.filter(n => used.has(n.name)), links, nodeWidth: sempitSan ? 10 : 14, nodeGap: 10, left: 8, right: sempitSan ? 48 : 170, top: 8, bottom: 8, emphasis: { focus: 'adjacency' }, lineStyle: { color: 'gradient', opacity: 0.32, curveness: 0.5 }, label: { fontSize: sempitSan ? 10 : 11, color: '#3b4760', width: sempitSan ? 70 : 150, overflow: 'truncate', formatter: (q) => sempitSan ? (q.name.startsWith('MK semester') ? 'Smt ' + q.name.slice(12) : q.name.split(' ')[0]) : q.name } }] });

  if (ed) {
    let drag = null;
    el.querySelectorAll('.mkc[draggable=true]').forEach(c => { c.addEventListener('dragstart', e => { drag = c.dataset.id; e.dataTransfer.setData('text/plain', drag); c.classList.add('drag'); }); c.addEventListener('dragend', () => c.classList.remove('drag')); });
    el.querySelectorAll('.pcol').forEach(col => {
      col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('over'); });
      col.addEventListener('dragleave', () => col.classList.remove('over'));
      col.addEventListener('drop', async e => { e.preventDefault(); const s = +col.dataset.smt; const m = S.mk.find(x => x.id === drag); if (!m || m.smt === s) return; if (s > 6) { toast('Semester 7 dan 8 hanya berisi magang, capstone, dan tugas akhir.'); return; } const from = m.smt; m.smt = s; await save('mk', m, `Pindah MK ${m.nama} dari semester ${from} ke ${s} (${ctx.prodi})`); rerender(); });
    });
  }
}

/* ================= Matriks ================= */
const TABS = [['plcpl', 'PL × CPL'], ['cplbk', 'CPL × BK'], ['bkmk', 'BK × MK'], ['cplmk', 'CPL × MK'], ['cplcpmk', 'CPL × CPMK per MK'], ['cpliabee', 'CPL × butir IABEE']];
let tab = 'cplmk';
export function matriksView(el) {
  const ed = can('susun'), t = trace(S, ctx.prodi);
  const pl = t.pl, cpl = t.cpl, bk = t.bk, mk = t.mk.slice().sort((a, b) => a.smt - b.smt);
  const M = {
    plcpl: { rows: cpl, cols: pl, has: (r, c) => (r.pl || []).includes(c.id), tog: (r, c) => ['cpl', r, 'pl', c.id], rl: r => `${r.kode}`, rt: r => r.teks, ct: c => c.nama },
    cplbk: { rows: bk, cols: cpl, has: (r, c) => (r.cpl || []).includes(c.id), tog: (r, c) => ['bk', r, 'cpl', c.id], rl: r => `${r.kode} ${short(r.nama, 34)}`, rt: r => r.nama, ct: c => c.teks },
    bkmk: { rows: mk, cols: bk, has: (r, c) => (r.bk || []).includes(c.id), tog: (r, c) => ['mk', r, 'bk', c.id], rl: r => `S${r.smt} · ${short(r.nama, 34)}`, rt: r => r.nama, ct: c => c.nama },
    cplmk: { rows: mk, cols: cpl, has: (r, c) => (r.cpl || []).includes(c.id), tog: (r, c) => ['mk', r, 'cpl', c.id], rl: r => `S${r.smt} · ${short(r.nama, 34)}`, rt: r => r.nama, ct: c => c.teks },
    cpliabee: { rows: cpl, cols: BUTIR_IABEE.map(b => ({ id: b.k, kode: `(${b.k})`, teks: `(${b.k}) ${b.teks}` })), has: (r, c) => iabeeOf(r).includes(c.id), tog: (r, c) => ['cpl', r, 'iabee', c.id], rl: r => r.kode, rt: r => r.teks, ct: c => c.teks }
  };
  const warn = [[t.cplNoMk, 'CPL tanpa MK'], [t.cplNoBk, 'CPL tanpa BK'], [t.bkNoMk, 'BK belum dipakai MK'], [t.mkNoCpl, 'MK tanpa CPL'], [t.plNoCpl, 'PL tanpa CPL']].filter(x => x[0].length);
  let body;
  if (tab === 'cplcpmk') {
    const cp = t.cpmk;
    body = `<div class="tbl-wrap" style="max-height:640px"><table class="tbl mx"><thead><tr><th>Mata kuliah</th><th>CPMK</th>${cpl.map(c => `<th class="mxh" title="${esc(c.teks)}">${c.kode}</th>`).join('')}</tr></thead><tbody>
      ${mk.filter(m => cp.some(c => c.mk === m.id)).map(m => cp.filter(c => c.mk === m.id).map((c, i, a) => `<tr>${i === 0 ? `<td rowspan="${a.length}"><b>S${m.smt} · ${esc(short(m.nama, 34))}</b></td>` : ''}<td class="small" title="${esc(c.teks)}">${c.kode}</td>${cpl.map(x => { const on = (c.cpl || []).includes(x.id), allow = (m.cpl || []).includes(x.id); return `<td class="mxc ${on ? (allow ? 'on' : 'err') : (allow ? 'pot' : '')}">${on ? '●' : ''}</td>`; }).join('')}</tr>`).join('')).join('')}
      </tbody></table></div><p class="note">Titik hijau: CPMK mendukung CPL yang dibebankan pada MK. Kotak abu-abu: CPL dibebankan pada MK tetapi belum punya CPMK. Merah: CPMK menunjuk CPL di luar yang dibebankan.</p>`;
  } else {
    const m = M[tab];
    const colSum = m.cols.map(c => m.rows.filter(r => m.has(r, c)).length);
    body = `<div class="tbl-wrap" style="max-height:640px"><table class="tbl mx"><thead><tr><th>${tab === 'plcpl' || tab === 'cpliabee' ? 'CPL' : tab === 'cplbk' ? 'Bahan kajian' : 'Mata kuliah'}</th>${m.cols.map(c => `<th class="mxh" title="${esc(m.ct(c))}">${c.kode}</th>`).join('')}<th class="num">Σ</th></tr></thead><tbody>
      ${m.rows.map((r, ri) => { const n = m.cols.filter(c => m.has(r, c)).length; return `<tr><td title="${esc(m.rt(r))}" class="${n ? '' : 'mxwarn'}">${esc(m.rl(r))}</td>${m.cols.map((c, ci) => `<td class="mxc ${m.has(r, c) ? 'on' : ''} ${ed ? 'ed' : ''}" data-r="${ri}" data-c="${ci}">${m.has(r, c) ? '●' : ''}</td>`).join('')}<td class="num"><b>${n}</b></td></tr>`; }).join('')}
      <tr class="sum"><td>Jumlah</td>${colSum.map(v => `<td class="num" style="text-align:center;color:${v ? 'inherit' : '#b42335'}">${v}</td>`).join('')}<td></td></tr></tbody></table></div>`;
  }
  el.innerHTML = `
  <div class="card">${head('Matriks keterlacakan ' + ctx.prodi, prodiName() + (ed && tab !== 'cplcpmk' ? ' · klik sel untuk menambah atau menghapus hubungan' : ''), 'link', '#f472b6', `<span class="st ${t.skor >= 99 ? 'ok' : t.skor >= 70 ? 'near' : 'bad'}">Keterlacakan ${fmt(t.skor)}%</span>`)}
    <div class="filters"><div class="seg scroll">${TABS.map(([k, n]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div>
      ${warn.map(([a, n]) => `<span class="st bad">${n}: ${a.length}</span>`).join('') || '<span class="st ok">Tidak ada rantai yang putus</span>'}</div>
    ${body}
  </div>
  <div class="card" style="margin-top:18px">${head('Kekuatan dukungan CPL', 'Jumlah MK dan SKS yang mendukung tiap CPL', 'pulse', '#0ea5e9')}<div class="chart" id="c-cpl"></div></div>`;
  el.querySelectorAll('.seg button').forEach(b => b.onclick = () => { tab = b.dataset.t; rerender(); });
  if (ed && tab !== 'cplcpmk') {
    const m = M[tab];
    el.querySelectorAll('.mxc.ed').forEach(td => td.onclick = async () => {
      const r = m.rows[+td.dataset.r], c = m.cols[+td.dataset.c]; const [col, doc, key, id] = m.tog(r, c);
      if (key === 'iabee') doc.iabee = iabeeOf(doc); const arr = new Set(doc[key] || []); arr.has(id) ? arr.delete(id) : arr.add(id); doc[key] = Array.from(arr);
      await save(col, doc); td.classList.toggle('on'); td.textContent = td.classList.contains('on') ? '●' : '';
    });
  }
  chart(el.querySelector('#c-cpl'), { tooltip: { trigger: 'axis' }, legend: { top: 0 }, grid: { left: 8, right: 8, top: 34, bottom: 8, containLabel: true }, xAxis: { type: 'category', data: cpl.map(c => c.kode), ...AX }, yAxis: [{ type: 'value', name: 'MK', ...AX }, { type: 'value', name: 'SKS', ...AX, splitLine: { show: false } }],
    series: [{ name: 'Jumlah MK', type: 'bar', barWidth: 22, data: cpl.map(c => mk.filter(m => (m.cpl || []).includes(c.id)).length), itemStyle: { color: '#0ea5e9', borderRadius: [8, 8, 0, 0] } }, { name: 'SKS', type: 'line', yAxisIndex: 1, smooth: true, data: cpl.map(c => mk.filter(m => (m.cpl || []).includes(c.id)).reduce((a, m) => a + sksOf(m), 0)), lineStyle: { width: 3, color: '#f5a524' }, itemStyle: { color: '#f5a524' } }] });
}


/* ---------- Bobot CPL tingkat prodi, level I/R/M, dan porsi CPL dalam MK (panduan pembobotan) ---------- */
function kartuBobotCpl(el, mk, ed) {
  const pid = ctx.prodi, A = bobotAntarCpl(S, pid), kd = (id) => (S.cpl.find(c => c.id === id) || {}).kode || id, total = A.reduce((a, x) => a + x.bobot, 0);
  const dk = dukunganBkCpl(S, pid), adaBk = Object.values(dk).some(x => x.sks > 0);
  const au = auditPeta(S, pid), TG = { hijau: 'ok', kuning: 'near', merah: 'bad' }, batasR = (param(S, pid).auditCpl || {}).praktikRSmt || 3;
  const qT = new URLSearchParams((location.hash.split('?')[1]) || '').get('tinjau');
  if (!qT) tinjauHash = ''; else if (qT !== tinjauHash) { tinjauHash = qT; const it = au.items.find(x => x.id === qT); if (it) { saring = it.tuju.mk && it.tuju.mk.length ? { id: it.id, judul: it.judul, mk: it.tuju.mk } : null; fokus = it.tuju; pandu = it.id; panduJudul = it.judul; } }
  const itP = pandu ? au.items.find(x => x.id === pandu) : null, selesai = !!pandu && !itP;
  const sorotLevel = new Set(); au.items.filter(i => i.aturan === 4 || i.id === pandu).forEach(i => (i.tuju.level || []).forEach(k => sorotLevel.add(k)));
  const kartu = (i) => `<div class="aud-kartu aud-${i.tingkat}" data-aud="${esc(i.id)}"><div class="aud-h"><span class="st ${TG[i.tingkat]}">${i.tingkat === 'merah' ? 'MERAH' : 'KUNING'}</span><b>${esc(i.judul)}</b></div>
      <div class="small">${esc(i.apa)}</div><div class="small muted"><b>Mengapa penting:</b> ${esc(i.kenapa)}</div><div class="small"><b>Yang perlu dilakukan:</b> ${esc(i.tindak)}</div>${i.target ? `<div class="small aud-sasaran"><b>Sasaran:</b> ${esc(i.target)}</div>` : ''}
      <div class="aud-act"><button class="btn sm pri" data-tinjau="${esc(i.id)}">Tinjau: antar saya ke yang perlu diubah</button>${i.perbaikan === 'praktikR' && ed ? `<button class="btn sm" id="qf-praktik">Terapkan Level Praktikum R (Sem >= ${batasR})</button>` : ''}${i.tautan ? `<a class="btn sm" href="${esc(i.tautan.hash)}">${esc(i.tautan.teks)}</a>` : ''}</div></div>`;
  const Qb = param(S, pid).auditCpl || {}, batasBeda = Object.keys(PARAM_DEFAULT.auditCpl).filter(k => k in LABEL_BATAS && JSON.stringify(Qb[k]) !== JSON.stringify(PARAM_DEFAULT.auditCpl[k])).map(k => ({ k, sekarang: Qb[k], bawaan: PARAM_DEFAULT.auditCpl[k] }));
  const bilah = pandu ? (itP ? `<div class="aud-pandu aud-${itP.tingkat}" role="status"><div class="aud-ph"><span class="st ${TG[itP.tingkat]}">${itP.tingkat === 'merah' ? 'WAJIB' : 'ANJURAN'}</span> <b>${esc(itP.judul)}</b><button class="btn sm ghost" data-tutup-pandu>Tutup</button></div>${itP.target ? `<div class="small"><b>Sasaran:</b> ${esc(itP.target)}</div>` : ''}<details class="small"><summary>Lihat caranya</summary><div><b>Caranya:</b> ${esc(itP.tindak)}</div><div class="muted">Baris yang perlu diubah diberi garis warna dan keterangan di bawah. Bilah ini berubah hijau begitu syaratnya terpenuhi.</div></details></div>` : `<div class="aud-pandu aud-ok" role="status"><div class="aud-ph"><span class="st ok">SELESAI</span> <b>${esc(panduJudul)}</b> sudah teratasi.<button class="btn sm ghost" data-tutup-pandu>Tutup</button></div></div>`) : '';
  const panelAudit = `<div id="audit-cpl" class="aud-box"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>Audit pemetaan CPL</b><span class="st ${TG[au.status]}">${NAMA_TINGKAT[au.status]}</span>${au.ringkas.merah ? `<span class="st bad">${au.ringkas.merah} harus diperbaiki</span>` : ''}${au.ringkas.kuning ? `<span class="st near">${au.ringkas.kuning} perlu ditinjau</span>` : ''}</div>
    <div class="small muted" style="margin:6px 0 10px"><span class="st bad">MERAH</span> aturan wajib: harus diperbaiki, penetapan kurikulum tertahan selama masih ada. <span class="st near">KUNING</span> anjuran yang perlu dicermati (misalnya kecukupan SKS dan jam bahan kajian). <span class="st ok">HIJAU</span> sudah sesuai. Tekan <b>Tinjau</b> untuk diantar ke baris yang perlu diubah, lengkap dengan angka sasarannya.</div>
    ${au.items.length ? `<div class="aud-list">${au.items.map(kartu).join('')}</div>` : '<div class="small muted">Tidak ada temuan. Pemetaan CPL sesuai batas prodi.</div>'}
    ${batasBeda.length ? `<div class="ribbon info" style="margin-top:10px">${icon('info')} <span><b>Batas audit prodi ini berbeda dari bawaan</b> (hanya Admin atau Wadir I yang dapat mengubahnya, tercatat di log): ${batasBeda.map(b => `${esc(LABEL_BATAS[b.k] || b.k)} ${esc(String(b.sekarang))} (bawaan ${esc(String(b.bawaan))})`).join('; ')}.</span></div>` : ''}
    <div class="small muted" style="margin-top:8px">Batas angka ditetapkan kebijakan prodi. Bila batas itu memang tidak cocok untuk prodi ini, Admin atau Wadir I dapat menyesuaikannya di Data Induk, bagian Parameter per prodi. Merah tidak dapat dilewati dengan penandaan apa pun.</div></div>`;
  const barisSemua = mk.slice().sort((a, b) => a.smt - b.smt || a.nama.localeCompare(b.nama)).filter(m => (m.cpl || []).length);
  if (saring && !au.items.some(x => x.id === saring.id)) saring = null;
  const baris = saring ? barisSemua.filter(m => saring.mk.includes(m.id)) : barisSemua;
  const chip = (m, id, por) => `<span class="tag ${sorotLevel.has(m.id + '|' + id) ? 'aud-chip' : ''}" data-chip="${esc(m.id)}|${esc(id)}" style="--c:#6366f1;gap:4px;white-space:nowrap">${esc(kd(id))} ${ed ? `<select class="inp" style="width:auto;padding:0 2px;font-size:12px" data-irm="${esc(m.id)}|${esc(id)}">${Object.keys(IRM).map(k => `<option value="${k}" ${irmOf(m, id) === k ? 'selected' : ''}>${k}</option>`).join('')}</select>` : `<b>${irmOf(m, id)}</b>`} · ${fmt(por[id], 1)}%</span>`;
  const html = `<div class="card" style="margin-top:18px" id="kt-bobot">${head('Bobot CPL dan level I/R/M', 'Dasar: K = SKS × indeks level (I = 1, R = 2, M = 3). Bobot CPL = total K CPL itu ÷ total K semua CPL. Porsi CPL dalam MK = K CPL itu ÷ K semua CPL pada MK tersebut.', 'target', '#0ea5e9')}
    ${bilah}
    <div class="ribbon info">${icon('info')} <span>Level bawaan mengikuti semester (1–2 = I, 3–5 = R, 6–8 = M) dan dapat diubah di bawah. Bobot CPL dapat dikunci prodi untuk CPL penciri; sisanya dibagi menurut K dan dibulatkan Hamilton agar total tepat 100%.</span></div>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>CPL</th><th class="num">MK</th><th class="num">Total K</th><th class="num">Bobot CPL (%)</th><th class="num" title="Porsi SKS bahan kajian yang membentuk CPL ini terhadap seluruh bahan kajian">Dukungan bahan kajian (%)</th>${ed ? '<th>Kunci bobot (ketik %; kosong = otomatis)</th>' : ''}</tr></thead><tbody>
      ${A.map(x => { const sc = itP && itP.sasaranCpl && itP.sasaranCpl[x.c.id], tg = itP && ((itP.tuju.cpl || []).includes(x.c.id) || sc); return `<tr data-cpl="${esc(x.c.id)}" class="${tg ? 'aud-baris aud-b-' + itP.tingkat : ''}"><td><b>${esc(x.c.kode)}</b><div class="small muted" style="white-space:normal">${esc(short(x.c.teks, 90))}</div>${sc ? `<div class="aud-target aud-t-${itP.tingkat}">${esc(sc)}</div>` : ''}</td><td class="num">${x.mk}</td><td class="num">${x.T}</td><td class="num"><b>${fmt(x.bobot, 2)}</b>${x.manual ? ' <span class="tag" style="--c:#f5a524">dikunci</span>' : ''}</td><td class="num">${adaBk ? fmt((dk[x.c.id] || {}).porsi || 0, 1) : '–'}</td>${ed ? `<td><input class="inp pnum" type="number" min="0" max="100" step="0.01" placeholder="ketik %" style="width:104px" value="${+x.c.bobotProdi > 0 ? x.c.bobotProdi : ''}" data-bc="${esc(x.c.id)}" aria-label="Kunci bobot ${esc(x.c.kode)} dalam persen"> <span class="small muted">%</span><div class="small muted" style="white-space:normal;margin-top:2px">${x.manual ? 'Dikunci. Kosongkan untuk otomatis.' : 'Otomatis. Ketik angka untuk mengunci.'}</div></td>` : ''}</tr>`; }).join('')}
      <tr><td><b>Jumlah</b></td><td></td><td class="num">${A.reduce((a, x) => a + x.T, 0)}</td><td class="num"><b>${fmt(total, 2)}</b></td><td></td>${ed ? '<td></td>' : ''}</tr>
    </tbody></table></div>
    ${panelAudit}
    ${saring ? `<div class="aud-saring"><span>Menampilkan ${baris.length} MK yang terkait temuan: <b>${esc(saring.judul)}</b></span><button class="btn sm ghost" data-semua>Tampilkan semua MK</button></div>` : ''}
    <div class="small muted" style="margin:14px 0 6px"><b>Level dan porsi CPL pada tiap mata kuliah.</b> Mode Top-Down: porsi dikunci prodi; dasarnya jam Bahan Kajian bila lengkap, selain itu level di atas. Mode Bottom-Up: porsi dihitung dari bobot CPMK pada RPS.</div>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Mata kuliah</th><th class="num">SKS</th><th>CPL · level · porsi</th><th>Mode</th></tr></thead><tbody>
      ${baris.map(m => { const dariRps = modeCplOf(S, m) === 'bottom' ? bobotRps(S, m).cpl : null, por = dariRps && (m.cpl || []).every(id => dariRps[id] != null) ? dariRps : porsiCplMk(S, m); const sm = itP && itP.sasaranMk && itP.sasaranMk[m.id]; return `<tr data-mk="${esc(m.id)}" class="${sm ? 'aud-baris aud-b-' + itP.tingkat : ''}"><td class="small"><b>S${m.smt}</b> ${esc(short(m.nama, 38))}${modeCplOf(S, m) === 'top' && dasarPorsi(S, m) === 'bk' ? ' <span class="tag" style="--c:#8b5cf6" title="Porsi CPL pada MK ini dihitung dari jam terkoreksi Bahan Kajian pembentuk tiap CPL">porsi dari jam BK</span>' : ''}${(sm || []).map(c => `<div class="aud-calon aud-t-${itP.tingkat}">${esc(c.teks)}${ed && c.aksi ? ` <button class="btn sm" data-set-irm="${esc(m.id)}|${esc(c.aksi.cpl)}|${c.aksi.level}">Jadikan ${c.aksi.level}</button>` : ''}</div>`).join('')}${(au.perMk[m.id] || []).filter(x => !itP || x.itemId !== itP.id).map(x => `<div class="aud-mk"><span class="st ${x.tingkat === 'merah' ? 'bad' : 'near'}">${x.tingkat === 'merah' ? 'Wajib' : 'Perhatian'}</span> ${esc(x.ringkas)}</div>`).join('')}</td><td class="num">${m.T + m.P}</td><td><div style="display:flex;flex-wrap:wrap;gap:6px">${(m.cpl || []).map(id => chip(m, id, por)).join('')}</div></td><td>${ed ? `<select class="inp" data-mode="${esc(m.id)}"><option value="top" ${modeCplOf(S, m) === 'top' ? 'selected' : ''}>Top-Down</option><option value="bottom" ${modeCplOf(S, m) === 'bottom' ? 'selected' : ''}>Bottom-Up</option></select>` : (modeCplOf(S, m) === 'top' ? 'Top-Down' : 'Bottom-Up')}${modeCplOf(S, m) === 'bottom' ? `<div class="small muted" style="white-space:normal">${dariRps && por === dariRps ? 'Porsi CPL dihitung dari bobot CPMK di RPS.' : 'RPS belum lengkap; porsi sementara dari level I/R/M.'}</div>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="4" class="muted">Belum ada MK yang dibebani CPL.</td></tr>'}
    </tbody></table></div></div>`;
  const anchor = el.querySelector('#c-tp'); const tuju = anchor ? anchor.closest('.card') : null;
  if (tuju) tuju.insertAdjacentHTML('beforebegin', html); else el.insertAdjacentHTML('beforeend', html);
  el.querySelectorAll('[data-tinjau]').forEach(b => b.onclick = () => { const it = au.items.find(x => x.id === b.dataset.tinjau); if (!it) return; saring = it.tuju.mk && it.tuju.mk.length ? { id: it.id, judul: it.judul, mk: it.tuju.mk } : null; fokus = it.tuju; pandu = it.id; panduJudul = it.judul; rerender(); });
  { const pb = el.querySelector('.aud-pandu'), tp = document.querySelector('.top'); if (pb && tp && /sticky|fixed/.test(getComputedStyle(tp).position)) pb.style.top = Math.round(tp.getBoundingClientRect().height + 6) + 'px'; }
  el.querySelectorAll('[data-tutup-pandu]').forEach(b => b.onclick = () => { pandu = null; saring = null; rerender(); });
  el.querySelectorAll('[data-semua]').forEach(b => b.onclick = () => { saring = null; rerender(); });
  if (fokus) {
    const f = fokus; fokus = null;
    setTimeout(() => {
      const els = []; (f.cpl || []).forEach(id => { const r = el.querySelector(`#kt-bobot tr[data-cpl="${id}"]`); if (r) els.push(r); });
      (f.mk || []).forEach(id => { const r = el.querySelector(`#kt-bobot tr[data-mk="${id}"]`); if (r) els.push(r); });
      (f.level || []).forEach(k => { const c = el.querySelector(`[data-chip="${k}"]`); if (c) els.push(c); });
      if (!els.length) return; els.forEach(x => x.classList.add('sorot-baris'));
      const awal = (f.cpl || []).length ? els[0] : (el.querySelector('.aud-saring') || els[0]); awal.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => els.forEach(x => x.classList.remove('sorot-baris')), 4500);
    }, 120);
  }
  if (!ed) return;
  el.querySelectorAll('[data-set-irm]').forEach(b => b.onclick = async () => { const [mid, cid, lv] = b.dataset.setIrm.split('|'), m = S.mk.find(q => q.id === mid); if (!m) return; await save('mk', { ...m, irm: { ...(m.irm || {}), [cid]: lv } }, `Level ${lv} untuk ${kd(cid)} pada ${m.nama}`); rerender(); });
  el.querySelectorAll('[data-irm]').forEach(x => x.onchange = async () => { const [mid, cid] = x.dataset.irm.split('|'), m = S.mk.find(q => q.id === mid); if (!m) return; await save('mk', { ...m, irm: { ...(m.irm || {}), [cid]: x.value } }, `Level ${x.value} untuk ${kd(cid)} pada ${m.nama}`); rerender(); });
  el.querySelectorAll('[data-mode]').forEach(x => x.onchange = async () => { const m = S.mk.find(q => q.id === x.dataset.mode); if (!m) return; await save('mk', { ...m, modeCpl: x.value }, `Mode porsi CPL ${x.value} pada ${m.nama}`); rerender(); });
  el.querySelectorAll('[data-bc]').forEach(x => x.onchange = async () => {
    const c = S.cpl.find(q => q.id === x.dataset.bc); if (!c) return; const v = x.value === '' ? 0 : +x.value;
    if (v < 0 || v > 100) { toast('Bobot harus 0 sampai 100.'); return; }
    const lain = A.filter(q => q.manual && q.c.id !== c.id).reduce((a, q) => a + q.bobot, 0); if (v + lain > 100) { toast('Jumlah bobot yang dikunci melebihi 100%.'); rerender(); return; }
    const sisaBebas = A.filter(q => !q.manual && q.c.id !== c.id).length;
    if (v > 0 && sisaBebas > 0 && v + lain >= 100 - 1e-9) { toast(`Tidak disimpan: total bobot terkunci menjadi ${fmt(v + lain, 2)}% sehingga ${sisaBebas} CPL lain mendapat 0%. Turunkan hingga di bawah 100% atau kunci semua CPL.`); rerender(); return; }
    const doc = { ...c }; if (v > 0) doc.bobotProdi = v; else delete doc.bobotProdi;
    await save('cpl', doc, `Bobot CPL ${c.kode}: ${v > 0 ? v + '%' : 'otomatis'}`); rerender();
  });
  const qf = el.querySelector('#qf-praktik');
  if (qf) qf.onclick = async () => {
    const sim = simulasiPraktikR(S, pid); if (!sim.docs.length) { toast('Tidak ada pemetaan praktikum yang perlu dinaikkan.'); return; }
    const sb = {}; sim.sebelum.forEach(x => { sb[x.c.id] = x.bobot; });
    const html = `<p class="small">${sim.docs.length} MK praktikum (${sim.pasangan} pemetaan CPL) dinaikkan dari level I ke R. Bobot CPL dihitung ulang; yang dikunci tidak berubah. Titik pulih prodi diambil otomatis sebelum perubahan, dan level dapat diubah kembali satu per satu.</p>
      <div class="tbl-wrap" style="max-height:320px"><table class="tbl"><thead><tr><th>CPL</th><th class="num">Sebelum (%)</th><th class="num">Sesudah (%)</th><th class="num">Selisih</th></tr></thead><tbody>${sim.sesudah.map(x => { const d = x.bobot - (sb[x.c.id] || 0); return `<tr><td><b>${esc(x.c.kode)}</b></td><td class="num">${fmt(sb[x.c.id] || 0, 2)}</td><td class="num">${fmt(x.bobot, 2)}</td><td class="num" style="color:${Math.abs(d) < 0.005 ? 'inherit' : d > 0 ? '#047857' : '#b42335'}">${d > 0 ? '+' : ''}${fmt(d, 2)}</td></tr>`; }).join('')}</tbody></table></div>`;
    if (!(await pratinjau('Pratinjau: naikkan level praktikum ke R', html, 'Terapkan perubahan'))) return;
    await saveMany('mk', sim.docs, `Naikkan level praktikum ke R (${sim.docs.length} MK)`); rerender();
  };
}
