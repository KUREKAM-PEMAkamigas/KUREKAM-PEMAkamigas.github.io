/* KUREKAM · Pembantu bersama impor Excel: pilihan mode (perbarui dan tambah, atau ganti semua), konfirmasi ketik GANTI, dan penghapusan aman.
   Mode ganti semua hanya menghapus data prodi yang kodenya tidak ada di Excel dan tidak dipakai data hilir yang berisi pekerjaan
   (misalnya CPL yang sudah dipakai CPMK, MK yang sudah punya CPMK, penugasan dosen, atau RPS yang diajukan). Data seperti itu dipertahankan dan dilaporkan. */
import { S, remove, saveMany, esc, bolehHapus } from './app.js';
import { titikOtomatis } from './pulih.js';
import { tanpaGerbang } from './gerbang.js';

export const awalCadangan = () => 'Cadangan_' + new Date().toISOString().slice(0, 10);
const NAMA = { nama: 'nama', teks: 'rumusan', sn: 'unsur SN Dikti', pl: 'profil', iabee: 'butir IABEE', ranah: 'ranah', sumber: 'sumber', bok: 'BoK induk', kedalaman: 'kedalaman', cpl: 'CPL', smt: 'semester', kel: 'kelompok', T: 'SKS teori', P: 'SKS praktik', lokasi: 'lokasi', inti: 'MK inti', bk: 'bahan kajian', prasyarat: 'prasyarat', kompetensi: 'kompetensi', alasanCpl: 'alasan pengecualian' };
/** Ringkasan apa yang berubah antara data lama dan data dari Excel. */
export function bedaRingkas(lama, baru) {
  if (!lama) return '';
  const urut = (v) => JSON.stringify(Array.isArray(v) ? v.slice().sort() : (v == null ? '' : v));
  const beda = Object.keys(NAMA).filter(k => k in baru && urut(lama[k]) !== urut(baru[k]));
  return beda.map(k => k === 'nama' ? `nama "${lama.nama}" menjadi "${baru.nama}"` : NAMA[k]).join(', ');
}
const LENCANA = { baru: ['Baru', '#16a34a'], ubah: ['Diperbarui', '#2563eb'], tetap: ['Tidak berubah', '#64748b'], lewat: ['Dilewati', '#ca8a04'], hapus: ['Akan dihapus', '#dc2626'], tahan: ['Dipertahankan', '#ea580c'] };

/** Kosong: null, '', spasi, atau daftar kosong (angka 0 dianggap terisi). */
export const kosong = (v) => v == null || (Array.isArray(v) ? !v.length : typeof v === 'object' ? !Object.keys(v).length : String(v).trim() === '');
/** Mode "Isi yang kosong saja": hanya kolom yang kosong di data lama diisi dari data baru. Hasil: dokumen gabungan, atau null bila tidak ada yang terisi. */
export function isiKosong(lama, baru) {
  if (!lama) return baru; let ubah = false; const o = { ...lama };
  Object.keys(baru).forEach(k => { if (k === 'id' || k.startsWith('_')) return; if (kosong(lama[k]) && !kosong(baru[k])) { o[k] = baru[k]; ubah = true; } });
  return ubah ? o : null;
}

/** Terapkan mode lengkapi pada daftar dokumen yang akan diperbarui (di tempat). lamaOf(d) = dokumen lama. */
export const saringLengkapi = (ubah, lamaOf) => { const u = ubah.map(d => isiKosong(lamaOf(d), d)).filter(Boolean); ubah.splice(0, ubah.length, ...u); return ubah; };

/** Pratinjau impor: satu tabel dengan lencana status per baris dan tiga cara simpan.
    - lengkapi ("Isi yang kosong saja"): data baru ditambah; isian yang sudah ada tidak diubah, hanya yang kosong diisi.
    - tambah ("Perbarui", bawaan): isian di berkas menggantikan isian di aplikasi; yang tidak ada di berkas dibiarkan.
    - ganti / timpa ("Timpa semua"): hasil sama persis dengan berkas; titik pulih dibuat otomatis lebih dulu.
    pilihan: daftar {v, judul, ket, kata, bahaya} pengganti bawaan. rencana(mode): {baru, ubah, tetap, hapus} agar tabel sesuai mode.
    Mengembalikan kode mode terpilih, atau null (batal). */
