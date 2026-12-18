/* KUREKAM · Penyusunan: Visi & PL, CPL, BoK & BK, Mata Kuliah */
import { templatCpl, imporCpl } from '../cplexcel.js';
import { templatMk, imporMk } from '../mkexcel.js';
import { templatBok, imporBok, templatBk, imporBk } from '../bokexcel.js';
import { S, ctx, can, save, saveMany, remove, rerender, esc, icon, uid, openDrawer, closeDrawer, addLog, toast, saveSettings } from '../app.js';
import { labelKel, labelGrup, kodeBaruMk, usulKodeProdi, KODE_USULAN, awalPraktik } from '../kode.js';
import { KELOMPOK, KAT_IABEE, GRUP, BUTIR_IABEE } from '../config.js';
import { chart, AX, PAL } from '../charts.js';
import { detect, smtMinCpl, alasanOk } from '../bloom.js';
import { badge } from '../bloom.js';
import { idCplBaru, ditetapkanProdi, kodeBerikut, tebakBok, kedalamanBk, bokStandarProdi, rencanaSelaras, kelengkapanCpl, iabeeAnjuran, RANAH_CPL, cplTerlaluTinggi, iabeeOf, piOfCpl, byProdi, struktur, param, jpOf, sksOf, grupOf, warnaGrup, fmt, durasi, kelasOf } from '../rules.js';
import { cplKomunikasi, dukunganBkCpl, volumeBk } from '../auditcpl.js';
import { bobotAntarCpl } from '../bobotcpl.js';
import { templatUnsur, imporUnsur } from '../sndiktiexcel.js';
import { SND_BAKU_PRODI as SND_BAKU_PRODI_ID, SND_CONTOH_PRODI } from '../sndikti-data.js';
import { SND_MIN_PK, SND_MAKS_PK, jenjangSnd } from '../sndikti.js';
import { masterSnd, pilihanSnd, cekSnd, saranRanahKko, lebihUnsur, ranahSnd, kodeSnd, SND_RANAH, SND_NAMA, SND_BERSAMA_RANAH, cfgSnd } from '../sndikti.js';
import { cfgJam, cfgRambu, levelBoleh, jamSah, smtMinBk, bebanDari, bebanMk, bagiBkMk, ringkasBok, jamOf, levelBawaan, levelBkMk, sksDariJam, PRESET_JAM } from '../jambk.js';
import { MISI_PT, VISI_PT_TEKS, tujuanOf, cekVisiTujuan } from '../visirambu.js';
import { tanya, head, formDrawer, ro, kpi, animateCounts, opts, short, prodiName, bar, unduh } from './ui.js';

/* Prodi usulan (prodi baru, Kurikulum 2027): rambu semester dan level menjadi peringatan, tidak memblok simpan (18 Des 2026). */
const prodiLonggar = () => !!(S.prodi.find(p => p.id === ctx.prodi) || {}).usulan;
const akadMkF = (m) => !/magang|tugas akhir/i.test(m.kel || '');
const RANAH = { S: 'Sikap', P: 'Pengetahuan', KU: 'Keterampilan umum', KK: 'Keterampilan khusus' };
const RANAH_HINT = { S: 'A', P: 'C', KU: 'C', KK: 'C' };
const liveBloom = (hintKey) => (v) => { const b = detect(v, hintKey()); return b ? `${badge(b.code)} kata kerja "<b>${esc(b.verb)}</b>"${b.kabur ? ' <span class="st near">kurang terukur</span>' : ''}` : (v.trim() ? badge(null) : 'Awali dengan kata kerja operasional, misalnya "menerapkan", "menganalisis", "merancang".'); };

/* ================= Visi & Profil Lulusan ================= */
/* nama peran hasil impor Excel pernah dipotong dengan tanda … dari awal deskripsi; tidak ditampilkan agar tidak terpotong */
const namaPL = (x) => (x.nama && /…$/.test(x.nama) && String(x.teks || '').startsWith(x.nama.slice(0, -1)) ? '' : x.nama || '');
const pasangXl = (el, pre, tpl, imp) => { const bt = el.querySelector('#' + pre + '-tpl'), bi = el.querySelector('#' + pre + '-imp'), fi = el.querySelector('#' + pre + '-file'); if (!bt) return; bt.onclick = () => tpl(ctx.prodi).catch(e => toast('Templat gagal: ' + e.message)); bi.onclick = () => { fi.value = ''; fi.click(); }; fi.onchange = () => { const f = fi.files[0]; if (f) imp(f, ctx.prodi).catch(e => toast('Impor gagal: ' + e.message)); }; };

export function visiView(el) {
  const p = S.prodi.find(x => x.id === ctx.prodi); const ed = can('susun');
  const pl = byProdi(S.pl, ctx.prodi);
  el.innerHTML = `
  <div class="grid g-21">
    <div class="card">${head('Visi keilmuan program studi', esc(p.nama), 'flag', '#10b981', ed ? `<button class="btn sm" id="ed-visi">${icon('edit')} Ubah</button>` : ro())}
      <div class="quote"><small>Visi PEM Akamigas</small><p>${esc(p.visi)}</p></div>
      <div class="quote q2"><small>Visi keilmuan prodi</small><p>${esc(p.visiKeilmuan || 'Belum diisi')}</p></div>
      ${p.misi ? `<div class="quote q3"><small>Misi prodi</small><p>${esc(p.misi)}</p></div>` : ''}
      <p class="note">Acuan LAM Teknik butir 1–3: visi keilmuan menunjukkan kekhasan bidang dan menjadi dasar profil lulusan serta CPL. Visi ditulis umum, tanpa angka dan tahun, dan searah visi institusi. Target terukur ditulis pada tujuan prodi.</p>
    </div>
    <div class="card">${head('Narasi laporan kurikulum', 'Landasan, evaluasi, tracer study, SWOT', 'book', '#6366f1', ed ? `<button class="btn sm" id="ed-narasi">${icon('edit')} Isi</button>` : ro())}
      ${(() => { const n = p.narasi || {}, kunci = ['landFilosofis', 'landSosiologis', 'landPsikologis', 'landHistoris', 'landYuridis', 'evaluasi', 'tracer', 'swotS', 'swotW', 'swotO', 'swotT'], t = kunci.filter(k => String(n[k] || '').trim()).length; return `<p class="small"><b>${t} dari ${kunci.length}</b> bagian sudah diisi. Isian ini dimuat pada Bab I laporan kurikulum Word (landasan penyusunan, evaluasi kurikulum, tracer study, dan analisis SWOT).</p>`; })()}
    </div>
    <div class="card">${head('Catatan SPM', 'Masukan untuk perbaikan', 'eye', '#f0616d', can('catatanSpm') ? `<button class="btn sm" id="add-cat">${icon('plus')} Catatan</button>` : '')}
      ${(p.catatanSpm || []).length ? p.catatanSpm.map(c => `<div class="note-card"><b>${esc(c.oleh)}</b> <span class="muted small">${esc(c.t)}</span><div>${esc(c.isi)}</div></div>`).join('') : '<div class="empty small">Belum ada catatan.</div>'}
    </div>
  </div>
  ${(() => {
    const tj = tujuanOf(p), vt = cekVisiTujuan(S, ctx.prodi);
    return `<div class="grid g-21" style="margin-top:18px">
    <div class="card">${head('Tujuan program studi', 'Turunan misi institusi yang bisa dievaluasi; target terukur dan tahunnya ditulis di sini', 'target', '#6366f1', ed ? `<button class="btn pri sm" id="add-tj">${icon('plus')} Tujuan</button>` : '')}
      ${tj.length ? tj.map((t, i) => `<div class="note-card ${ed ? 'click' : ''}" data-tj="${esc(t.id)}"><b>T${i + 1}</b> ${esc(t.teks)}<div class="small muted" style="margin-top:4px">Misi institusi: ${(t.misiPt || []).length ? (t.misiPt || []).map(k => 'M' + k).join(', ') : 'belum dipilih'} · Profil lulusan: ${byProdi(S.pl, ctx.prodi).filter(x => (x.tujuan || []).includes(t.id)).map(x => x.kode).join(', ') || 'belum ada'}${t.target ? ` · Target: ${esc(t.target)}` : ''}</div></div>`).join('') : '<div class="empty small">Belum ada tujuan. Tambah 3 sampai 5 tujuan.</div>'}
      <details style="margin-top:8px"><summary class="small">Misi PEM Akamigas (acuan keselarasan)</summary>${MISI_PT.map(m => `<p class="small"><b>M${m.k}.</b> ${esc(m.teks)}</p>`).join('')}</details>
    </div>
    <div class="card">${head('Rambu visi dan tujuan', vt.length ? vt.length + ' anjuran' : 'Sudah selaras', 'check', vt.length ? '#f5a524' : '#10b981')}
      ${vt.length ? vt.map(x => `<div class="note-card"><b>${esc(x.judul)}</b> <span class="muted small">${x.kode}</span><div class="small">${esc(x.tindak)}</div></div>`).join('') : '<div class="small">Visi, tujuan, dan profil lulusan sudah searah nama prodi dan visi misi institusi.</div>'}
      <p class="small muted">Anjuran kuning, tidak mengunci. Visi institusi: ${esc(VISI_PT_TEKS)}</p>
    </div></div>`; })()}
  <div class="card" style="margin-top:18px">${head('Profil lulusan', 'Peran lulusan 3–5 tahun setelah lulus, dirumuskan bersama pemangku kepentingan', 'user', '#14b8a6', ed ? `<button class="btn pri sm" id="add-pl">${icon('plus')} Profil lulusan</button>` : '')}
    <div class="grid g3">${pl.map(x => { const n = S.cpl.filter(c => (c.pl || []).includes(x.id)).length; return `<div class="pl-card tilt ${ed ? 'click' : ''}" data-id="${x.id}"><span class="tag" style="--c:#14b8a6">${x.kode}</span>${namaPL(x) ? `<b>${esc(namaPL(x))}</b>` : ''}<p>${esc(x.teks)}</p><div class="small muted">${n} CPL mendukung</div></div>`; }).join('') || '<div class="empty">Belum ada profil lulusan.</div>'}</div>
  </div>`;
  const plForm = (x = {}) => formDrawer({ title: x.id ? 'Ubah profil lulusan' : 'Profil lulusan baru', sub: prodiName(), obj: { ...x, nama: namaPL(x) },
    fields: [{ k: 'kode', label: 'Kode', type: 'kode', ph: x.kode || kodeBerikut(S, 'pl', ctx.prodi) }, { k: 'nama', label: 'Nama peran', ph: 'Mis. Supervisor Operasi' }, { k: 'teks', label: 'Deskripsi', type: 'textarea' }, { k: 'profesi', label: 'Contoh profesi (pisahkan koma)', ph: 'Teknisi instrumentasi, Supervisor pemeliharaan', full: true },
      { k: 'tujuan', label: 'Tujuan prodi yang dijawab profil ini', type: 'multi', opts: tujuanOf(p).map((t, i) => ({ v: t.id, t: `T${i + 1} ${t.teks}`.slice(0, 60), title: t.teks })) }],
    onSave: async (o) => { if (!o.nama) return 'Nama peran wajib diisi.'; o.kode = o.kode || kodeBerikut(S, 'pl', ctx.prodi); o.id = o.id || `${ctx.prodi}-${o.kode}-${Date.now().toString(36)}`; o.prodi = ctx.prodi; await save('pl', o, `Simpan profil lulusan ${o.kode} (${ctx.prodi})`); rerender(); },
    onDelete: x.id ? async () => { await remove('pl', x.id, `Hapus profil lulusan ${x.kode}`); rerender(); } : null });
  if (ed) {
    el.querySelector('#add-pl').onclick = () => plForm();
    el.querySelectorAll('.pl-card').forEach(c => c.onclick = () => plForm(S.pl.find(x => x.id === c.dataset.id)));
    const tjForm = (x = {}) => formDrawer({ title: x.id ? 'Ubah tujuan prodi' : 'Tujuan prodi baru', sub: p.nama, obj: x,
      fields: [{ k: 'teks', label: 'Tujuan prodi', type: 'textarea', rows: 3, ph: 'Mis. Menghasilkan lulusan yang kompeten di bidang ... dan siap bekerja' },
        { k: 'misiPt', label: 'Misi institusi yang dijabarkan', type: 'multi', opts: MISI_PT.map(m => ({ v: m.k, t: `M${m.k} ${m.ringkas}`, title: m.teks })) },
        { k: 'target', label: 'Target dan tahun (opsional, boleh memuat angka)', ph: 'Mis. 80 persen lulusan bekerja dalam 6 bulan, tercapai tahun 2030', full: true }],
      onSave: async (o) => { if (!String(o.teks || '').trim()) return 'Tujuan wajib diisi.'; const q = { ...p }; const a = tujuanOf(p).slice(); const i = a.findIndex(t => t.id === x.id); const b = { id: x.id || `${ctx.prodi}-TJ-${Date.now().toString(36)}`, teks: o.teks, misiPt: o.misiPt || [], target: o.target || '' }; if (i >= 0) a[i] = b; else a.push(b); q.tujuan = a; await save('prodi', q, `Simpan tujuan prodi ${ctx.prodi}`); rerender(); },
      onDelete: x.id ? async () => { const q = { ...p, tujuan: tujuanOf(p).filter(t => t.id !== x.id) }; await save('prodi', q, `Hapus tujuan prodi ${ctx.prodi}`); rerender(); } : null });
    el.querySelector('#add-tj').onclick = () => tjForm();
    el.querySelectorAll('[data-tj]').forEach(c => c.onclick = () => tjForm(tujuanOf(p).find(t => t.id === c.dataset.tj)));
    const nrBtn = el.querySelector('#ed-narasi'); if (nrBtn) nrBtn.onclick = () => formDrawer({ title: 'Narasi laporan kurikulum', sub: p.nama, wide: true, obj: p.narasi || {},
      fields: [{ k: 'landFilosofis', label: 'Landasan filosofis', type: 'textarea', rows: 4, help: 'Pandangan tentang tujuan pendidikan vokasi dan hakikat lulusan program studi.' }, { k: 'landSosiologis', label: 'Landasan sosiologis', type: 'textarea', rows: 4, help: 'Kebutuhan masyarakat dan industri terhadap lulusan.' }, { k: 'landPsikologis', label: 'Landasan psikologis', type: 'textarea', rows: 4, help: 'Karakteristik peserta didik dan cara belajarnya.' }, { k: 'landHistoris', label: 'Landasan historis', type: 'textarea', rows: 4, help: 'Sejarah dan perkembangan program studi serta kurikulumnya.' }, { k: 'landYuridis', label: 'Landasan yuridis (opsional)', type: 'textarea', rows: 3, help: 'Bila kosong, laporan memakai daftar peraturan pada butir 1.2.' },
        { k: 'evaluasi', label: 'Hasil evaluasi kurikulum sebelumnya', type: 'textarea', rows: 5 }, { k: 'tracer', label: 'Ringkasan tracer study', type: 'textarea', rows: 5, help: 'Tulis ringkasan temuan dengan angka yang dapat dipertanggungjawabkan.' },
        { k: 'swotS', label: 'SWOT: kekuatan', type: 'textarea', rows: 3 }, { k: 'swotW', label: 'SWOT: kelemahan', type: 'textarea', rows: 3 }, { k: 'swotO', label: 'SWOT: peluang', type: 'textarea', rows: 3 }, { k: 'swotT', label: 'SWOT: ancaman', type: 'textarea', rows: 3 }],
      onSave: async (o) => { const q = { ...p, narasi: { ...(p.narasi || {}), ...o } }; await save('prodi', q, `Ubah narasi laporan kurikulum ${p.id}`); rerender(); } });
    el.querySelector('#ed-visi').onclick = () => formDrawer({ title: 'Visi keilmuan dan misi', sub: p.nama, obj: p,
      fields: [{ k: 'visiKeilmuan', label: 'Visi keilmuan prodi', type: 'textarea', rows: 4, help: 'Umum, memuat bidang sesuai nama prodi dan searah visi institusi. Jangan tulis angka atau tahun; target terukur ditulis di tujuan prodi.' }, { k: 'misi', label: 'Misi prodi', type: 'textarea', rows: 4 }],
      onSave: async (o) => { await save('prodi', o, `Ubah visi keilmuan ${p.id}`); rerender(); } });
  }
  const ac = el.querySelector('#add-cat'); if (ac) ac.onclick = () => formDrawer({ title: 'Catatan SPM', sub: p.nama, fields: [{ k: 'isi', label: 'Catatan', type: 'textarea' }],
    onSave: async (o) => { p.catatanSpm = (p.catatanSpm || []).concat([{ t: new Date().toISOString().slice(0, 10), oleh: 'SPM', isi: o.isi }]); await save('prodi', p, `Catatan SPM untuk ${p.id}`); rerender(); } });
  animateCounts(el);
}

