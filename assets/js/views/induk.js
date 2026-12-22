/* KUREKAM · Data induk dan pengaturan: prodi dan kelas, dosen, parameter, impor/ekspor, basis data, log */
import { muatUlangAkun, S, ctx, can, save, saveMany, remove, rerender, esc, icon, toast, uid, saveSettings, addLog, userName, resetData, replaceData, closeDrawer } from '../app.js';
import { labelKel, labelGrup } from '../kode.js';
import { titikOtomatis, buatTitikProdi } from '../pulih.js';
import { DB, getFirebaseConfig, saveFirebaseConfig, buatTautanFirebase } from '../db.js';
import { PARAM_DEFAULT, KELOMPOK, KAT_IABEE, GRUP, APP, PERAN, MENU_PERAN } from '../config.js';
import { param, fmt, KMAP, kelasOf, taAktif, daftarTa, kelasTa, RANAH_CPL, HURUF_IABEE, JABATAN_PRODI } from '../rules.js';
import { daftarTarget, unduhRevisi } from './kesesuaian.js';
import { head, formDrawer, prodiTag, ro, tanya, tanyaSandi, unduh, loadXLSX } from './ui.js';
import { DATA_HEAD, JP_DEFAULT } from './bebanprodi.js';
import { imporObe } from '../obeimpor.js';
import { unduhTemplat2023 } from '../templat2023.js';
import { templatPengguna, imporPengguna } from '../penggunaexcel.js';
import { cocokkanDosen, bangunTemplatePenugasan } from '../tugasexcel.js';
import { bokStandarProdi, prodiAktif } from '../rules.js';
import { pertahankanIsianDosen } from '../sinkronusulan.js';

let tab = 'prodi', fH = '', hasil = '';
const TABS = [['prodi', 'Prodi & kelas'], ['dosen', 'Dosen'], ['param', 'Parameter'], ['impor', 'Impor & ekspor'], ['db', 'Basis data'], ['akun', 'Pengguna & peran'], ['log', 'Log aktivitas']];
const GK = ['MKU', 'MBS', 'MBE', 'MKK'];
const norm = (s) => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
const pad = (n) => String(n).padStart(2, '0');