export function pratinjauImpor({ jenis, baru = [], ubah = [], tetap = 0, lewat = [], catatan = [], boleh = [], tahan = [], pilihan = null, rencana = null, awal = 'tambah' }) {
  return new Promise(res => {
    const ada = boleh.length || tahan.length;
    const P = pilihan || [
      { v: 'lengkapi', judul: 'Isi yang kosong saja', ket: 'baris baru ditambahkan; isian yang sudah ada di aplikasi tidak diubah, hanya kolom yang masih kosong yang diisi dari Excel.' },
      { v: 'tambah', judul: 'Perbarui', ket: 'isian di Excel menggantikan isian di aplikasi; data yang tidak ada di Excel dibiarkan.' },
      ...(ada && bolehHapus() ? [{ v: 'ganti', judul: 'Timpa semua', ket: `hasilnya sama persis dengan Excel: ${boleh.length} data yang tidak ada di Excel dihapus${tahan.length ? `, ${tahan.length} dipertahankan (RPS sudah diajukan atau disahkan)` : ''}. Data turunannya ikut dihapus.`, kata: 'GANTI', bahaya: true }] : [])];
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal card wide" role="dialog" aria-modal="true"><h3 style="margin:0 0 8px">Pratinjau impor ${esc(jenis)}</h3><div class="modal-isi">
      <p class="small" id="pv-ring"></p>
      <div class="small" style="margin:6px 0"><b>Cara simpan</b> (data dicocokkan menurut kode, jadi tidak ada data ganda):
        ${P.map(o => `<label style="display:block;margin:4px 0"><input type="radio" name="md" value="${o.v}" ${o.v === awal ? 'checked' : ''}> <b>${esc(o.judul)}</b>: ${esc(o.ket)}${o.bahaya ? ' Titik pulih dibuat otomatis lebih dulu.' : ''}</label>`).join('')}</div>
      <div class="tbl-wrap" style="max-height:46vh;overflow:auto"><table class="tbl"><thead><tr><th style="width:130px">Status</th><th>Data</th><th>Keterangan</th></tr></thead><tbody id="pv-isi"></tbody></table></div>
      ${catatan.length ? `<p class="small muted" style="margin-top:6px">Catatan: ${esc(catatan.slice(0, 3).join('; '))}${catatan.length > 3 ? `, dan ${catatan.length - 3} lainnya` : ''}.</p>` : ''}
      <div id="pv-kt" hidden style="margin-top:8px"><p class="small">Ketik <b id="kt-kata"></b> untuk menyetujui.</p><input id="kt-ganti" class="inp" autocomplete="off" style="width:100%"></div></div>
      <div class="drawer-act"><div class="sp"></div><button class="btn ghost" data-n>Batal</button><button class="btn pri" data-y>Simpan</button></div></div>`;
    const done = (v) => { bg.remove(); res(v); }, y = bg.querySelector('[data-y]'), kt = bg.querySelector('#pv-kt'), inp = bg.querySelector('#kt-ganti');
    const mode = () => { const r = bg.querySelector('input[name=md]:checked'); return r ? r.value : awal; }, opsi = () => P.find(o => o.v === mode()) || {};
    const lb = (k) => `<span class="tag" style="--c:${LENCANA[k][1]}">${LENCANA[k][0]}</span>`, MAKS = 150;
    const baris = () => {
      const o = opsi(), g = mode() === 'ganti', rc = (rencana && rencana(mode())) || {}, B = rc.baru || baru, U = rc.ubah || ubah, T = rc.tetap != null ? rc.tetap : tetap, H = rc.hapus || (g ? boleh : []), r = [];
      B.forEach(t => r.push([lb('baru'), t, '']));
      U.forEach(u => r.push([lb('ubah'), u.label, u.detail || '']));
      H.forEach(t => r.push([lb('hapus'), t.label || t, t.detail || 'tidak ada di Excel'])); if (g) tahan.forEach(u => r.push([lb('tahan'), u.label, u.alasan]));
      lewat.forEach(t => { const m = /^(.*?): (.*)$/.exec(t); r.push([lb('lewat'), m ? m[1] : t, m ? m[2] : '']); });
      bg.querySelector('#pv-ring').textContent = `${B.length} baru, ${U.length} diperbarui, ${T} tidak berubah${H.length ? `, ${H.length} dihapus` : ''}${lewat.length ? `, ${lewat.length} dilewati` : ''}.${mode() === 'lengkapi' && !rencana ? ' Pada baris yang diperbarui hanya kolom yang masih kosong di aplikasi yang diisi.' : ''}`;
      bg.querySelector('#pv-isi').innerHTML = (r.length ? r.slice(0, MAKS).map(x => `<tr><td>${x[0]}</td><td>${esc(x[1])}</td><td class="small">${esc(x[2])}</td></tr>`).join('') : '<tr><td colspan="3" class="muted">Tidak ada perubahan.</td></tr>') + (r.length > MAKS ? `<tr><td colspan="3" class="muted">… dan ${r.length - MAKS} baris lainnya</td></tr>` : '');
      const perluKata = o.bahaya && o.kata && (H.length || mode() !== 'ganti');
      kt.hidden = !perluKata; bg.querySelector('#kt-kata').textContent = o.kata || ''; inp.placeholder = o.kata || '';
      y.className = o.bahaya ? 'btn danger' : 'btn pri'; y.textContent = o.bahaya ? (H.length ? `${o.judul} (hapus ${H.length})` : o.judul) : 'Simpan';
      y.disabled = perluKata && inp.value.trim().toUpperCase() !== o.kata;
    };
    bg.querySelectorAll('input[name=md]').forEach(i => { i.onchange = baris; }); inp.oninput = baris; baris();
    y.onclick = async () => { const m = mode(); if (opsi().bahaya) { y.disabled = true; y.textContent = 'Menyimpan titik pulih…'; await titikOtomatis(`Sebelum impor ${opsi().judul} ${jenis}`); } done(m); };
    bg.querySelector('[data-n]').onclick = () => done(null);
    document.body.appendChild(bg); y.focus();
  });
}

const pakaiCpmk = (id) => S.cpmk.some(c => (c.cpl || []).includes(id));

/** Rencana penghapusan untuk tiap jenis. Hasil: {boleh: [label], tahan: [{label, alasan}], jalan: async () => {}} */
export function rencanaHapus(jenis, kandidat) {
  /* Ganti semua = benar-benar mengganti isi dengan Excel: data hilir yang bergantung ikut dilepas atau dihapus (CPMK, Sub-CPMK, penugasan, RPS draf).
     Satu-satunya yang dipertahankan: MK yang RPS-nya sudah diajukan atau disahkan. Titik pulih dibuat sebelum penghapusan. */
  const boleh = [], tahan = [], ids = [];
  const cpmkDari = (id) => S.cpmk.filter(c => (c.cpl || []).includes(id));
  kandidat.forEach(x => {
    let label = `${x.kode || ''} ${x.nama || String(x.teks || '').slice(0, 50)}`.trim(), alasan = '';
    if (jenis === 'cpl') { const n = cpmkDari(x.id).length; if (n) label += ` (beserta ${n} CPMK turunannya)`; }
    else if (jenis === 'bok') { const n = S.bk.filter(b => b.bok === x.id).length; if (n) label += ` (beserta ${n} bahan kajian)`; }
    else if (jenis === 'mk') {
      if (S.rps.some(r => r.mk === x.id && ['diajukan', 'disahkan'].includes(r.status))) alasan = 'RPS sudah diajukan atau disahkan, hapus manual bila perlu';
      else { const n = S.cpmk.filter(c => c.mk === x.id).length, t = S.tugas.filter(t => t.mk === x.id).length; if (n || t) label += ` (beserta ${n} CPMK, ${t} penugasan)`; }
    }
    if (alasan) tahan.push({ label, alasan }); else { boleh.push(label); ids.push(x.id); }
  });
  const hapusCpmk = async (daftar, pid) => { for (const c of daftar) { for (const sb of S.sub.filter(q => q.cpmk === c.id)) await remove('sub', sb.id); await remove('cpmk', c.id, `Impor Excel (ganti semua): hapus CPMK ${c.kode || c.id} (${pid})`); } };
  /* Pelepasan keterkaitan hilir tidak boleh terhenti di tengah oleh gerbang tahap: dijalankan tanpa gerbang. */
  const jalan = (pid) => tanpaGerbang(async () => {
    for (const id of ids) {
      if (jenis === 'cpl') {
        await hapusCpmk(cpmkDari(id), pid);
        const mk = S.mk.filter(m => (m.cpl || []).includes(id)).map(m => ({ ...m, cpl: m.cpl.filter(i => i !== id) })); if (mk.length) await saveMany('mk', mk);
        const bk = S.bk.filter(m => (m.cpl || []).includes(id)).map(m => ({ ...m, cpl: m.cpl.filter(i => i !== id) })); if (bk.length) await saveMany('bk', bk);
        for (const p of S.pi.filter(p => p.cpl === id)) await remove('pi', p.id);
      } else if (jenis === 'bok') {
        for (const b of S.bk.filter(b => b.bok === id)) {
          const mk = S.mk.filter(m => (m.bk || []).includes(b.id)).map(m => ({ ...m, bk: m.bk.filter(i => i !== b.id) })); if (mk.length) await saveMany('mk', mk);
          await remove('bk', b.id, `Impor Excel (ganti semua): hapus bahan kajian ${b.kode} (${pid})`);
        }
      } else if (jenis === 'bk') {
        const mk = S.mk.filter(m => (m.bk || []).includes(id)).map(m => ({ ...m, bk: m.bk.filter(i => i !== id) })); if (mk.length) await saveMany('mk', mk);
      } else if (jenis === 'mk') {
        const pr = S.mk.filter(m => (m.prasyarat || []).includes(id)).map(m => ({ ...m, prasyarat: m.prasyarat.filter(i => i !== id) })); if (pr.length) await saveMany('mk', pr);
        await hapusCpmk(S.cpmk.filter(c => c.mk === id), pid);
        for (const t of S.tugas.filter(t => t.mk === id)) await remove('tugas', t.id);
        for (const r of S.rps.filter(r => r.mk === id)) await remove('rps', r.id);
      }
      await remove(jenis, id, `Impor Excel (ganti semua): hapus ${jenis} ${id} (${pid})`);
    }
  });
  return { boleh, tahan, jalan };
}
