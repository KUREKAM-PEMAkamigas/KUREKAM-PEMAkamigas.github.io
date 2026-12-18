/* KUREKAM · Tombol Kosongkan: memulai dari awal tanpa data ganda.
   - RPS satu MK: isi RPS dikembalikan ke kerangka kosong; usulan CPMK/Sub-CPMK dosen MK itu ikut dihapus.
   - Data prodi per tahap (CPL, BoK, bahan kajian, MK, CPMK, Sub-CPMK, RPS): hanya sebelum kurikulum prodi ditetapkan (Kurikulum 2027),
     RPS yang sudah diajukan atau disahkan dipertahankan. Selalu ada konfirmasi dan titik pulih otomatis lebih dulu. */
import { S, ctx, can, save, saveMany, remove, addLog, bolehHapus, PESAN_HAPUS } from './app.js';
import { DB } from './db.js';
import { byProdi, rpsOf, ditetapkanProdi } from './rules.js';
import { rencanaHapus } from './impor.js';
import { titikOtomatis } from './pulih.js';
import { tanpaGerbang } from './gerbang.js';
import { blankRps } from './views/ajar.js';
import { tanyaSandi as tanya } from './views/ui.js';

const kunciRps = (r) => r && ['diajukan', 'disahkan'].includes(r.status);
/** Rujukan Sub-CPMK yang sudah tidak ada dibersihkan dari pertemuan dan bahan kajian RPS prodi. */
async function rapikanRujukanSub(pid) {
  const ada = new Set(S.sub.map(s => s.id)), ubah = [];
  byProdi(S.rps, pid).forEach(r0 => {
    let b = false; const r = JSON.parse(JSON.stringify(r0));
    (r.pertemuan || []).forEach(p => { const n = (p.sub || []).filter(id => ada.has(id)); if (n.length !== (p.sub || []).length) { p.sub = n; b = true; } });
    (r.bahanList || []).forEach(x => { const n = (x.sub || []).filter(id => ada.has(id)); if (n.length !== (x.sub || []).length) { x.sub = n; b = true; } });
    if (b) ubah.push(r);
  });
  if (ubah.length) await saveMany('rps', ubah, `Rapikan rujukan Sub-CPMK pada ${ubah.length} RPS (${pid})`);
}

/** Kosongkan RPS satu MK. Mengembalikan pesan hasil, atau '' bila batal. */
export async function kosongkanRps(m) {
  if (!bolehHapus()) return PESAN_HAPUS;
  const r = rpsOf(S, m.id); if (!r) return 'RPS ini memang belum berisi.';
  if (!can('rps', { prodi: m.prodi, mk: m.id })) return 'Anda tidak berwenang mengubah RPS ini.';
  if (kunciRps(r) && ctx.role === 'dosen') return `RPS berstatus ${r.status}. Minta Kaprodi mengembalikannya ke draf lebih dulu.`;
  const uC = S.cpmk.filter(c => c.mk === m.id && c.dosenIsi), uS = S.sub.filter(s => s.mk === m.id && s.dosenIsi);
  if (!(await tanya(`Kosongkan RPS ${m.kode} ${m.nama}? Deskripsi, pustaka, bahan kajian, 16 pertemuan, dan SAP dihapus${uC.length || uS.length ? `, beserta ${uC.length} CPMK dan ${uS.length} Sub-CPMK usulan dosen` : ''}, sehingga RPS dapat diunggah atau diisi dari awal. CPMK dan Sub-CPMK prodi serta penugasan dosen tidak berubah. Titik pulih dibuat lebih dulu.`, 'Kosongkan RPS'))) return '';
  await titikOtomatis(`Sebelum kosongkan RPS ${m.kode}`);
  for (const x of uS) await remove('sub', x.id);
  for (const x of uC) await remove('cpmk', x.id);
  await save('rps', { ...blankRps(m), id: r.id, status: 'draf' }, `Kosongkan RPS ${m.kode} ${m.nama}`);
  return `RPS ${m.kode} dikosongkan. Silakan unggah Word atau Excel, atau isi langsung.`;
}

const NAMA = { cpl: 'CPL', bok: 'BoK', bk: 'bahan kajian', mk: 'mata kuliah', cpmk: 'CPMK', sub: 'Sub-CPMK', dokmk: 'RPS' };
export const bolehKosongkan = (jenis) => jenis in NAMA;
/** Alasan tahap tidak boleh dikosongkan ('' = boleh). */
export function alasanTakBoleh(pid) {
  if (!can('susun', { prodi: pid })) return 'Hanya penyusun prodi yang dapat mengosongkan.';
  if (DB.kurikulum !== '2023' && ditetapkanProdi(S, pid)) return 'Kurikulum prodi sudah ditetapkan. Ajukan buka kembali lebih dulu.';
  return '';
}