export const bukaParameter = () => { tab = 'param'; };
export default function indukView(el) {
  const edI = can('induk') || ['admin', 'developer'].includes(ctx.role), adm = ['admin', 'developer'].includes(ctx.role), admP = can('parameter');
  const tabs = adm || ctx.role === 'akademik' ? TABS : TABS.filter(([k]) => k === 'param');
  if (!tabs.some(([k]) => k === tab)) tab = tabs[0][0];
  el.innerHTML = `<div class="filters"><div class="seg scroll">${tabs.map(([k, t]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${t}</button>`).join('')}</div><div class="sp"></div>${edI ? '' : ro()}</div><div id="ib"></div>`;
  el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; hasil = ''; rerender(); });
  const b = el.querySelector('#ib');
  ({ prodi: tProdi, dosen: tDosen, param: tParam, impor: tImpor, db: tDb, akun: tAkun, log: tLog })[tab](b, edI, tab === 'param' ? admP : adm);
}

/* ---------- pengguna dan peran ---------- */
function tAkun(el, ed, adm) {
  const rows = S.pengguna.slice().sort((a, b) => (a.email || '').localeCompare(b.email || ''));
  const nmP = (k) => (PERAN[k] || {}).nama || k, adaAdmin = (arr) => !arr.length || ctx.role === 'developer' || arr.some(u => (u.peran || []).some(k => k === 'admin' || k === 'developer'));
  const tgl = (t) => t ? new Date(t).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '';
  const NAMA_MENU = { panduan: 'Panduan 10 Indikator', lulusan: 'Capstone, Lulusan & Tracer', capaian: 'Capaian CPL & Tindak Lanjut', beranda: 'Beranda', pimpinan: 'Dasbor Pimpinan', mutu: 'Dasbor Mutu', akademik: 'Dasbor Akademik', asisten: 'Asisten Kurikulum', visi: 'Visi & PL', cpl: 'CPL', bk: 'BoK & BK', mk: 'Mata Kuliah', peta: 'Peta', matriks: 'Matriks', cpmk: 'CPMK', rps: 'RPS & SAP', beban: 'Beban Dosen', bebanprodi: 'Beban Prodi', periksa: 'Pemeriksa', bloom: 'Bloom', revisi: 'Revisi', laporan: 'Laporan', induk: 'Data Induk' };
  el.innerHTML = `<div class="card">${head('Pengguna dan peran', 'Email akun masuk (sama dengan akun SIMANTAP) dipasangkan dengan peran di KUREKAM', 'user', '#8b5cf6', adm ? `${DB.mode === 'firebase' ? `<button class="btn sm" id="u-resetall" title="Hanya akun yang belum pernah mengganti kata sandi awal">${icon('upload')} Kirim atur ulang ke yang belum login</button> ` : ''}<button class="btn sm" id="u-xl">${icon('download')} Unduh Excel</button> <button class="btn sm" id="u-up">${icon('upload')} Unggah Excel</button> <button class="btn pri sm" id="u-add">${icon('plus')} Tambah pengguna</button><input type="file" id="u-file" accept=".xlsx,.xls" hidden>` : ro())}
    <div class="ribbon info" style="margin:10px 0">${icon('info')} ${S.pengguna.length ? 'Daftar ini aktif. Akun yang terdaftar hanya melihat menu sesuai perannya, dan akun yang belum terdaftar hanya bisa melihat sebagai dosen tanpa mata kuliah.' : 'Daftar masih kosong, sehingga setiap akun yang masuk masih bisa berganti peran lewat pilihan di kanan atas (masa penyiapan). Begitu pengguna pertama didaftarkan, pembatasan langsung berlaku. Daftarkan akun admin lebih dulu.'}${DB.mode === 'firebase' ? '' : ' Saat ini aplikasi berjalan di mode lokal tanpa akun masuk, jadi pembatasan per akun belum berlaku.'}</div>
    ${adm && DB.mode === 'firebase' ? `<div class="card" style="margin:10px 0">${head('Status login', 'Siapa yang sudah dan belum login', 'user', '#f5a524', '')}<div id="u-status"></div></div>` : ''}
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Email</th><th>Nama</th><th>Peran</th><th>Prodi</th><th>Data dosen</th><th>Kata sandi</th></tr></thead><tbody>
    ${rows.map(u => `<tr class="${adm ? 'click' : ''}" data-u="${esc(u.id)}"><td><b>${esc(u.email)}</b></td><td>${esc(u.nama || '')}</td><td>${(u.peran || []).map(k => `<span class="tag" style="--c:${(PERAN[k] || {}).c || '#64748b'}">${esc(nmP(k))}</span>`).join(' ')}</td><td>${esc(u.prodi || '')}${(u.jabatanProdi || []).map(j => ` <span class="tag" style="--c:${j === 'kaprodi' ? '#0f8a5f' : '#64748b'}">${esc(j === 'kaprodi' ? 'Kaprodi' : j === 'sekprodi' ? 'Sekprodi' : 'Pembantu')}</span>`).join('')}</td><td class="small">${esc((S.dosen.find(d => d.id === u.dosen) || {}).nama || '')}</td><td class="small">${u.sandiDiubah ? `<span class="st ok">Diganti pengguna</span> ${tgl(u.sandiDiubah)}` : u.sandiAwal ? `<span class="st near">Masih kata sandi awal</span> ${tgl(u.sandiAwal)}` : '<span class="muted">Akun lama</span>'}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">Belum ada pengguna terdaftar.</td></tr>'}</tbody></table></div></div>
  <div class="card" style="margin-top:14px">${head('Menu yang tampil per peran', 'Menu di luar daftar tidak muncul dan tidak bisa dibuka lewat alamat', 'eye', '#0ea5e9')}
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Peran</th><th>Menu</th><th>Wewenang mengubah</th></tr></thead><tbody>${Object.keys(PERAN).map(k => `<tr><td><span class="tag" style="--c:${PERAN[k].c}">${PERAN[k].nama}</span></td><td class="small">${MENU_PERAN[k] ? MENU_PERAN[k].map(x => NAMA_MENU[x] || x).join(', ') : 'Semua menu'}</td><td class="small">${({ developer: 'Sama dengan admin, dan bisa meninjau tampilan semua peran', dosen: 'Sub-CPMK, RPS, dan SAP mata kuliah yang diampu', prodi: 'Seluruh rancangan kurikulum prodinya, penugasan dosen, pengesahan RPS', penyusun: 'Menyusun kurikulum prodi usulan yang ditugaskan (tanpa pengesahan dan penetapan, oleh Wadir I atau SPM)', pimpinan: 'Tidak ada, hanya memantau. Akun ini terbaca sebagai Pimpinan di SIMANTAP', wadir: 'Putusan revisi dan pengesahan kurikulum, sekaligus berstatus pengembang (akses semua menu)', spm: 'Catatan mutu untuk prodi', akademik: 'Data induk, kelas, dosen, impor', admin: 'Semua, termasuk pengguna dan parameter' })[k]}</td></tr>`).join('')}</tbody></table></div></div>`;
  if (!adm) return;
  const form = (u) => formDrawer({ title: u.id ? 'Ubah pengguna' : 'Tambah pengguna', sub: 'Email harus sama dengan email akun masuk', obj: u,
    fields: [{ k: 'email', label: 'Email akun', type: 'email' }, { k: 'nama', label: 'Nama' }, { k: 'peran', label: 'Peran (boleh lebih dari satu, misalnya dosen yang juga tim kurikulum)', type: 'multi', opts: Object.keys(PERAN).filter(k => k !== 'developer' || ctx.role === 'developer').map(k => ({ v: k, t: PERAN[k].nama })) },
      { k: 'prodiUsulan', label: 'Prodi usulan yang disusun (untuk peran Penyusun prodi baru)', type: 'multi', opts: S.prodi.filter(p => p.usulan).map(p => ({ v: p.id, t: p.id + ' · ' + p.nama })) },
      { k: 'prodi', label: 'Prodi (untuk peran Prodi, dan jabatan di prodi)', type: 'select', opts: [{ v: '', t: 'Tidak terikat prodi' }, ...S.prodi.map(p => ({ v: p.id, t: p.id + ' · ' + p.nama }))] },
      { k: 'dosen', label: 'Data dosen (untuk peran dosen)', type: 'select', opts: [{ v: '', t: 'Tidak ada' }, ...S.dosen.slice().sort((a, b) => a.nama.localeCompare(b.nama)).map(d => ({ v: d.id, t: d.nama }))] },
      { k: 'jabatanProdi', label: 'Jabatan di prodi (centang Ketua Program Studi bila orang ini Kaprodi; kosongkan bila hanya membantu prodi)', type: 'multi', opts: Object.entries(JABATAN_PRODI).map(([v, t]) => ({ v, t })), help: 'Satu prodi hanya satu Kaprodi. Namanya (dan NIP dari data dosen) tercetak pada pengesahan RPS, SAP, ACP, SKPI, dan laporan capaian, serta menjadi isi kode QR tanda tangan digital Kaprodi.' },
],
    extra: u.id && DB.mode === 'firebase' ? `<div class="filters" style="margin-top:10px"><button class="btn sm" id="u-akun">${icon('plus')} Buatkan akun masuk</button><button class="btn sm" id="u-reset">${icon('upload')} Kirim email atur ulang kata sandi</button></div><div class="small muted" style="margin-top:6px">Buatkan akun masuk dipakai untuk pengguna yang didaftarkan sebelum fitur ini ada. Kata sandi awalnya sama dengan alamat email. Akun yang sudah ada tidak diubah.</div>` : DB.mode === 'firebase' ? '<div class="ribbon info" style="margin-top:10px">Saat disimpan, akun masuk dibuat otomatis. Nama pengguna dan kata sandi awalnya sama, yaitu alamat email ini dalam huruf kecil. Pada login pertama pengguna wajib membuat kata sandi sendiri. Bila email sudah punya akun (misalnya akun SIMANTAP), kata sandinya tidak diubah.</div>' : '',
    onSave: async (o) => {
      o.email = (o.email || '').toLowerCase(); if (!/^\S+@\S+\.\S+$/.test(o.email)) return 'Email belum benar.';
      if (!(o.peran || []).length) return 'Pilih paling sedikit satu peran.';
      if (o.peran.includes('prodi') && !o.prodi) return 'Pilih prodi untuk peran Prodi.';
      if (o.peran.includes('penyusun') && !(o.prodiUsulan || []).length) return 'Pilih prodi usulan untuk peran Penyusun prodi baru.';
      if (o.peran.includes('dosen') && !o.dosen) return 'Pilih data dosen untuk peran dosen.';
      if ((o.jabatanProdi || []).length && !o.prodi) return 'Pilih prodi untuk jabatan di prodi.';
      if ((o.jabatanProdi || []).includes('kaprodi') && !o.dosen && !(o.nama || '').trim()) return 'Isi nama pengguna atau pilih data dosen agar nama Kaprodi dapat dicetak.';
      const id = o.id || 'U-' + o.email.replace(/[^a-z0-9]/g, '_');
      if (!o.id && S.pengguna.some(x => x.id === id)) return 'Email ini sudah terdaftar.';
      const nanti = S.pengguna.filter(x => x.id !== id).concat([{ ...o, id }]);
      if (!adaAdmin(nanti)) return 'Belum ada akun admin di daftar. Daftarkan akun admin (misalnya akun Anda sendiri) lebih dulu agar tidak terkunci.';
      let ket = '';
      /* satu prodi satu Kaprodi: yang lama otomatis tidak lagi bertanda Kaprodi */
      const lama = (o.jabatanProdi || []).includes('kaprodi') ? S.pengguna.filter(x => x.id !== id && x.prodi === o.prodi && (x.jabatanProdi || []).includes('kaprodi')) : [];
      for (const x of lama) await save('pengguna', { ...x, jabatanProdi: x.jabatanProdi.filter(j => j !== 'kaprodi') }, `Cabut tanda Kaprodi ${x.email}`);
      if (lama.length) ket = `Tanda Kaprodi ${o.prodi} dipindahkan dari ${lama.map(x => x.nama || x.email).join(', ')}. `;
      if (!o.id && DB.mode === 'firebase') {
        try { const h = await DB.buatAkun(o.email, o.email); if (h === 'baru') { o.sandiAwal = new Date().toISOString(); ket = 'Akun masuk dibuat. Kata sandi awal sama dengan alamat email.'; } else ket = 'Email ini sudah punya akun masuk, kata sandinya tidak diubah.'; } catch (e) { return 'Gagal membuat akun masuk: ' + e.message; }
      }
      await save('pengguna', { ...o, id }, `Simpan pengguna ${o.email}`); muatUlangAkun(); rerender(); if (ket) toast(ket);
    },
    onDelete: u.id ? async (o) => { const nanti = S.pengguna.filter(x => x.id !== o.id); if (!adaAdmin(nanti)) { toast('Tidak bisa dihapus: daftar harus menyisakan satu admin, atau kosong sama sekali.'); return; } await remove('pengguna', o.id, `Hapus pengguna ${o.email}`); muatUlangAkun(); rerender(); } : null });
  const pasangReset = (u) => setTimeout(() => { const k = document.querySelector('#u-akun'); if (k) k.onclick = async () => { try { const h = await DB.buatAkun(u.email, u.email); if (h === 'baru') { u.sandiAwal = new Date().toISOString(); delete u.sandiDiubah; await save('pengguna', u, `Buat akun masuk ${u.email}`); toast('Akun masuk dibuat. Kata sandi awal sama dengan alamat email.'); rerender(); } else toast('Email ini sudah punya akun masuk, kata sandinya tidak diubah. Pakai email atur ulang bila lupa.'); } catch (e) { toast('Gagal membuat akun: ' + e.message); } };
    const b = document.querySelector('#u-reset'); if (b) b.onclick = async () => { try { await DB.kirimReset(u.email); await addLog(`Kirim email atur ulang kata sandi ke ${u.email}`); toast('Email atur ulang kata sandi dikirim ke ' + u.email); } catch (e) { toast('Gagal mengirim: ' + e.message); } }; }, 0);
  /* Tautan akses pertama: yang dibagikan ke pengguna baru. Tautan pendek diisi admin (bawaan bit.ly KUREKAM). */
  if (adm) {
    const panjang = buatTautanFirebase(), pendek = () => (S.settings.tautanAkses || panjang || 'https://bit.ly/KUREKAM_PEMAkamigas');
    const pesan = () => `Bapak/Ibu, KUREKAM PEM Akamigas sudah bisa dipakai.\n1. Buka tautan ini: ${pendek()}\n2. Masuk dengan email Anda. Kata sandi awal sama dengan alamat email (huruf kecil semua, tanpa spasi).\n3. Ganti kata sandi saat diminta, lalu simpan kata sandi baru itu.\nBila lupa kata sandi, tekan Lupa kata sandi di halaman masuk, lalu klik tautan di email sekali saja langsung di Chrome.\nSesudahnya cukup buka https://kurekam-pemakamigas.github.io/ di peramban yang sama.`;
    el.insertAdjacentHTML('beforeend', `<div class="card" style="margin-top:14px">${head('Tautan akses pertama', 'Dibagikan ke pengguna yang baru pertama membuka KUREKAM', 'link', '#10b981', '')}
      <div class="small" style="white-space:normal;margin-bottom:8px">Tautan ini menyambungkan peramban ke Firebase satu kali. Sesudahnya alamat tampil rapi (tanpa bagian ?fb=) dan cukup dibuka seperti biasa.</div>
      <label class="small">Tautan yang dibagikan (bawaan: tautan masuk awal dengan ?fb=; boleh diganti tautan pendek)<input class="inp" id="ta-pendek" value="${esc(pendek())}" style="width:100%;box-sizing:border-box"></label>
      <div class="drawer-act" style="flex-wrap:wrap;margin-top:8px"><button class="btn sm" id="ta-simpan">${icon('check')} Simpan tautan</button><button class="btn sm" id="ta-salin">${icon('upload')} Salin tautan yang dibagikan</button><button class="btn sm" id="ta-panjang" ${panjang ? '' : 'disabled'}>Salin tautan panjang (cadangan)</button><button class="btn sm pri" id="ta-pesan">Salin pesan siap kirim</button></div></div>`);
    const salin = async (t, ok) => { try { await navigator.clipboard.writeText(t); toast(ok); } catch (e) { window.prompt('Salin teks ini:', t); } };
    el.querySelector('#ta-simpan').onclick = async () => { const v = el.querySelector('#ta-pendek').value.trim(); if (v && !/^https:\/\//.test(v)) { toast('Tautan harus diawali https://'); return; } S.settings.tautanAkses = v; await saveSettings(); toast('Tautan tersimpan.'); };
    el.querySelector('#ta-salin').onclick = () => salin(pendek(), 'Tautan disalin.');
    el.querySelector('#ta-panjang').onclick = () => salin(panjang, 'Tautan panjang disalin.');
    el.querySelector('#ta-pesan').onclick = () => salin(pesan(), 'Pesan siap kirim disalin. Tempel ke WhatsApp.');
  }
  /* Status login: bukti sudah login = sandi pernah diganti, atau tercatat sesi/jejak aktif. Selain itu dianggap belum login. */
  let statusRows = null;
  const muatStatus = async () => {
    if (statusRows) return statusRows;
    let sesi = [], jejak = [];
    try { sesi = await DB.ambilSemua('sesi'); } catch (e) { /* abaikan */ }
    try { jejak = await DB.ambilSejak('jejak', new Date(Date.now() - 120 * 864e5).toISOString(), 10000); } catch (e) { /* abaikan */ }
    const akhir = new Map(); [...sesi.map(x => [x.email, x.terakhir || x.t]), ...jejak.map(x => [x.email, x.t])].forEach(([em, t]) => { em = String(em || '').toLowerCase(); if (em && t && t > (akhir.get(em) || '')) akhir.set(em, t); });
    statusRows = S.pengguna.slice().sort((x, y) => (x.email || '').localeCompare(y.email || '')).map(u => { const t = akhir.get((u.email || '').toLowerCase()) || ''; const sudah = !!u.sandiDiubah || !!t; return { u, sudah, t, dasar: u.sandiDiubah ? 'sandi sudah diganti' : t ? 'tercatat aktif' : u.sandiAwal ? 'akun dibuat lewat aplikasi, belum pernah masuk' : 'tidak ada catatan masuk' }; });
    return statusRows;
  };
  const kartuStatus = el.querySelector('#u-status');
  if (kartuStatus) {
    let saringSt = 'belum';
    const gambar = async () => {
      kartuStatus.innerHTML = '<div class="small muted">Memuat status login…</div>'; const R = await muatStatus(), sudah = R.filter(r => r.sudah), belum = R.filter(r => !r.sudah);
      const tampil = saringSt === 'sudah' ? sudah : saringSt === 'belum' ? belum : R;
      kartuStatus.innerHTML = `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:8px"><div class="tag" style="--c:#64748b"><b>${R.length}</b> terdaftar</div><div class="tag" style="--c:#10b981"><b>${sudah.length}</b> sudah login</div><div class="tag" style="--c:#f5a524"><b>${belum.length}</b> belum login</div></div>
        <div class="seg" style="margin-bottom:8px">${[['belum', 'Belum login'], ['sudah', 'Sudah login'], ['semua', 'Semua']].map(([k, t]) => `<button data-st="${k}" class="${saringSt === k ? 'on' : ''}">${t}</button>`).join('')}</div>
        <div class="tbl-wrap" style="max-height:60vh;overflow:auto"><table class="tbl"><thead><tr><th>No</th><th>Email</th><th>Nama</th><th>Status</th><th>Terakhir aktif</th></tr></thead><tbody>${tampil.map((r, i) => `<tr style="cursor:default"><td class="num">${i + 1}</td><td><b>${esc(r.u.email)}</b></td><td>${esc(r.u.nama || '')}</td><td><span class="st ${r.sudah ? 'ok' : 'near'}">${r.sudah ? 'Sudah login' : 'Belum login'}</span><div class="small muted">${esc(r.dasar)}</div></td><td class="small">${r.t ? esc(new Date(r.t).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })) : '-'}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Tidak ada.</td></tr>'}</tbody></table></div>
        <div class="small muted" style="margin-top:6px">Sudah login = kata sandi pernah diganti, atau tercatat aktif di aplikasi (sesi dan jejak 120 hari terakhir). Yang tidak punya bukti itu dihitung belum login, termasuk akun lama yang mungkin masuk sebelum pencatatan ada; periksa daftar ini sebelum mengirim.</div>
        <div class="drawer-act" style="margin-top:8px"><button class="btn sm" id="st-xl">${icon('download')} Unduh daftar ini (Excel)</button></div>`;
      kartuStatus.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { saringSt = b.dataset.st; gambar(); });
      kartuStatus.querySelector('#st-xl').onclick = async () => { const X = await loadXLSX(), wb = X.utils.book_new(); const ws = X.utils.aoa_to_sheet([['No', 'Email', 'Nama', 'Status', 'Dasar', 'Terakhir aktif'], ...tampil.map((r, i) => [i + 1, r.u.email, r.u.nama || '', r.sudah ? 'Sudah login' : 'Belum login', r.dasar, r.t || ''])]); ws['!cols'] = [6, 34, 28, 14, 40, 22].map(w => ({ wch: w })); X.utils.book_append_sheet(wb, ws, 'STATUS'); unduh(new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/octet-stream' }), `Status_Login_${saringSt}.xlsx`); };
    };
    gambar();
  }
  const bra = el.querySelector('#u-resetall'); if (bra) bra.onclick = async () => {
    bra.disabled = true; const R = await muatStatus(); bra.disabled = false;
    const sasaran = R.filter(r => !r.sudah && r.u.email && r.u.email.toLowerCase() !== (DB.user && DB.user.email || '').toLowerCase()).map(r => r.u);
    if (!sasaran.length) { toast('Semua pengguna sudah login. Tidak ada yang dikirimi.'); return; }
    if (!(await tanya(`Kirim email atur ulang kata sandi ke ${sasaran.length} pengguna yang BELUM login (dari ${R.length} terdaftar)?\n\nDaftar lengkap ada di kartu Status login. Yang sudah login tidak dikirimi.`, 'Ya, kirim'))) return;
    bra.disabled = true; let ok = 0; const gagal = [];
    for (const u of sasaran) { try { await DB.kirimReset(u.email); ok++; } catch (e) { gagal.push(u.email); } await new Promise(r => setTimeout(r, 400)); }
    await addLog(`Kirim email atur ulang kata sandi massal: ${ok} terkirim${gagal.length ? ', ' + gagal.length + ' gagal' : ''}`);
    bra.disabled = false; toast(`Email atur ulang terkirim ke ${ok} pengguna${gagal.length ? `; gagal: ${gagal.slice(0, 3).join(', ')}${gagal.length > 3 ? ', …' : ''}` : ''}. Minta mereka klik tautannya sekali saja langsung di Chrome.`);
  };
  const bxl = el.querySelector('#u-xl'); if (bxl) { bxl.onclick = async () => { try { await templatPengguna(); } catch (e) { console.error(e); toast('Templat gagal dibuat: ' + (e.message || e)); } };
    const uf = el.querySelector('#u-file'); el.querySelector('#u-up').onclick = () => { uf.value = ''; uf.click(); };
    uf.onchange = async () => { const f = uf.files[0]; if (!f) return; try { await imporPengguna(f); } catch (e) { console.error(e); toast('Impor gagal: ' + (e.message || e)); } }; }
  el.querySelector('#u-add').onclick = () => form({ email: !S.pengguna.length && DB.user ? DB.user.email : '', peran: !S.pengguna.length ? ['admin'] : [], prodi: '', dosen: '' });
  el.querySelectorAll('tr[data-u]').forEach(tr => tr.onclick = () => { const u = S.pengguna.find(x => x.id === tr.dataset.u); form({ ...u }); pasangReset(u); });
}

/* ---------- prodi & kelas ---------- */
function tProdi(el, ed) {
  el.innerHTML = `<div class="card">${head('Program studi dan kelas paralel', 'Jumlah kelas per tingkat dan tahun ajaran menjadi dasar beban dosen, jam mengajar, dan jadwal', 'grid4', '#6366f1')}
  <div class="filters" style="margin-bottom:10px"><label class="small">Tahun ajaran aktif <select class="inp" id="ta-pilih" ${ed ? '' : 'disabled'}>${daftarTa(S).map(t => `<option ${t === taAktif(S) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${ed ? `<button class="btn sm" id="ta-baru">${icon('plus')} Tambah tahun ajaran</button>` : ''}<span class="small muted">Beban dosen, rekap, dan templat mengikuti tahun ini. Kelas yang diisi tersimpan per tahun ajaran, tahun lain tidak berubah.</span></div>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kode</th><th>Program studi</th><th class="num">Tingkat 1</th><th class="num">Tingkat 2</th><th class="num">Tingkat 3</th><th class="num">Tingkat 4</th><th class="num">MK</th><th class="num">Dosen homebase</th><th>Status kurikulum</th></tr></thead><tbody>
  ${prodiAktif(S).map(p => `<tr class="${ed ? 'click' : ''}" data-p="${p.id}"><td>${prodiTag(p.id)}</td><td><b>${esc(p.nama)}</b></td>${[1, 2, 3, 4].map(t => `<td class="num">${kelasTa(p, taAktif(S))[t] || 0}</td>`).join('')}<td class="num">${S.mk.filter(m => m.prodi === p.id).length}</td><td class="num">${S.dosen.filter(d => d.homebase === p.id).length}</td><td>${esc(p.status || 'draf')}${p.usulan ? ' <span class="tag" style="--c:#8b5cf6">usulan ' + esc(p.jenjang || 'D4') + '</span>' : ''}</td></tr>`).join('')}
  </tbody></table></div><p class="note">Tingkat 1 mencakup semester 1 dan 2, tingkat 2 semester 3 dan 4, dan seterusnya. ${ed ? 'Klik baris untuk mengubah kelas pada tahun ajaran aktif. Prodi yang belum diisi pada tahun ini memakai kelas bawaannya.' : ''}</p></div>`;
  if (ed) {
    el.querySelector('#ta-pilih').onchange = async (e) => { S.settings.tahunAkademik = e.target.value; await saveSettings(); await addLog('Ubah tahun ajaran aktif: ' + e.target.value); rerender(); };
    el.querySelector('#ta-baru').onclick = () => formDrawer({ title: 'Tambah tahun ajaran', sub: 'Contoh 2028/2029. Kelas tiap prodi memakai kelas bawaan sampai diisi.', obj: { ta: '' }, fields: [{ k: 'ta', label: 'Tahun ajaran (tttt/tttt)' }],
      onSave: async (o) => { const t = String(o.ta || '').trim(), m = t.match(/^(\d{4})\/(\d{4})$/); if (!m || +m[2] !== +m[1] + 1) return 'Isi seperti 2027/2028 (tahun kedua = tahun pertama + 1).'; S.settings.daftarTa = Array.from(new Set([...(S.settings.daftarTa || []), t])); S.settings.tahunAkademik = t; await saveSettings(); await addLog('Tambah tahun ajaran ' + t); rerender(); } });
    const VISI_PT = 'Menjadi Politeknik Energi dan Mineral Terbaik di Indonesia serta Berstandar Internasional.';
    const buat = (id, nama, jenjang, c) => ({ id, nama, jenjang, jenjangDipilih: true, usulan: true, c, kelas: jenjang === 'D3' ? { 1: 1, 2: 1, 3: 1, 4: 0 } : { 1: 1, 2: 1, 3: 1, 4: 1 }, visi: VISI_PT, visiKeilmuan: '', status: 'draf', catatanSpm: [] });
    const STANDAR = [['EB', 'Teknologi Rekayasa Energi Baru Terbarukan', 'D4', '#14b8a6'], ['FS', 'Keselamatan dan Kesehatan Kerja (K3) Migas', 'D3', '#ef4444'], ['OF', 'Rekayasa Energi Lepas Pantai', 'D4', '#3b82f6'], ['PM', 'Teknik Pengolahan Migas', 'D3', '#a855f7']];
    el.querySelector('.card').insertAdjacentHTML('beforeend', `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn sm" id="pr-std">${icon('plus')} Tambah 4 prodi usulan (EB, OF D4; FS, PM D3)</button><button class="btn sm ghost" id="pr-add">${icon('plus')} Tambah satu prodi usulan</button></div>`);
    el.querySelector('#pr-std').onclick = async () => {
      const baru = STANDAR.filter(x => !S.prodi.some(p => p.id === x[0])).map(x => buat(...x));
      if (!baru.length) { toast('Keempat prodi usulan sudah ada.'); return; }
      if (!(await tanya(`Tambah ${baru.length} prodi usulan (${baru.map(x => x.id).join(', ')})? Prodi usulan kosong, tidak muncul di dasbor lima prodi berjalan, dan memakai parameter jenjangnya.`, 'Tambah'))) return;
      await saveMany('prodi', baru, `Tambah prodi usulan ${baru.map(x => x.id).join(', ')}`); rerender();
    };
    el.querySelector('#pr-add').onclick = () => formDrawer({ title: 'Prodi usulan baru', sub: 'Kode 2 huruf dipakai pada kode MK (contoh EB1001)', obj: { id: '', nama: '', jenjang: 'D4', c: '#64748b' },
      fields: [{ k: 'id', label: 'Kode prodi (2 huruf)' }, { k: 'nama', label: 'Nama program studi', full: true }, { k: 'jenjang', label: 'Jenjang', type: 'select', opts: [{ v: 'D4', t: 'D4 Sarjana Terapan (8 semester)' }, { v: 'D3', t: 'D3 Diploma Tiga (6 semester)' }] }, { k: 'c', label: 'Warna', type: 'color' }],
      onSave: async (o) => { const id = String(o.id || '').trim().toUpperCase(); if (!/^[A-Z]{2}$/.test(id)) return 'Kode prodi harus 2 huruf.'; if (S.prodi.some(x => x.id === id)) return 'Kode prodi sudah dipakai.'; if (!o.nama) return 'Nama wajib diisi.'; await save('prodi', buat(id, o.nama, o.jenjang, o.c || '#64748b'), `Tambah prodi usulan ${id}`); rerender(); } });
  }
  if (ed) el.querySelectorAll('tr[data-p]').forEach(tr => tr.onclick = () => {
    const p = S.prodi.find(x => x.id === tr.dataset.p);
    formDrawer({ title: 'Ubah prodi ' + p.id, sub: 'Nama, warna, dan jumlah kelas paralel untuk tahun ajaran ' + taAktif(S), obj: { nama: p.nama, kaprodi: p.kaprodi || '', c: p.c, k1: kelasTa(p, taAktif(S))[1], k2: kelasTa(p, taAktif(S))[2], k3: kelasTa(p, taAktif(S))[3], k4: kelasTa(p, taAktif(S))[4] },
      fields: [{ k: 'nama', label: 'Nama program studi', full: true }, { k: 'kaprodi', label: 'Nama Ka Prodi cadangan (dipakai bila tidak ada pengguna prodi yang dicentang Kaprodi di menu Pengguna)', full: true }, { k: 'k1', label: 'Kelas tingkat 1', type: 'number' }, { k: 'k2', label: 'Kelas tingkat 2', type: 'number' }, { k: 'k3', label: 'Kelas tingkat 3', type: 'number' }, { k: 'k4', label: 'Kelas tingkat 4', type: 'number' }, { k: 'c', label: 'Warna', type: 'color' }],
      onSave: async (o) => { if (!o.nama) return 'Nama wajib diisi.'; p.nama = o.nama; p.kaprodi = (o.kaprodi || '').trim(); p.c = o.c || p.c; const kb = { 1: +o.k1 || 0, 2: +o.k2 || 0, 3: +o.k3 || 0, 4: +o.k4 || 0 }; p.kelasTa = { ...(p.kelasTa || {}), [taAktif(S)]: kb }; if (!p.kelas) p.kelas = kb; await save('prodi', p, `Ubah kelas paralel ${p.id} TA ${taAktif(S)}: ${Object.values(kb).join('/')}`); rerender(); } });
  });
}

/* ---------- dosen ---------- */
const JAB_FUNGS = ['Tenaga Pengajar', 'Asisten Ahli', 'Lektor', 'Lektor Kepala', 'Guru Besar', 'Praktisi'];
/** Prodi tempat dosen mengajar: homebase, prodi tambahan, dan prodi pada penugasan yang ada. */
export const ajarDi = (d) => { const o = new Set(); if (d.homebase && d.homebase !== 'Bersama') o.add(d.homebase); (d.prodiAjar || []).forEach(x => o.add(x)); S.tugas.forEach(t => { if (t.dosen === d.id) o.add(t.prodi); }); S.ajar.forEach(t => { if (t.dosen === d.id) o.add(t.prodi); }); return S.prodi.map(p => p.id).filter(x => o.has(x)); };
function tDosen(el, ed) {
  const homes = ['Bersama'].concat(prodiAktif(S).map(p => p.id));
  const list = S.dosen.filter(d => !fH || d.homebase === fH || (fH !== 'Bersama' && ajarDi(d).includes(fH)));
  const lintas = S.dosen.filter(d => ajarDi(d).length > 1 || d.homebase === 'Bersama').length;
  el.innerHTML = `<div class="card">${head('Dosen UPPS', `${S.dosen.length} dosen terdaftar${S.dosen.some(d => d.usulan) ? `, ${S.dosen.filter(d => d.usulan).length} usulan prodi menunggu konfirmasi Akademik (ditandai pada kolom nama)` : ''}, ${lintas} mengajar di lebih dari satu prodi atau berhomebase Bersama. Dosen milik UPPS dan dapat ditugaskan di prodi mana pun, tidak terikat pada satu prodi.`, 'user', '#0ea5e9', ed ? `<button class="btn sm" id="d-imp">${icon('upload')} Impor dari Excel</button><button class="btn sm pri" id="d-add">${icon('plus')} Tambah dosen</button>` : '')}
  <div class="filters"><select class="inp" id="d-h"><option value="">Semua dosen</option>${homes.map(h => `<option value="${h}" ${h === fH ? 'selected' : ''}>${h === 'Bersama' ? 'Homebase Bersama' : 'Homebase atau mengajar di ' + h}</option>`).join('')}</select><span class="muted small">${list.length} dosen tampil</span></div>
  <div class="tbl-wrap" style="max-height:620px"><table class="tbl"><thead><tr><th>Nama</th><th>NIDN/NIP</th><th>Homebase</th><th>Mengajar di</th><th>Bidang</th><th>Jabatan</th><th>Tugas tambahan</th><th class="num">Penugasan</th></tr></thead><tbody>
  ${list.map(d => `<tr class="${ed ? 'click' : ''}" data-d="${d.id}"><td><b>${esc(d.nama)}</b>${d.usulan ? ' <span class="st near">Usulan prodi</span>' : ''}${d.status ? `<div class="small muted">${esc(d.status)}</div>` : ''}</td><td class="small">${esc(d.nidn || d.nip || '–')}</td><td>${d.homebase === 'Bersama' ? '<span class="tag">Bersama</span>' : prodiTag(d.homebase)}</td><td>${ajarDi(d).map(prodiTag).join(' ') || '<span class="muted small">belum ada</span>'}</td><td class="small">${esc(d.bidang || '')}${[d.s1 && 'S1 ' + d.s1, d.s2 && 'S2 ' + d.s2, d.s3 && 'S3 ' + d.s3].filter(Boolean).map(x => `<div class="muted">${esc(x)}</div>`).join('')}${d.sertifikasi ? `<div class="muted">Sertifikasi: ${esc(d.sertifikasi)}</div>` : ''}</td><td class="small">${esc(d.jabatan || '')}${d.pendidikan ? ` · ${esc(d.pendidikan)}` : ''}</td><td class="small">${(() => { const kb = (param(S).kategoriBeban || {}), k = kb[d.kategoriBeban] ? d.kategoriBeban : 'A'; return k === 'A' && !d.tugasStruktural ? '<span class="muted">tidak ada</span>' : `<span class="tag" style="--c:${k === 'D' ? '#f0616d' : k === 'C' ? '#f59e0b' : k === 'B' ? '#0ea5e9' : '#94a3b8'}">${k} · ${esc((kb[k] || {}).nama || '')}</span>${d.tugasStruktural ? `<div>${esc(d.tugasStruktural)}</div>` : ''}<div class="muted">maks ${(kb[k] || {}).max ?? ''} JP/mg</div>`; })()}</td><td class="num">${S.tugas.filter(t => t.dosen === d.id).length}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">Belum ada dosen.</td></tr>'}
  </tbody></table></div></div>`;
  el.querySelector('#d-h').onchange = e => { fH = e.target.value; rerender(); };
  const form = (d) => formDrawer({ title: d.id ? 'Ubah dosen' : 'Tambah dosen', extra: d.usulan ? `<div class="ribbon warn" style="margin-top:8px">${icon('info')} <span><b>Usulan prodi ${esc(d.usulan.prodi)}</b> (${esc(d.usulan.tgl)}, ${esc(d.usulan.oleh)}). Alasan: ${esc(d.usulan.alasan)}</span></div>${ed ? `<div class="drawer-act" style="margin-top:6px"><button type="button" class="btn sm pri" id="d-sah">Konfirmasi usulan</button></div>` : ''}` : '', onOpen: (dr) => { const b = dr.querySelector('#d-sah'); if (b) b.onclick = async () => { const { usulan, ...sisa } = d; await save('dosen', { ...sisa, status: String(d.status || '').replace(/^Usulan prodi [A-Z0-9]+: /, '') }, `Konfirmasi usulan dosen ${d.nama}`); closeDrawer(); rerender(); }; }, sub: 'Homebase hanya penanda asal. Dosen tetap dapat ditugaskan di prodi mana pun.', obj: d,
    fields: [{ k: 'nama', label: 'Nama lengkap dan gelar', full: true }, { k: 'nip', label: 'NIP' }, { k: 'nidn', label: 'NIDN/NIDK/NUPTK' }, { k: 'homebase', label: 'Homebase', type: 'select', opts: homes.map(h => ({ v: h, t: h })) }, { k: 'jabatan', label: 'Jabatan fungsional', type: 'select', opts: JAB_FUNGS.map(j => ({ v: j, t: j })) }, { k: 'pendidikan', label: 'Pendidikan terakhir' }, { k: 'bidang', label: 'Bidang keahlian' }, { k: 's1', label: 'Bidang ilmu S1', ph: 'Teknik Perminyakan' }, { k: 's2', label: 'Bidang ilmu S2', ph: 'Teknik Perminyakan' }, { k: 's3', label: 'Bidang ilmu S3 (bila ada)' }, { k: 'sertifikasi', label: 'Sertifikasi kompetensi', type: 'textarea', ph: 'Pisahkan dengan koma, misalnya: Well Control IWCF, Ahli K3 Migas, Asesor BNSP', help: 'Dipakai untuk mencocokkan dosen dengan kompetensi MK inti (indikator 10 IABEE). Tulis nama sertifikasinya, tanpa nomor sertifikat.' }, { k: 'tugasStruktural', label: 'Tugas tambahan struktural (bila ada)', full: true, ph: 'Contoh: Wakil Direktur I, Kepala Unit' }, { k: 'kategoriBeban', label: 'Kategori beban', type: 'select', opts: Object.entries(param(S).kategoriBeban || {}).map(([k, v]) => ({ v: k, t: `${k}. ${v.nama} (maks ${v.max} JP)` })), help: 'Menentukan penanda batas JP mengajar per minggu. Kosong dianggap A. Hanya penanda, tidak mengunci penugasan.' }, { k: 'bebanMin', label: 'Batas bawah beban khusus (JP per minggu)', type: 'number', step: '0.5', help: 'Kosongkan bila memakai batas umum. Isi bila jabatan dosen menurut aturan BKD memiliki batas bawah lebih rendah, misalnya 3. Hanya memengaruhi penanda status, tidak mengunci penugasan.' }, { k: 'status', label: 'Status', type: 'select', opts: ['', 'Tugas belajar', 'Praktisi', 'Dosen luar biasa'].map(j => ({ v: j, t: j || 'Aktif mengajar' })) },
      { k: 'prodiAjar', label: 'Juga mengajar di prodi (selain homebase)', type: 'multi', opts: prodiAktif(S).map(p => ({ v: p.id, t: p.id, title: p.nama })) }],
    onSave: async (o) => { if (!o.nama) return 'Nama wajib diisi.'; o.id = o.id || uid('D'); await save('dosen', o, `Simpan dosen ${o.nama}`); rerender(); },
    onDelete: d.id ? async () => { const n = S.tugas.filter(t => t.dosen === d.id); if (!(await tanyaSandi(`Hapus dosen ${d.nama} beserta ${n.length} penugasannya?`, 'Hapus'))) return; for (const t of n) await remove('tugas', t.id); await remove('dosen', d.id, `Hapus dosen ${d.nama} beserta ${n.length} penugasan`); rerender(); } : null });
  if (ed) { el.querySelector('#d-add').onclick = () => form({ homebase: fH && fH !== '' ? fH : 'Bersama', jabatan: 'Lektor', prodiAjar: [] }); el.querySelector('#d-imp').onclick = () => { tab = 'impor'; rerender(); }; el.querySelectorAll('tr[data-d]').forEach(tr => tr.onclick = () => form({ ...S.dosen.find(x => x.id === tr.dataset.d) })); }
}

/* ---------- parameter ---------- */
function tParam(el, ed, adm) {
  const P = param(S), J = { ...JP_DEFAULT, ...(S.settings.jp || {}) };
  const kb = can('kodebaku');
  const num = (id, v, step = 1) => `<input class="inp pnum" type="number" step="${step}" id="${id}" value="${v == null ? '' : v}" ${adm ? '' : 'disabled'}>`;
  el.innerHTML = `
  ${adm ? '' : `<div class="ribbon info">${icon('info')} Parameter hanya dapat diubah oleh Admin setelah ditetapkan pimpinan. Peran lain melihat nilai yang berlaku.</div>`}
  <div class="grid g2">
    <div class="card">${head('Konversi SKS ke jam pelajaran', 'Dasar perhitungan JP mahasiswa dan JP total dosen', 'calendar', '#f5a524')}
      <div class="pform">
        <div class="pfrow"><span>1 SKS teori</span>${num('p-t', P.menitTeori, 5)}<small>menit per minggu</small></div>
        ${GK.map(g => `<div class="pfrow"><span>1 SKS praktik <b>${GRUP[g].nama}</b></span>${num('p-' + g, P.durasiPraktik[g], 5)}<small>menit per minggu</small></div>`).join('')}
        <div class="pfrow"><span>Durasi 1 JP</span>${num('j-dur', J.dur, 5)}<small>menit</small></div>
        <div class="pfrow"><span>JP per hari</span>${num('j-day', J.perDay)}<small>JP</small></div>
        <div class="pfrow"><span>Hari kuliah per minggu</span>${num('j-days', J.days)}<small>hari</small></div>
      </div></div>
    <div class="card">${head('Batas beban dosen dan akreditasi', 'Beban dihitung dari jam pelajaran nyata (JP total)', 'user', '#f0616d')}
      <div class="pform">
        <div class="pfrow"><span>Batas bawah beban dosen</span>${num('p-bmin', P.bebanRiilMin, .5)}<small>JP total per minggu</small></div>
        <div class="pfrow"><span>Batas atas beban dosen</span>${num('p-bmax', P.bebanRiilMax, .5)}<small>JP total per minggu</small></div>
        ${Object.entries(P.kategoriBeban || {}).map(([k, v]) => `<div class="pfrow"><span>Kategori ${k}: ${esc(v.nama)}</span>${num('p-kb-min-' + k, v.min, .5)}<small>JP minimal</small>${num('p-kb-max-' + k, v.max, .5)}<small>JP maksimal per minggu (penanda, tidak mengunci)</small></div>`).join('')}
        <div class="pfrow"><span>Gerbang tahap: merah mengunci tahap berikutnya (landasan, MK, CPMK, Sub-CPMK, PI)</span>${num('p-gerbang', P.gerbangTahap === false ? 0 : 1)}<small>1 = aktif, 0 = nonaktif (masa peralihan)</small></div>
        <div class="pfrow"><span>Wajibkan penetapan prodi sebelum dosen mengisi RPS</span>${num('p-wajib', P.penetapanWajib === false ? 0 : 1)}<small>1 = wajib, 0 = tidak wajib (masa peralihan)</small></div>
        <div class="pfrow"><span>Total SKS minimal dan maksimal</span><span class="duo">${num('p-sks', P.totalSksMin)}${num('p-sksmax', P.totalSksMax || 156)}</span><small>Permendiktisaintek 39/2025; lebih dari maksimal ditandai merah</small></div>
        <div class="pfrow"><span>Jumlah MK per prodi</span><span class="duo">${num('p-mkmin', P.mkProdiMin)}${num('p-mkmax', P.mkProdiMax)}</span><small>minimal dan maksimal</small></div>
        <div class="pfrow"><span>Jumlah CPMK per MK</span><span class="duo">${num('p-cmmin', P.cpmkPerMk.min)}${num('p-cmmax', P.cpmkPerMk.max)}</span><small>minimal dan maksimal</small></div>
        <div class="pfrow"><span>Jumlah Sub-CPMK per CPMK</span><span class="duo">${num('p-scmin', P.subPerCpmk.min)}${num('p-scmax', P.subPerCpmk.max)}</span><small>minimal dan maksimal</small></div>
        <div class="pfrow"><span>Jumlah indikator RPS per Sub-CPMK</span><span class="duo">${num('p-inmin', (P.indikatorPerSub || { min: 3 }).min)}${num('p-inmax', (P.indikatorPerSub || { max: 3 }).max)}</span><small>minimal dan maksimal</small></div>
        <div class="pfrow"><span>Muatan spesifik minimal</span>${num('p-spes', P.muatanSpesifikMin)}<small>% (IABEE 2.1.1)</small></div>
        <div class="pfrow"><span>Pendidikan umum maksimal</span>${num('p-umum', P.pendidikanUmumMax)}<small>% (IABEE 2.1.1)</small></div>
        <div class="pfrow"><span>Matematika dan sains minimal</span>${num('p-mat', P.matSainsMin)}<small>SKS (LAM Teknik butir 19)</small></div>
        <div class="pfrow"><span>Porsi jam praktik</span><span class="duo">${num('p-prmin', P.praktikMin)}${num('p-prmax', P.praktikMax)}</span><small>% (LAM Teknik butir 18)</small></div>
        <div class="pfrow"><span>Kriteria ketercapaian PI dan CPL</span><span class="duo">${num('p-pipct', P.piMinPersen)}${num('p-pinil', P.piMinNilai)}</span><small>% mahasiswa dengan nilai minimal</small></div>
        <div class="pfrow"><span>Angkatan dari NIM</span><span class="duo">${num('p-nimpos', P.nimPos)}${num('p-nimlen', P.nimLen)}</span><small>digit mulai ke- dan banyak digit tahun masuk (22021101: 1 dan 2 = 2022)</small></div>
        <div class="pfrow"><span>Kepala formulir SAP</span><span class="duo"><input class="inp" id="d-sap-no" value="${esc(P.dok.sap.no)}" style="width:150px" ${adm ? '' : 'disabled'}><input class="inp" id="d-sap-tg" value="${esc(P.dok.sap.terbit)}" style="width:150px" ${adm ? '' : 'disabled'}><input class="inp" id="d-sap-rv" value="${esc(P.dok.sap.rev)}" style="width:56px" ${adm ? '' : 'disabled'}></span><small>nomor dokumen, tanggal terbit, revisi (samakan dengan penomoran BPPAK)</small></div>
        <div class="pfrow"><span>Kepala formulir ACP</span><span class="duo"><input class="inp" id="d-acp-no" value="${esc(P.dok.acp.no)}" style="width:150px" ${adm ? '' : 'disabled'}><input class="inp" id="d-acp-tg" value="${esc(P.dok.acp.terbit)}" style="width:150px" ${adm ? '' : 'disabled'}><input class="inp" id="d-acp-rv" value="${esc(P.dok.acp.rev)}" style="width:56px" ${adm ? '' : 'disabled'}></span><small>nomor dokumen, tanggal terbit, revisi</small></div>
        <div class="pfrow"><span>Kepala formulir laporan capaian MK</span><span class="duo"><input class="inp" id="d-lcm-no" value="${esc(P.dok.lcm.no)}" style="width:150px" ${adm ? '' : 'disabled'}><input class="inp" id="d-lcm-tg" value="${esc(P.dok.lcm.terbit)}" style="width:150px" ${adm ? '' : 'disabled'}><input class="inp" id="d-lcm-rv" value="${esc(P.dok.lcm.rev)}" style="width:56px" ${adm ? '' : 'disabled'}></span><small>nomor dokumen, tanggal terbit, revisi</small></div>
        <div class="pfrow"><span>Jumlah PI per CPL</span><span class="duo">${num('p-pimin', P.piPerCplMin)}${num('p-pimax', P.piPerCplMax)}</span><small>minimal dan maksimal</small></div>
        <div class="pfrow"><span>CPL minimal per prodi</span>${num('c-tot', P.cplMin.total)}<small>total CPL</small></div>
        ${Object.entries(RANAH_CPL).map(([r, n]) => `<div class="pfrow"><span>CPL minimal ranah ${n} (${r})</span><span class="duo">${num('c-' + r, P.cplMin[r])}<input class="inp" id="ci-${r}" value="${esc((P.cplIabee[r] || []).join(', '))}" style="width:120px" ${adm ? '' : 'disabled'}></span><small>jumlah, dan butir IABEE yang lazim (peringatan saja)</small></div>`).join('')}
      </div></div>
  </div>
  <div class="card" style="margin-top:18px">${head('Ketentuan Pedoman: praktik, capstone, magang, masa studi', 'Nilai sementara mengikuti Pedoman edisi 2027; dapat diubah setelah rapat oleh yang berhak', 'book', '#10b981')}
    <div class="pform">
      <div class="pfrow"><span>SKS praktik per mata kuliah, maksimal</span>${num('p-pmaxs', P.praktikMaxSks)}<small>SKS (Bab VIII)</small></div>
      <div class="pfrow"><span>Total SKS Praktik Capstone Design</span>${num('p-caps', P.capstoneSks)}<small>SKS (Bab XIII)</small></div>
      <div class="pfrow"><span>Magang Berdampak: PKL inti dan konversi</span><span class="duo">${num('p-mgi', P.magangInti)}${num('p-mgk', P.magangKonversi)}</span><small>SKS inti dan SKS konversi</small></div>
      <div class="pfrow"><span>Masa studi normal dan maksimal</span><span class="duo">${num('p-msn', P.masaStudiNormal)}${num('p-msm', P.masaStudiMaks)}</span><small>semester</small></div>
    </div>
    <h4 style="margin:16px 0 6px">Kode baku mata kuliah bersama (Pedoman Bab IX)</h4>
    <p class="small muted">Satu baris untuk satu mata kuliah bersama. Pola nama dibaca tanpa membedakan huruf besar dan kecil (contoh: <code>^agama</code> berarti nama diawali "Agama"). Kosongkan kode untuk menghapus baris. Perubahan berlaku pada pemeriksa, MK baru, dan tombol Selaraskan kode.</p>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Pola nama</th><th>Kode</th><th>Nama baku</th></tr></thead><tbody>
    ${[...(P.kodeBaku || []), { p: '', k: '', n: '' }, { p: '', k: '', n: '' }].map((x, i) => `<tr><td><input class="inp" id="kb-p-${i}" value="${esc(x.p)}" ${adm ? '' : 'disabled'}></td><td><input class="inp" id="kb-k-${i}" value="${esc(x.k)}" style="width:96px" ${adm ? '' : 'disabled'}></td><td><input class="inp" id="kb-n-${i}" value="${esc(x.n)}" ${adm ? '' : 'disabled'}></td></tr>`).join('')}
    </tbody></table></div>
    <p class="note">Yang berhak mengubah: Admin, Wakil Direktur I, dan SPM. Tim kurikulum prodi dapat mengubah kode mata kuliah prodinya sendiri di menu Mata Kuliah.</p></div>
  <div class="card" style="margin-top:18px">${head('Kode baku CPL, PL, BoK, BK, CPMK, dan Sub-CPMK', 'Kode dibuat otomatis dari awalan di bawah ditambah nomor urut; pengguna tidak mengetik kode', 'tag', '#0ea5e9')}
    <div class="pform">
      ${[['cpl', 'CPL (dua digit, misalnya CPL01; unsur SN Dikti ditulis terpisah, CPL04-P03)'], ['pl', 'Profil lulusan'], ['bok', 'Body of Knowledge'], ['bk', 'Bahan kajian'], ['cpmk', 'CPMK (dua digit urut per prodi, misalnya CPMK05)'], ['sub', 'Sub-CPMK (awalan, nomor CPMK, urutan dua digit, misalnya SUB-CPMK0501)']].map(([k, n]) => `<div class="pfrow"><span>${n}</span><input class="inp" id="kp-${k}" value="${esc(P.kodePrefix[k])}" style="width:130px" ${kb ? '' : 'disabled'}><small>contoh: ${esc(P.kodePrefix[k])}${k === 'sub' ? '0501' : ['cpl', 'cpmk'].includes(k) ? '01' : '1'}</small></div>`).join('')}
      <div class="pfrow"><span>Penomoran PI</span><span class="muted">kode CPL ditambah titik dan nomor urut (contoh CPL04.1)</span><small>tetap</small></div>
    </div>
    ${kb ? `<div class="drawer-act"><div class="sp"></div><button class="btn pri" id="kp-save">${icon('check')} Simpan awalan kode</button></div>` : ''}
    <p class="note">Yang berhak mengubah: Admin, Wakil Direktur I, SPM, dan Kasubbag AK. Nilai awal mengikuti kode yang sudah dipakai di Pedoman. Kode yang sudah ada tidak diubah: perubahan awalan hanya berlaku untuk data yang ditambahkan sesudahnya, jadi ubah sebelum prodi mulai menambah data.</p></div>
  <div class="card" style="margin-top:18px">${head('Kerangka per semester', 'Rentang wajib yang seragam untuk semua prodi (Pedoman Bab IV)', 'grid4', '#6366f1')}
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Semester</th><th class="num">SKS</th><th class="num">T min</th><th class="num">T maks</th><th class="num">P min</th><th class="num">P maks</th><th class="num">MK min</th><th class="num">MK maks</th></tr></thead><tbody>
    ${[1, 2, 3, 4, 5, 6, 7, 8].map(s => `<tr><td><b>Semester ${s}</b></td>${P.kerangka[s].map((v, i) => `<td class="num">${num(`k-${s}-${i}`, v)}</td>`).join('')}</tr>`).join('')}
    </tbody></table></div>
    <p class="note">Batas beban dosen ${PARAM_DEFAULT.bebanRiilMin}–${PARAM_DEFAULT.bebanRiilMax} JP total per minggu adalah nilai awal aplikasi dan perlu ditetapkan pimpinan. Semester 7 dan 8 tidak memakai rentang teori dan praktik.</p></div>
  ${adm ? `<div class="card" style="margin-top:14px">${head('Alasan dan riwayat perubahan target', 'Perubahan target Pedoman (SKS, rentang semester, jumlah MK, porsi praktik) wajib beralasan', 'doc', '#6366f1')}<label class="small" style="display:block">Alasan perubahan<textarea class="inp" id="p-alasan" rows="2" style="width:100%;box-sizing:border-box" placeholder="Misalnya: disepakati rapat prodi, semester 6 menjadi 16 SKS karena kebutuhan capstone"></textarea></label><div class="drawer-act" style="margin-top:8px"><button class="btn sm" id="p-revisi">${icon('download')} Unduh usulan revisi Pedoman (Excel)</button></div>${((S.settings.riwayatTarget || []).length) ? `<div class="tbl-wrap" style="margin-top:8px"><table class="tbl"><thead><tr><th>Waktu</th><th>Oleh</th><th>Perubahan</th><th>Alasan</th></tr></thead><tbody>${S.settings.riwayatTarget.slice(0, 8).map(r => `<tr style="cursor:default"><td class="small">${esc(new Date(r.t).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }))}</td><td class="small">${esc(r.oleh || '')}</td><td class="small">${(r.ubah || []).slice(0, 6).map(u => esc(u.nama) + ': ' + esc(String(u.dari)) + ' → ' + esc(String(u.ke))).join('<br>')}${(r.ubah || []).length > 6 ? '<br>…' : ''}</td><td class="small">${esc(r.alasan || '')}</td></tr>`).join('')}</tbody></table></div>` : ''}</div>` : ''}
  ${adm ? `<div class="savebar"><span id="p-dirty" class="small muted">Ubah angka lalu tekan Simpan parameter.</span><div class="sp"></div><button class="btn danger" id="p-def">${icon('loop')} Kembalikan ke nilai pedoman</button><button class="btn pri" id="p-save">${icon('check')} Simpan parameter</button></div>` : ''}`;
  const simpanKp = async () => {
    const kp = {}; for (const k of Object.keys(PARAM_DEFAULT.kodePrefix)) { kp[k] = el.querySelector('#kp-' + k).value.trim(); if (!/^[A-Za-z][A-Za-z0-9-]{0,11}$/.test(kp[k])) { toast('Awalan kode tidak sah (huruf dan angka, maksimal 12 karakter, diawali huruf): ' + kp[k]); return false; } }
    if (new Set(['cpl', 'pl', 'bok', 'bk', 'cpmk'].map(k => kp[k].toUpperCase())).size < 5) { toast('Awalan kode tidak boleh sama satu dengan lainnya.'); return false; }
    S.settings.param = { ...(S.settings.param || {}), kodePrefix: kp }; return true;
  };
  if (kb) el.querySelector('#kp-save').onclick = async () => { if (!(await simpanKp())) return; await saveSettings(); await addLog('Ubah awalan kode baku CPL, CPMK, dan lainnya'); rerender(); };
  /* penanda perubahan belum disimpan */
  /* Parameter per prodi: jenjang, jumlah semester, total SKS, jumlah MK, Capstone, magang, target SKS per semester. */
  { let pp = ctx.prodi && S.prodi.find(x => x.id === ctx.prodi) ? ctx.prodi : (S.prodi[0] || {}).id;
    const gambar = () => { const pr = S.prodi.find(x => x.id === pp) || {}, Q = param(S, pp), n = Q.jumlahSemester || 8, admPp = adm || ctx.role === 'wadir', lock = admPp ? '' : 'disabled';
      const nn = (id, v) => `<input class="inp pnum" type="number" id="${id}" value="${v == null ? '' : v}" ${lock}>`;
      const bx = el.querySelector('#pp-box'); if (!bx) return;
      bx.innerHTML = `<div class="pform">
        <div class="pfrow"><span>Prodi</span><select class="inp" id="pp-pid">${prodiAktif(S).map(x => `<option value="${x.id}" ${x.id === pp ? 'selected' : ''}>${x.id} · ${esc(x.nama)}</option>`).join('')}</select><small>${pr.status === 'usulan' ? 'prodi usulan' : 'prodi berjalan'}</small></div>
        <div class="pfrow"><span>Jenjang</span><select class="inp" id="pp-jenjang" ${lock}><option value="D4" ${pr.jenjang !== 'D3' ? 'selected' : ''}>D4 Sarjana Terapan (8 semester)</option><option value="D3" ${pr.jenjang === 'D3' ? 'selected' : ''}>D3 Diploma Tiga (6 semester)</option></select><small>mengubah jenjang memuat profil bawaannya, setelah itu nilai di bawah dapat disesuaikan</small></div>
        <div class="pfrow"><span>Jumlah semester</span>${nn('pp-sem', Q.jumlahSemester || 8)}<small>semester</small></div>
        <div class="pfrow"><span>Total SKS minimal dan maksimal</span><span class="duo">${nn('pp-smin', Q.totalSksMin)}${nn('pp-smax', Q.totalSksMax)}</span><small>D3 minimal 108 (Permendiktisaintek 39/2025)</small></div>
        <div class="pfrow"><span>Jumlah MK per prodi</span><span class="duo">${nn('pp-mmin', Q.mkProdiMin)}${nn('pp-mmax', Q.mkProdiMax)}</span><small>minimal dan maksimal</small></div>
        <div class="pfrow"><span>SKS Capstone Design</span>${nn('pp-caps', Q.capstoneSks)}<small>0 bila tidak ada MK capstone terpisah (proyek akhir D3 berfungsi sebagai capstone)</small></div>
        <div class="pfrow"><span>Batas capaian CPL: nilai minimal dan % mahasiswa</span><span class="duo">${nn('pp-nil', Q.piMinNilai)}${nn('pp-pct', Q.piMinPersen)}</span><small>Nilai batas (bawaan 65) dan persen mahasiswa yang harus mencapainya (bawaan 70). Berlaku untuk nilai MK, CPL, dan PI prodi ini.</small></div>
        <div class="pfrow"><span>Audit CPL Sikap dan komunikasi: batas sebaran</span><span class="duo">${nn('pp-sebmk', Q.auditCpl.sebarMaxMk)}${nn('pp-sebbb', Q.auditCpl.sebarMaxBobot)}</span><small>maksimal MK dan maksimal bobot (%). Di atas batas: peringatan kuning (anjuran prodi).</small></div>
        <div class="pfrow"><span>Audit CPL keahlian utama (KK): bobot minimal</span><span class="duo">${nn('pp-intit', Q.auditCpl.intiMinTiap)}${nn('pp-intiT', Q.auditCpl.intiMinTotal)}</span><small>minimal tiap CPL dan minimal total (%)</small></div>
        <div class="pfrow"><span>Audit bahan kajian: selisih bobot CPL dan dukungan BK</span>${nn('pp-bksel', Q.auditCpl.bkSelisih)}<small>poin persen; lebih besar dari ini diberi peringatan kuning</small></div>
        <div class="pfrow"><span>Audit praktikum: level R mulai semester</span>${nn('pp-prsm', Q.auditCpl.praktikRSmt)}<small>praktikum pada semester ini ke atas yang masih berlevel I diberi peringatan</small></div>
        <div class="pfrow"><span>Magang: PKL inti dan MK konversi</span><span class="duo">${nn('pp-mgi', Q.magangInti)}${nn('pp-mgk', Q.magangKonversi)}</span><small>SKS</small></div>
        ${Array.from({ length: n }, (_, i) => i + 1).map(sm => `<div class="pfrow"><span>Target SKS semester ${sm}</span>${nn('pp-k' + sm, (Q.kerangka[sm] || [])[0])}<small>${sm === n ? 'semester terakhir' : ''}</small></div>`).join('')}
        ${admPp ? '<div class="pfrow"><span></span><button class="btn pri" id="pp-simpan">Simpan parameter prodi ini</button><button class="btn ghost" id="pp-reset">Kembalikan ke bawaan jenjang</button></div>' : ''}</div>`;
      bx.querySelector('#pp-pid').onchange = (e) => { pp = e.target.value; gambar(); };
      if (!adm) return;
      const val = (id) => { const x = bx.querySelector('#' + id).value; return x === '' ? null : +x; };
      bx.querySelector('#pp-jenjang').onchange = async (e) => { const doc = { ...pr, jenjang: e.target.value, jenjangDipilih: true }; await save('prodi', doc, `Ubah jenjang prodi ${pp}: ${e.target.value}`); if (S.settings.paramProdi) delete S.settings.paramProdi[pp]; await saveSettings(); rerender(); };
      bx.querySelector('#pp-reset').onclick = async () => { if (!(await tanya(`Parameter khusus prodi ${pp} dikembalikan ke bawaan jenjangnya?`))) return; if (S.settings.paramProdi) delete S.settings.paramProdi[pp]; await saveSettings(); await addLog(`Parameter prodi ${pp} dikembalikan ke bawaan`); rerender(); };
      bx.querySelector('#pp-simpan').onclick = async () => {
        const sem = val('pp-sem') || 8, ker = {}; for (let sm = 1; sm <= 8; sm++) { const lama = (Q.kerangka[sm] || [0, null, null, null, null, null, null]).slice(); lama[0] = sm <= sem ? (val('pp-k' + sm) ?? lama[0]) : 0; if (sm > sem) { for (let i = 1; i < 7; i++) lama[i] = null; } ker[sm] = lama; }
        const o = { jumlahSemester: sem, totalSksMin: val('pp-smin'), totalSksMax: val('pp-smax'), mkProdiMin: val('pp-mmin'), mkProdiMax: val('pp-mmax'), capstoneSks: val('pp-caps') ?? 0, magangInti: val('pp-mgi'), magangKonversi: val('pp-mgk'), ...(val('pp-nil') > 0 ? { piMinNilai: val('pp-nil') } : {}), ...(val('pp-pct') > 0 ? { piMinPersen: val('pp-pct') } : {}), auditCpl: { ...(val('pp-sebmk') > 0 ? { sebarMaxMk: val('pp-sebmk') } : {}), ...(val('pp-sebbb') > 0 ? { sebarMaxBobot: val('pp-sebbb') } : {}), ...(val('pp-intit') > 0 ? { intiMinTiap: val('pp-intit') } : {}), ...(val('pp-intiT') > 0 ? { intiMinTotal: val('pp-intiT') } : {}), ...(val('pp-prsm') > 0 ? { praktikRSmt: val('pp-prsm') } : {}), ...(val('pp-bksel') > 0 ? { bkSelisih: val('pp-bksel') } : {}) }, masaStudiNormal: Math.ceil(sem / 2) * 2 === sem ? sem : sem, kerangka: ker };
        if (!(o.totalSksMin > 0) || o.totalSksMax < o.totalSksMin) { toast('Total SKS minimal dan maksimal tidak sah.'); return; }
        S.settings.paramProdi = { ...(S.settings.paramProdi || {}), [pp]: o };
        const qa = Q.auditCpl || {}, ba = Object.keys(o.auditCpl || {}).filter(k => JSON.stringify(qa[k]) !== JSON.stringify(o.auditCpl[k])).map(k => `${k} ${qa[k]} menjadi ${o.auditCpl[k]}`);
        await saveSettings(); await addLog(`Ubah parameter prodi ${pp}: ${sem} semester, SKS ${o.totalSksMin}-${o.totalSksMax}${ba.length ? `; batas audit CPL: ${ba.join(', ')}` : ''}`); toast('Parameter prodi ' + pp + ' disimpan.'); rerender();
      };
    };
    el.insertAdjacentHTML('beforeend', `<div class="card" style="margin-top:18px">${head('Parameter per prodi', 'Dipakai pemeriksa, gerbang tahap, dan kesesuaian untuk prodi yang dipilih. Prodi usulan D3 memakai profil 6 semester.', 'gear', '#8b5cf6')}<div id="pp-box"></div></div>`);
    gambar(); }
  const kotor = el.querySelector('#p-dirty');
  if (kotor) el.querySelectorAll('input').forEach(i => i.addEventListener('input', () => { kotor.textContent = 'Ada perubahan yang belum disimpan. Tekan Simpan parameter.'; kotor.style.color = '#d97706'; kotor.style.fontWeight = '700'; }));
  if (!adm) return;
  const v = (id) => { const x = el.querySelector('#' + id).value; return x === '' ? null : +x; };
  el.querySelector('#p-save').onclick = async () => {
    const sebelum = daftarTarget(); const alasanT = (el.querySelector('#p-alasan').value || '').trim();
    const ker = {}; for (let s = 1; s <= 8; s++) ker[s] = P.kerangka[s].map((_, i) => v(`k-${s}-${i}`));
    const kodeBakuForm = () => { const out = []; for (let i = 0; el.querySelector('#kb-p-' + i); i++) { const p = el.querySelector('#kb-p-' + i).value.trim(), k = el.querySelector('#kb-k-' + i).value.trim(), n = el.querySelector('#kb-n-' + i).value.trim(); if (p && k) out.push({ p, k, n }); } return out; };
    for (const x of kodeBakuForm()) { try { new RegExp(x.p, 'i'); } catch (e) { toast('Pola nama tidak sah: ' + x.p); return; } if (!/^[A-Z]{2}[1-4]\d{3}$/i.test(x.k)) { toast('Kode tidak sesuai pola: ' + x.k); return; } }
    if (!(v('p-t') > 0) || GK.some(g => !(v('p-' + g) > 0))) { toast('Durasi harus lebih dari nol'); return; }
    const paramLama = S.settings.param, jpLama = S.settings.jp;
    S.settings.param = { ...(S.settings.param || {}), gerbangTahap: v('p-gerbang') !== 0, menitTeori: v('p-t'), praktikMaxSks: v('p-pmaxs') || 3, capstoneSks: v('p-caps') || 4, magangInti: v('p-mgi') || 10, magangKonversi: v('p-mgk') || 10, masaStudiNormal: v('p-msn') || 8, masaStudiMaks: v('p-msm') || 14, kodeBaku: kodeBakuForm(), durasiPraktik: Object.fromEntries(GK.map(g => [g, v('p-' + g)])), bebanRiilMin: v('p-bmin'), bebanRiilMax: v('p-bmax'), kategoriBeban: Object.fromEntries(Object.entries(P.kategoriBeban || {}).map(([k, x]) => [k, { nama: x.nama, min: v('p-kb-min-' + k), max: v('p-kb-max-' + k) }])), totalSksMin: v('p-sks'), totalSksMax: v('p-sksmax') || 156, penetapanWajib: v('p-wajib') !== 0, mkProdiMin: v('p-mkmin'), mkProdiMax: v('p-mkmax'), muatanSpesifikMin: v('p-spes'), pendidikanUmumMax: v('p-umum'), matSainsMin: v('p-mat'), praktikMin: v('p-prmin'), praktikMax: v('p-prmax'), piMinPersen: v('p-pipct'), piMinNilai: v('p-pinil'), nimPos: v('p-nimpos') || 1, nimLen: v('p-nimlen') || 2, piPerCplMin: v('p-pimin'), piPerCplMax: v('p-pimax'), cpmkPerMk: { min: v('p-cmmin') || 2, max: v('p-cmmax') || 4 }, subPerCpmk: { min: v('p-scmin') || 2, max: v('p-scmax') || 3 }, indikatorPerSub: { min: v('p-inmin') || 3, max: v('p-inmax') || 3 }, cplMin: { total: v('c-tot') || 0, ...Object.fromEntries(Object.keys(RANAH_CPL).map(r => [r, v('c-' + r) || 0])) }, cplIabee: Object.fromEntries(Object.keys(RANAH_CPL).map(r => [r, Array.from(new Set(el.querySelector('#ci-' + r).value.toLowerCase().split(/[^a-z]+/).filter(x => HURUF_IABEE.includes(x)))).sort()])), kerangka: ker, dok: { sap: { no: el.querySelector('#d-sap-no').value.trim() || PARAM_DEFAULT.dok.sap.no, terbit: el.querySelector('#d-sap-tg').value.trim() || PARAM_DEFAULT.dok.sap.terbit, rev: el.querySelector('#d-sap-rv').value.trim() || PARAM_DEFAULT.dok.sap.rev }, acp: { no: el.querySelector('#d-acp-no').value.trim() || PARAM_DEFAULT.dok.acp.no, terbit: el.querySelector('#d-acp-tg').value.trim() || PARAM_DEFAULT.dok.acp.terbit, rev: el.querySelector('#d-acp-rv').value.trim() || PARAM_DEFAULT.dok.acp.rev }, lcm: { no: el.querySelector('#d-lcm-no').value.trim() || PARAM_DEFAULT.dok.lcm.no, terbit: el.querySelector('#d-lcm-tg').value.trim() || PARAM_DEFAULT.dok.lcm.terbit, rev: el.querySelector('#d-lcm-rv').value.trim() || PARAM_DEFAULT.dok.lcm.rev } } };
    S.settings.jp = { dur: v('j-dur') || JP_DEFAULT.dur, perDay: v('j-day') || JP_DEFAULT.perDay, days: v('j-days') || JP_DEFAULT.days };
    if (kb && !(await simpanKp())) return;
    const ubahT = daftarTarget().map((x, i) => ({ nama: x.nama, dari: sebelum[i] ? sebelum[i].berlaku : '', ke: x.berlaku })).filter(u => String(u.dari) !== String(u.ke));
    if (ubahT.length && !alasanT) { S.settings.param = paramLama; S.settings.jp = jpLama; toast('Isi alasan perubahan target Pedoman lebih dulu (kotak Alasan di atas tombol simpan).'); return; }
    if (ubahT.length) S.settings.riwayatTarget = [{ t: new Date().toISOString(), oleh: userName(), alasan: alasanT, ubah: ubahT }].concat(S.settings.riwayatTarget || []).slice(0, 100);
    await saveSettings(); await addLog('Ubah parameter kurikulum' + (ubahT.length ? ` (${ubahT.length} butir target Pedoman): ${alasanT}` : '')); rerender();
  };
  el.querySelector('#p-revisi').onclick = () => unduhRevisi();
  el.querySelector('#p-def').onclick = async () => { if (!(await tanya('Semua parameter dikembalikan ke nilai Buku Pedoman 2027. Lanjutkan?'))) return; S.settings.param = {}; delete S.settings.jp; await saveSettings(); await addLog('Parameter dikembalikan ke nilai pedoman'); rerender(); };
}

/* ---------- impor & ekspor ---------- */
function tImpor(el, ed, adm) {
  const boleh = ed || ctx.role === 'prodi';
  el.innerHTML = `
  ${hasil ? `<div class="ribbon info" style="display:block">${hasil}</div>` : ''}
  <div class="grid g2">
    <div class="card">${head('Impor matriks kurikulum (Excel)', 'Berkas Matriks_Kurikulum_D4_PEM_Akamigas.xlsx yang sudah diisi prodi', 'upload', '#10b981')}
      <p class="small">Lembar <b>TP, TO, TI, TM, LG</b> dibaca sebagai daftar mata kuliah rancangan baru, lembar <b>CPL</b> sebagai rumusan CPL. Hanya prodi yang lembarnya berisi nama mata kuliah yang diganti. ${ctx.role === 'prodi' ? `Peran Tim Kurikulum hanya mengganti data prodi <b>${ctx.prodi}</b>.` : ''}</p>
      <p class="note">Mengganti daftar MK suatu prodi akan menghapus CPMK, Sub-CPMK, RPS, dan penugasan dosen prodi tersebut karena terikat pada MK lama.</p>
      <div class="drawer-act"><button class="btn pri" id="i-mx" ${boleh ? '' : 'disabled'}>${icon('upload')} Pilih berkas matriks</button></div></div>
    <div class="card">${head('Impor Tabel OBE (Excel templat OBE)', `Berkas Tabel Kurikulum OBE PEM Akamigas yang sudah dimiliki prodi ${esc(ctx.prodi)}`, 'upload', '#f472b6')}
      <p class="small">Prodi tidak mengetik ulang. Lembar <b>1 sampai 18</b> dibaca apa adanya: profil lulusan, CPL dan kode unsur SN Dikti, bahan kajian, mata kuliah (kode asli, semester, SKS teori dan praktik), CPMK, Sub-CPMK, serta teknik dan bobot penilaian. Kode CPL01, BK01, MK01, dan CPMK01 <b>tidak diubah</b>. Bobot dan teknik penilaian menjadi kerangka RPS (draf) yang tinggal dilengkapi dosen. Bagian yang belum ada, misalnya PI, butir IABEE, dan bidang ilmu BK, dimunculkan oleh menu Tabel OBE dan Pemeriksa Kurikulum.</p>
      <p class="note">Data prodi ${esc(ctx.prodi)} (profil, CPL, BK, MK, CPMK, Sub-CPMK, RPS, penugasan, dan PI) diganti dengan isi berkas. Unduh cadangan lebih dulu.</p>
      <div class="filters" style="margin:6px 0"><a class="btn sm" href="assets/templat/Templat_dan_Contoh_Isian_Kurikulum.xlsx" download>${icon('download')} Templat Excel + contoh isian</a><a class="btn sm" href="assets/templat/Panduan_Pengisian_Templat_Kurikulum_2027.docx" download>${icon('download')} Panduan pengisian (Word)</a></div>
      <div class="drawer-act">${DB.kurikulum === '2023' ? `<button class="btn" id="i-tpl23">${icon('download')} Templat Excel Kurikulum 2023</button>` : ''}<button class="btn pri" id="i-obe" ${boleh ? '' : 'disabled'}>${icon('upload')} Pilih berkas OBE</button></div></div>
    <div class="card">${head('Impor kurikulum berjalan (Excel)', 'Format lembar DATA dari dasbor beban prodi lama', 'upload', '#0ea5e9')}
      <p class="small">Kolom: ${DATA_HEAD.map(h => `<span class="tag">${h}</span>`).join(' ')}. Klasifikasi boleh MKWU, MKKK, MBE, MBS (lama) atau MKU, MKK, MBE, MBS. Data ini menjadi pembanding pada menu Beban Prodi & Kapasitas JP.</p>
      <div class="drawer-act"><button class="btn" id="i-tpl">${icon('download')} Templat kosong</button><button class="btn pri" id="i-lama" ${ed ? '' : 'disabled'}>${icon('upload')} Pilih berkas data</button></div></div>
    <div class="card">${head('Impor data dosen (Excel)', 'Daftar Urut Pegawai (DUK) atau template dosen', 'user', '#f5a524')}
      <p class="small">Dua format dikenali. <b>1) Berkas DUK</b> dengan lembar "DOSEN PER PRODI": hanya kolom Prodi, Nama/NIP, Jabatan, NIDN, Pendidikan, dan Bidang Ilmu yang dibaca. Kolom lain (NIK, telepon, tanggal lahir, keluarga, gaji) <b>tidak dibaca dan tidak disimpan</b>. <b>2) Template dosen</b>: ${DOSEN_HEAD.map(h => `<span class="tag">${h}</span>`).join(' ')}.</p>
      <p class="small">Berkas diproses di peramban Anda dan tidak dikirim ke mana pun. Dosen dicocokkan lewat NIP, NIDN, atau nama, jadi impor ulang memperbarui data tanpa menggandakan. Kolom <b>Prodi mengajar</b> (kode dipisah koma) mendaftarkan dosen yang mengajar di prodi lain.</p>
      <div class="drawer-act"><button class="btn" id="i-dtpl">${icon('download')} Template dosen</button><button class="btn" id="i-dexp">${icon('download')} Unduh data dosen saat ini</button><button class="btn pri" id="i-dsn" ${ed ? '' : 'disabled'}>${icon('upload')} Pilih berkas dosen</button></div></div>
    <div class="card">${head('Impor penugasan dosen (Excel)', 'Dosen mengampu MK di prodi mana pun', 'book', '#14b8a6')}
      <p class="small">Template berisi daftar MK, nama dosen yang sudah ada, dan lembar REFERENSI nama dosen terdaftar. Satu baris satu penugasan. Dosen dicocokkan lewat NIP, NIDN, atau nama (gelar, urutan, dan singkatan boleh berbeda; bila tidak ada yang cocok, nama dicatat apa adanya sebagai dosen baru), dan MK lewat kode atau nama pada prodi tersebut. Dosen yang sama boleh muncul di banyak prodi, dengan MK yang sama maupun berbeda. Penugasan yang sudah ada (dosen dan MK sama) diperbarui.</p>
      <div class="drawer-act"><button class="btn" id="i-ttpl">${icon('download')} Template penugasan</button><button class="btn pri" id="i-tgs" ${ed ? '' : 'disabled'}>${icon('upload')} Pilih berkas penugasan</button></div></div>
    <div class="card">${head('Impor pengampu MK kurikulum berjalan (Excel)', 'Daftar beban mengajar dosen per kelas, semester ganjil', 'book', '#8b5cf6')}
      <p class="small">Lembar "gasal" berkolom: ${AJAR_HEAD.map(h => `<span class="tag">${h}</span>`).join(' ')}. Satu baris satu dosen pada satu kelas, sehingga team teaching tercatat per dosen. Dosen dicocokkan dengan data dosen lewat nama. Dosen yang belum terdaftar (dosen luar biasa, purna, dan lainnya) ditambahkan otomatis. Hasilnya tampil di menu Beban Dosen, tab <b>Beban kurikulum berjalan</b>.</p>
      <div class="drawer-act"><button class="btn pri" id="i-ajr" ${ed ? '' : 'disabled'}>${icon('upload')} Pilih berkas pengampu</button></div></div>
    <div class="card">${head('Cadangan seluruh data', 'Satu berkas JSON berisi semua koleksi KUREKAM', 'db', '#8b5cf6')}
      <p class="small">Unduh cadangan sebelum impor besar. Berkas cadangan dapat dipulihkan kembali oleh Admin.</p>
      <div class="drawer-act"><button class="btn" id="i-bak">${icon('download')} Unduh cadangan</button><button class="btn danger" id="i-res" ${adm ? '' : 'disabled'}>${icon('upload')} Pulihkan dari cadangan</button></div></div>
  </div><input type="file" id="i-file" style="display:none">`;
  const file = el.querySelector('#i-file');
  const pilih = (accept, fn) => { file.value = ''; file.accept = accept; file.onchange = async () => { const f = file.files[0]; if (!f) return; try { await fn(f); } catch (e) { console.error(e); hasil = `<b>Impor gagal.</b> ${esc(e.message)}`; } rerender(); }; file.click(); };
  const buku = async (f) => { const X = await loadXLSX(); return [X, X.read(await f.arrayBuffer(), { type: 'array' })]; };
  el.querySelector('#i-mx').onclick = () => pilih('.xlsx,.xls', async f => { const [X, wb] = await buku(f); hasil = await imporMatriks(X, wb); });
  const t23 = el.querySelector('#i-tpl23'); if (t23) t23.onclick = async () => { try { await unduhTemplat2023(ctx.prodi || 'TP'); } catch (e) { console.error(e); toast('Templat gagal dibuat: ' + (e.message || e)); } };
  el.querySelector('#i-obe').onclick = () => pilih('.xlsx,.xls', async f => { const [X, wb] = await buku(f); hasil = await imporObeUI(X, wb); });
  el.querySelector('#i-lama').onclick = () => pilih('.xlsx,.xls', async f => { const [X, wb] = await buku(f); hasil = await imporLama(X, wb); });
  el.querySelector('#i-dsn').onclick = () => pilih('.xlsx,.xls', async f => { const [X, wb] = await buku(f); hasil = await imporDosen(X, wb); });
  el.querySelector('#i-ajr').onclick = () => pilih('.xlsx,.xls', async f => { const [X, wb] = await buku(f); hasil = await imporAjar(X, wb); });
  el.querySelector('#i-tgs').onclick = () => pilih('.xlsx,.xls', async f => { const [X, wb] = await buku(f); hasil = await imporPenugasan(X, wb); });
  const tpl = async (head, contoh, lebar, nama, file) => { const X = await loadXLSX(); const wb = X.utils.book_new(); const ws = X.utils.aoa_to_sheet([head, ...contoh]); ws['!cols'] = lebar.map(w => ({ wch: w })); X.utils.book_append_sheet(wb, ws, nama); unduh(new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })]), file); };
  el.querySelector('#i-dexp').onclick = async () => {
    const X = await loadXLSX(), t = (v) => Array.isArray(v) ? v.join(', ') : String(v == null ? '' : v);
    const baris = S.dosen.slice().sort((a, b) => String(a.nama).localeCompare(String(b.nama), 'id')).map(d => [d.nama || '', t(d.nip), t(d.nidn), t(d.jabatan), t(d.pendidikan), t(d.homebase), t(d.prodiAjar), t(d.bidang), t(d.status), t(d.s1), t(d.s2), t(d.s3), t(d.sertifikasi)]);
    const wb = X.utils.book_new(), ws = X.utils.aoa_to_sheet([DOSEN_HEAD, ...baris]); ws['!cols'] = [34, 20, 14, 16, 12, 10, 14, 26, 16, 22, 22, 22, 36].map(w => ({ wch: w })); X.utils.book_append_sheet(wb, ws, 'DOSEN');
    const tgl = new Date().toISOString().slice(0, 10); unduh(new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })]), `Data_Dosen_${tgl}.xlsx`); toast(`${baris.length} dosen diunduh. Berkas ini dapat diunggah kembali lewat Pilih berkas dosen.`);
  };
  el.querySelector('#i-dtpl').onclick = () => tpl(DOSEN_HEAD, [['Contoh Dosen, S.T., M.T. (hapus baris ini)', '199001012015011001', '0001019001', 'Lektor', 'S2', 'TP', 'TP, TO', 'Teknik Perminyakan', '', 'Teknik Perminyakan', 'Teknik Perminyakan', '', 'Well Control IWCF, Ahli K3 Migas']], [34, 20, 14, 16, 12, 10, 14, 26, 16, 22, 22, 22, 36], 'DOSEN', 'Template_Dosen.xlsx');
  el.querySelector('#i-ttpl').onclick = async () => { const X = await loadXLSX(); const mk = S.mk.filter(m => ctx.role !== 'prodi' || m.prodi === ctx.prodi).slice().sort((a, b) => a.prodi.localeCompare(b.prodi) || a.smt - b.smt || String(a.kode).localeCompare(b.kode)); unduh(new Blob([X.write(bangunTemplatePenugasan(X, S, mk, kelasOf, ctx.role === 'prodi' ? ctx.prodi : 'semua prodi'), { bookType: 'xlsx', type: 'array' })]), `Template_Penugasan_Dosen${ctx.role === 'prodi' ? '_' + ctx.prodi : ''}.xlsx`); };
  el.querySelector('#i-tpl').onclick = async () => { const X = await loadXLSX(); const wb = X.utils.book_new(); const ws = X.utils.aoa_to_sheet([DATA_HEAD, ['TP', 1, 'CONTOH01', 'Contoh mata kuliah (hapus baris ini)', 'MBE', 1, 1, 'A, B, C']]); ws['!cols'] = [14, 10, 12, 48, 12, 10, 12, 16].map(w => ({ wch: w })); X.utils.book_append_sheet(wb, ws, 'DATA'); unduh(new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })]), 'Template_Data_Kurikulum_Berjalan.xlsx'); };
  el.querySelector('#i-bak').onclick = () => { const o = {}; Object.keys(S).forEach(k => { o[k] = k === 'settings' ? [S.settings] : S[k]; }); unduh(new Blob([JSON.stringify(o)], { type: 'application/json' }), `kurekam-cadangan-${new Date().toISOString().slice(0, 10)}.json`); };
  el.querySelector('#i-res').onclick = () => pilih('.json', async f => { const d = JSON.parse(await f.text()); if (!Array.isArray(d.mk) || !Array.isArray(d.prodi)) throw new Error('Berkas bukan cadangan KUREKAM.'); if (!(await tanya(`Seluruh data akan diganti dengan isi cadangan (${d.mk.length} MK). Lanjutkan?`))) { hasil = ''; return; } await titikOtomatis('Sebelum memulihkan dari berkas cadangan'); await replaceData(d); await addLog('Pulihkan data dari cadangan'); hasil = '<b>Data dipulihkan dari cadangan.</b>'; });
}

function cariHeader(X, ws, wajib) {
  const rows = X.utils.sheet_to_json(ws, { header: 1, defval: '', blankrows: false });
  for (let i = 0; i < Math.min(10, rows.length); i++) { const h = rows[i].map(norm); if (wajib.every(w => h.some(x => w.test(x)))) return { rows, hi: i, h }; }
  return null;
}
const kol = (h, ...pats) => { for (const p of pats) { const i = h.findIndex(x => p.test(x)); if (i >= 0) return i; } return -1; };

async function imporMatriks(X, wb) {
  const out = [], mkBaru = [], ganti = [];
  for (const p of S.prodi) {
    if (ctx.role === 'prodi' && p.id !== ctx.prodi) continue;
    const ws = wb.Sheets[p.id]; if (!ws) continue;
    const t = cariHeader(X, ws, [/^smt|^semester/, /^nama/]); if (!t) { out.push(`${p.id}: kepala tabel tidak ditemukan`); continue; }
    const { rows, hi, h } = t, c = { smt: kol(h, /^smt/, /^semester/), kode: kol(h, /^kode/), nama: kol(h, /^nama/), kel: kol(h, /^kelompok/), kunci: kol(h, /^jeniskunci/), T: kol(h, /^t$/, /^sksteori/), P: kol(h, /^p$/, /^skspraktik/), pra: kol(h, /^prasyarat/), kat: kol(h, /^kategori/), lok: kol(h, /^lokasi/), ket: kol(h, /^keterangan/) };
    const cplCols = h.map((x, i) => [/^cpl\d+$/.test(x) ? x.toUpperCase() : null, i]).filter(x => x[0]);
    const cplProdi = S.cpl.filter(x => x.prodi === p.id);
    const list = []; let no = 0;
    for (let r = hi + 1; r < rows.length; r++) {
      const row = rows[r], nama = String(row[c.nama] || '').trim(), smt = parseInt(row[c.smt], 10); if (!nama || !(smt >= 1 && smt <= 8)) continue;
      no++; const kelRaw = String(row[c.kel] || '').trim(), kel = KMAP[kelRaw] ? kelRaw : (KELOMPOK.find(k => norm(k.id) === norm(kelRaw)) || KELOMPOK.find(k => k.g === kelRaw.slice(0, 3).toUpperCase()) || KELOMPOK[6]).id;
      const kunci = String(c.kunci >= 0 ? row[c.kunci] : '').trim(), T = +row[c.T] || 0, Pp = +row[c.P] || 0, katRaw = String(c.kat >= 0 ? row[c.kat] : '').trim();
      list.push({ id: `${p.id}-MK${pad(no)}`, prodi: p.id, smt, kode: String(row[c.kode] || '').trim() || `${p.id}${smt}${pad(no)}`, nama, kel, kunci: /^ruang/i.test(kunci) ? '' : kunci, T, P: Pp, prasyarat: [], praTxt: String(c.pra >= 0 ? row[c.pra] : '').trim(), kat: KAT_IABEE.includes(katRaw) ? katRaw : KMAP[kel].iabee, lokasi: String(c.lok >= 0 ? row[c.lok] : '').trim() || (Pp > T ? 'Laboratorium' : 'Kampus'), ket: String(c.ket >= 0 ? row[c.ket] : '').trim(), bk: [],
        cpl: cplCols.filter(([, i]) => String(row[i]).trim()).map(([k]) => { const n = parseInt(k.slice(3), 10); const x = cplProdi.find(q => norm(q.kode) === norm(k)) || cplProdi[n - 1]; return x && x.id; }).filter(Boolean) });
    }
    const ruang = list.filter(m => !m.kunci).length;
    if (!ruang) { out.push(`${p.id}: lembar belum berisi mata kuliah ruang prodi, dilewati`); continue; }
    list.forEach(m => { m.prasyarat = m.praTxt.split(/[,;]+/).map(s => s.trim()).filter(Boolean).map(s => (list.find(x => norm(x.kode) === norm(s) || norm(x.nama) === norm(s)) || {}).id).filter(Boolean); delete m.praTxt; });
    mkBaru.push(...list); ganti.push(p.id); out.push(`${p.id}: ${list.length} MK dibaca (${ruang} ruang prodi), ${list.reduce((a, m) => a + m.T + m.P, 0)} SKS`);
  }
  /* lembar CPL */
  let cplBaru = 0; const wc = wb.Sheets.CPL;
  if (wc) { const t = cariHeader(X, wc, [/^kode$/]); if (t) for (const p of S.prodi) {
    if (ctx.role === 'prodi' && p.id !== ctx.prodi) continue;
    const ci = t.h.findIndex(x => x.startsWith(p.id.toLowerCase()) && /rumusan/.test(x)), ii = t.h.findIndex(x => x.startsWith(p.id.toLowerCase()) && /iabee/.test(x)); if (ci < 0) continue;
    const baris = t.rows.slice(t.hi + 1).filter(r => String(r[ci]).trim()); if (!baris.length) continue;
    const docs = baris.map(r => { const kode = String(r[0]).trim(); const old = S.cpl.find(x => x.prodi === p.id && norm(x.kode) === norm(kode)); return { ...(old || { id: `${p.id}-${kode}`, prodi: p.id, kode, ranah: 'Keterampilan khusus', pl: [] }), teks: String(r[ci]).trim(), iabee: ii >= 0 ? String(r[ii]).split(/[,;\s]+/).filter(Boolean) : (old ? old.iabee : []) }; });
    await saveMany('cpl', docs); cplBaru += docs.length;
  } }
  if (!ganti.length && !cplBaru) return '<b>Tidak ada yang diimpor.</b><br>' + out.map(esc).join('<br>');
  if (ganti.length) {
    if (!(await tanya(`Daftar MK prodi ${ganti.join(', ')} akan diganti dengan isi berkas. CPMK, Sub-CPMK, RPS, dan penugasan dosen prodi tersebut ikut dihapus. Lanjutkan?`, 'Ganti data'))) return '<b>Impor dibatalkan.</b>';
    const keep = (arr) => arr.filter(x => !ganti.includes(x.prodi));
    const d = {}; Object.keys(S).forEach(k => { d[k] = k === 'settings' ? [{ ...S.settings, demo: S.settings.demo }] : S[k]; });
    d.mk = keep(S.mk).concat(mkBaru); d.cpmk = keep(S.cpmk); d.sub = keep(S.sub); d.rps = keep(S.rps); d.tugas = keep(S.tugas);
    await titikOtomatis('Sebelum impor Excel MK');
    for (const q of ganti) await buatTitikProdi(q, 'Sebelum impor Excel MK ' + q, 'sebelum');
    await replaceData(d, { tanpaBersama: true });
  }
  await addLog(`Impor matriks kurikulum: ${ganti.join(', ') || 'tanpa MK'}${cplBaru ? `, ${cplBaru} CPL` : ''}`);
  return `<b>Impor matriks selesai.</b>${cplBaru ? ` ${cplBaru} rumusan CPL diperbarui.` : ''}<br>` + out.map(esc).join('<br>') + '<br>Lanjutkan dengan menu Pemeriksa Kurikulum untuk melihat kesesuaian kerangka.';
}

export async function imporObeUI(X, wb) {
  const pid = ctx.prodi; if (!pid || !S.prodi.find(x => x.id === pid)) throw new Error('Pilih prodi terlebih dahulu.');
  const h = imporObe(X, wb, pid), r = h.ringkas;
  const longgar = DB.kurikulum === '2023';
  if (!(await tanya(`Prodi ${pid} akan diganti dengan isi berkas: ${r.pl} profil, ${r.cpl} CPL, ${r.bk} BK, ${r.mk} MK (${r.sks} SKS), ${r.cpmk} CPMK, ${r.sub} Sub-CPMK, dan ${r.rps} kerangka RPS. ${longgar ? 'RPS yang sudah diisi dosen dan penugasan dosen DIPERTAHANKAN: dipindah ke MK berkode sama dan Sub-CPMK-nya disesuaikan dengan Sub-CPMK prodi.' : 'PI, penugasan dosen, dan RPS lama prodi ini ikut dihapus.'} Lanjutkan?`, 'Ganti data'))) return '<b>Impor dibatalkan.</b>';
  const keep = (arr) => (arr || []).filter(x => x.prodi !== pid), milik = (arr) => (arr || []).filter(x => x.prodi === pid);
  const d = {}; Object.keys(S).forEach(k => { d[k] = k === 'settings' ? [{ ...S.settings, demo: S.settings.demo }] : S[k]; });
  ['pl', 'cpl', 'bk', 'mk', 'cpmk', 'sub', 'rps'].forEach(k => { d[k] = keep(S[k]).concat(k === 'rps' ? h.rps : h.data[k]); });
  d.tugas = keep(S.tugas); d.pi = keep(S.pi);
  /* Kurikulum 2023: kerja dosen tidak hilang saat prodi mengunggah kurikulum yang benar */
  const ps = longgar ? pertahankanIsianDosen(d, { mk: milik(S.mk), cpmk: milik(S.cpmk), sub: milik(S.sub), rps: milik(S.rps), tugas: milik(S.tugas) }, pid) : null;
  if (!(S.bok || []).some(b => b.prodi === pid)) d.bok = (S.bok || []).concat(bokStandarProdi(pid));
  await titikOtomatis('Sebelum impor Excel OBE ' + pid);
  await buatTitikProdi(pid, 'Sebelum impor Excel OBE ' + pid, 'sebelum');
  await replaceData(d, { tanpaBersama: true });
  await addLog(`Impor Tabel OBE prodi ${pid}: ${r.cpl} CPL, ${r.mk} MK, ${r.cpmk} CPMK`);
  return `<b>Impor Tabel OBE ${esc(pid)} selesai.</b> ${r.cpl} CPL, ${r.bk} BK, ${r.mk} MK (${r.sks} SKS), ${r.cpmk} CPMK, ${r.sub} Sub-CPMK, ${r.rps} kerangka RPS.<br>${h.laporan.length ? `<b>${h.laporan.length} catatan pada berkas:</b><br>` + h.laporan.slice(0, 15).map(esc).join('<br>') + (h.laporan.length > 15 ? `<br>… dan ${h.laporan.length - 15} lainnya` : '') + '<br>' : ''}${ps ? `<b>Isian dosen dipertahankan:</b> ${ps.rps} RPS, ${ps.tugas} penugasan, ${ps.subCocok} Sub-CPMK dosen cocok dengan Sub-CPMK prodi${ps.subUsulan ? `, ${ps.subUsulan} tetap menjadi usulan untuk ditinjau di menu CPMK` : ''}${ps.usulanMk ? `, ${ps.usulanMk} MK usulan dosen tetap ada` : ''}.${ps.perluCek.length ? ` RPS yang perlu dicek ulang dosen (Asisten RPS): ${ps.perluCek.slice(0, 8).map(esc).join(', ')}${ps.perluCek.length > 8 ? ', …' : ''}.` : ''}<br>` : ''}Lanjutkan di menu <b>Tabel OBE</b> dan <b>Pemeriksa Kurikulum</b> untuk melihat bagian yang masih perlu dilengkapi.`;
}

async function imporLama(X, wb) {
  const G = { MKWU: 'MKU', MKU: 'MKU', MKKK: 'MKK', MKK: 'MKK', MBE: 'MBE', MBS: 'MBS' };
  const names = wb.SheetNames.slice().sort((a, b) => (/^data$/i.test(b) ? 1 : 0) - (/^data$/i.test(a) ? 1 : 0));
  let t = null; for (const n of names) { t = cariHeader(X, wb.Sheets[n], [/prodi|programstudi/, /klas|kelompok/]); if (t) break; }
  if (!t) throw new Error('Tidak ditemukan tabel dengan kolom Program Studi dan Klasifikasi. Gunakan template yang disediakan.');
  const h = t.h, c = { prodi: kol(h, /programstudi/, /prodi/), smt: kol(h, /^semester/, /^smt/, /^sem/), kode: kol(h, /^kode/), nama: kol(h, /^nama/, /matakuliah/), g: kol(h, /klasifikasi/, /kelompok/, /^klas/), T: kol(h, /sksteori/, /^teori/, /^t$/), P: kol(h, /skspraktik/, /^praktik/, /^p$/), kelas: kol(h, /kelasparalel/, /rombel/, /^kelas/) };
  const pid = (raw) => { const s = norm(raw); const p = S.prodi.find(x => norm(x.id) === s || norm(x.nama) === s); if (p) return p.id; if (s === 'lg' || s === 'lo' || /logistik/.test(s)) return 'LG'; if (/produksi/.test(s)) return 'TP'; if (/pengolahan/.test(s)) return 'TO'; if (/instrumentasi/.test(s)) return 'TI'; if (/mesin/.test(s)) return 'TM'; return null; };
  const docs = [], lewat = [];
  for (let r = t.hi + 1; r < t.rows.length; r++) {
    const row = t.rows[r], nama = String(row[c.nama] || '').trim(), kode = String(c.kode >= 0 ? row[c.kode] : '').trim(); if (!nama && !kode) continue;
    if (/^contoh/i.test(kode) || /hapus baris ini/i.test(nama)) continue;
    const p = pid(row[c.prodi]), smt = parseInt(String(row[c.smt]).replace(/\D/g, ''), 10), g = G[String(row[c.g] || '').toUpperCase().replace(/[^A-Z]/g, '')];
    if (!p || !(smt >= 1 && smt <= 8) || !g) { if (lewat.length < 8) lewat.push(`baris ${r + 1}: ${!p ? 'prodi tidak dikenali' : !g ? 'klasifikasi tidak dikenali' : 'semester di luar 1–8'}`); continue; }
    docs.push({ id: 'L' + String(docs.length + 1).padStart(4, '0'), prodi: p, smt, kode: kode || '-', nama: nama || '(tanpa nama)', g, T: Math.max(0, +row[c.T] || 0), P: Math.max(0, +row[c.P] || 0), kelas: String(c.kelas >= 0 ? row[c.kelas] : '').split(/[,;/|\s]+/).map(s => s.trim().toUpperCase()).filter(Boolean) });
  }
  if (!docs.length) throw new Error('Tidak ada baris data yang valid. ' + lewat.join('; '));
  if (!(await tanya(`Data kurikulum berjalan (${S.lama.length} MK) akan diganti dengan ${docs.length} MK dari berkas. Lanjutkan?`, 'Ganti data'))) return '<b>Impor dibatalkan.</b>';
  await DB.replaceAll('lama', docs); S.lama = docs; await addLog(`Impor kurikulum berjalan: ${docs.length} MK`);
  return `<b>Impor kurikulum berjalan selesai.</b> ${docs.length} MK dibaca: ${S.prodi.map(p => `${p.id} ${docs.filter(d => d.prodi === p.id).length}`).join(', ')}.${lewat.length ? '<br>Dilewati: ' + lewat.map(esc).join('; ') : ''}`;
}

const DOSEN_HEAD = ['Nama', 'NIP', 'NIDN', 'Jabatan', 'Pendidikan', 'Homebase', 'Prodi mengajar', 'Bidang', 'Status', 'Bidang S1', 'Bidang S2', 'Bidang S3', 'Sertifikasi'];
const TUGAS_HEAD = ['Prodi', 'Dosen', 'Kode MK', 'Nama MK', 'Kelas', 'Porsi T', 'Porsi P', 'Koordinator'];
const kodeProdi = (raw) => { const s = norm(raw); if (!s) return null; const p = S.prodi.find(x => norm(x.id) === s || norm(x.nama) === s); if (p) return p.id; if (s === 'lg' || s === 'lo' || /logistik/.test(s)) return 'LG'; if (/produksi/.test(s)) return 'TP'; if (/pengolahan/.test(s)) return 'TO'; if (/instrumentasi/.test(s)) return 'TI'; if (/mesin/.test(s)) return 'TM'; return null; };
const rapi = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const cocokDosen = (nip, nidn, nama) => S.dosen.find(d => (nip && norm(d.nip) === norm(nip)) || (nidn && norm(d.nidn) === norm(nidn))) || S.dosen.find(d => norm(d.nama) === norm(nama));
const digit = (v) => String(v == null ? '' : v).replace(/\D/g, '');

/** Membaca tabel dengan kepala satu atau dua baris (format DUK memakai dua baris). */
function bacaTabel(X, wb, wajib, pref = /dosen|penugasan/i) {
  const skor = (n) => /per\s*prodi/i.test(n) ? 2 : pref.test(n) ? 1 : 0;
  const urut = wb.SheetNames.slice().sort((x, y) => skor(y) - skor(x));
  for (const n of urut) {
    const rows = X.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', blankrows: false });
    for (let i = 0; i < Math.min(12, rows.length); i++) {
      const a = rows[i].map(norm); const nm = a.findIndex(x => wajib.test(x)); if (nm < 0) continue;
      const lanjut = rows[i + 1] && !rapi(rows[i + 1][nm]) && rows[i + 1].filter(x => rapi(x)).length >= 3;
      const h = rows[i].map((x, j) => norm(String(x) + ' ' + (lanjut ? rows[i + 1][j] : '')));
      return { rows, h, mulai: i + 1 + (lanjut ? 1 : 0), sheet: n };
    }
  }
  return null;
}

async function imporDosen(X, wb) {
  const t = bacaTabel(X, wb, /^nama/);
  if (!t) throw new Error('Kolom Nama tidak ditemukan. Gunakan berkas DUK (lembar DOSEN PER PRODI) atau template dosen.');
  const { h, rows, mulai } = t;
  const c = { nama: kol(h, /^nama/), nip: kol(h, /^nip$/), nidn: kol(h, /nidn|nidk|nuptk/), jab: kol(h, /^jabatan(?!.*tmt)/), pend: kol(h, /^pendidikan/), home: kol(h, /^homebase/, /^prodi$/), ajar: kol(h, /^prodimengajar/), bid: kol(h, /^bidang(ilmu)?$/, /^bidang$/, /keahlian/), st: kol(h, /^status/), s1: kol(h, /^bidangs1/, /^s1/), s2: kol(h, /^bidangs2/, /^s2/), s3: kol(h, /^bidangs3/, /^s3/), sert: kol(h, /^sertifikasi/, /^sertifikat/) };
  const duk = c.nip < 0 && /nip/.test(h[c.nama]);   /* kolom "Nama / NIP": nama dan NIP dalam satu sel */
  const docs = [], lewat = []; let baru = 0, tubel = 0; const pakai = new Set();
  for (let r = mulai; r < rows.length; r++) {
    const row = rows[r], sel = String(row[c.nama] || ''); if (!/[A-Za-z]{3}/.test(sel)) continue;
    let nama, nip = c.nip >= 0 ? digit(row[c.nip]) : '';
    if (duk || /\n/.test(sel)) { const bagian = sel.split(/\r?\n/).map(rapi).filter(Boolean); nama = bagian[0]; const n18 = digit(bagian.slice(1).join('')); if (n18.length >= 8) nip = n18; } else nama = rapi(sel);
    if (/hapus baris ini/i.test(nama)) continue;
    const nidn = c.nidn >= 0 ? digit(row[c.nidn]) : '';
    const jabRaw = c.jab >= 0 ? rapi(row[c.jab]) : '', stRaw = c.st >= 0 ? rapi(row[c.st]) : '';
    const isTubel = /tugas belajar/i.test(jabRaw + ' ' + stRaw);
    const jabF = JAB_FUNGS.slice().reverse().find(j => new RegExp(j, 'i').test(jabRaw)) || (jabRaw && !/penelaah|kebijakan/i.test(jabRaw) ? jabRaw : '');
    const hbRaw = c.home >= 0 ? rapi(row[c.home]) : '', hb = kodeProdi(hbRaw) || (/^bersama$/i.test(hbRaw) ? 'Bersama' : null);
    if (c.home >= 0 && hbRaw && !hb && lewat.length < 6) lewat.push(`${nama}: prodi "${hbRaw}" tidak dikenali, homebase diisi Bersama`);
    const ajar = c.ajar >= 0 ? String(row[c.ajar] || '').split(/[,;/|\s]+/).map(kodeProdi).filter(Boolean) : [];
    const old = cocokDosen(nip, nidn, nama); if (old && pakai.has(old.id)) continue; if (!old) baru++; if (isTubel) tubel++;
    const d = { ...(old || { id: uid('D') + docs.length }), nama, nip: nip || (old && old.nip) || '', nidn: nidn || (old && old.nidn) || '', homebase: hb || (old ? old.homebase : 'Bersama'), jabatan: jabF || (old && old.jabatan) || '', pendidikan: (c.pend >= 0 && rapi(row[c.pend])) || (old && old.pendidikan) || '', bidang: (c.bid >= 0 && rapi(row[c.bid])) || (old && old.bidang) || '', s1: (c.s1 >= 0 && rapi(row[c.s1])) || (old && old.s1) || '', s2: (c.s2 >= 0 && rapi(row[c.s2])) || (old && old.s2) || '', s3: (c.s3 >= 0 && rapi(row[c.s3])) || (old && old.s3) || '', sertifikasi: (c.sert >= 0 && rapi(row[c.sert])) || (old && old.sertifikasi) || '', status: isTubel ? 'Tugas belajar' : (stRaw || (old && old.status) || ''), prodiAjar: Array.from(new Set([...(old && old.prodiAjar || []), ...ajar])).filter(x => x !== (hb || (old && old.homebase))) };
    pakai.add(d.id); docs.push(d);
  }
  if (!docs.length) throw new Error('Tidak ada baris dosen yang terbaca.');
  await saveMany('dosen', docs, `Impor dosen: ${docs.length} baris`);
  /* dosen contoh dari data awal: tawarkan untuk dihapus bersama penugasannya */
  let ket = '';
  const contoh = S.dosen.filter(d => /^D-[A-Z0-9]+-\d{2}$/.test(d.id) && !d.nip && !d.nidn && !pakai.has(d.id));
  if (contoh.length && baru) {
    const tg = S.tugas.filter(x => contoh.some(d => d.id === x.dosen));
    if (await tanya(`Masih ada ${contoh.length} dosen contoh dari data awal (misalnya "${contoh[0].nama}") dengan ${tg.length} penugasan contoh. Hapus semuanya agar rekap beban hanya berisi dosen asli?`, 'Hapus dosen contoh')) {
      for (const x of tg) await remove('tugas', x.id); for (const d of contoh) await remove('dosen', d.id); ket = ` Dosen contoh (${contoh.length}) dan ${tg.length} penugasan contoh dihapus. Isi penugasan asli lewat menu Beban Dosen atau impor penugasan.`;
    }
  }
  const per = S.prodi.map(p => `${p.id} ${docs.filter(d => d.homebase === p.id).length}`).join(', ');
  return `<b>Impor dosen selesai.</b> ${baru} dosen baru ditambahkan dan ${docs.length - baru} diperbarui (homebase: ${per}${docs.some(d => d.homebase === 'Bersama') ? `, Bersama ${docs.filter(d => d.homebase === 'Bersama').length}` : ''}${tubel ? `; ${tubel} tugas belajar` : ''}).${ket}${lewat.length ? '<br>Catatan: ' + lewat.map(esc).join('; ') : ''}<br>Dosen mana pun dapat ditugaskan di prodi lain pada menu Beban Dosen.`;
}

const AJAR_HEAD = ['Program Studi', 'Semester', 'Kode MK', 'Nama MK', 'Dosen Pengampu', 'Status Dosen', 'sks dosen Teori', 'sks dosen Praktik', 'Jenis MK'];
const inti = (s) => norm(String(s || '').replace(/\r?\n.*/s, '').split(',')[0].replace(/\b(prof|dr|drs|dra|ir|h|hj)\b\.?/gi, ''));
const STATUS_AJAR = (v) => { const s = norm(v); return /nonakademisi/.test(s) ? 'Dosen luar biasa (non akademisi)' : /akademisi/.test(s) ? 'Dosen luar biasa (akademisi)' : /purna/.test(s) ? 'Dosen purna' : /capstone|ta$/.test(s) ? 'Tim capstone/TA' : ''; };

async function imporAjar(X, wb) {
  const t = bacaTabel(X, wb, /^dosenpengampu/, /gasal|ganjil/i);
  if (!t) throw new Error('Kolom "Dosen Pengampu" tidak ditemukan. Gunakan lembar daftar pengampu per kelas.');
  const { h, rows, mulai } = t;
  const c = { prodi: kol(h, /^programstudi/, /^prodi/), smt: kol(h, /^semester/), kode: kol(h, /^kodemk/, /^kode/), nama: kol(h, /^namamk/), dos: kol(h, /^dosenpengampu/), st: kol(h, /^statusdosen/), sT: kol(h, /^sksdosenteori/), sP: kol(h, /^sksdosenpraktik/), g: kol(h, /^jenismk/), kls: kol(h, /^kelas$/), kls2: h.map((x, i) => /^kelas$/.test(x) ? i : -1).filter(i => i >= 0).pop() };
  if ([c.prodi, c.kode, c.dos, c.sT, c.sP].some(x => x < 0)) throw new Error('Kolom wajib belum lengkap (Program Studi, Kode MK, Dosen Pengampu, sks dosen Teori/Praktik).');
  const G = { MKWU: 'MKU', MKU: 'MKU', MKKK: 'MKK', MKK: 'MKK', MBE: 'MBE', MBS: 'MBS' };
  const docs = [], lewat = []; let tanpa = 0;
  const idx = new Map(); S.dosen.forEach(d => { const k = inti(d.nama); if (k && !idx.has(k)) idx.set(k, d); });
  const baru = new Map();
  for (let r = mulai; r < rows.length; r++) {
    const row = rows[r], nm = rapi(row[c.dos]), kode = rapi(row[c.kode]); if (!kode && !nm) continue;
    const p = kodeProdi(row[c.prodi]); if (!p) { if (lewat.length < 5) lewat.push(`baris ${r + 1}: prodi tidak dikenali`); continue; }
    if (!nm || nm === '0') { tanpa++; continue; }
    const key = inti(nm); let d = idx.get(key) || baru.get(key);
    const stt = STATUS_AJAR(c.st >= 0 ? row[c.st] : '');
    if (!d) { d = { id: uid('D') + baru.size, nama: nm, nip: '', nidn: '', homebase: stt ? 'Bersama' : p, jabatan: '', pendidikan: '', bidang: '', status: stt || 'Belum ada di DUK', prodiAjar: [], _n: {} }; baru.set(key, d); }
    if (d._n) d._n[p] = (d._n[p] || 0) + 1;
    docs.push({ id: 'A' + String(docs.length + 1).padStart(4, '0'), prodi: p, smt: parseInt(row[c.smt], 10) || 0, kode, nama: rapi(row[c.nama]), kelas: rapi(c.kls2 >= 0 ? row[c.kls2] : ''), dosen: d.id, sT: Math.max(0, +row[c.sT] || 0), sP: Math.max(0, +row[c.sP] || 0), g: G[String(row[c.g] || '').toUpperCase().replace(/[^A-Z]/g, '')] || 'MKK', status: stt || (/internal/i.test(String(row[c.st])) ? 'Dosen internal' : '') });
  }
  if (!docs.length) throw new Error('Tidak ada baris pengampu yang valid. ' + lewat.join('; '));
  if (S.ajar.length && !(await tanya(`Data pengampu kurikulum berjalan (${S.ajar.length} baris) akan diganti dengan ${docs.length} baris dari berkas. Lanjutkan?`, 'Ganti data'))) return '<b>Impor dibatalkan.</b>';
  const tambah = Array.from(baru.values()).map(d => { const n = d._n; delete d._n; if (d.status === 'Belum ada di DUK') d.homebase = Object.keys(n).sort((a, b) => n[b] - n[a])[0]; return d; });
  if (tambah.length) await saveMany('dosen', tambah, `Tambah ${tambah.length} dosen dari daftar pengampu`);
  await DB.replaceAll('ajar', docs); S.ajar = docs; await addLog(`Impor pengampu kurikulum berjalan: ${docs.length} baris`);
  const peng = new Set(docs.map(x => x.dosen)); const lin = Array.from(peng).filter(id => new Set(docs.filter(x => x.dosen === id).map(x => x.prodi)).size > 1).length;
  const per = {}; tambah.forEach(d => { per[d.status] = (per[d.status] || 0) + 1; });
  return `<b>Impor pengampu selesai.</b> ${docs.length} baris pengampu dari ${peng.size} dosen terbaca (${peng.size - tambah.length} cocok dengan data dosen, ${tambah.length} ditambahkan${tambah.length ? ': ' + Object.entries(per).map(([k, v]) => `${v} ${esc(k)}`).join(', ') : ''}). ${lin} dosen mengajar di lebih dari satu prodi.${tanpa ? ` ${tanpa} baris tanpa nama dosen dilewati.` : ''}${lewat.length ? '<br>Dilewati: ' + lewat.map(esc).join('; ') : ''}<br>Lihat hasilnya di menu Beban Dosen, tab Beban kurikulum berjalan.`;
}

export async function imporPenugasan(X, wb) {
  const t = bacaTabel(X, wb, /^(dosen|namadosen)/);
  if (!t) throw new Error('Kolom Dosen tidak ditemukan. Gunakan template penugasan.');
  const { h, rows, mulai } = t;
  const c = { prodi: kol(h, /^prodi/), dosen: kol(h, /^(dosen|namadosen)/), nip: kol(h, /^nip|^nidn/), kode: kol(h, /^kodemk/, /^kode/), mk: kol(h, /^namamk/, /^matakuliah/, /^nama/), kelas: kol(h, /^kelas/), pt: kol(h, /^porsit/), pp: kol(h, /^porsip/), sT: kol(h, /^skstdiampu/, /^skstdosen/), sP: kol(h, /^sksp(diampu|dosen)/), ko: kol(h, /^peran/, /^koordinator/), ki: kol(h, /^kelasinternasional/), kp: kol(h, /^kelasyangdiampu/) };
  const TA = taAktif(S), docs = [], lewat = [], mirip = [], ambigu = []; let baru = 0; const lintas = new Set(), dosenBaru = new Map(), terpakai = new Set();
  const pecah = (v, d) => { if (v === '' || v == null) return d; let n = parseFloat(String(v).replace(',', '.')); if (isNaN(n)) return d; if (n > 1) n /= 100; return Math.max(0, Math.min(1, n)); };
  for (let r = mulai; r < rows.length; r++) {
    const row = rows[r], nm = rapi(row[c.dosen]); if (!nm || /hapus baris ini/i.test(String(row[c.mk]))) continue;
    const salah = (m) => { if (lewat.length < 8) lewat.push(`baris ${r + 1}: ${m}`); };
    const pid = c.prodi >= 0 ? kodeProdi(row[c.prodi]) : null;
    const kd = c.kode >= 0 ? rapi(row[c.kode]) : '', kn = c.mk >= 0 ? rapi(row[c.mk]) : '';
    const kand = S.mk.filter(m => (!pid || m.prodi === pid) && ((kd && norm(m.kode) === norm(kd)) || (kn && norm(m.nama) === norm(kn)))); if (!kand.length) { salah(`MK "${kd || kn}" tidak ditemukan${pid ? ' di ' + pid : ''}`); continue; }
    const m = kand[0], huruf = c.kp >= 0 ? ['A', 'B', 'C'].filter(k => String(row[c.kp] == null ? '' : row[c.kp]).toUpperCase().includes(k)) : [], kelas = huruf.length || parseInt(row[c.kelas], 10) || kelasOf(S, m.prodi, m.smt);
    if (ctx.role === 'prodi' && m.prodi !== ctx.prodi) { salah(`MK ${m.kode} milik prodi ${m.prodi}, di luar wewenang Anda`); continue; }
    const semua = S.dosen.concat([...dosenBaru.values()]), cm = cocokkanDosen(semua, nm, c.nip >= 0 ? digit(row[c.nip]) : '');
    let d;
    if (cm && cm.ambigu) { ambigu.push(`"${nm}" cocok dengan ${cm.ambigu.slice(0, 3).map(x => x.nama).join(' / ')}`); continue; }
    if (cm) { d = cm.d; if (cm.cara !== 'persis' && !mirip.some(q => q[0] === nm)) mirip.push([nm, d.nama]); }
    else { d = { id: uid('D') + dosenBaru.size, nama: nm, nip: '', nidn: '', homebase: m.prodi, jabatan: '', pendidikan: '', bidang: '', status: 'Belum ada di DUK', prodiAjar: [] }; dosenBaru.set(norm(nm), d); }
    terpakai.add(d.id);
    const old = S.tugas.find(x => x.dosen === d.id && x.mk === m.id && (x.ta || TA) === TA);
    if (!old) baru++; if (d.homebase !== m.prodi) lintas.add(d.id);
    docs.push(pastiPilih({ ...(old || { id: uid('T-' + m.id) + docs.length }), ta: TA, mk: m.id, prodi: m.prodi, dosen: d.id, kelas, ...(c.ki >= 0 ? { kelasInt: (() => { const v = String(row[c.ki] == null ? '' : row[c.ki]).trim().toLowerCase(); const n = /^(ya|y|ok|internasional)$/.test(v) ? kelas : Math.floor(parseFloat(v.replace(',', '.')) || 0); return Math.max(0, Math.min(kelas, n)); })() } : {}), ...(huruf.length ? { kelasPilih: huruf, kelasInt: huruf.includes('C') ? 1 : 0 } : {}), porsiT: c.sT >= 0 && rapi(row[c.sT]) !== '' ? (m.T ? Math.max(0, Math.min(1, (parseFloat(String(row[c.sT]).replace(',', '.')) || 0) / m.T)) : 0) : pecah(c.pt >= 0 ? row[c.pt] : '', 1), porsiP: c.sP >= 0 && rapi(row[c.sP]) !== '' ? (m.P ? Math.max(0, Math.min(1, (parseFloat(String(row[c.sP]).replace(',', '.')) || 0) / m.P)) : 0) : pecah(c.pp >= 0 ? row[c.pp] : '', 1), koordinator: c.ko >= 0 ? /^(koordinator|ya|y|1|true|x)$/i.test(rapi(row[c.ko])) : !!(old && old.koordinator) }));
  }
  if (!docs.length) throw new Error('Tidak ada penugasan yang valid. ' + lewat.concat(ambigu).join('; '));
  const lastK = new Map(); docs.forEach((q, i) => { if (q.koordinator) lastK.set(q.mk, i); });
  docs.forEach((q, i) => { if (q.koordinator && lastK.get(q.mk) !== i) q.koordinator = false; });
  const lama = S.tugas.filter(q => (q.ta || TA) === TA && q.koordinator && lastK.has(q.mk) && !docs.some(w => w.id === q.id)).map(q => ({ ...q, koordinator: false })); docs.push(...lama);
  const tambah = [...dosenBaru.values()].filter(d => terpakai.has(d.id));
  if (tambah.length) await saveMany('dosen', tambah, `Tambah ${tambah.length} dosen dari impor penugasan`);
  /* Ganti semua: penugasan lama pada prodi yang ada di berkas, tetapi tidak tercantum di Excel, ikut dihapus supaya hasilnya persis isi Excel. */
  const prodiBerkas = new Set(docs.map(q => q.prodi)), idBerkas = new Set(docs.map(q => q.id));
  const smtMk = (id) => +((S.mk.find(x => x.id === id) || {}).smt) || 0, parBerkas = new Set(docs.map(q => smtMk(q.mk) % 2));
  /* Hanya penugasan semester sejenis (ganjil atau genap) dengan isi berkas yang boleh ikut dihapus; semester lain tidak disentuh. */
  const sisa = S.tugas.filter(q => (q.ta || TA) === TA && prodiBerkas.has(q.prodi) && !idBerkas.has(q.id) && parBerkas.has(smtMk(q.mk) % 2)); let dihapus = 0;
  if (sisa.length && await tanyaSandi(`Ada ${sisa.length} penugasan dosen lama pada prodi ${[...prodiBerkas].join(', ')} yang tidak ada di Excel (hanya tahun ajaran ${TA} dan semester sejenis dengan isi Excel). Contoh yang akan dihapus: ${[...new Set(sisa.map(q => (S.mk.find(x => x.id === q.mk) || {}).nama || q.mk))].slice(0, 6).join('; ')}. Hapus agar hasilnya sama persis dengan Excel? Pilih "Tambah saja" untuk membiarkannya.`, 'Hapus yang tidak ada di Excel')) {
    await titikOtomatis('Sebelum impor penugasan (ganti semua)');
    for (const q of prodiBerkas) await buatTitikProdi(q, 'Sebelum impor penugasan (ganti semua) ' + q, 'sebelum');
    for (const q of sisa) await remove('tugas', q.id); dihapus = sisa.length;
  }
  await saveMany('tugas', docs, `Impor penugasan: ${docs.length} baris`);
  return `<b>Impor penugasan selesai</b> (tahun ajaran ${TA}). ${baru} penugasan baru dan ${docs.length - baru} diperbarui${dihapus ? `, ${dihapus} penugasan lama dihapus` : ''}. ${lintas.size} dosen mengajar di prodi selain homebase-nya.`
    + (mirip.length ? `<br><b>${mirip.length} nama dicocokkan ke dosen terdaftar</b> (Excel → aplikasi): ${mirip.slice(0, 10).map(q => esc(q[0]) + ' → ' + esc(q[1])).join('; ')}${mirip.length > 10 ? '; …' : ''}. Periksa bila ada yang keliru.` : '')
    + (tambah.length ? `<br><b>${tambah.length} nama tidak ada di data dosen</b> dan dicatat apa adanya sebagai dosen baru: ${tambah.slice(0, 10).map(d => esc(d.nama)).join('; ')}${tambah.length > 10 ? '; …' : ''}. Lengkapi di Data Induk, tab Dosen.` : '')
    + (ambigu.length ? `<br><b>${ambigu.length} baris dilewati</b> karena nama cocok dengan lebih dari satu dosen: ${ambigu.slice(0, 6).map(esc).join('; ')}. Tulis nama lebih lengkap lalu impor ulang.` : '')
    + (lewat.length ? '<br>Dilewati: ' + lewat.map(esc).join('; ') : '') + '<br>Cek hasilnya di menu Beban Dosen.';
}

/* ---------- basis data ---------- */
function tDb(el, ed, adm) {
  const cfg = getFirebaseConfig();
  const n = (k) => S[k].length;
  el.innerHTML = `<div class="grid g2">
    <div class="card">${head('Status basis data', DB.mode === 'firebase' ? 'Terhubung ke Cloud Firestore, data dipakai bersama' : 'Mode lokal: data tersimpan di peramban ini saja', 'db', DB.mode === 'firebase' ? '#10b981' : '#f5a524')}
      <div class="grid g3 mini">${[['Prodi', 'prodi'], ['Dosen', 'dosen'], ['CPL', 'cpl'], ['Bahan kajian', 'bk'], ['MK rancangan', 'mk'], ['MK berjalan', 'lama'], ['CPMK', 'cpmk'], ['Sub-CPMK', 'sub'], ['RPS', 'rps'], ['Penugasan', 'tugas'], ['Usulan revisi', 'revisi'], ['Log', 'log']].map(([t, k]) => `<div><small>${t}</small><b>${fmt(n(k))}</b></div>`).join('')}</div>
      ${DB.error ? `<p class="note">Catatan koneksi: ${esc(DB.error)}</p>` : ''}
      <div class="pform" style="margin-top:12px"><label class="pfrow"><span>Tampilkan pita "Mode demo" di atas setiap halaman</span><input type="checkbox" id="b-demo" ${S.settings.demo !== false ? 'checked' : ''} ${adm ? '' : 'disabled'}><small>matikan setelah data asli diisi</small></label></div>
      <div class="drawer-act"><button class="btn danger" id="b-reset" ${adm && DB.mode !== 'firebase' ? '' : 'disabled'} title="${DB.mode === 'firebase' ? 'Dinonaktifkan pada Firestore' : ''}">${icon('loop')} Muat ulang data contoh</button></div></div>
    <div class="card">${head('Hubungkan ke Firebase', 'Pakai proyek Firebase yang sama dengan SIMANTAP agar satu ekosistem', 'link', '#0ea5e9')}
      <p class="small">Tempel konfigurasi Web App Firebase (objek <code>firebaseConfig</code>). Koleksi KUREKAM diberi awalan <code>kur_</code> sehingga tidak bercampur dengan koleksi SIMANTAP. Konfigurasi disimpan di peramban ini saja. Untuk HP atau laptop lain pakai tombol <b>Salin tautan</b> (buka tautannya sekali di perangkat tujuan, lalu hapus pesannya karena memuat kunci akses web), atau tulis permanen di <code>assets/js/config.js</code>.</p>
      <textarea class="inp" id="b-cfg" rows="8" style="width:100%;font-family:ui-monospace,monospace;font-size:12px" placeholder='{ "apiKey": "...", "authDomain": "...", "projectId": "...", "appId": "..." }' ${adm ? '' : 'disabled'}>${cfg ? esc(JSON.stringify({ ...cfg, apiKey: cfg.apiKey ? '••• tersimpan •••' : '' }, null, 2)) : ''}</textarea>
      <div class="drawer-act"><button class="btn ghost" id="b-off" ${adm && cfg ? '' : 'disabled'}>Putuskan</button><button class="btn" id="b-link" ${adm && cfg ? '' : 'disabled'}>${icon('link')} Salin tautan untuk HP atau perangkat lain</button><div class="sp"></div><button class="btn pri" id="b-on" ${adm ? '' : 'disabled'}>${icon('check')} Simpan dan muat ulang</button></div>
      <p class="note">Saat pertama terhubung, koleksi kosong diisi data contoh. Atur Firestore Security Rules agar hanya akun terdaftar yang dapat menulis.</p></div>
  </div>`;
  if (!adm) return;
  el.querySelector('#b-demo').onchange = async e => { S.settings.demo = e.target.checked; await saveSettings(); rerender(); };
  el.querySelector('#b-reset').onclick = async () => { if (DB.mode === 'firebase') { toast('Muat ulang data contoh dinonaktifkan pada Firestore agar data kerja tidak terhapus. Gunakan Pulihkan dari titik pulih bila perlu.'); return; } if (!(await tanya('Seluruh data diganti dengan data contoh awal. Perubahan yang sudah dibuat akan hilang. Lanjutkan?', 'Muat ulang'))) return; await titikOtomatis('Sebelum memuat ulang data contoh'); await resetData(); toast('Data contoh dimuat ulang'); rerender(); };
  el.querySelector('#b-on').onclick = () => {
    let o; try { const raw = el.querySelector('#b-cfg').value.trim().replace(/^[^{]*/, '').replace(/;?\s*$/, ''); o = JSON.parse(raw.replace(/([{,]\s*)([A-Za-z_]\w*)\s*:/g, '$1"$2":').replace(/'/g, '"').replace(/,\s*}/g, '}')); } catch (e) { toast('Konfigurasi tidak terbaca sebagai JSON'); return; }
    if (!o.projectId || !o.apiKey || /tersimpan/.test(o.apiKey)) { toast('apiKey dan projectId wajib diisi'); return; }
    saveFirebaseConfig(o); location.reload();
  };
  el.querySelector('#b-link').onclick = async () => { const u = buatTautanFirebase(); if (!u) return; try { await navigator.clipboard.writeText(u); toast('Tautan disalin. Kirim ke diri sendiri, lalu buka di HP'); } catch (e) { window.prompt('Salin tautan ini', u); } };
  el.querySelector('#b-off').onclick = () => { saveFirebaseConfig(null); location.reload(); };
  void APP;
}

/* ---------- log ---------- */
function tLog(el) {
  el.innerHTML = `<div class="card">${head('Log aktivitas', `${S.log.length} catatan terakhir`, 'audit', '#64748b')}
  <div class="tbl-wrap" style="max-height:640px"><table class="tbl"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aktivitas</th></tr></thead><tbody>
  ${S.log.slice(0, 300).map(l => `<tr><td class="small" style="white-space:nowrap">${esc(new Date(l.t).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }))}</td><td class="small">${esc(l.user || '')}</td><td>${esc(l.aksi || '')}</td></tr>`).join('') || '<tr><td colspan="3" class="empty">Belum ada aktivitas.</td></tr>'}
  </tbody></table></div></div>`;
}

/** Pilihan kelas (A/B/C) dibuang bila jumlah kelas dari Excel tidak lagi cocok, agar tidak ada data kelas yang bertentangan. */
function pastiPilih(t) { if (Array.isArray(t.kelasPilih) && (t.kelasPilih.length !== (+t.kelas || 0) || t.kelasPilih.includes('C') !== ((+t.kelasInt || 0) > 0))) { const u = { ...t }; delete u.kelasPilih; return u; } return t; }
