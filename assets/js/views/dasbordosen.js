/* KUREKAM · Dasbor Saya untuk dosen: penugasan kelas A, B, C, progres RPS Reguler dan Internasional, dan yang perlu dilengkapi.
   Hanya membaca data yang sudah ada, tidak mengubah data. */
import { S, ctx, esc, icon } from '../app.js';
import { taAktif, param, bebanTugas, fmt, sksWarna } from '../rules.js';
import { barisMk, STAT } from '../pantaurps.js';
import { kinerjaDosen } from '../kinerja.js';
import { pilihMk } from './ajar.js';
import { head, pctColor, bar } from './ui.js';

const WARNA_KELAS = { A: '#0ea5e9', B: '#14b8a6', C: '#8b5cf6' };
const cincin = (p, c, ukuran = 84) => `<div style="width:${ukuran}px;height:${ukuran}px;border-radius:50%;background:conic-gradient(${c} ${p * 3.6}deg,#e2e8f0 0);display:grid;place-items:center;flex:none"><div style="width:${ukuran - 22}px;height:${ukuran - 22}px;border-radius:50%;background:var(--card,#fff);display:grid;place-items:center;font-weight:700;font-size:${ukuran > 70 ? 18 : 13}px">${p}%</div></div>`;

export function dasborDosenView(el) {
  if (!ctx.dosen) { el.innerHTML = '<div class="card empty">Akun Anda belum ditautkan ke data dosen. Hubungi admin.</div>'; return; }
  const d = S.dosen.find(x => x.id === ctx.dosen) || { nama: '' }, ta = taAktif(S), P = param(S);
  const tugas = S.tugas.filter(t => t.dosen === ctx.dosen && (!t.ta || t.ta === ta));
  const reg = barisMk(S, 'semua', 'reg').filter(r => r.dosenIds.includes(ctx.dosen)), inter = barisMk(S, 'semua', 'intAll').filter(r => r.dosenIds.includes(ctx.dosen));
  const mkIds = Array.from(new Set(tugas.map(t => t.mk)));
  let sks = 0, jp = 0; tugas.forEach(t => { const b = bebanTugas(S, t, P); if (b) { sks += b.nominal; jp += b.riil; } });
  const unit = [...reg.map(r => ({ r, j: 'reg' })), ...inter.map(r => ({ r, j: 'int' }))];
  const rata = unit.length ? Math.round(unit.reduce((a, u) => a + u.r.lengkap, 0) / unit.length) : 0;
  const kurang = unit.filter(u => u.r.kurang.length || u.r.st === 'belum').sort((a, b) => a.r.lengkap - b.r.lengkap);
  const kn = kinerjaDosen(S, ctx.dosen, null), w = sksWarna(sks);
  const kelasChip = (t) => Array.isArray(t.kelasPilih) && t.kelasPilih.length ? t.kelasPilih.map(k => `<span class="tag" style="--c:${WARNA_KELAS[k]}">Kelas ${k}${k === 'C' ? ' · Internasional' : ''}</span>`).join(' ') : `<span class="tag" style="--c:#94a3b8">${t.kelas} kelas, huruf kelas belum dipilih prodi</span>`;
  const barJalur = (u, nama, warnaNama) => {
    if (!u) return '';
    const tg = u.st === 'tanpa';
    return `<div style="margin:8px 0"><div class="small" style="display:flex;justify-content:space-between"><b style="color:${warnaNama}">${nama}</b><span>${tg || u.tanpaAngka ? '-' : u.lengkap + '%'} · ${tg ? 'belum ada pengampu' : u.tanpaAngka ? 'isi belum berbahasa Inggris' : (STAT[u.st] || [u.st])[0]}</span></div>${bar(tg || u.tanpaAngka ? 0 : u.lengkap, pctColor(u.lengkap), '100%')}${u.kurang.length ? `<div class="small muted" style="margin-top:2px">Kurang: ${esc(u.kurang.join('; '))}</div>` : ''}</div>`;
  };
  const kartuMk = mkIds.map(id => {
    const m = S.mk.find(x => x.id === id); if (!m) return '';
    const ts = tugas.filter(t => t.mk === id), ur = reg.find(r => r.m.id === id), ui = inter.find(r => r.m.id === id);
    const koord = ts.some(t => t.koordinator), s = ts.reduce((a, t) => { const b = bebanTugas(S, t, P); return a + (b ? b.nominal : 0); }, 0);
    return `<div class="card" style="padding:14px"><div style="display:flex;justify-content:space-between;gap:8px"><div><b>${esc(m.nama)}</b><div class="small muted">${esc(m.kode || '')} · ${esc(m.prodi)} · smt ${m.smt} · ${m.T}T + ${m.P}P</div></div><span class="tag" style="--c:${koord ? '#f59e0b' : '#0ea5e9'}">${koord ? '★ Koordinator' : 'Anggota'}</span></div>
      <div style="margin:8px 0;display:flex;flex-wrap:wrap;gap:4px">${ts.map(kelasChip).join(' ')}</div><div class="small">Bagian saya: <b>${fmt(s, 1)} SKS</b></div>
      ${barJalur(ur, 'RPS Reguler', '#0ea5e9')}${barJalur(ui && ui.dosenIds.length ? ui : null, 'RPS Internasional', '#8b5cf6')}
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${ur ? `<button class="btn sm" data-buka="${id}" data-j="reg">Buka RPS Reguler</button>` : ''}${ui && ui.dosenIds.length ? `<button class="btn sm" data-buka="${id}" data-j="int">Buka RPS Internasional</button>` : ''}</div></div>`;
  }).join('');
  const prioritas = kurang.slice(0, 6).map(u => `<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--line,#e5e7eb)"><span class="tag" style="--c:${u.j === 'int' ? '#8b5cf6' : '#0ea5e9'}">${u.j === 'int' ? 'Internasional' : 'Reguler'}</span><div style="flex:1"><b class="small">${esc(u.r.m.nama)}</b><div class="small muted">${esc(u.r.kurang.join('; ') || 'RPS belum dibuat')}</div></div><b>${u.r.tanpaAngka ? '-' : u.r.lengkap + '%'}</b><button class="btn sm" data-buka="${u.r.m.id}" data-j="${u.j}">Buka</button></div>`).join('');
  el.innerHTML = `<div class="card">${head('Dasbor saya', `${esc(d.nama)} · TA ${esc(ta)}`, 'user', '#10b981')}
    <div style="display:flex;flex-wrap:wrap;gap:18px;align-items:center;margin-top:10px">${cincin(rata, pctColor(rata))}<div><div class="small muted">Kelengkapan RPS saya</div><b style="font-size:20px">${unit.length ? rata + '%' : '-'}</b><div class="small muted">${reg.length} RPS Reguler · ${inter.filter(r => r.dosenIds.length).length} RPS Internasional</div></div>
      <div style="width:1px;height:56px;background:var(--line,#e5e7eb)"></div><div><div class="small muted">Mata kuliah saya</div><b style="font-size:20px">${mkIds.length}</b></div>
      <div><div class="small muted">Beban saya</div><b style="font-size:20px;color:${w.c}">${fmt(sks, 1)} SKS</b><div class="small muted">${fmt(jp, 1)} JP per minggu · ${esc(w.t)}</div></div>
      <div><div class="small muted">Skor kinerja</div><b style="font-size:20px">${kn.skor == null ? '-' : kn.skor}</b><div class="small muted">${esc(kn.status || '')}</div></div></div></div>
    <div class="card" style="margin-top:12px">${head('Yang perlu saya lengkapi', kurang.length ? 'Urut dari yang paling kurang' : 'Semua RPS saya sudah lengkap', 'check', '#f59e0b')}${prioritas || '<p class="empty">Tidak ada kekurangan. Terima kasih.</p>'}</div>
    <div class="card" style="margin-top:12px">${head('Penugasan dan progres per mata kuliah', 'Kelas A dan B reguler, kelas C internasional', 'book', '#14b8a6')}${mkIds.length ? `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:12px;margin-top:8px">${kartuMk}</div>` : '<p class="empty">Belum ada penugasan untuk Anda pada tahun ajaran ini. Penugasan ditetapkan oleh Kaprodi.</p>'}</div>`;
  el.querySelectorAll('[data-buka]').forEach(b => b.onclick = () => { const m = S.mk.find(x => x.id === b.dataset.buka); if (m) ctx.prodi = m.prodi; pilihMk(b.dataset.buka, b.dataset.j); location.hash = '#rps'; });
  void icon;
}
