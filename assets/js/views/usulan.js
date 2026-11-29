/* KUREKAM · Prodi usulan baru: papan kemajuan tahap penyusunan kurikulum tiap prodi usulan. */
import { S, ctx, saveCtx, esc, icon } from '../app.js';
import { head, prodiTag } from './ui.js';
import { param, struktur, fmt } from '../rules.js';
import { periksaTahap, kunciTahap } from '../gerbang.js';

export default function usulanView(el) {
  const daftar = S.prodi.filter(p => p.usulan);
  if (!daftar.length) { el.innerHTML = `<div class="card">${head('Prodi usulan baru', 'Kurikulum prodi yang sedang diusulkan dirancang di sini, terpisah dari lima prodi berjalan', 'flag', '#8b5cf6')}<div class="empty small">Belum ada prodi usulan. Admin dapat menambahkannya di Data Induk, tab Prodi dan kelas.</div></div>`; return; }
  el.innerHTML = `<div class="ribbon info">${icon('info')} Prodi usulan memakai alur yang sama dengan prodi berjalan (landasan, SKS dan MK, CPMK, Sub-CPMK, PI, lalu Tetapkan) dan parameter sesuai jenjangnya. Tidak ikut perbandingan lima prodi berjalan.</div>
  ${daftar.map(p => {
    const P = param(S, p.id), R = struktur(S, p.id), hs = periksaTahap(S, p.id), n = P.jumlahSemester || 8;
    const ubin = hs.map(t => { const kn = t.no < 6 ? kunciTahap(S, p.id, t.no) : null;
      const c = t.no === 6 ? (t.terbuka ? '#10b981' : '#94a3b8') : t.merah ? '#b42335' : kn ? '#94a3b8' : '#10b981';
      const ket = t.no === 6 ? (t.terbuka ? 'Siap ditetapkan' : 'Menunggu tahap 1 sampai 5') : t.merah ? `${t.merah} butir merah` : kn ? 'Terkunci' : `Sesuai${t.kuning ? `, ${t.kuning} peringatan` : ''}`;
      return `<div style="border-left:4px solid ${c};padding:6px 10px;background:var(--bg2,#f6f7f9);border-radius:8px"><small>Tahap ${t.no}</small><div><b>${esc(t.nama)}</b></div><div class="small" style="color:${c}">${esc(ket)}</div></div>`; }).join('');
    return `<div class="card" style="margin-top:14px">${head(`${esc(p.nama)}`, `${p.jenjang === 'D3' ? 'D3 Diploma Tiga' : 'D4 Sarjana Terapan'} · ${n} semester · SKS ${fmt(R.total)} dari ${P.totalSksMin}-${P.totalSksMax} · ${fmt(R.n)} MK`, 'flag', p.c || '#8b5cf6', `${prodiTag(p.id)} <button class="btn sm pri" data-buka="${p.id}">Buka prodi</button>`)}
      <div class="grid g3 mini" style="gap:8px;margin-top:8px">${ubin}</div></div>`; }).join('')}`;
  el.querySelectorAll('[data-buka]').forEach(b => b.onclick = () => { ctx.prodi = b.dataset.buka; saveCtx(); location.hash = '#asisten'; });
}