/** Kosongkan data satu tahap milik prodi. Mengembalikan pesan hasil, atau '' bila batal. */
export async function kosongkanTahap(jenis, pid) {
  if (!bolehHapus()) return PESAN_HAPUS;
  const al = alasanTakBoleh(pid); if (al) return al;
  const nm = NAMA[jenis];
  if (['cpl', 'bok', 'bk', 'mk'].includes(jenis)) {
    const hp = rencanaHapus(jenis, byProdi(S[jenis], pid)); if (!hp.boleh.length) return `Tidak ada ${nm} yang dapat dikosongkan${hp.tahan.length ? ` (${hp.tahan.length} dipertahankan karena RPS-nya sudah diajukan atau disahkan)` : ''}.`;
    if (!(await tanya(`Kosongkan ${hp.boleh.length} ${nm} prodi ${pid}? Data turunannya ikut dilepas atau dihapus${jenis === 'mk' ? ' (CPMK, Sub-CPMK, penugasan, RPS draf)' : jenis === 'cpl' ? ' (CPMK turunan, PI, beban CPL pada MK)' : ''}.${hp.tahan.length ? ` ${hp.tahan.length} dipertahankan karena RPS-nya sudah diajukan atau disahkan.` : ''} Titik pulih dibuat lebih dulu.`, `Kosongkan ${nm}`))) return '';
    await titikOtomatis(`Sebelum kosongkan ${nm} ${pid}`); await hp.jalan(pid); await rapikanRujukanSub(pid);
    await addLog(`Kosongkan ${nm} prodi ${pid}: ${hp.boleh.length} dihapus`, 'hapus');
    return `${hp.boleh.length} ${nm} dikosongkan${hp.tahan.length ? `, ${hp.tahan.length} dipertahankan` : ''}.`;
  }
  if (jenis === 'cpmk' || jenis === 'sub') {
    const mkKunci = new Set(byProdi(S.rps, pid).filter(kunciRps).map(r => r.mk));
    const sb = byProdi(S.sub, pid).filter(s => !mkKunci.has(s.mk)), cp = jenis === 'cpmk' ? byProdi(S.cpmk, pid).filter(c => !mkKunci.has(c.mk)) : [];
    if (!sb.length && !cp.length) return `Tidak ada ${nm} yang dapat dikosongkan.`;
    if (!(await tanya(`Kosongkan ${jenis === 'cpmk' ? `${cp.length} CPMK beserta ` : ''}${sb.length} Sub-CPMK prodi ${pid}? Pemetaan Sub-CPMK pada pertemuan dan bahan kajian RPS ikut dilepas.${mkKunci.size ? ` MK yang RPS-nya sudah diajukan atau disahkan (${mkKunci.size}) tidak disentuh.` : ''} Titik pulih dibuat lebih dulu.`, `Kosongkan ${nm}`))) return '';
    await titikOtomatis(`Sebelum kosongkan ${nm} ${pid}`);
    await tanpaGerbang(async () => { for (const x of sb) await remove('sub', x.id); for (const x of cp) await remove('cpmk', x.id); });
    await rapikanRujukanSub(pid); await addLog(`Kosongkan ${nm} prodi ${pid}`, 'hapus');
    return `${cp.length ? cp.length + ' CPMK dan ' : ''}${sb.length} Sub-CPMK dikosongkan.`;
  }
  if (jenis === 'dokmk') {
    const rs = byProdi(S.rps, pid), boleh = rs.filter(r => !kunciRps(r)), tahan = rs.length - boleh.length;
    if (!boleh.length) return `Tidak ada RPS draf yang dapat dikosongkan${tahan ? ` (${tahan} sudah diajukan atau disahkan)` : ''}.`;
    const mkB = new Set(boleh.map(r => r.mk)), uC = S.cpmk.filter(c => mkB.has(c.mk) && c.dosenIsi), uS = S.sub.filter(s => mkB.has(s.mk) && s.dosenIsi);
    if (!(await tanya(`Kosongkan ${boleh.length} RPS draf prodi ${pid}${uC.length || uS.length ? ` beserta ${uC.length} CPMK dan ${uS.length} Sub-CPMK usulan dosen` : ''}? Isian dosen (deskripsi, pustaka, pertemuan, SAP) hilang dan dapat diunggah ulang.${tahan ? ` ${tahan} RPS yang sudah diajukan atau disahkan dipertahankan.` : ''} Titik pulih dibuat lebih dulu.`, 'Kosongkan RPS'))) return '';
    await titikOtomatis(`Sebelum kosongkan RPS ${pid}`);
    for (const x of uS) await remove('sub', x.id); for (const x of uC) await remove('cpmk', x.id);
    const baru = boleh.map(r => { const m = S.mk.find(x => x.id === r.mk); return m ? { ...blankRps(m), id: r.id, status: 'draf' } : null; }).filter(Boolean);
    await saveMany('rps', baru, `Kosongkan ${baru.length} RPS draf (${pid})`);
    return `${baru.length} RPS dikosongkan${tahan ? `, ${tahan} dipertahankan` : ''}.`;
  }
  return '';
}
