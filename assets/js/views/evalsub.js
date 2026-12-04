/* KUREKAM · Evaluasi Sub-CPMK per pertemuan: bahan evaluasi prodi dan dosen, bukan nilai resmi mahasiswa.
   Capaian CPL tetap diukur dari CPMK (menu Nilai per Mata Kuliah). Di sini terlihat kuat atau lemahnya mahasiswa di pertemuan mana. */
import { S, ctx, can, esc, icon, toast } from '../app.js';
import { DB } from '../db.js';
import { param } from '../rules.js';
import { kerangkaKosong, head, stTag } from './ui.js';
import { hitungSub, komponenSub } from '../evalsub.js';
import { statusCapaian } from '../nilaicpl.js';

const st = { mk: '', smt: '' };
const label = { ok: 'Kuat', near: 'Perlu perhatian', bad: 'Lemah', na: 'Belum ada data' };

export default function evalSubView(el) {
  const P = param(S), ambang = P.piMinNilai, target = P.piMinPersen;
  const bisa = S.mk.filter(m => can('rps', { mk: m.id, prodi: m.prodi }) && S.sub.some(s => s.mk === m.id));
  if (st.mk && !bisa.some(m => m.id === st.mk)) st.mk = '';
  el.innerHTML = `<div class="ribbon info">${icon('info')} <span>Halaman ini <b>bahan evaluasi prodi dan dosen</b>, bukan nilai resmi mahasiswa dan tidak masuk SKPI. Capaian CPL tetap diukur dari CPMK. Skor Sub-CPMK dihitung dari kolom nilai yang namanya cocok dengan komponen penilaian di RPS (mis. UTS, Tugas 1), karena tiap komponen terikat pada pertemuan dan Sub-CPMK-nya.</span></div>
  <div class="card" style="margin-top:14px">${head('Evaluasi Sub-CPMK per pertemuan', bisa.length ? 'Pilih mata kuliah yang nilainya sudah disimpan di menu Nilai per Mata Kuliah' : 'Belum ada mata kuliah yang bisa dievaluasi', 'pulse', '#0ea5e9')}
    ${bisa.length ? `<label class="small">Mata kuliah<select class="inp" id="es-mk" style="width:100%;box-sizing:border-box"><option value="">— pilih —</option>${bisa.map(m => `<option value="${esc(m.id)}" ${m.id === st.mk ? 'selected' : ''}>${esc(m.kode)} ${esc(m.nama)}${ctx.prodi ? '' : ' · ' + esc(m.prodi)}</option>`).join('')}</select></label>` : ''}
    <div id="es-isi" style="margin-top:12px"></div></div>`;
  const isi = el.querySelector('#es-isi');
  const sel = el.querySelector('#es-mk'); if (sel) sel.onchange = () => { st.mk = sel.value; st.smt = ''; tampil(); };
  async function tampil() {
    if (!st.mk) { isi.innerHTML = S.mk.length ? '<div class="empty small">Pilih mata kuliah.</div>' : kerangkaKosong('Evaluasi per Sub-CPMK', ['Pertemuan', 'Sub-CPMK', 'CPMK', 'Rata-rata', 'Mencapai ambang', 'Penilaian'], 'Belum ada mata kuliah pada kurikulum ini. Prodi menyiapkan MK (Excel Kurikulum 2023 atau menu Penyusunan) dan menugaskan dosen; di Kurikulum 2023 dosen juga dapat langsung <b>Unggah RPS (Word)</b> di menu RPS &amp; SAP.'); return; }
    isi.innerHTML = '<div class="empty small"><span class="spin"></span> Membaca nilai tersimpan…</div>';
    let docs = []; try { docs = (await DB.dok.daftar('nilai')).filter(d => d.mk === st.mk); } catch (e) { isi.innerHTML = `<div class="ribbon bad">${icon('alert')} Nilai tidak terbaca: ${esc(e.message || e)}</div>`; return; }
    if (!docs.length) { isi.innerHTML = '<div class="empty small">Belum ada nilai tersimpan untuk mata kuliah ini. Simpan dulu lewat menu Nilai per Mata Kuliah.</div>'; return; }
    const semua = [...new Set(docs.map(d => d.smt))].sort().reverse(); if (!st.smt || !semua.includes(st.smt)) st.smt = semua[0];
    const dok = docs.filter(d => d.smt === st.smt), h = hitungSub(S, st.mk, dok, ambang), per = new Map(h.sub.map(x => [x.id, x]));
    const rps = S.rps.find(r => r.mk === st.mk) || { pertemuan: [] }, cp = (id) => (S.cpmk.find(c => c.id === id) || {}).kode || '';
    const baris = [];
    (rps.pertemuan || []).forEach(p => (p.sub || []).forEach(sid => { const s = S.sub.find(x => x.id === sid); if (!s) return; const x = per.get(sid); baris.push({ m: p.m, materi: p.materi || p.ujian || '', s, x }); }));
    const adaKomp = komponenSub(S, st.mk).length;
    const lemah = h.sub.filter(x => statusCapaian(x.persen, target) === 'bad');
    isi.innerHTML = `<label class="small">Semester<select class="inp" id="es-smt" style="width:100%;box-sizing:border-box">${semua.map(s => `<option ${s === st.smt ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
      <p class="small" style="margin:8px 0">${h.mhs} data mahasiswa dari ${dok.length} kelas. Ambang nilai ${ambang}, target ${target}% mahasiswa mencapai ambang.</p>
      ${!adaKomp ? `<div class="ribbon bad">${icon('alert')} RPS mata kuliah ini belum punya pertemuan berbobot, sehingga skor Sub-CPMK belum bisa dihitung. Lengkapi bobot penilaian di RPS.</div>` : ''}
      ${h.kolomTakTerkait.length ? `<div class="ribbon info" style="margin-top:6px">${icon('info')} Kolom nilai berikut tidak cocok dengan komponen penilaian RPS dan tidak dihitung: <b>${h.kolomTakTerkait.map(esc).join(', ')}</b>. Samakan nama kolom dengan komponen di RPS.</div>` : ''}
      ${h.sub.length ? `<div class="tbl-wrap" style="margin-top:8px"><table class="tbl"><thead><tr><th>Pertemuan</th><th>Sub-CPMK</th><th>CPMK</th><th>Rata-rata</th><th>Mencapai ambang</th><th>Penilaian</th></tr></thead><tbody>
      ${baris.map(r => `<tr><td>P${r.m}<div class="small muted">${esc(String(r.materi).slice(0, 60))}</div></td><td><b>${esc(r.s.kode)}</b><div class="small">${esc(String(r.s.teks || '').slice(0, 80))}</div></td><td>${esc(cp(r.s.cpmk))}</td>
        <td class="num">${r.x ? r.x.rata.toFixed(1) : '–'}</td><td class="num">${r.x ? r.x.persen.toFixed(0) + '% (' + r.x.lulus + '/' + r.x.n + ')' : '–'}</td><td>${stTag(statusCapaian(r.x ? r.x.persen : null, target) === 'na' ? 'na' : statusCapaian(r.x.persen, target), label[statusCapaian(r.x ? r.x.persen : null, target)])}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="small" style="margin-top:8px">${lemah.length ? `<b>${lemah.length} Sub-CPMK lemah</b>: ${lemah.map(x => esc((S.sub.find(s => s.id === x.id) || {}).kode || x.id)).join(', ')}. Jadikan bahan perbaikan RPS dan tindak lanjut semester berikutnya.` : 'Tidak ada Sub-CPMK yang lemah pada semester ini.'}</p>` : (adaKomp ? '<div class="empty small">Belum ada kolom nilai yang cocok dengan komponen penilaian RPS.</div>' : '')}`;
    const s2 = isi.querySelector('#es-smt'); if (s2) s2.onchange = () => { st.smt = s2.value; tampil(); };
  }
  tampil();
}