/* ================= CPL ================= */
export function cplView(el) {
  const ed = can('susun');
  const cpl = byProdi(S.cpl, ctx.prodi), pl = byProdi(S.pl, ctx.prodi), mk = byProdi(S.mk, ctx.prodi);
  const dukung = cpl.map(c => mk.filter(m => (m.cpl || []).includes(c.id)).length);
  const kl = kelengkapanCpl(S, ctx.prodi), tmb = (r) => ed ? `<button class="btn sm pri btn-ic" data-tambah="${r}">${icon('plus')} Tambah CPL ${RANAH[r].toLowerCase()}</button>` : '';
  const sel = ed ? rencanaSelaras(S, ctx.prodi) : { total: 0 };
  const panelSel = sel.total ? `<div class="ribbon info" style="margin-bottom:14px">${icon('info')} <div><b>${sel.total} kode belum mengikuti format dan urutan baku</b> (CPL01 dan seterusnya berurutan Sikap, Pengetahuan, Keterampilan umum, Keterampilan khusus; CPMK01; SUB-CPMK0101; PI CPL01.1): ${sel.cpl.length} CPL, ${sel.cpmk.length} CPMK, ${sel.sub.length} Sub-CPMK, ${sel.pi.length} PI. Hanya kode yang berganti; keterkaitan antardata tetap. <button class="btn sm pri" id="selaras">Selaraskan kode sekarang</button></div></div>` : '';
  const panel = panelSel + `<div class="card" style="margin-bottom:18px">${head('Kelengkapan CPL prodi', kl.lengkap && !kl.butirKosong.length && !kl.plKosong.length ? 'Jumlah, ranah, butir IABEE, dan profil lulusan sudah tercakup' : 'Lengkapi sampai semua baris di bawah berstatus cukup', 'target', kl.lengkap ? '#10b981' : '#f5a524')}
    <div class="klp-row"><b>CPL prodi: ${kl.total} dari minimal ${kl.min}</b><span class="st ${kl.kurang ? 'bad' : 'ok'}">${kl.kurang ? 'kurang ' + kl.kurang : 'cukup'}</span></div>
    ${kl.ranah.map(x => `<div class="klp-row"><span>${x.nama} (${x.r}): ${x.n} dari minimal ${x.min}</span><span class="st ${x.kurang ? 'bad' : 'ok'}">${x.kurang ? 'kurang ' + x.kurang : 'cukup'}</span><span class="sp"></span>${x.kurang ? tmb(x.r) : ''}</div>`).join('')}
    <div class="klp-row"><span>Butir IABEE (a) sampai (k) yang belum tercakup CPL manapun: ${kl.butirKosong.length ? kl.butirKosong.map(b => `<b>(${b.k})</b> ${esc(b.ringkas)}`).join(', ') : 'tidak ada'}</span><span class="st ${kl.butirKosong.length ? 'bad' : 'ok'}">${kl.butirKosong.length ? kl.butirKosong.length + ' butir' : 'lengkap'}</span></div>
    <div class="klp-row"><span>Profil lulusan yang belum didukung CPL: ${kl.plKosong.length ? kl.plKosong.map(x => `<b>${x.kode}</b> ${esc(x.nama)}`).join(', ') : 'tidak ada'}</span><span class="st ${kl.plKosong.length ? 'bad' : 'ok'}">${kl.plKosong.length ? kl.plKosong.length + ' profil' : 'lengkap'}</span></div>
    <p class="note">Kode CPL dibuat otomatis (ranah dan nomor urut). Saat membuat CPL baru, hubungkan dengan profil lulusan (wajib minimal satu) dan butir IABEE; butir yang kurang lazim untuk ranahnya tampak pudar dan hanya memberi peringatan. Minimal tiap ranah diatur di Data Induk, Parameter.</p></div>`;
  const sn0 = cekSnd(S, ctx.prodi), bolehUbah = (r) => ed || (SND_BERSAMA_RANAH.includes(r) && can('parameter')), global = (r) => SND_BERSAMA_RANAH.includes(r) && can('parameter');
  const kartuSnd = `<div class="card" id="master-snd" style="margin-bottom:18px">${head('Master unsur SN Dikti', `${sn0.terwakili} dari ${sn0.jumlah} unsur sudah dikaitkan CPL prodi${sn0.belum.length ? `; ${sn0.belum.length} belum terwakili (WARN-SND-01)` : ''}`, 'target', sn0.belum.length ? '#f5a524' : '#10b981')}
    <div class="ribbon info" style="margin:8px 0">${icon('info')} <span>${sn0.kosongPK.length ? `<b>Unsur ${sn0.kosongPK.map(r => SND_NAMA[r]).join(' dan ')} prodi ini belum dirumuskan.</b> Sampai terisi, CPL hanya bisa mengacu kode ${sn0.kosongPK.map(r => r + '01 sampai ' + kodeSnd(r, 5)).join(' dan ')} tanpa bunyi, dan keselarasan dengan SN Dikti belum dapat diperiksa. ` : ''}${ed ? 'Isi lewat Excel: unduh templat, isi bunyinya, lalu unggah. Atau ketuk Tambah unsur untuk mengisi satu per satu.' : 'Pengisian dilakukan oleh prodi.'} ${ed && sn0.kosongPK.length && Object.keys(SND_BAKU_PRODI_ID).length ? `<button class="btn sm" id="snd-salin">${icon('plus')} ${SND_CONTOH_PRODI[ctx.prodi] ? 'Pakai contoh ilustrasi atau salin dari prodi lain' : 'Salin sebagai draf dari prodi lain'}</button> ` : ''}${ed ? `<button class="btn sm" id="snd-tpl">${icon('download')} Templat unsur P dan KK</button> <button class="btn sm pri" id="snd-imp">${icon('upload')} Unggah unsur</button><input type="file" id="snd-file" accept=".xlsx,.xls" hidden>` : ''}</span></div>
    <details class="small" id="snd-panduan" ${sn0.kosongPK.length ? 'open' : ''} style="margin:0 0 12px"><summary><b>Arah dan aturan pengisian (baca sebelum mengisi)</b></summary>
      <ol style="margin:8px 0 0 18px;display:grid;gap:5px">
        <li><b>Mulai dari yang tetap.</b> Sikap (S) dan Keterampilan Umum (KU) sudah terisi dan mengikuti Lampiran Permendikbud 3/2020 menurut jenjang prodi (sekarang ${jenjangSnd(S, ctx.prodi)}). Tidak perlu diisi; hanya admin yang dapat menambahkan butir institusi (Pasal 7 ayat 2).</li>
        <li><b>Rumuskan Pengetahuan (P) dan Keterampilan Khusus (KK) prodi</b>, lazimnya ${SND_MIN_PK} sampai ${SND_MAKS_PK} butir tiap ranah, dari bidang ilmu inti, Body of Knowledge, SKKNI atau regulasi sektor, serta kriteria LAM Teknik atau IABEE.</li>
        <li><b>Aturan awalan (wajib).</b> P diawali "Menguasai konsep teoretis …". KK diawali "Mampu" disusul kata kerja kerja, misalnya menganalisis, melaksanakan, merancang. Unggahan yang melanggar ditolak dengan nomor barisnya.</li>
        <li><b>Kedalaman menurut jenjang</b> (Pasal 9 ayat 2): ${jenjangSnd(S, ctx.prodi) === 'D3' ? 'D3 cukup konsep teoretis secara umum; KK berfokus pada menyelesaikan pekerjaan berlingkup luas, mengoperasikan, menguji, memelihara.' : 'D4 konsep teoretis secara umum ditambah bagian khusus secara mendalam; KK berfokus pada menganalisis masalah rekayasa terdefinisi luas, merancang, mengoptimasi, mensupervisi.'}</li>
        <li><b>Kaitkan ke CPL.</b> Di menu CPL, tiap CPL mengacu 1 sampai 2 unsur yang paling relevan (Sikap dan KU boleh lebih banyak). Aplikasi menampilkan bunyi unsur supaya tidak salah pilih, dan memberi saran ranah dari kata kerja rumusan CPL.</li>
        <li><b>Pastikan tidak ada unsur yang menganggur.</b> Setiap unsur harus diwakili minimal satu CPL; yang belum akan muncul pada kartu ini dan sebagai peringatan WARN-SND-01 di audit pemetaan.</li>
        <li><b>Catatan sumber.</b> Bunyi P dan KK adalah rumusan institusi dan bukan kutipan regulasi; asesor biasanya menilai kesesuaiannya dengan profil lulusan, jenjang KKNI, dan bukti pembelajaran.</li>
      </ol></details>
    ${SND_RANAH.map(r => { const list = sn0.master[r]; return `<div class="klp-row" style="align-items:center"><b>${SND_NAMA[r]} (${r}) · ${list.length} unsur ${r === 'S' ? '· ditetapkan nasional, berlaku untuk semua prodi' : r === 'KU' ? '· ditetapkan nasional untuk jenjang ' + sn0.master.jenjang : '· rumusan institusi khusus prodi ini'}</b><span class="sp"></span>${bolehUbah(r) ? `<button class="btn sm" data-snd-tambah="${r}">${icon('plus')} Tambah unsur ${r}</button>` : ''}</div>
      ${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kode</th><th>Bunyi unsur</th><th>Dikaitkan oleh CPL</th></tr></thead><tbody>${list.map(x => { const o = sn0.peta[x.kode].oleh; return `<tr class="${bolehUbah(r) ? 'click' : ''}" data-snd="${x.kode}"><td><b>${x.kode}</b>${x.baku ? '' : `<div class="small muted">tambahan${SND_BERSAMA_RANAH.includes(r) ? ' institusi' : ''}</div>`}${x.diubah ? `<div class="small muted">diubah${SND_BERSAMA_RANAH.includes(r) ? ' institusi' : ''}</div>` : ''}</td><td>${esc(x.teks)}</td><td>${o.length ? o.map(c => `<span class="tag" style="--c:${PAL[SND_RANAH.indexOf(r)]}">${esc(c.kode)}</span>`).join(' ') : '<span class="st near">belum terwakili</span>'}</td></tr>`; }).join('')}</tbody></table></div>` : `<div class="small muted" style="padding:6px 0 10px">Prodi ini belum punya rumusan unsur ${SND_NAMA[r].toLowerCase()}. ${bolehUbah(r) ? 'Tekan tombol Tambah unsur untuk mengisinya; sementara itu formulir CPL memakai kode ' + r + '01 sampai ' + kodeSnd(r, 5) + ' tanpa bunyi.' : ''}</div>`}`; }).join('')}
    ${sn0.luar.length ? `<div class="ribbon info" style="margin-top:10px">${icon('info')} <span>${sn0.luar.length} kode unsur pada CPL tidak ada di master: ${sn0.luar.slice(0, 6).map(x => `${esc(x.c.kode)} ${x.k}`).join(', ')}${sn0.luar.length > 6 ? ', dan lainnya' : ''}.</span></div>` : ''}
    <p class="note"><b>Catatan:</b> bunyi Sikap dan Keterampilan Umum bersumber dari Permendikbud 3/2020. Bunyi Pengetahuan dan Keterampilan Khusus bawaan adalah ilustrasi dan belum disepakati, sehingga prodi boleh mengubah, menambah, atau menghapusnya. Semua pemeriksaan unsur berupa peringatan kuning dan tidak mengunci tahap mana pun.</p><p class="note">Satu CPL cukup mengacu 1 sampai 2 unsur yang paling relevan (CPL Sikap dan Keterampilan Umum boleh lebih banyak) agar mudah ditelusuri di RPS dan diaudit. Bunyi Sikap dan Keterampilan Umum bawaan mengikuti naskah Lampiran Permendikbud 3/2020 (Sikap hlm. 58, Keterampilan Umum D3 hlm. 59 sampai 62 dan D4 hlm. 62 sampai 64); kode S01 dan seterusnya adalah penomoran institusi atas butir huruf a, b, dan seterusnya. Pasal 7 ayat 2 membolehkan perguruan tinggi menambah, dan hanya admin, Wadir, atau SPM yang mengubahnya; butir tambahan atau diubah diberi tanda "institusi". Pengetahuan dan Keterampilan Khusus adalah rumusan institusi masing-masing prodi dan diubah prodi. ${ed ? 'Ketuk satu baris untuk mengubah bunyinya.' : ''}</p></div>`;
  el.innerHTML = panel + kartuSnd + `
  <div class="grid g-21">
    <div class="card">${head('Capaian Pembelajaran Lulusan', prodiName() + ' · level dideteksi otomatis dari kata kerja operasional (Taksonomi Bloom)', 'target', '#0ea5e9', ed ? `<button class="btn sm" id="cpl-tpl">${icon('download')} Templat / Ekspor</button> <button class="btn sm" id="cpl-imp">${icon('upload')} Impor Excel</button><input type="file" id="cpl-file" accept=".xlsx,.xls" hidden> <button class="btn pri sm" id="add">${icon('plus')} CPL</button>` : ro())}
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kode</th><th>Ranah</th><th>Rumusan</th><th>Bloom</th><th>PL</th><th>IABEE</th><th class="num">PI</th><th class="num">MK</th></tr></thead><tbody>
      ${cpl.map((c, i) => { const b = detect(c.teks, RANAH_HINT[c.ranah]); return `<tr class="${ed ? 'click' : ''}" data-id="${c.id}"><td><b>${c.kode}</b></td><td><span class="tag" style="--c:${PAL[['S', 'P', 'KU', 'KK'].indexOf(c.ranah)]}">${RANAH[c.ranah] || c.ranah}</span></td><td>${esc(c.teks)}</td><td>${b ? badge(b.code) : badge(null)}${b && b.kabur ? '<div class="small" style="color:#b45309">kurang terukur</div>' : ''}</td><td class="small">${(c.pl || []).map(id => (S.pl.find(x => x.id === id) || {}).kode).join(', ') || '<span class="st bad">–</span>'}</td><td class="small">${iabeeOf(c).map(k => `(${k})`).join(' ') || '<span class="st bad">–</span>'}</td><td class="num">${(n => `<b style="color:${n >= 2 && n <= 4 ? '#047857' : n ? '#b45309' : '#b42335'}">${n}</b>`)(piOfCpl(S, c.id).length)}</td><td class="num"><b style="color:${dukung[i] >= 3 ? '#047857' : dukung[i] ? '#b45309' : '#b42335'}">${dukung[i]}</b></td></tr>`; }).join('')}
      </tbody></table></div>
    </div>
    <div class="grid" style="align-content:start">
      <div class="card">${head('Dukungan MK per CPL', 'Minimal 3 MK agar capaian bisa diukur bertahap', 'pulse', '#10b981')}<div class="chart" id="c-d"></div></div>
      <div class="card">${head('Sebaran ranah dan level', '', 'sim', '#8b5cf6')}<div class="chart sm" id="c-r"></div></div>
    </div>
  </div>`;
  chart(el.querySelector('#c-d'), { grid: { left: 8, right: 20, top: 10, bottom: 8, containLabel: true }, tooltip: {}, xAxis: { type: 'value', ...AX }, yAxis: { type: 'category', data: cpl.map(c => c.kode), inverse: true, ...AX },
    series: [{ type: 'bar', data: dukung.map(v => ({ value: v, itemStyle: { color: v >= 3 ? '#10b981' : v ? '#f5a524' : '#f0616d', borderRadius: [0, 8, 8, 0] } })), barWidth: 14, label: { show: true, position: 'right', fontSize: 11 }, markLine: { symbol: 'none', data: [{ xAxis: 3 }], lineStyle: { color: '#8b5cf6', type: 'dashed' }, label: { formatter: 'min 3' } } }] });
  const lv = {}; cpl.forEach(c => { const b = detect(c.teks, RANAH_HINT[c.ranah]); const k = b ? b.code : '?'; lv[k] = (lv[k] || 0) + 1; });
  chart(el.querySelector('#c-r'), { tooltip: {}, series: [{ type: 'sunburst', radius: ['18%', '92%'], data: Object.keys(RANAH).map((r, i) => ({ name: r, itemStyle: { color: PAL[i] }, children: Object.entries(cpl.filter(c => c.ranah === r).reduce((a, c) => { const b = detect(c.teks, RANAH_HINT[c.ranah]); const k = b ? b.code : '?'; a[k] = (a[k] || 0) + 1; return a; }, {})).map(([k, v]) => ({ name: k, value: v })) })), label: { fontSize: 10 } }] });
  const bT = el.querySelector('#cpl-tpl'), bI = el.querySelector('#cpl-imp'), fI = el.querySelector('#cpl-file');
  if (bT) { bT.onclick = () => templatCpl(ctx.prodi).catch(e => toast('Templat gagal: ' + e.message)); bI.onclick = () => { fI.value = ''; fI.click(); }; fI.onchange = () => { const f = fI.files[0]; if (f) imporCpl(f, ctx.prodi).catch(e => toast('Impor gagal: ' + e.message)); }; }
  /* kode CPL selalu berurutan menurut ranah: Sikap, Pengetahuan, Keterampilan umum, Keterampilan khusus */
  const urutkanCpl = async () => { if (ditetapkanProdi(S, ctx.prodi)) { toast('Kurikulum prodi sudah ditetapkan, nomor terkunci. Ajukan buka kembali bila perlu merapikan nomor.'); return; } const r = rencanaSelaras(S, ctx.prodi); if (r.cpl.length) await saveMany('cpl', r.cpl, `Urutkan kode CPL menurut ranah (${ctx.prodi})`); if (r.pi.length) await saveMany('pi', r.pi); };
  const form = (x = { ranah: 'KK', pl: [], iabee: [] }) => formDrawer({ title: x.id ? 'Ubah CPL ' + x.kode : 'CPL baru', sub: prodiName(), obj: { ...x, tanda: cplKomunikasi(x) ? ['komunikasi'] : [], iabee: iabeeOf(x), sn: String(x.sn || '').split(/[,;\s]+/).map(t => t.trim().toUpperCase().replace(/^CPL-?/, '')).filter(Boolean) },
    onOpen: (dr) => {
      const rn = () => dr.querySelector('[name=ranah]').value;
      const tampil = () => {
        const aj = iabeeAnjuran(S, rn()), box = dr.querySelector('[data-multi=iabee]');
        box.querySelectorAll('.cp').forEach(l => l.classList.toggle('dim', !aj.includes(l.dataset.v)));
        const pilih = Array.from(box.querySelectorAll('input:checked')).map(i => i.value), luar = pilih.filter(k => !aj.includes(k));
        dr.querySelector('[data-help=iabee]').innerHTML = `Lazimnya ranah ${RANAH[rn()].toLowerCase()} dikaitkan dengan butir ${aj.map(k => `(${k})`).join(' ')}; butir lain tampak pudar. ${luar.length ? `<span class="st near">Peringatan: ${luar.map(k => `(${k})`).join(' ')} kurang lazim untuk ranah ini. Boleh disimpan bila ada alasannya.</span>` : ''}`;
      };
      const sn = dr.querySelector('[data-multi=sn]'), snAwal = String(x.sn || '').split(/[,;\s]+/).map(t => t.trim().toUpperCase().replace(/^CPL-?/, '')).filter(Boolean); let awal = true;
      const hSn = dr.querySelector('[data-help=sn]'), tz = dr.querySelector('[name=teks]'), bantuSn = hSn.innerHTML;
      /* peringatan hidup: terlalu banyak unsur, unsur lain ranah, dan saran ranah dari kata kerja rumusan */
      const periksaSn = () => {
        const r = rn(), pilih = Array.from(sn.querySelectorAll('input:checked')).map(i => i.value), msg = [];
        const lb = lebihUnsur(S, ctx.prodi, r, pilih); if (lb) msg.push(`<span class="st near" style="white-space:normal;display:inline-block;border-radius:10px;line-height:1.4">Peringatan: ${lb.n} unsur dipilih. Anjurannya paling banyak ${lb.maks} unsur yang paling relevan supaya mudah ditelusuri dan diaudit.</span>`);
        const lain = pilih.filter(v => ranahSnd(v) !== r); if (lain.length) msg.push(`<span class="st near" style="white-space:normal;display:inline-block;border-radius:10px;line-height:1.4">Unsur ${lain.join(', ')} bukan unsur ranah ${RANAH[r].toLowerCase()}. Hapus centangnya atau ganti ranah.</span>`);
        const sr = saranRanahKko(tz.value, r); if (sr.saran) msg.push(`<span class="st near" style="white-space:normal;display:inline-block;border-radius:10px;line-height:1.4">Saran ranah: ${esc(sr.alasan)}</span> <button type="button" class="btn sm" data-ranah-saran="${sr.saran}">Ubah ranah ke ${RANAH[sr.saran].toLowerCase()}</button>`);
        hSn.innerHTML = bantuSn + (msg.length ? `<div style="margin-top:6px;display:grid;gap:6px">${msg.map(m => `<div>${m}</div>`).join('')}</div>` : '');
        hSn.querySelectorAll('[data-ranah-saran]').forEach(bt => bt.onclick = () => { const sel = dr.querySelector('[name=ranah]'); sel.value = bt.dataset.ranahSaran; sel.dispatchEvent(new Event('change')); });
      };
      const gambarSn = () => {
        const pilih = new Set(awal ? snAwal : Array.from(sn.querySelectorAll('input:checked')).map(i => i.value)), r = rn(); awal = false;
        const md = pilihanSnd(S, ctx.prodi, r), ada = new Set(md.map(q => q.kode)), peta = {}; SND_RANAH.forEach(q => masterSnd(S, ctx.prodi)[q].forEach(z => { peta[z.kode] = z.teks; }));
        const baris = [...md, ...Array.from(pilih).filter(v => !ada.has(v)).map(v => ({ kode: v, teks: peta[v] || '', master: !!peta[v], luar: true }))];
        sn.innerHTML = baris.map(q => `<label class="cp snrow ${pilih.has(q.kode) ? 'on' : ''}" data-v="${q.kode}"><input type="checkbox" value="${q.kode}" ${pilih.has(q.kode) ? 'checked' : ''}><b>${q.kode}</b><span>${q.teks ? esc(q.teks) : q.master === false ? '<i>kode ini belum ada di master unsur prodi</i>' : '<i>bunyi unsur belum diisi (isi di kartu Master unsur SN Dikti)</i>'}${q.luar && q.teks ? ` <i class="muted">(ranah lain)</i>` : ''}</span></label>`).join('');
        sn.querySelectorAll('input').forEach(i => i.onchange = () => { i.parentElement.classList.toggle('on', i.checked); periksaSn(); });
        periksaSn();
      };
      tz.addEventListener('input', periksaSn);
      gambarSn(); dr.querySelector('[name=ranah]').addEventListener('change', () => { gambarSn(); tampil(); }); dr.querySelectorAll('[data-multi=iabee] input').forEach(i => i.addEventListener('change', tampil)); tampil();
    },
    fields: [{ k: 'kode', label: 'Kode', type: 'kode', ph: x.kode || kodeBerikut(S, 'cpl', ctx.prodi) }, { k: 'ranah', label: 'Ranah', type: 'select', opts: Object.entries(RANAH).map(([v, t]) => ({ v, t })) },
      { k: 'sn', label: 'Unsur SN Dikti yang diacu (pilih 1 sampai 2 yang paling relevan)', type: 'multi', opts: [], help: 'Pilihan mengikuti ranah dan menampilkan bunyi lengkap tiap unsur dari master prodi. Ditulis di RPS setelah kode CPL, misalnya CPL04-P03. Sikap dan Keterampilan Umum boleh mengacu lebih banyak unsur.' },
      { k: 'teks', label: 'Rumusan CPL', type: 'textarea', rows: 3, live: liveBloom(() => RANAH_HINT[document.querySelector('[name=ranah]').value]) },
      { k: 'pl', label: 'Mendukung profil lulusan', type: 'multi', opts: opts(pl) }, { k: 'tanda', label: 'Tanda audit pemetaan', type: 'multi', opts: [{ v: 'komunikasi', t: 'CPL komunikasi (diaudit seperti CPL Sikap: jangan terlalu tersebar)' }], help: 'Opsional. CPL ranah Sikap otomatis diaudit; centang ini untuk CPL komunikasi atau yang bersifat lintas MK.' }, { k: 'iabee', label: 'Butir kompetensi lulusan IABEE (boleh lebih dari satu)', type: 'multi', opts: BUTIR_IABEE.map(b => ({ v: b.k, t: `(${b.k}) ${b.ringkas}`, title: b.teks })), help: 'Arahkan kursor ke butir untuk membaca rumusan lengkapnya (Kriteria IABEE 1.2.2).' }],
    onSave: async (o) => { if (!o.teks) return 'Rumusan wajib diisi.'; if (!(o.pl || []).length) return 'Pilih minimal satu profil lulusan yang didukung CPL ini.'; o.sn = (o.sn || []).join(', '); o.komunikasi = (o.tanda || []).includes('komunikasi'); delete o.tanda; if (!o.id) o.kode = kodeBerikut(S, 'cpl', ctx.prodi); o.id = o.id || idCplBaru(S, ctx.prodi, o.kode); o.prodi = ctx.prodi; await save('cpl', o, `Simpan CPL ${o.kode} (${ctx.prodi})`); await urutkanCpl(); rerender(); },
    onDelete: x.id ? async () => { await remove('cpl', x.id, `Hapus CPL ${x.kode}`); await urutkanCpl(); rerender(); } : null });
  const bs = el.querySelector('#selaras'); if (bs) bs.onclick = async () => { if (!(await tanya('Kode CPL, CPMK, Sub-CPMK, dan PI lama diganti ke format baku. Keterkaitan tidak berubah, tetapi dokumen yang sudah dicetak masih memuat kode lama. Lanjutkan?', 'Selaraskan'))) return; for (const k of ['cpl', 'cpmk', 'sub', 'pi']) if (sel[k].length) await saveMany(k, sel[k], `Selaraskan kode ${k.toUpperCase()} ke format baku (${ctx.prodi})`); rerender(); };
  /* Master unsur SN Dikti: ubah bunyi, tambah, hapus (hanya yang tambahan), kembalikan ke bawaan */
  const simpanSnd = async (r, kode, teks, ket) => {
    const st = S.settings.sndikti = S.settings.sndikti || {}, jj = sn0.master.jenjang;
    const peta = !global(r) ? ((st.prodi = st.prodi || {})[ctx.prodi] = (st.prodi || {})[ctx.prodi] || {}) : r === 'S' ? (st.bersama = st.bersama || {}) : r === 'KU' ? ((st.jenjang = st.jenjang || {})[jj] = (st.jenjang || {})[jj] || {}) : ((st.prodi = st.prodi || {})[ctx.prodi] = (st.prodi || {})[ctx.prodi] || {});
    peta[r] = { ...(peta[r] || {}) }; if (teks === undefined) delete peta[r][kode]; else peta[r][kode] = teks;
    await saveSettings(); await addLog(`${ket} unsur SN Dikti ${kode}${global(r) ? (r === 'S' ? ' (semua prodi)' : ' (jenjang ' + jj + ')') : ' (' + ctx.prodi + ')'}`);
  };
  const formSnd = (r, kode) => {
    const ada = kode ? sn0.master[r].find(x => x.kode === kode) : null, pakai = ada ? sn0.peta[kode].oleh : [];
    formDrawer({ title: ada ? `Ubah unsur ${kode}` : `Tambah unsur ${SND_NAMA[r]}`, sub: `${SND_NAMA[r]}${global(r) ? (r === 'S' ? ' · berlaku untuk semua prodi' : ' · jenjang ' + sn0.master.jenjang) : ' · khusus ' + prodiName()}`,
      obj: { teks: ada ? ada.teks : '', kode: ada ? kode : kodeSnd(r, (sn0.master[r].reduce((a, x) => Math.max(a, +x.kode.replace(/\D/g, '') || 0), 0)) + 1) },
      fields: [ada ? { k: 'kd', type: 'html', label: 'Kode', html: `<span class="tag" style="--c:#0ea5e9">${kode}</span>` } : { k: 'kode', label: `Kode (awalan ${r} disusul nomor, misalnya ${kodeSnd(r, 6)})` },
        { k: 'teks', label: 'Bunyi unsur', type: 'textarea', rows: 4, help: r === 'P' ? (sn0.master.jenjang === 'D3' ? 'Pengetahuan D3 lazimnya diawali “Menguasai konsep teoretis … secara umum” (Pasal 9 ayat 2).' : 'Pengetahuan D4 lazimnya diawali “Menguasai konsep teoretis … secara umum dan … secara mendalam” (Pasal 9 ayat 2).') : r === 'KK' ? (sn0.master.jenjang === 'D3' ? 'Keterampilan Khusus D3 lazimnya diawali “Mampu menyelesaikan pekerjaan berlingkup luas, mengoperasikan, menguji, memelihara …”.' : 'Keterampilan Khusus D4 lazimnya diawali “Mampu menganalisis / melaksanakan / merancang …”.') : 'Perubahan bunyi ditandai sebagai tambahan atau perubahan institusi.' }],
      extra: ada && ada.baku && ada.diubah ? `<div class="drawer-act" style="margin-top:6px"><button type="button" class="btn sm" id="snd-reset">Kembalikan ke bunyi bawaan</button></div>` : '',
      onOpen: (dr) => { const b = dr.querySelector('#snd-reset'); if (b) b.onclick = async () => { await simpanSnd(r, kode, undefined, 'Kembalikan bunyi bawaan'); closeDrawer(); rerender(); }; },
      onSave: async (o) => {
        if (String(o.teks || '').trim().length < 15) return 'Bunyi unsur terlalu pendek. Tuliskan rumusan lengkapnya.';
        const k = ada ? kode : String(o.kode || '').trim().toUpperCase();
        if (!ada) { if (ranahSnd(k) !== r) return `Kode harus berawalan ${r} disusul nomor, misalnya ${kodeSnd(r, 6)}.`; if (sn0.master[r].some(x => x.kode === k)) return `Kode ${k} sudah ada.`; }
        await simpanSnd(r, k, o.teks.trim(), ada ? 'Ubah bunyi' : 'Tambah');
      },
      onDelete: ada ? async () => { if (pakai.length) throw new Error(`Unsur ${kode} masih dikaitkan CPL ${pakai.map(c => c.kode).join(', ')}. Lepas dulu dari CPL itu.`); await simpanSnd(r, kode, null, 'Hapus'); } : null });
  };
  el.querySelectorAll('[data-snd-tambah]').forEach(b => b.onclick = () => formSnd(b.dataset.sndTambah));
  const bS = el.querySelector('#snd-salin');
  if (bS) bS.onclick = () => {
    const sumber = Object.keys(SND_BAKU_PRODI_ID).filter(id => id !== ctx.prodi);
    formDrawer({ title: 'Salin unsur P dan KK sebagai draf', sub: prodiName(), fields: [{ k: 'dari', label: 'Salin dari prodi', type: 'select', opts: [...(SND_CONTOH_PRODI[ctx.prodi] ? [{ v: 'CONTOH', t: `Contoh ilustrasi untuk prodi ini (${ctx.prodi}, jenjang ${sn0.master.jenjang})` }] : []), ...sumber.map(id => ({ v: id, t: `${id} · ${((S.prodi.find(p => p.id === id) || {}).nama) || id}` }))], help: 'Contoh ilustrasi hanyalah arah, bukan rumusan resmi. Bunyi unsur tersalin sebagai bahan awal. Sesudah itu SESUAIKAN dengan bidang prodi ini (ketuk satu baris di kartu Master, atau unduh templat, ubah, lalu unggah). Hanya unsur yang kodenya masih kosong di prodi ini yang terisi.' }], obj: { dari: SND_CONTOH_PRODI[ctx.prodi] ? 'CONTOH' : sumber[0] },
      onSave: async (o) => {
        const src = o.dari === 'CONTOH' ? SND_CONTOH_PRODI[ctx.prodi] : SND_BAKU_PRODI_ID[o.dari]; if (!src) return 'Pilih sumber salinan.';
        const st = S.settings.sndikti = S.settings.sndikti || {}; st.prodi = st.prodi || {}; const t = st.prodi[ctx.prodi] = st.prodi[ctx.prodi] || {};
        ['P', 'KK'].forEach(r => { if (!sn0.master[r].length) t[r] = { ...(t[r] || {}), ...src[r] }; });
        await saveSettings(); await addLog(`Salin draf unsur SN Dikti dari ${o.dari === 'CONTOH' ? 'contoh ilustrasi' : o.dari} ke ${ctx.prodi}`); toast('Draf unsur disalin. Sesuaikan bunyinya dengan bidang prodi ini.');
      } });
  };
  const bT2 = el.querySelector('#snd-tpl'), bI2 = el.querySelector('#snd-imp'), fI2 = el.querySelector('#snd-file');
  if (bT2) { bT2.onclick = () => templatUnsur(ctx.prodi).catch(e => toast('Templat gagal: ' + e.message)); bI2.onclick = () => { fI2.value = ''; fI2.click(); }; fI2.onchange = async () => { const f = fI2.files[0]; if (!f) return; try { if (await imporUnsur(f, ctx.prodi)) rerender(); } catch (e) { toast('Unggah gagal: ' + e.message); } }; }
  el.querySelectorAll('#master-snd tr.click').forEach(t => t.onclick = () => formSnd(ranahSnd(t.dataset.snd), t.dataset.snd));
  if (ed) { el.querySelector('#add').onclick = () => form(); el.querySelectorAll('[data-tambah]').forEach(b => b.onclick = () => form({ ranah: b.dataset.tambah, pl: [], iabee: [] })); el.querySelectorAll('tr.click[data-id]').forEach(r => r.onclick = () => form({ ...S.cpl.find(c => c.id === r.dataset.id) })); }
}

/* ================= BoK & Bahan Kajian ================= */
export function bkView(el) {
  const ed = can('susun');
  const bok = byProdi(S.bok, ctx.prodi), bk = byProdi(S.bk, ctx.prodi), mk = byProdi(S.mk, ctx.prodi), cpl = byProdi(S.cpl, ctx.prodi);
  const bkTanpa = bk.filter(b => !bok.some(x => x.id === b.bok));
  const bkTanpaKed = bk.filter(b => !b.kedalaman);
  const sksBk = (b) => mk.filter(m => (m.bk || []).includes(b.id)).reduce((a, m) => a + sksOf(m) / Math.max(1, (m.bk || []).length), 0);
  const chipMk = (b) => { const p = mk.filter(m => (m.bk || []).includes(b.id)).sort((a, c) => a.smt - c.smt); if (!p.length) return '<span class="st bad" title="Bahan baku belum menjadi SKS">belum dimuat MK</span>'; return p.slice(0, 6).map(m => `<a class="tag mkchip" style="--c:#6366f1" href="#mk?smt=${m.smt}&q=${encodeURIComponent(m.kode)}" title="${esc(m.nama)} · semester ${m.smt} · ${sksOf(m)} SKS">${esc(m.kode)}</a>`).join(' ') + (p.length > 6 ? ` <span class="muted">+${p.length - 6}</span>` : ''); };
  const tandaBk = (b) => { const t = []; if (!mk.some(m => (m.bk || []).includes(b.id))) t.push('<span class="st bad">belum dimuat MK</span>'); if (!(b.cpl || []).length) t.push('<span class="st bad">belum membentuk CPL</span>'); if (!jamOf(b)) t.push('<span class="st near">jam belum diisi</span>'); return t.length ? `<div style="margin-top:3px">${t.join(' ')}</div>` : ''; };
  const cj = cfgJam(S, ctx.prodi), rb0 = cfgRambu(S, ctx.prodi), kom = (v) => String(v).replace('.', ','), bkTanpaJam = bk.filter(b => !jamOf(b)), rb = ringkasBok(S, ctx.prodi), fj = (v) => fmt(v, v % 1 ? 1 : 0);
  const contohJam = () => {
    const bc = bk.find(x => jamOf(x) && mk.some(m => (m.bk || []).includes(x.id))), mc = bc && mk.filter(m => (m.bk || []).includes(bc.id)).sort((p, q) => p.smt - q.smt)[0];
    let t = `<p><b>1. Jam bahan kajian.</b> Angka di kolom Jam adalah taksiran total waktu belajar mahasiswa untuk menguasai satu bahan kajian dalam satu semester. ${cj.jamSks} jam = 1 SKS, dan ${cj.jamSks} jam dibagi ${cj.pekan} pekan sekitar ${fmt(cj.jamSks / cj.pekan, 1)} jam per pekan. Ini bukan batas waktu dan bukan jadwal kuliah.</p>`;
    t += `<p><b>2. Jam rumpun BoK.</b> Hanya penjumlahan jam bahan kajian di dalamnya. Proporsi adalah bagian rumpun dari seluruh jam prodi, jadi semua rumpun bersama 100%. Fungsinya melihat keseimbangan keilmuan.</p>`;
    if (bc && mc) { const lv = levelBkMk(mc, bc.id), f = cj.faktor[lv], jt = jamOf(bc) * f; t += `<p><b>3. Contoh dari data Bapak/Ibu.</b> ${esc(bc.kode)} ${esc(bc.nama)} berjam ${fj(jamOf(bc))}. Bahan kajian ini dimuat di ${esc(mc.kode)} ${esc(mc.nama)} (semester ${mc.smt}) pada level ${lv}, faktornya ${fj(f)}. Jadi beban di MK itu ${fj(jamOf(bc))} × ${fj(f)} = ${fj(jt)} jam. Semua bahan kajian di MK itu dijumlahkan lalu dibagi ${cj.jamSks}; hasilnya rekomendasi SKS MK. Rekomendasi hanya acuan, SKS tetap keputusan prodi.</p>`; }
    else t += `<p><b>3. Dari jam ke SKS mata kuliah.</b> Setelah bahan kajian dimuat di sebuah MK, jamnya dikali faktor level (I = ${fj(cj.faktor.I)}, R = ${fj(cj.faktor.R)}, M = ${fj(cj.faktor.M)}), dijumlahkan, dibagi ${cj.jamSks}, lalu menjadi rekomendasi SKS MK. Rekomendasi hanya acuan.</p>`;
    return t;
  };
  const narasiJam = (v) => `Mahasiswa butuh sekitar ${fj(v)} jam belajar untuk menguasai bahan kajian ini dalam satu semester. Itu setara ${fmt(sksDariJam(v, cj.jamSks), 2)} SKS, atau sekitar ${fmt(v / cj.pekan, 1)} jam per pekan selama ${cj.pekan} pekan.`;
  el.innerHTML = `
  ${ed && bkTanpaJam.length ? `<div class="ribbon info" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span><b>${bkTanpaJam.length} bahan kajian belum diberi jam belajar.</b> Jam belajar dasar (jam per semester) menjadi dasar rekomendasi SKS mata kuliah: ${cj.jamSks} jam = 1 SKS. Ketuk bahan kajian di tabel untuk mengisinya, atau isi ${cj.jamBawaan} jam dulu sebagai nilai sementara lalu sesuaikan satu per satu.</span><button class="btn pri sm" id="jam-fix">${icon('spark')} Isi ${cj.jamBawaan} jam sementara</button></div>` : ''}
  ${ed && bkTanpaKed.length ? `<div class="ribbon info" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span>${bkTanpaKed.length} bahan kajian belum diberi kedalaman (level Bloom). Kedalaman = level tertinggi yang harus dicapai pada bahan kajian itu, diturunkan dari CPL yang dibentuknya.</span><button class="btn pri sm" id="ked-fix">${icon('spark')} Isi kedalaman otomatis</button></div>` : ''}
  ${ed && (bkTanpa.length || !bok.length) ? `<div class="ribbon bad" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span>${!bok.length ? 'Prodi ini belum memiliki BoK.' : `${bkTanpa.length} bahan kajian belum dikaitkan ke BoK.`}</span><button class="btn pri sm" id="bok-fix">${icon('spark')} Kaitkan otomatis</button></div>` : ''}
  <div class="grid g-12">
    <div class="card">${head('Body of Knowledge', 'Peta keilmuan bidang (asosiasi, SKKNI, IABEE)', 'globe', '#6366f1', ed ? `<button class="btn sm" id="bok-tpl">${icon('download')} Templat / Ekspor BoK</button> <button class="btn sm" id="bok-imp">${icon('upload')} Impor</button><input type="file" id="bok-file" accept=".xlsx,.xls" hidden> <button class="btn sm" id="add-bok">${icon('plus')} BoK</button>` : '')}
      ${bok.map((b, i) => `<div class="bok ${ed ? 'click' : ''}" data-id="${b.id}" style="--c:${PAL[i % PAL.length]}"><b>${b.kode} · ${esc(b.nama)}</b><div class="small muted">${esc(b.sumber || '')}</div><div class="small">${bk.filter(x => x.bok === b.id).length} bahan kajian · ${fmt(bk.filter(x => x.bok === b.id).reduce((a, x) => a + sksBk(x), 0), 1)} SKS di mata kuliah</div></div>`).join('')}
    </div>
    <div class="card">${head('Peta BoK → bahan kajian', 'Luas kotak = SKS mata kuliah yang memuat bahan kajian tersebut', 'grid4', '#8b5cf6')}<div class="chart lg" id="c-tree"></div></div>
  </div>
  ${bok.length && bk.length ? `<div class="card" style="margin-top:18px">${head('Jam belajar per rumpun BoK', `Jumlah jam belajar dasar bahan kajian dan ekuivalensinya dalam SKS (${cj.jamSks} jam = 1 SKS), untuk memantau proporsi keilmuan kurikulum`, 'calendar', '#8b5cf6')}
    ${ed ? `<div class="ribbon info" style="margin-bottom:8px"><span><b>Rumpun BoK tidak punya jam sendiri.</b> Jam hanya diisi pada bahan kajian (BK). Angka jam rumpun di bawah adalah jumlah jam BK di dalamnya, dihitung otomatis, jadi tidak ada angka ganda dan tidak bisa bentrok. <b>Proporsi</b> adalah bagian rumpun dari seluruh jam prodi, jadi semua rumpun bersama 100%; ini untuk melihat keseimbangan keilmuan, bukan jadwal. Ketuk baris rumpun atau tombol "Isi jam" untuk mengisi semua bahan kajian rumpun itu sekaligus di tempat.</span></div>` : ''}
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>BoK</th><th class="num">Bahan kajian</th><th class="num">Jam belajar</th><th class="num">≈ SKS</th><th style="min-width:140px">Proporsi</th>${ed ? '<th></th>' : ''}</tr></thead><tbody>
    ${rb.baris.map(r => { const bkR = bk.filter(y => y.bok === r.bok.id), buka = (globalThis.__bokJamBuka || {})[r.bok.id]; return `<tr class="bokrow" data-bokjam="${r.bok.id}" ${ed ? 'style="cursor:pointer"' : ''}><td><b>${esc(r.bok.kode)}</b> ${esc(r.bok.nama)}</td><td class="num">${r.n}${r.tanpaJam ? ` <span class="st near" title="${r.tanpaJam} bahan kajian belum diberi jam">${r.tanpaJam} belum berjam</span>` : ''}</td><td class="num">${fj(r.jam)}</td><td class="num">${fmt(r.sks, 2)}</td><td>${bar(r.persen, '#8b5cf6')} <span class="small">${fmt(r.persen, 1)}%</span></td>${ed ? `<td><button type="button" class="btn sm" data-bokjam-btn="${r.bok.id}">${icon('edit')} Isi jam bahan kajian</button></td>` : ''}</tr>${ed ? `<tr class="bokjam-det" data-det="${r.bok.id}" ${buka ? '' : 'hidden'}><td colspan="6" style="background:var(--soft,rgba(139,92,246,.06))">${bkR.length ? bkR.map(y => `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:4px 0"><span style="flex:1 1 220px"><b>${esc(y.kode)}</b> ${esc(y.nama)}</span><input type="number" min="0" max="${rb0.jamMaks}" step="${rb0.langkah}" value="${jamOf(y) || ''}" placeholder="jam" data-bkjam="${y.id}" style="width:84px"><span class="small muted">jam</span>${PRESET_JAM.map(j => `<button type="button" class="btn sm" data-set="${y.id}" data-j="${j}">${fj(j)}</button>`).join('')}</div>`).join('') + `<div style="margin-top:6px"><button type="button" class="btn pri sm" data-simpan-jam="${r.bok.id}">${icon('check')} Simpan jam rumpun ini</button></div>` : '<div class="small muted">Rumpun ini belum punya bahan kajian.</div>'}</td></tr>` : ''}`; }).join('')}
    <tr class="sum"><td>Jumlah</td><td class="num">${bk.length}</td><td class="num"><b>${fj(rb.jam)}</b></td><td class="num"><b>${fmt(rb.sks, 2)}</b></td><td></td>${ed ? '<td></td>' : ''}</tr></tbody></table></div></div>` : ''}
  ${bk.some(b => jamOf(b)) ? `<details class="card" style="margin-top:18px;padding:12px 16px"><summary style="cursor:pointer"><b>Cara membaca jam belajar</b> <span class="small muted">(ketuk untuk membuka)</span></summary><div class="small" style="margin-top:8px;line-height:1.6">${contohJam()}</div></details>` : ''}
  <div class="card" style="margin-top:18px">${head('Bahan kajian', 'Bagian BoK yang dipilih prodi beserta kedalaman dan jam belajarnya', 'layers', '#8b5cf6', ed ? `<button class="btn sm" id="bk-tpl">${icon('download')} Templat / Ekspor bahan kajian</button> <button class="btn sm" id="bk-imp">${icon('upload')} Impor Excel</button><input type="file" id="bk-file" accept=".xlsx,.xls" hidden> <button class="btn pri sm" id="add-bk">${icon('plus')} Bahan kajian</button>` : ro())}
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kode</th><th>Bahan kajian</th><th>BoK</th><th>Kedalaman</th><th>CPL</th><th class="num">Jam</th><th class="num">≈ SKS</th><th>Mata kuliah pembawa</th><th class="num">SKS di MK</th></tr></thead><tbody>
    ${bk.map(b => `<tr class="${ed ? 'click' : ''}" data-id="${b.id}"><td><b>${b.kode}</b></td><td>${esc(b.nama)}${tandaBk(b)}</td><td class="small">${(bok.find(x => x.id === b.bok) || {}).kode || '–'}</td><td>${badge(b.kedalaman)}</td><td class="small">${(b.cpl || []).map(id => (S.cpl.find(c => c.id === id) || {}).kode).join(', ') || '<span class="st bad">–</span>'}</td><td class="num">${jamOf(b) ? fj(jamOf(b)) + `<div class="small muted">≈ ${fmt(jamOf(b) / cj.pekan, 1)} jam/pekan</div>` : '<span class="st near">isi</span>'}</td><td class="num">${jamOf(b) ? fmt(sksDariJam(jamOf(b), cj.jamSks), 2) : '–'}</td><td class="small">${chipMk(b)}</td><td class="num">${fmt(sksBk(b), 1)}</td></tr>`).join('')}
    </tbody></table></div></div>`;
  chart(el.querySelector('#c-tree'), { tooltip: { formatter: (q) => `${q.name}: ${fmt(q.value, 1)} SKS` }, series: [{ type: 'treemap', roam: false, nodeClick: false, breadcrumb: { show: false }, width: '100%', height: '100%', label: { fontSize: 11 }, upperLabel: { show: true, height: 22, fontWeight: 700, color: '#fff' }, itemStyle: { borderColor: '#fff', borderWidth: 2, gapWidth: 2, borderRadius: 8 },
    data: bok.map((b, i) => ({ name: b.nama, itemStyle: { color: PAL[i % PAL.length] }, children: bk.filter(x => x.bok === b.id).map(x => ({ name: x.nama, value: Math.max(0.5, sksBk(x)) })) })).filter(x => x.children.length) }] });
  const lvOpts = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'P1', 'P2', 'P3', 'P4', 'P5', 'A1', 'A2', 'A3', 'A4', 'A5'].map(v => ({ v, t: v }));
  const mkBisa = mk.filter(m => akadMkF(m) && (!m.kunci || ['admin', 'developer'].includes(ctx.role)));
  const bkForm = (x = { cpl: [], jam: cj.jamBawaan }) => formDrawer({ title: x.id ? 'Ubah bahan kajian ' + x.kode : 'Bahan kajian baru', sub: prodiName(), wide: true, obj: { ...x, mkIds: x.id ? mk.filter(m => (m.bk || []).includes(x.id)).map(m => m.id) : [] },
    fields: [{ k: 'kode', label: 'Kode', type: 'kode', ph: x.kode || kodeBerikut(S, 'bk', ctx.prodi) }, { k: 'nama', label: 'Nama bahan kajian' }, { k: 'bok', label: 'Bagian dari BoK', type: 'select', opts: bok.map(b => ({ v: b.id, t: `${b.kode} · ${b.nama}` })) },
      { k: 'kedalaman', label: 'Kedalaman (level Bloom)', type: 'select', opts: lvOpts },
      { k: 'jam', label: 'Total jam belajar mahasiswa untuk bahan kajian ini', type: 'number', step: String(rb0.langkah), help: `<b>Dikunci:</b> kelipatan ${kom(rb0.langkah)} jam dan paling banyak ${kom(rb0.jamMaks)} jam (${kom(Math.round(rb0.jamMaks / cj.jamSks * 100) / 100)} SKS); bahan kajian yang lebih luas dipecah menjadi dua. Taksiran seluruh waktu belajar mahasiswa (tatap muka, tugas, belajar mandiri) untuk menguasai bahan kajian ini dalam satu semester. Ini bukan batas waktu dan bukan jadwal. ${cj.jamSks} jam = 1 SKS. Saat bahan kajian dimuat di sebuah mata kuliah, jam ini dikali faktor level I, R, atau M lalu menjadi dasar rekomendasi SKS mata kuliah itu.` },
      { k: 'jamPreset', label: '', type: 'html', html: `<div class="bk-preset" style="display:flex;flex-wrap:wrap;gap:6px">${PRESET_JAM.map(j => `<button type="button" class="btn sm" data-jam="${j}">${fj(j)} jam (${fmt(sksDariJam(j, cj.jamSks), 2)} SKS)</button>`).join('')}</div>` },
      { k: 'cpl', label: 'CPL yang dibentuk', type: 'multi', opts: opts(cpl, c => c.teks), help: 'Sedikitnya satu CPL. Bahan kajian adalah bahan baku, CPL adalah wadah ukurnya.' },
      { k: 'mkIds', label: 'Mata kuliah pembawa (yang mengajarkan bahan kajian ini)', type: 'multi', opts: mkBisa.map(m => ({ v: m.id, t: `S${m.smt} · ${m.kode} ${m.nama} (${sksOf(m)} SKS)`, title: m.nama })), help: 'Centang MK yang memuat bahan kajian ini. Dari sinilah bahan kajian menjadi SKS dan pekan. Perubahan ikut tersimpan pada MK yang bersangkutan.' },
      { k: 'bkEval', label: 'Evaluasi bahan kajian ini (berubah langsung saat Bapak/Ibu mengisi)', type: 'html', html: '<div id="bkeval"></div>' }],
    onOpen: (dr) => {
      const kotE = dr.querySelector('#bkeval'), pid = ctx.prodi, A0 = bobotAntarCpl(S, pid), dk0 = dukunganBkCpl(S, pid), selB = +((param(S, pid).auditCpl || {}).bkSelisih) || 10;
      const evaluasi = () => {
        const idBk = x.id || '__baru__', pilCpl = Array.from(dr.querySelectorAll('[data-multi=cpl] input:checked')).map(i => i.value), pilMk = new Set(Array.from(dr.querySelectorAll('[data-multi=mkIds] input:checked')).map(i => i.value));
        const jam = +dr.querySelector('[name=jam]').value || 0, bokId = dr.querySelector('[name=bok]').value, tawar = new Set(mkBisa.map(m => m.id));
        const b2 = { ...x, id: idBk, prodi: pid, bok: bokId, cpl: pilCpl, jam: jam || undefined };
        const S2 = { ...S, bk: S.bk.filter(q => q.id !== idBk).concat([b2]), mk: S.mk.map(m => { if (m.prodi !== pid || !tawar.has(m.id)) return m; const ada = (m.bk || []).filter(i => i !== idBk); return pilMk.has(m.id) ? { ...m, bk: [...ada, idBk] } : { ...m, bk: ada }; }) };
        const pem = S2.mk.filter(m => m.prodi === pid && (m.bk || []).includes(idBk)), vol = (volumeBk(S2, pid).find(v => v.b.id === idBk) || {}).sks || 0, dk2 = dukunganBkCpl(S2, pid);
        const baris = [], tambah = (t, k, teks) => baris.push(`<div class="aud-kartu aud-${t}" style="margin-top:6px"><div class="aud-h"><span class="st ${k}">${t === 'merah' ? 'Perbaiki' : 'Cermati'}</span></div><div class="small">${teks}</div></div>`);
        if (!pilMk.size && !pem.length) tambah('merah', 'bad', '<b>Belum dimuat mata kuliah mana pun.</b> Bahan kajian adalah bahan baku SKS; tanpa MK pembawa ia belum menjadi SKS dan pekan. Centang MK yang mengajarkannya pada kolom "Mata kuliah pembawa" di atas.');
        if (!pilCpl.length) tambah('merah', 'bad', '<b>Belum membentuk CPL.</b> Pilih CPL yang dibentuk bahan kajian ini pada kolom "CPL yang dibentuk" di atas.');
        if (!(jam > 0)) tambah('kuning', 'near', '<b>Jam belajar belum diisi.</b> Tanpa jam, rekomendasi SKS mata kuliah pembawa belum bisa dihitung. Pilih salah satu tombol jam di atas.');
        pem.forEach(m => {
          const hilang = pilCpl.filter(id => !(m.cpl || []).includes(id)).map(id => (S.cpl.find(c => c.id === id) || {}).kode || id);
          if (hilang.length) tambah('kuning', 'near', `<b>${esc(m.kode)} ${esc(m.nama)}</b> memuat bahan kajian ini tetapi belum dibebani ${esc(hilang.join(', '))}. Buka menu Mata Kuliah dan SKS lalu centang CPL itu pada MK tersebut, atau lepas MK ini dari daftar pembawa.`);
          const bd = bebanMk(S2, m), c2 = cfgJam(S2, pid);
          if (bd.lengkap && Math.abs(sksOf(m) - bd.sks) >= c2.selisih) tambah('kuning', 'near', `<b>${esc(m.kode)} ${esc(m.nama)}</b>: SKS MK (${sksOf(m)} SKS) tidak sebanding dengan beban jam bahan kajiannya (${fmt(Math.round(bd.total * 100) / 100, bd.total % 1 ? 1 : 0)} jam ≈ ${bd.sks} SKS). Pertimbangkan menyesuaikan jam bahan kajian atau SKS MK.`);
        });
        pilCpl.forEach(id => {
          const A = A0.find(q => q.c.id === id), c = S.cpl.find(q => q.id === id); if (!A || !c) return; const sebelum = (dk0[id] || {}).porsi || 0, sesudah = (dk2[id] || {}).porsi || 0, sel = A.bobot - sesudah;
          if (A.mk > 0 && Math.abs(sel) > selB) tambah('merah', 'bad', `<b>${esc(c.kode)}</b>: bobot CPL ${fmt(A.bobot, 2)}% tetapi dukungan bahan kajian ${fmt(sesudah, 1)}% (sekarang ${fmt(sebelum, 1)}%), selisih ${fmt(Math.abs(sel), 1)} poin melebihi batas ${selB}. ${sel > 0 ? 'Dukungan kurang: tambah MK pembawa, tambah jam bahan kajian ini, atau tambah bahan kajian lain untuk CPL ini.' : 'Dukungan berlebih: kurangi jam atau MK pembawa, atau naikkan level pemetaan CPL ini pada MK-nya.'}`);
        });
        kotE.innerHTML = `<div class="small"><b>Ringkasan:</b> dimuat ${pem.length} MK, volume ${fmt(vol, 1)} SKS${jam > 0 ? `, jam dasar ${fj(jam)} (≈ ${fmt(sksDariJam(jam, cj.jamSks), 2)} SKS)` : ''}.${pilCpl.length ? ` Dukungan per CPL: ${pilCpl.map(id => `${esc((S.cpl.find(c => c.id === id) || {}).kode || id)} ${fmt((dk2[id] || {}).porsi || 0, 1)}%`).join(', ')}.` : ''}</div>${baris.join('') || '<div class="ribbon ok" style="margin-top:6px">Semua pemeriksaan lolos: bahan kajian ini sudah dimuat MK, membentuk CPL, dan sebanding dengan SKS serta bobot CPL.</div>'}`;
      };
      dr.addEventListener('change', evaluasi); dr.addEventListener('input', evaluasi); setTimeout(evaluasi, 0);
      const inp = dr.querySelector('[name=jam]'), hint = dr.querySelector('[data-help=jam]'), dasar = hint ? hint.innerHTML : '';
      const ekv = () => { const v = +inp.value; if (hint) hint.innerHTML = dasar + (v > 0 ? `<br><b>${narasiJam(v)}</b>` : ''); };
      dr.querySelectorAll('[data-jam]').forEach(b => b.onclick = () => { inp.value = b.dataset.jam; inp.dispatchEvent(new Event('input', { bubbles: true })); ekv(); });
      inp.addEventListener('input', ekv); ekv();
    },
    onSave: async (o) => { if (!o.nama) return 'Nama bahan kajian wajib diisi.'; if (!o.bok) return 'Pilih BoK induk.'; if (!(o.cpl || []).length) return 'Pilih sedikitnya satu CPL yang dibentuk bahan kajian ini.'; if (o.jam != null && o.jam !== '') { const gj = jamSah(o.jam, rb0, cj.jamSks); if (gj) return gj; } o.kode = o.kode || kodeBerikut(S, 'bk', ctx.prodi); o.id = o.id || `${ctx.prodi}-${o.kode}-${Date.now().toString(36)}`; o.prodi = ctx.prodi; const pilihMk = new Set(o.mkIds || []); delete o.mkIds; await save('bk', o, `Simpan BK ${o.kode} (${ctx.prodi})`);
      const ubMk = mkBisa.filter(m => (m.bk || []).includes(o.id) !== pilihMk.has(m.id)).map(m => ({ ...m, bk: pilihMk.has(m.id) ? [...(m.bk || []), o.id] : (m.bk || []).filter(i => i !== o.id) }));
      if (ubMk.length) await saveMany('mk', ubMk, `Atur MK pembawa bahan kajian ${o.kode}: ${ubMk.length} MK (${ctx.prodi})`); rerender(); },
    onDelete: x.id ? async () => { await remove('bk', x.id, `Hapus BK ${x.kode}`); rerender(); } : null });
  const bokForm = (x = {}) => formDrawer({ title: x.id ? 'Ubah BoK' : 'BoK baru', sub: prodiName(), obj: x, fields: [{ k: 'kode', label: 'Kode', type: 'kode', ph: x.kode || kodeBerikut(S, 'bok', ctx.prodi) }, { k: 'nama', label: 'Nama' }, { k: 'sumber', label: 'Sumber rujukan' }],
    onSave: async (o) => { if (!o.nama) return 'Nama wajib diisi.'; o.kode = o.kode || kodeBerikut(S, 'bok', ctx.prodi); o.id = o.id || `${ctx.prodi}-${o.kode}`; o.prodi = ctx.prodi; await save('bok', o, `Simpan BoK ${o.kode}`); rerender(); },
    onDelete: x.id ? async () => { await remove('bok', x.id, `Hapus BoK ${x.kode}`); rerender(); } : null });
  pasangXl(el, 'bok', templatBok, imporBok); pasangXl(el, 'bk', templatBk, imporBk);
  if (ed) {
    const kf = el.querySelector('#ked-fix'); if (kf) kf.onclick = async () => {
      const ub = bkTanpaKed.map(b => ({ ...b, kedalaman: kedalamanBk(S, b) })).filter(b => b.kedalaman);
      if (!ub.length) { toast('Belum ada CPL yang terkait bahan kajian. Pilih CPL pada bahan kajian dulu.'); return; }
      await saveMany('bk', ub, `Isi kedalaman ${ub.length} bahan kajian otomatis`); rerender();
    };
    const jf = el.querySelector('#jam-fix'); if (jf) jf.onclick = async () => {
      if (!(await tanya(`${bkTanpaJam.length} bahan kajian diberi ${cj.jamBawaan} jam sementara. Angka ini hanya titik awal: sesuaikan tiap bahan kajian dengan keluasan materinya, karena rekomendasi SKS bergantung padanya. Lanjutkan?`, 'Isi sementara'))) return;
      await saveMany('bk', bkTanpaJam.map(b => ({ ...b, jam: cj.jamBawaan })), `Isi jam belajar sementara ${bkTanpaJam.length} bahan kajian (${ctx.prodi})`); rerender();
    };
    const bukaBok = (id, v) => { const d = el.querySelector(`tr.bokjam-det[data-det="${id}"]`); if (!d) return; d.hidden = v == null ? !d.hidden : !v; (globalThis.__bokJamBuka = globalThis.__bokJamBuka || {})[id] = !d.hidden; };
    el.querySelectorAll('tr.bokrow').forEach(r => r.onclick = (e) => { if (e.target.closest('[data-bokjam-btn]')) return; bukaBok(r.dataset.bokjam); });
    el.querySelectorAll('[data-bokjam-btn]').forEach(b => b.onclick = (e) => { e.stopPropagation(); bukaBok(b.dataset.bokjamBtn, true); const d = el.querySelector(`tr.bokjam-det[data-det="${b.dataset.bokjamBtn}"]`); if (d) d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
    el.querySelectorAll('[data-set]').forEach(b => b.onclick = () => { const i = el.querySelector(`[data-bkjam="${b.dataset.set}"]`); if (i) i.value = b.dataset.j; });
    el.querySelectorAll('[data-simpan-jam]').forEach(b => b.onclick = async () => {
      const det = el.querySelector(`tr.bokjam-det[data-det="${b.dataset.simpanJam}"]`), ub = [];
      for (const i of det.querySelectorAll('[data-bkjam]')) { const v = i.value === '' ? null : +i.value; if (v != null) { const gj = jamSah(v, rb0, cj.jamSks); if (gj) { toast(gj); return; } } const b0 = S.bk.find(q => q.id === i.dataset.bkjam); if (b0 && (v || 0) !== jamOf(b0)) ub.push({ ...b0, jam: v == null ? undefined : v }); }
      if (!ub.length) { toast('Belum ada jam yang berubah.'); return; }
      await saveMany('bk', ub, `Isi jam belajar ${ub.length} bahan kajian dari ringkasan BoK (${ctx.prodi})`); rerender();
    });
    const fx = el.querySelector('#bok-fix'); if (fx) fx.onclick = async () => {
      if (!bok.length) await saveMany('bok', bokStandarProdi(ctx.prodi));
      const ids = new Set(byProdi(S.bok, ctx.prodi).map(x => x.id)), ub = bkTanpa.map(b => { const id = `${ctx.prodi}-BOK${tebakBok(b.nama)}`; return { ...b, bok: ids.has(id) ? id : Array.from(ids)[0] }; });
      if (ub.length) await saveMany('bk', ub, `Kaitkan ${ub.length} bahan kajian ke BoK otomatis`); rerender();
    };
    el.querySelector('#add-bk').onclick = () => bkForm(); el.querySelector('#add-bok').onclick = () => bokForm();
    el.querySelectorAll('tr.click').forEach(r => r.onclick = (e) => { if (e.target.closest('.mkchip')) return; bkForm({ ...S.bk.find(c => c.id === r.dataset.id) }); });
    el.querySelectorAll('.bok.click').forEach(r => r.onclick = () => bokForm({ ...S.bok.find(c => c.id === r.dataset.id) }));
  }
}

/* ================= Mata Kuliah ================= */
export function mkView(el) {
  const ed = can('susun'), P = param(S);
  const all = byProdi(S.mk, ctx.prodi), R = struktur(S, ctx.prodi);
  const st = { smt: (/[?&]smt=([1-8])/.exec(location.hash) || [])[1] || '', kel: '', q: decodeURIComponent((/[?&]q=([^&]+)/.exec(location.hash) || [])[1] || '').toLowerCase() };
  el.innerHTML = `
  <div class="grid g4">
    ${kpi('Total SKS', R.total, `target minimal ${P.totalSksMin}`, R.total >= P.totalSksMin ? '#10b981' : '#f0616d', 'book')}
    ${kpi('Jumlah MK', R.n, `batas ${P.mkProdiMin}–${P.mkProdiMax}`, R.n >= P.mkProdiMin && R.n <= P.mkProdiMax ? '#10b981' : '#f5a524', 'grid4')}
    ${kpi('Muatan spesifik', R.spesifik, `MBE + MKK, minimal ${P.muatanSpesifikMin}% (IABEE)`, '#8b5cf6', 'medal', 1)}
    ${kpi('Porsi jam praktik', R.praktikJam, `semester 1–6, LAM ${P.praktikMin}–${P.praktikMax}%`, '#f5a524', 'bolt', 1)}
  </div>
  <div class="card" style="margin-top:18px">${head('Daftar mata kuliah', prodiName() + ' · JP dihitung otomatis: teori 60 menit, praktik MKW/MKBS 120 menit, MKBE/MKKK 170 menit per SKS', 'book', '#14b8a6',
    `<button class="btn sm" id="calc">${icon('sim')} Kalkulator SKS</button>${ed ? `<button class="btn sm" id="mk-tpl">${icon('download')} Templat / Ekspor</button> <button class="btn sm" id="mk-imp">${icon('upload')} Impor Excel</button><input type="file" id="mk-file" accept=".xlsx,.xls" hidden> <button class="btn sm" id="kode">${icon('check')} Selaraskan kode sesuai Pedoman</button><button class="btn sm" id="pisah">${icon('grid4')} Pisahkan MK teori dan praktik</button>` : ''}${ed ? `<button class="btn pri sm" id="add">${icon('plus')} Mata kuliah</button>` : ro()}`)}
    <div class="filters"><div class="search">${icon('search')}<input class="inp" id="q" placeholder="Cari nama atau kode MK"></div>
      <select class="inp" id="f-smt"><option value="">Semua semester</option>${[1, 2, 3, 4, 5, 6, 7, 8].map(s => `<option value="${s}">Semester ${s}</option>`).join('')}</select>
      <select class="inp" id="f-kel"><option value="">Semua kelompok</option>${Object.keys(GRUP).map(g => `<option value="${g}">${labelGrup(g)}</option>`).join('')}</select></div>
    <div class="tbl-wrap" style="max-height:620px"><table class="tbl" id="t-mk"></table></div>
  </div>`;
  const badgeBk = (m) => {
    if (!akadMkF(m)) return '';
    if (!(m.bk || []).some(id => S.bk.some(b => b.id === id))) return '<div><span class="st near" title="Mata kuliah ini belum memuat bahan kajian, sehingga SKS-nya belum punya dasar">Tanpa BK</span></div>';
    const bd = bebanMk(S, m), c = cfgJam(S, m.prodi); if (!bd.lengkap) return '<div class="small muted" title="Ada bahan kajian yang belum diberi jam belajar">BK belum berjam</div>';
    const ok = Math.abs(sksOf(m) - bd.sks) < c.selisih, jam = fmt(Math.round(bd.total * 100) / 100, bd.total % 1 ? 1 : 0);
    return `<div><span class="st ${ok ? 'ok' : 'near'}" title="Beban BK: ${jam} jam, rekomendasi ${bd.sks} SKS${ok ? '' : `. SKS MK (${sksOf(m)} SKS) tidak sebanding dengan beban jam Bahan Kajian (${jam} jam ≈ ${bd.sks} SKS).`}">BK ≈ ${bd.sks} SKS</span></div>`;
  };
  const draw = () => {
    const rows = all.filter(m => (!st.smt || m.smt === +st.smt) && (!st.kel || grupOf(m) === st.kel) && (!st.q || (m.nama + m.kode).toLowerCase().includes(st.q))).sort((a, b) => a.smt - b.smt || a.kode.localeCompare(b.kode));
    el.querySelector('#t-mk').innerHTML = `<thead><tr><th>Smt</th><th>Kode</th><th>Mata kuliah</th><th>Kelompok</th><th class="num">T</th><th class="num">P</th><th class="num">SKS</th><th class="num">JP/mg</th><th>Kategori IABEE</th><th title="Mata kuliah inti untuk asesmen CPL (IABEE)">Inti</th><th>CPL</th><th>BK</th><th>Prasyarat</th></tr></thead><tbody>
    ${rows.map(m => `<tr class="${m.kunci ? 'locked' : ''} ${ed && (!m.kunci || ['admin', 'developer'].includes(ctx.role)) ? 'click' : ''}" data-id="${m.id}"><td class="num">${m.smt}</td><td class="small" style="white-space:nowrap">${esc(m.kode)}</td><td><b>${esc(m.nama)}</b>${m.kunci ? `<div><span class="tag" style="--c:#64748b">${icon('info')} ${esc(m.kunci)}</span></div>` : ''}</td><td><span class="tag" style="--c:${warnaGrup(grupOf(m))}">${esc(labelKel(m.kel))}</span></td><td class="num">${m.T}</td><td class="num">${m.P}</td><td class="num"><b>${sksOf(m)}</b>${badgeBk(m)}</td><td class="num">${fmt(jpOf(m, P), 2)}</td><td class="small">${esc(m.kat)}</td><td>${ed ? `<label class="inti-tg" title="Tandai sebagai mata kuliah inti"><input type="checkbox" data-inti="${m.id}" ${m.inti ? 'checked' : ''}> ${m.inti ? 'Inti' : ''}</label>` : (m.inti ? '<span class="tag" style="--c:#8b5cf6">Inti</span>' : '')}</td><td class="small">${(m.cpl || []).map(id => (S.cpl.find(c => c.id === id) || {}).kode).join(', ') || '<span class="st bad">–</span>'}</td><td class="small">${(m.bk || []).map(id => (S.bk.find(c => c.id === id) || {}).kode).join(', ')}</td><td class="small">${(m.prasyarat || []).map(id => ((S.mk.find(c => c.id === id) || {}).nama || '')).join(', ')}</td></tr>`).join('')}
    <tr class="sum"><td colspan="4">Jumlah (${rows.length} MK)</td><td class="num">${rows.reduce((a, m) => a + m.T, 0)}</td><td class="num">${rows.reduce((a, m) => a + m.P, 0)}</td><td class="num">${rows.reduce((a, m) => a + sksOf(m), 0)}</td><td class="num">${fmt(rows.reduce((a, m) => a + jpOf(m, P), 0), 1)}</td><td></td><td class="num">${rows.filter(m => m.inti).length}</td><td colspan="3"></td></tr></tbody>`;
    if (ed) el.querySelectorAll('#t-mk tr.click').forEach(r => r.onclick = (e) => { if (e.target.closest('.inti-tg')) return; form({ ...S.mk.find(m => m.id === r.dataset.id) }); });
    if (ed) el.querySelectorAll('[data-inti]').forEach(i => { i.onclick = (e) => e.stopPropagation(); i.onchange = async () => { const m = S.mk.find(x => x.id === i.dataset.inti); const doc = { ...m, inti: i.checked }; await save('mk', doc, `${i.checked ? 'Tandai' : 'Lepas'} MK inti ${m.nama} (${ctx.prodi})`); Object.assign(m, doc); draw(); }; });
  };
  el.querySelector('#q').value = st.q; el.querySelector('#q').oninput = e => { st.q = e.target.value.toLowerCase(); draw(); };
  if (st.smt) { el.querySelector('#f-smt').value = st.smt; setTimeout(() => { const t = el.querySelector('#t-mk'); if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 150); }
  el.querySelector('#f-smt').onchange = e => { st.smt = e.target.value; draw(); };
  el.querySelector('#f-kel').onchange = e => { st.kel = e.target.value; draw(); };
  draw(); animateCounts(el);
  let lvBk = {}, bgManual = {};
  const form = (x = { smt: 1, kel: 'MKK - kompetensi penciri', kat: 'Muatan spesifik', T: 2, P: 0, cpl: [], bk: [], prasyarat: [], lokasi: 'Kampus' }) => formDrawer({ title: x.id ? 'Ubah mata kuliah' : 'Mata kuliah baru', sub: prodiName(), obj: { ...x, inti: x.inti ? '1' : '' }, wide: true,
    fields: [{ k: 'kode', label: 'Kode MK' }, { k: 'nama', label: 'Nama mata kuliah' }, { k: 'smt', label: 'Semester', type: 'select', opts: [1, 2, 3, 4, 5, 6, 7, 8].map(v => ({ v, t: 'Semester ' + v })) },
      { k: 'kel', label: 'Kelompok', type: 'select', opts: KELOMPOK.map(k => ({ v: k.id, t: labelKel(k.id) })) }, { k: 'kat', label: 'Kategori IABEE', type: 'select', opts: KAT_IABEE.map(v => ({ v, t: v })) },
      { k: 'lokasi', label: 'Lokasi', type: 'select', opts: ['Kampus', 'Laboratorium', 'Industri'].map(v => ({ v, t: v })) },
      { k: 'inti', label: 'Mata kuliah inti (asesmen CPL)', type: 'select', opts: [{ v: '', t: 'Bukan MK inti' }, { v: '1', t: 'Ya, MK inti' }], help: 'MK inti menjadi tempat utama pengukuran CPL melalui PI. Biasanya MK kompetensi penciri dan capstone.' },
      { k: 'kompetensi', label: 'Kompetensi dosen untuk MK inti (kata kunci)', type: 'textarea', rows: 2, ph: 'Misalnya: reservoir, well control, petrofisika', help: 'Pisahkan dengan koma. Dicocokkan dengan bidang S1, S2, S3, dan sertifikasi dosen pengampu (indikator 10 IABEE). Bila kosong, aplikasi memakai kata pada nama MK.' },
      { k: 'T', label: 'SKS teori', type: 'number', live: () => jpHelp() }, { k: 'P', label: `SKS praktik (1–${P.praktikMaxSks})`, type: 'number', live: () => jpHelp() },
      { k: 'bk', label: 'Bahan kajian', type: 'multi', opts: byProdi(S.bk, ctx.prodi).map(b => { const ms = smtMinBk(b); return { v: b.id, t: b.kode, title: `${b.kode} · ${b.nama}${b.kedalaman ? ` (kedalaman ${b.kedalaman}${ms > 1 ? `, paling awal semester ${ms}` : ''})` : ''}` }; }), help: 'Bahan kajian yang terlalu dalam untuk semester MK ini otomatis tidak aktif (rambu semester). Level I/R/M tiap bahan kajian hanya bisa dipilih dalam batas yang diizinkan.' }, { k: 'bkIrm', label: 'Beban jam bahan kajian dan rekomendasi SKS', type: 'html', html: '<div id="bkcalc"></div>' }, { k: 'cpl', label: 'CPL yang didukung', type: 'multi', opts: byProdi(S.cpl, ctx.prodi).map(c => { const b = c.ranah === 'S' ? null : detect(c.teks, RANAH_HINT[c.ranah] || 'C'), ms = b ? smtMinCpl(b) : 1; return { v: c.id, t: c.kode + (ms > 1 ? ` (${b.code}, mulai smt ${ms})` : ''), title: c.teks, ms }; }), help: 'CPL tingkat tinggi (misalnya C5 atau C6) tidak dapat dibebankan pada mata kuliah semester awal; pilihannya otomatis tidak aktif menurut semester yang dipilih.' },
      { k: 'alasanCpl', label: 'Alasan pengecualian rambu semester (hanya bila perlu)', type: 'textarea', rows: 2, ph: 'Kosongkan bila tidak ada pengecualian', help: 'Isi bila prodi sengaja membebankan CPL tingkat tinggi pada semester awal. Tanpa alasan, penyimpanan ditolak.' },
      { k: 'prasyarat', label: 'Prasyarat', type: 'multi', opts: all.filter(m => m.id !== x.id && m.smt < +x.smt + 1).map(m => ({ v: m.id, t: m.nama })) }],
    onSave: async (o) => {
      o.smt = +o.smt; o.T = +o.T || 0; o.P = +o.P || 0; o.inti = o.inti === true || o.inti === '1';
      { const dipilih = new Set(o.bk || []), bi = {}; Object.keys(lvBk).forEach(id => { if (dipilih.has(id) && ['I', 'R', 'M'].includes(lvBk[id])) bi[id] = lvBk[id]; }); o.bkIrm = bi; const pm = {}; Object.keys(bgManual).forEach(id => { if (dipilih.has(id) && bgManual[id] !== '' && bgManual[id] != null) pm[id] = +bgManual[id]; }); o.bkPorsi = pm; }
      if (!o.nama) return 'Nama MK wajib diisi.';
      { const rbm = cfgRambu(S, ctx.prodi), boleh = levelBoleh(o.smt, rbm); const salah = Object.keys(o.bkIrm).filter(id => !boleh.includes(o.bkIrm[id])); if (salah.length && akadMkF(o) && !prodiLonggar()) return `Level ${salah.map(id => `${(S.bk.find(b => b.id === id) || {}).kode} = ${o.bkIrm[id]}`).join(', ')} di luar rambu semester ${o.smt}. Level yang boleh: ${boleh.join(', ')}.`;
        const dalam = (o.bk || []).map(id => S.bk.find(b => b.id === id)).filter(b => b && smtMinBk(b) > o.smt); if (dalam.length && !alasanOk(o.alasanCpl) && akadMkF(o) && !prodiLonggar()) return `Bahan kajian ${dalam.map(b => `${b.kode} (${b.kedalaman}, paling awal semester ${smtMinBk(b)})`).join(', ')} terlalu dalam untuk semester ${o.smt}. Pilih bahan kajian yang sesuai, atau isi alasan pengecualian.`; }
      { const tinggi = (o.cpl || []).map(id => S.cpl.find(c => c.id === id)).filter(c => c && cplTerlaluTinggi(c, o.smt)); if (tinggi.length && !alasanOk(o.alasanCpl) && akadMkF(o) && !prodiLonggar()) return `CPL ${tinggi.map(c => c.kode).join(', ')} terlalu tinggi untuk semester ${o.smt}. Pilih CPL yang sesuai, atau isi alasan pengecualian.`; } if (o.P > P.praktikMaxSks && !/magang|tugas akhir/i.test(o.kel)) return `MK praktik dibatasi 1–${P.praktikMaxSks} SKS (Pedoman).`; if (o.T === 0 && o.P > 0 && !/magang|tugas akhir/i.test(o.kel) && !awalPraktik(o.nama)) return 'Nama MK praktik harus diawali "Praktik" atau "Praktikum" (keputusan 21 Nov 2026).';
      o.id = o.id || uid(ctx.prodi + '-MK'); o.prodi = ctx.prodi; o.kode = o.kode || kodeBaruMk(byProdi(S.mk, ctx.prodi).filter(m => m.id !== o.id), o);
      await save('mk', o, `Simpan MK ${o.nama} (${ctx.prodi})`); rerender();
    },
    onOpen: (dr) => {
      lvBk = { ...(x.bkIrm || {}) }; bgManual = { ...(x.bkPorsi || {}) };
      const cjm = cfgJam(S, ctx.prodi), kot = dr.querySelector('#bkcalc'), boxBk = dr.querySelector('[data-multi=bk]'), fj = (v) => fmt(v, v % 1 ? 1 : 0);
      const hitung = () => {
        const ids = Array.from(boxBk.querySelectorAll('input:checked')).map(i => i.value), smt = +dr.querySelector('[name=smt]').value, Tt = +dr.querySelector('[name=T]').value || 0, Pp = +dr.querySelector('[name=P]').value || 0, aktual = Tt + Pp;
        const rbm = cfgRambu(S, ctx.prodi), boleh = levelBoleh(smt, rbm); ids.forEach(id => { if (lvBk[id] && !boleh.includes(lvBk[id])) delete lvBk[id]; });
        const mkIni = { id: x.id || '', prodi: ctx.prodi, bkPorsi: bgManual }, bd = bebanDari(S.bk, ids, lvBk, smt, cjm, bagiBkMk(S, mkIni, aktual)), bawaan = levelBawaan(smt);
        const perlu = aktual * cjm.jamSks, kurangTxt = (tot) => { const s = Math.round((perlu - tot) * 100) / 100; return s > 0 ? `masih kurang ${fj(s)} jam: tambah bahan kajian, atau naikkan level bahan kajian (I 1, R 1,5, M 2) bila kedalamannya memang sesuai semester` : s < 0 ? `kelebihan ${fj(-s)} jam: kurangi bahan kajian, atau turunkan SKS MK` : 'pas'; };
        if (!bd.ada) { kot.innerHTML = `<div class="small muted">Urutan yang benar: bahan kajian dulu, baru SKS. Pilih bahan kajian di atas; di sini muncul jam belajar terkoreksi tiap bahan kajian dan rekomendasi SKS.${aktual ? ` SKS yang Bapak/Ibu isi (${aktual} SKS) membutuhkan ${fj(perlu)} jam terkoreksi, tetapi belum ada bahan kajian yang mendukungnya.` : ''}</div>`; return; }
        const bagLain = (id) => byProdi(S.mk, ctx.prodi).some(m => m.id !== mkIni.id && (m.bk || []).includes(id)), bg = bagiBkMk(S, mkIni, aktual), baris = ids.map(id => S.bk.find(b => b.id === id)).filter(Boolean).map(b => { const lv = ['I', 'R', 'M'].includes(lvBk[b.id]) ? lvBk[b.id] : bawaan, jam = jamOf(b);
          return `<tr><td class="small">${esc(b.kode)} ${esc(b.nama)}</td><td class="num">${jam ? fj(jam) : '<span class="st near">belum diisi</span>'}</td><td><select class="inp" data-bkirm="${esc(b.id)}" style="width:auto">${boleh.map(k => `<option value="${k}" ${k === lv ? 'selected' : ''}>${k} (faktor ${cjm.faktor[k]})</option>`).join('')}</select></td><td class="num">${jam ? fj(Math.round(jam * (bg(b.id)) * cjm.faktor[lv] * 100) / 100) + (bg(b.id) < 1 ? `<div class="small muted">${fj(Math.round(bg(b.id) * 1000) / 10)}% dari jam BK (dimuat di MK lain juga)</div>` : '') : '–'}</td><td>${bagLain(b.id) ? `<input class="inp" type="number" min="0" max="100" step="1" data-bgman="${esc(b.id)}" value="${bgManual[b.id] != null && bgManual[b.id] !== '' ? bgManual[b.id] : ''}" placeholder="otomatis" style="width:90px">` : '<span class="small muted">–</span>'}</td></tr>`; }).join('');
        const sel = bd.sks - aktual, beda = bd.lengkap && Math.abs(sel) >= cjm.selisih;
        kot.innerHTML = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Bahan kajian</th><th class="num">Jam dasar</th><th>Level di MK ini</th><th class="num">Jam terkoreksi</th><th>Kunci bagian (%)</th></tr></thead><tbody>${baris}</tbody></table></div>
          <div class="hint" style="margin-top:6px">Level bawaan mengikuti semester (${bawaan} untuk semester ${smt}). <b>Dikunci oleh rambu:</b> semester ${smt} hanya boleh level ${boleh.join(', ')}. Faktor beban ini hanya untuk menaksir jam belajar; indeks K bobot CPL tetap I 1, R 2, M 3.</div>
          ${aktual && bd.lengkap ? `<div class="hint" style="margin-top:6px"><b>Cek dasar SKS:</b> ${aktual} SKS × ${cjm.jamSks} jam = ${fj(perlu)} jam terkoreksi dibutuhkan; bahan kajian di atas menyumbang ${fj(Math.round(bd.total * 100) / 100)} jam, ${kurangTxt(bd.total)}.</div>` : ''}
          ${bd.tanpaJam.length ? `<div class="ribbon info" style="margin-top:6px">${bd.tanpaJam.length} bahan kajian belum diberi jam belajar (${esc(bd.tanpaJam.map(b => b.kode).join(', '))}), jadi rekomendasi belum lengkap. Isi di menu Bahan kajian.</div>` : ''}
          ${bd.baris.length ? `<div class="ribbon ${beda ? '' : 'ok'}" style="margin-top:6px;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span><b>Beban BK: ${fj(Math.round(bd.total * 100) / 100)} jam → Rekomendasi ${bd.sks} SKS.</b> ${aktual ? `SKS MK sekarang ${aktual}${beda ? `. SKS MK (${aktual} SKS) tidak sebanding dengan beban jam Bahan Kajian (${fj(Math.round(bd.total * 100) / 100)} jam ≈ ${bd.sks} SKS).` : ', sebanding.'}` : ''}</span>${aktual !== bd.sks ? '<button type="button" class="btn sm pri" id="bk-apply">Gunakan SKS Rekomendasi</button>' : ''}</div>` : ''}`;
        kot.querySelectorAll('[data-bkirm]').forEach(sl => sl.onchange = () => { lvBk[sl.dataset.bkirm] = sl.value; hitung(); });
        kot.querySelectorAll('[data-bgman]').forEach(inp => inp.onchange = () => { const v = inp.value.trim(); if (v === '') delete bgManual[inp.dataset.bgman]; else bgManual[inp.dataset.bgman] = Math.max(0, Math.min(100, +v || 0)); hitung(); });
        const ap = kot.querySelector('#bk-apply'); if (ap) ap.onclick = () => { const tEl = dr.querySelector('[name=T]'), pEl = dr.querySelector('[name=P]'), tujuP = (+pEl.value || 0) > 0 && !(+tEl.value > 0), el2 = tujuP ? pEl : tEl; el2.value = bd.sks; if (tujuP) pEl.value = bd.sks; else pEl.value = 0; el2.dispatchEvent(new Event('input', { bubbles: true })); hitung(); };
      };
      boxBk.addEventListener('change', hitung); ['smt', 'T', 'P'].forEach(n => { const e = dr.querySelector(`[name=${n}]`); e.addEventListener('input', hitung); e.addEventListener('change', hitung); }); hitung();
      const smtEl = dr.querySelector('[name=smt]'), al = dr.querySelector('[name=alasanCpl]'), box = dr.querySelector('[data-multi=cpl]'), hint = dr.querySelector('[data-help=cpl]');
      const base = hint ? hint.innerHTML : '';
      const filt = () => {
        const smt = +smtEl.value, ada = alasanOk(al.value); let n = 0;
        box.querySelectorAll('.cp').forEach(l => { const i = l.querySelector('input'); const c = S.cpl.find(z => z.id === i.value); const tg = !ada && !prodiLonggar() && !!cplTerlaluTinggi(c, smt), blk = tg && !i.checked; l.classList.toggle('blk', blk); i.disabled = blk; if (tg) n++; });
        if (hint) hint.innerHTML = base + (n ? `<br><b>${n} CPL terlalu tinggi untuk semester ${smt}</b> (yang belum dipilih tidak aktif; yang sudah terpilih harus dilepas). Isi alasan pengecualian di bawah (sedikitnya 10 huruf) bila memang perlu.` : '');
      };
      const boxB = dr.querySelector('[data-multi=bk]'), hintB = dr.querySelector('[data-help=bk]'), baseB = hintB ? hintB.innerHTML : '';
      const filtB = () => { const smt = +smtEl.value, ada = alasanOk(al.value); let n = 0; boxB.querySelectorAll('.cp').forEach(l => { const i = l.querySelector('input'), b = S.bk.find(z => z.id === i.value), tg = !ada && !!b && smtMinBk(b) > smt, blk = tg && !i.checked; l.classList.toggle('blk', blk); i.disabled = blk; if (tg) n++; });
        if (hintB) hintB.innerHTML = baseB + (n ? `<br><b>${n} bahan kajian terlalu dalam untuk semester ${smt}</b> (yang belum dipilih tidak aktif; yang sudah terpilih harus dilepas atau dipindahkan ke semester yang tepat). Isi alasan pengecualian di bawah bila memang perlu.` : ''); };
      smtEl.addEventListener('change', filtB); al.addEventListener('input', filtB); boxB.addEventListener('change', filtB); filtB();
      smtEl.addEventListener('change', filt); al.addEventListener('input', filt); box.addEventListener('change', filt); filt();
    },
    onDelete: x.id ? async () => { await remove('mk', x.id, `Hapus MK ${x.nama}`); rerender(); } : null });
  const jpHelp = () => { const d = document.querySelector('#fd'); if (!d) return ''; const T = +d.querySelector('[name=T]').value || 0, Pp = +d.querySelector('[name=P]').value || 0; const kel = d.querySelector('[name=kel]').value; const m = { T, P: Pp, kel }; return `SKS ${T + Pp} · JP ${fmt(jpOf(m, P), 2)} jam/minggu · praktik ${durasi(m, P)} menit per SKS`; };
  if (ed) el.querySelector('#add').onclick = () => form();
  el.querySelector('#calc').onclick = () => kalkulator();
  pasangXl(el, 'mk', templatMk, imporMk);
  if (ed) { el.querySelector('#kode').onclick = () => selaraskanKode(); el.querySelector('#pisah').onclick = () => pisahkanMk(); }
}

/** Kalkulator konversi kebutuhan belajar menjadi SKS (Panduan Teknis Bab III). */
export function kalkulator() {
  const P = param(S);
  openDrawer(`<div class="card-h"><span class="ico-badge" style="--c:#8b5cf6">${icon('sim')}</span><div><h3>Kalkulator kebutuhan SKS</h3><div class="sub">1 SKS = 45 jam kegiatan per semester (Permendiktisaintek 39/2025), 16 pertemuan termasuk UTS dan UAS</div></div><div class="sp"></div><button class="btn ghost" data-close>${icon('close')}</button></div>
  <div class="form-grid">
    <div class="field"><label>Kelompok MK</label><select class="inp" id="k-g">${Object.keys(GRUP).map(g => `<option value="${g}">${labelGrup(g)}</option>`).join('')}</select></div>
    <div class="field"><label>Jam tatap muka teori per minggu</label><input class="inp" id="k-t" type="number" value="2" step="0.5"></div>
    <div class="field"><label>Jam praktik per minggu (di lab)</label><input class="inp" id="k-p" type="number" value="2.83" step="0.01"></div>
    <div class="field"><label>Jumlah kelas paralel</label><input class="inp" id="k-k" type="number" value="3"></div>
  </div><div class="formula" id="k-out" style="margin-top:14px"></div>`, (d) => {
    const up = () => {
      const g = d.querySelector('#k-g').value, jt = +d.querySelector('#k-t').value || 0, jpk = +d.querySelector('#k-p').value || 0, k = +d.querySelector('#k-k').value || 1, dur = P.durasiPraktik[g];
      const T = jt * 60 / P.menitTeori, Pp = jpk * 60 / dur, Tb = Math.round(T), Pb = Math.round(Pp);
      d.querySelector('#k-out').innerHTML = `SKS teori &nbsp;= ${fmt(jt, 2)} jam × 60 / ${P.menitTeori} = <b>${fmt(T, 2)}</b> → dibulatkan <b>${Tb}</b><br>SKS praktik = ${fmt(jpk, 2)} jam × 60 / ${dur} menit = <b>${fmt(Pp, 2)}</b> → dibulatkan <b>${Pb}</b><br>Bobot MK &nbsp;&nbsp;= <b>${Tb}T + ${Pb}P = ${Tb + Pb} SKS</b>, JP riil ${fmt(Tb * P.menitTeori / 60 + Pb * dur / 60, 2)} jam/minggu<br>Beban dosen untuk ${k} kelas: SKS kurikulum <b>${(Tb + Pb) * k}</b>, SKS riil <b>${fmt((Tb * P.menitTeori / 60 + Pb * dur / 60) * k, 2)}</b>`;
    };
    d.querySelectorAll('input,select').forEach(i => i.oninput = up); up();
  });
}
export { kelasOf, bar, addLog };

/** Menyelaraskan kode MK prodi dengan Pedoman Kode MK: pratinjau, tabel konversi (CSV), lalu terapkan. */
function selaraskanKode() {
  const all = byProdi(S.mk, ctx.prodi), usul = usulKodeProdi(all);
  const ubah = all.filter(m => usul.get(m.id) !== m.kode).sort((a, b) => a.smt - b.smt || String(usul.get(a.id)).localeCompare(String(usul.get(b.id))));
  const baris = ubah.map(m => { const k = usul.get(m.id); return `<tr><td class="num">${m.smt}</td><td class="small" style="white-space:nowrap">${esc(m.kode)}</td><td class="small"><b>${esc(k)}</b>${KODE_USULAN.has(k) ? ' <span class="tag" style="--c:#f5a524">usulan</span>' : ''}</td><td>${esc(m.nama)}</td></tr>`; }).join('');
  openDrawer(`<div class="card-h"><span class="ico-badge" style="--c:#14b8a6">${icon('check')}</span><div><h3>Selaraskan kode sesuai Pedoman</h3><div class="sub">${prodiName()} · pola 2 huruf + 1 angka kelompok + 3 angka urut</div></div><div class="sp"></div><button class="btn ghost" data-close>${icon('close')}</button></div>
  <p class="small">Kode MK bersama (Agama, Pancasila, Matematika Dasar, dan seterusnya) memakai awalan <b>AK</b> dengan nomor baku. Kode capstone, PKL, dan Tugas Akhir berstatus <b>usulan</b> sampai rapat menetapkan; bila berubah, cukup jalankan penyelarasan ini lagi. Kode yang sudah sesuai tidak diubah.</p>
  ${ubah.length ? `<p class="small"><b>${ubah.length}</b> dari ${all.length} mata kuliah akan berganti kode.</p><div style="max-height:46vh;overflow:auto"><table class="tbl"><thead><tr><th>Smt</th><th>Kode lama</th><th>Kode baru</th><th>Mata kuliah</th></tr></thead><tbody>${baris}</tbody></table></div>
  <div class="row" style="margin-top:14px;gap:8px"><button class="btn sm" id="kd-csv">${icon('download')} Unduh tabel konversi</button><div class="sp"></div><button class="btn pri" id="kd-ok">Terapkan ${ubah.length} perubahan kode</button></div>` : '<div class="ribbon ok">Semua kode MK prodi ini sudah sesuai Pedoman.</div>'}`, (d) => {
    if (!ubah.length) return;
    d.querySelector('#kd-csv').onclick = () => { const csv = '\ufeff' + [['Semester', 'Kode lama', 'Kode baru', 'Mata kuliah']].concat(ubah.map(m => [m.smt, m.kode, usul.get(m.id), m.nama])).map(r => r.map(x => `"${String(x).replace(/"/g, '""')}"`).join(';')).join('\n'); unduh(new Blob([csv], { type: 'text/csv' }), `konversi-kode-mk-${ctx.prodi}.csv`); };
    d.querySelector('#kd-ok').onclick = async () => { await saveMany('mk', ubah.map(m => ({ ...m, kode: usul.get(m.id) })), `Selaraskan kode ${ubah.length} MK ${ctx.prodi} sesuai Pedoman Kode MK`); closeDrawer(); rerender(); };
  }, true);
}

/** Memisahkan MK gabungan (teori + praktik dalam satu nama) menjadi dua MK: teori tetap, praktik menjadi "Praktik ...". MK bersama (kunci) tidak diubah. */
function pisahkanMk() {
  const all = byProdi(S.mk, ctx.prodi);
  const gabung = all.filter(m => +m.T > 0 && +m.P > 0 && !/magang|tugas akhir/i.test(m.kel || '') && !m.kunci).sort((a, b) => a.smt - b.smt);
  const terkunci = all.filter(m => +m.T > 0 && +m.P > 0 && !/magang|tugas akhir/i.test(m.kel || '') && m.kunci);
  const rencana = gabung.map(m => ({ m, nama: awalPraktik(m.nama) ? m.nama + ' (praktik)' : 'Praktik ' + m.nama }));
  const baris = rencana.map(({ m, nama }) => `<tr><td class="num">${m.smt}</td><td>${esc(m.nama)}</td><td class="num">${m.T} T + ${m.P} P</td><td>${m.T} T</td><td>${esc(nama)} <small class="muted">(${m.P} P)</small></td></tr>`).join('');
  openDrawer(`<div class="card-h"><span class="ico-badge" style="--c:#8b5cf6">${icon('grid4')}</span><div><h3>Pisahkan MK teori dan praktik</h3><div class="sub">${prodiName()} · satu nama MK hanya berisi teori atau praktik</div></div><div class="sp"></div><button class="btn ghost" data-close>${icon('close')}</button></div>
  ${rencana.length ? `<p class="small">MK di bawah ini akan dipecah. MK teori mempertahankan kode, CPMK, dan RPS yang sudah ada. MK praktik baru mewarisi bahan kajian dan CPL, mendapat kode baru sesuai Pedoman, dan <b>CPMK serta RPS praktiknya perlu diisi prodi</b>.</p>
  <div style="max-height:44vh;overflow:auto"><table class="tbl"><thead><tr><th>Smt</th><th>MK sekarang</th><th>Bobot</th><th>MK teori</th><th>MK praktik baru</th></tr></thead><tbody>${baris}</tbody></table></div>
  <div class="row" style="margin-top:14px"><div class="sp"></div><button class="btn pri" id="ps-ok">Pisahkan ${rencana.length} MK</button></div>` : '<div class="ribbon ok">Tidak ada MK gabungan di prodi ini.</div>'}
  ${terkunci.length ? `<p class="small muted" style="margin-top:10px">MK bersama berikut dikunci dan dipisah oleh Wadir I atau admin: ${terkunci.map(m => esc(m.nama)).join(', ')}.</p>` : ''}`, (d) => {
    if (!rencana.length) return;
    d.querySelector('#ps-ok').onclick = async () => {
      const baru = [], ubah = [], pool = all.slice();
      rencana.forEach(({ m, nama }) => {
        const n = { ...m, id: uid(ctx.prodi + '-MK'), nama, T: 0, P: +m.P, kode: '', prasyarat: [], inti: false, lokasi: 'Laboratorium', usul: true };
        n.kode = kodeBaruMk(pool, n); pool.push(n); baru.push(n); ubah.push({ ...m, P: 0, lokasi: m.lokasi === 'Laboratorium' ? 'Kampus' : m.lokasi });
      });
      await saveMany('mk', ubah.concat(baru), `Pisahkan ${rencana.length} MK teori dan praktik ${ctx.prodi}`); closeDrawer(); rerender();
    };
  }, true);
}
