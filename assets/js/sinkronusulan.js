/* KUREKAM · Sinkron isian dosen dengan kurikulum prodi (Kurikulum 2023, longgar).
   Dosen boleh mengisi RPS lebih dulu (CPMK dan Sub-CPMK menjadi usulan, dosenIsi). Saat prodi kemudian mengunggah
   kurikulum yang benar (Tabel OBE, Templat 2023, atau Excel CPMK/Sub-CPMK), isian dosen TIDAK hilang:
   - RPS dosen dan penugasan dipindah ke MK prodi yang kodenya (atau namanya) sama;
   - Sub-CPMK pada pertemuan dan bahan kajian dipetakan ke Sub-CPMK prodi (rumusan sama, lalu kode sama);
   - usulan yang sudah terwakili Sub-CPMK prodi dihapus; yang belum tetap menjadi usulan untuk ditinjau prodi. */
import { norm } from './bokexcel.js';
import { S, saveMany, remove } from './app.js';
import { DB } from './db.js';

const digit = (k) => String(k || '').replace(/\D/g, '');
/** Peta id Sub-CPMK lama -> id Sub-CPMK prodi: rumusan sama, lalu kode sama, lalu nomor kode sama. */
export function petakanSub(lama, prodi) {
  const peta = new Map(), pakai = new Set();
  const cari = (f) => lama.forEach(s => { if (peta.has(s.id)) return; const t = prodi.find(p => !pakai.has(p.id) && f(s, p)); if (t) { peta.set(s.id, t.id); pakai.add(t.id); } });
  cari((s, p) => norm(s.teks) && norm(s.teks) === norm(p.teks));
  cari((s, p) => norm(s.kode) && norm(s.kode) === norm(p.kode));
  cari((s, p) => digit(s.kode).length >= 3 && digit(s.kode) === digit(p.kode));
  return peta;
}
/** RPS berisi kerja dosen (bukan sekadar kerangka dari Tabel OBE). */
export const rpsBerisi = (r) => !!r && !r.kerangka && (String(r.deskripsi || '').trim() && !/^diisi dosen/i.test(r.deskripsi) || (r.pertemuan || []).some(p => !p.ujian && String(p.materi || '').trim()));
/** Ganti id Sub-CPMK pada pertemuan dan bahan kajian. Mengembalikan jumlah rujukan yang diganti. */
function gantiSubRps(r, peta, buang) {
  let n = 0; const g = (arr) => { const out = []; (arr || []).forEach(id => { const b = peta.has(id) ? peta.get(id) : id; if (b !== id) n++; if (buang && buang.has(b)) { n++; return; } if (!out.includes(b)) out.push(b); }); return out; };
  (r.pertemuan || []).forEach(p => { p.sub = g(p.sub); });
  (r.bahanList || []).forEach(b => { b.sub = g(b.sub); });
  return n;
}

/**
 * Dipakai impor Tabel OBE / Templat 2023 (ganti data prodi). d = data baru yang akan disimpan (sudah tanpa data lama prodi),
 * lama = { mk, cpmk, sub, rps, tugas } prodi sebelum diganti. Mengubah d di tempat. Hasil ringkasan angka.
 */
