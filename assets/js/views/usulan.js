/* KUREKAM · Prodi usulan baru: papan kemajuan tahap penyusunan kurikulum tiap prodi usulan. */
import { S, ctx, can, saveCtx, saveMany, saveSettings, addLog, uid, toast, rerender, esc, icon } from '../app.js';
import { NAMA_TAHAP, pegangTahap } from '../bentrok.js';
import { head, prodiTag, tanya } from './ui.js';
import { param, struktur, fmt } from '../rules.js';
import { periksaTahap, kunciTahap, tanpaGerbang } from '../gerbang.js';

const BOLEH_ATUR = ['wadir', 'spm', 'admin', 'developer'];
/** Anggota tim prodi usulan: akun penyusun atau prodi yang ditugaskan pada prodi itu. */
const anggota = (pid) => (S.pengguna || []).filter(u => u.email && ((u.prodiUsulan || []).includes(pid) || u.prodi === pid) && (u.peran || []).some(r => ['penyusun', 'prodi'].includes(r)));
function barisPic(pid) {
  const ed = BOLEH_ATUR.includes(ctx.role), tim = anggota(pid);
  return `<div style="margin-top:10px"><b class="small">Pembagian PIC per tahap</b>
    <div class="small muted" style="margin:2px 0 6px">Satu orang memegang satu tahap dalam satu waktu. Mengubah tahap yang dipegang rekan meminta konfirmasi dulu.${tim.length ? '' : ' Belum ada akun penyusun pada prodi ini (tambahkan di Data Induk > Pengguna).'}</div>
    <div class="grid g3 mini" style="gap:8px">${[1, 2, 3, 4, 5].map(t => { const h = pegangTahap(pid, t);
      return `<div><label class="small">Tahap ${t}: ${esc(NAMA_TAHAP[t])}</label>${ed ? `<select class="inp" data-pic="${pid}:${t}"><option value="">(belum dibagi)</option>${tim.map(u => `<option value="${esc(u.email.toLowerCase())}" ${h && h.email === u.email.toLowerCase() ? 'selected' : ''}>${esc(u.nama || u.email)}</option>`).join('')}</select>` : `<div><b>${h ? esc(h.nama || h.email) : '(belum dibagi)'}</b></div>`}</div>`; }).join('')}</div></div>`;
}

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
    return `<div class="card" style="margin-top:14px">${head(`${esc(p.nama)}`, `${p.jenjang === 'D3' ? 'D3 Diploma Tiga' : 'D4 Sarjana Terapan'} · ${n} semester · SKS ${fmt(R.total)} dari ${P.totalSksMin}-${P.totalSksMax} · ${fmt(R.n)} MK`, 'flag', p.c || '#8b5cf6', `${prodiTag(p.id)} ${can('parameter') ? `<button class="btn sm" data-salin="${p.id}">Salin MK bersama</button>` : ''} <button class="btn sm pri" data-buka="${p.id}">Buka prodi</button>`)}
      <div class="grid g3 mini" style="gap:8px;margin-top:8px">${ubin}</div>${barisPic(p.id)}</div>`; }).join('')}`;
  el.querySelectorAll('[data-pic]').forEach(sl => sl.onchange = async () => {
    const [pid, t] = sl.dataset.pic.split(':'), u = anggota(pid).find(x => x.email.toLowerCase() === sl.value);
    S.settings.pembagian = S.settings.pembagian || {}; S.settings.pembagian[pid] = S.settings.pembagian[pid] || {};
    if (u) S.settings.pembagian[pid][t] = { email: u.email.toLowerCase(), nama: u.nama || u.email }; else delete S.settings.pembagian[pid][t];
    await saveSettings(); await addLog(`PIC tahap ${t} prodi ${pid}: ${u ? (u.nama || u.email) : 'belum dibagi'}`); toast('Pembagian PIC disimpan.'); rerender();
  });
  el.querySelectorAll('[data-buka]').forEach(b => b.onclick = () => { ctx.prodi = b.dataset.buka; saveCtx(); location.hash = '#asisten'; });
  el.querySelectorAll('[data-salin]').forEach(b => b.onclick = async () => {
    const pid = b.dataset.salin, P = param(S, pid), n = P.jumlahSemester || 8, ada = new Set(S.mk.filter(m => m.prodi === pid).map(m => m.kode));
    const sumber = {}; S.mk.filter(m => !S.prodi.find(x => x.id === m.prodi && x.usulan) && /^AK/.test(m.kode || '') && !/magang|tugas akhir|capstone|praktik kerja lapangan/i.test(m.nama + ' ' + (m.kel || ''))).forEach(m => { if (!sumber[m.kode]) sumber[m.kode] = m; });
    const baru = Object.values(sumber).filter(m => !ada.has(m.kode) && m.smt <= n);
    if (!baru.length) { toast('Tidak ada MK bersama baru untuk disalin.'); return; }
    if (!(await tanya(`Salin ${baru.length} MK bersama (kode AK: agama, Pancasila, kewarganegaraan, bahasa, K3, sains dasar, dan lainnya) ke prodi ${pid}? CPL dan bahan kajian tidak ikut disalin; prodi menghubungkannya sendiri. MK magang, tugas akhir, dan capstone tidak disalin.`, 'Salin'))) return;
    await tanpaGerbang(() => saveMany('mk', baru.map(m => { const { id, prodi, cpl, bk, prasyarat, kunci, ...sisa } = m; return { ...sisa, id: uid(pid + '-MK'), prodi: pid, cpl: [], bk: [], prasyarat: [], kunci: false }; }), `Salin ${baru.length} MK bersama ke prodi usulan ${pid}`));
    rerender();
  });
}