export function pertahankanIsianDosen(d, lama, pid) {
  const hasil = { rps: 0, tugas: 0, usulanMk: 0, subCocok: 0, subUsulan: 0, perluCek: [] };
  const mkBaru = d.mk.filter(m => m.prodi === pid), cariMk = (m) => mkBaru.find(x => norm(x.kode) === norm(m.kode)) || mkBaru.find(x => norm(x.nama) === norm(m.nama) && norm(m.nama).length > 3);
  const peta = new Map();
  lama.mk.forEach(m => { const b = cariMk(m); if (b) peta.set(m.id, b.id); });
  /* MK usulan dosen yang tidak ada di berkas prodi tetap dipertahankan sebagai usulan */
  lama.mk.filter(m => m.usulanDosen && !peta.has(m.id)).forEach(m => { d.mk.push(m); peta.set(m.id, m.id); hasil.usulanMk++; });
  lama.rps.filter(rpsBerisi).forEach(r0 => {
    const mid = peta.get(r0.mk); if (!mid) return;
    const r = JSON.parse(JSON.stringify(r0)); r.id = mid; r.mk = mid; r.prodi = pid; delete r.kerangka; delete r.cadangan;
    const subLama = lama.sub.filter(s => s.mk === r0.mk), subProdi = d.sub.filter(s => s.mk === mid && !s.dosenIsi);
    const ps = petakanSub(subLama, subProdi); hasil.subCocok += ps.size;
    /* Sub-CPMK lama yang tidak terwakili: usulan dosen dipindah ke MK baru; Sub-CPMK prodi lama yang sudah tidak ada dibuang dari RPS */
    const buang = new Set(), cpmkPindah = new Map();
    subLama.filter(s => !ps.has(s.id)).forEach(s => {
      if (!s.dosenIsi && subProdi.length) { buang.add(s.id); return; }
      if (subProdi.length) hasil.subUsulan++;
      const c0 = lama.cpmk.find(c => c.id === s.cpmk); let cid = '';
      if (c0) { if (!cpmkPindah.has(c0.id)) { const c = { ...c0, mk: mid, prodi: pid, dosenIsi: true }; cpmkPindah.set(c0.id, c); if (!d.cpmk.some(x => x.id === c.id)) d.cpmk.push(c); } cid = c0.id; }
      if (!d.sub.some(x => x.id === s.id)) d.sub.push({ ...s, mk: mid, prodi: pid, cpmk: cid, dosenIsi: true });
    });
    gantiSubRps(r, ps, buang);
    const ujiSub = d.sub.filter(s => s.mk === mid).map(s => s.id);
    (r.pertemuan || []).filter(p => p.ujian).forEach(p => { p.sub = ujiSub.slice(); });
    if (subProdi.length && (buang.size || subLama.length !== ps.size)) { if (r.status && r.status !== 'draf') r.status = 'draf'; hasil.perluCek.push((d.mk.find(x => x.id === mid) || {}).kode || mid); }
    d.rps = d.rps.filter(x => x.mk !== mid).concat(r); hasil.rps++;
  });
  lama.tugas.forEach(t => { const mid = peta.get(t.mk); if (!mid || d.tugas.some(x => x.mk === mid && x.dosen === t.dosen)) return; d.tugas.push({ ...t, mk: mid, prodi: pid }); hasil.tugas++; });
  return hasil;
}

/**
 * Setelah prodi menyimpan CPMK/Sub-CPMK (impor Excel atau tombol Sinkronkan): rujukan RPS ke Sub-CPMK usulan dosen dipindah ke
 * Sub-CPMK prodi yang sama; usulan yang sudah terwakili dihapus. Hasil: { rps:[], hapusSub:[], hapusCpmk:[], n }.
 */
export function rencanaSinkronUsulan(S, pid) {
  const out = { rps: [], hapusSub: [], hapusCpmk: [], n: 0, mk: [] };
  S.mk.filter(m => m.prodi === pid).forEach(m => {
    const usul = S.sub.filter(s => s.mk === m.id && s.dosenIsi), prodi = S.sub.filter(s => s.mk === m.id && !s.dosenIsi);
    if (!usul.length || !prodi.length) return;
    const ps = petakanSub(usul, prodi); if (!ps.size) return;
    const r0 = S.rps.find(r => r.mk === m.id);
    if (r0) { const r = JSON.parse(JSON.stringify(r0)); const n = gantiSubRps(r, ps); (r.pertemuan || []).filter(p => p.ujian).forEach(p => { p.sub = p.sub.filter(id => !ps.has(id)); prodi.forEach(s => { if (!p.sub.includes(s.id)) p.sub.push(s.id); }); }); if (n) { out.rps.push(r); out.n += n; } }
    ps.forEach((_, id) => out.hapusSub.push(id));
    S.cpmk.filter(c => c.mk === m.id && c.dosenIsi).forEach(c => { if (!S.sub.some(s => s.cpmk === c.id && !ps.has(s.id))) out.hapusCpmk.push(c.id); });
    out.mk.push(m.kode);
  });
  return out;
}

/** Jalankan rencanaSinkronUsulan dan simpan. Hanya Kurikulum 2023. Mengembalikan teks ringkas ('' bila tidak ada yang disinkronkan). */
export async function sinkronUsulanProdi(pid) {
  if (DB.kurikulum !== '2023') return '';
  const h = rencanaSinkronUsulan(S, pid); if (!h.hapusSub.length) return '';
  if (h.rps.length) await saveMany('rps', h.rps, `Sinkron RPS dosen ke Sub-CPMK prodi (${pid})`);
  for (const id of h.hapusSub) await remove('sub', id);
  for (const id of h.hapusCpmk) await remove('cpmk', id);
  return `${h.hapusSub.length} Sub-CPMK usulan dosen pada ${h.mk.length} MK (${h.mk.slice(0, 5).join(', ')}${h.mk.length > 5 ? ', …' : ''}) diganti Sub-CPMK prodi yang sama${h.rps.length ? `; RPS ${h.rps.length} MK ikut diperbarui` : ''}.`;
}
