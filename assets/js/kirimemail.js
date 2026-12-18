/* KUREKAM · Pengiriman otomatis hasil kerja RPS ke email (Word dan Excel).
   Dikirim ke dosen penyunting saat kemajuan RPS mencapai 25, 50, 75, dan 100 persen; Kaprodi menerima salinan hanya pada 100 persen.
   Wadir I tidak menerima email per MK: skrip mengarsipkan berkas ke Drive dan mengirim satu ringkasan harian.
   Berkas dibuat di peramban lalu dikirim ke aplikasi web Apps Script (alat/email-rps.gs) yang meneruskan ke email penerima tetap.
   Tidak memuat nama mahasiswa atau nilai. Mati bila EMAIL_URL kosong. */
import { S, ctx } from './app.js';
import { DB } from './db.js';
import { EMAIL_URL, EMAIL_TOKEN } from './config.js';
import { rpsLengkap } from './rules.js';

const JEDA_MS = 90000, TAHAP = [25, 50, 75, 100], tunda = {};
const tahapDari = (pct) => TAHAP.filter(t => pct >= t).pop() || 0;
const kunci = (mkId) => 'kurekam_emailrps_' + mkId;
const baca = (mkId) => { try { return JSON.parse(localStorage.getItem(kunci(mkId)) || '{}'); } catch (e) { return {}; } };
const tulis = (mkId, v) => { try { localStorage.setItem(kunci(mkId), JSON.stringify(v)); } catch (e) { /* abaikan */ } };

async function b64(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer()); let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Dipanggil setelah RPS disimpan. Menunggu pengguna berhenti menyunting, lalu mengirim bila kemajuan naik. */
export function jadwalkanKirimRps(r) {
  if (!EMAIL_URL || !r || !r.mk || DB.mode !== 'firebase') return;
  clearTimeout(tunda[r.mk]);
  tunda[r.mk] = setTimeout(() => kirimRps(r.mk).catch(e => console.warn('Kirim email RPS gagal:', e.message)), JEDA_MS);
}

/** Rakit dan kirim satu email berisi RPS dan SAP (Word) serta Excel dokumen MK. Mengembalikan kemajuan RPS dalam persen. */
async function kirimSatu(m, r) {
  const pct = Math.round(rpsLengkap(r));
  const { berkasDocxRps } = await import('./rpsdok.js'), { berkasDocxSap } = await import('./sapdok.js'), { templatDokMk } = await import('./dokmkexcel.js');
  const docx = await berkasDocxRps(m, r), sap = await berkasDocxSap(m, r), xl = await templatDokMk(m.prodi, [m.id], 'RPS', m.kode, true);
  const files = [{ nama: `RPS_${m.kode}.docx`, mime: docx.type, b64: await b64(docx) }, { nama: `SAP_${m.kode}.docx`, mime: sap.type, b64: await b64(sap) }];
  if (xl) files.push({ nama: xl.nama, mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', b64: await b64(xl.blob) });
  const dsn = (S.dosen || []).find(d => d.id === ctx.dosen);
  /* Penerima: dosen atau akun yang mengirim. Kaprodi hanya pada 100 persen. Wadir I menerima ringkasan harian dari skrip. */
  const ok = (e) => /^\S+@\S+\.\S+$/.test(e || '');
  const tahap = tahapDari(pct), kp = (S.pengguna || []).find(u => (u.jabatanProdi || []).includes('kaprodi') && u.prodi === m.prodi);
  const untuk = [DB.user && DB.user.email].filter(ok).map(e => e.toLowerCase()), kaprodi = tahap >= 100 ? [kp && kp.email].filter(ok).map(e => e.toLowerCase()) : [];
  const isi = { token: EMAIL_TOKEN, untuk, kaprodi, tahap, mk: { kode: m.kode, nama: m.nama, prodi: m.prodi }, dosen: (dsn && dsn.nama) || '', persen: pct, waktu: new Date().toISOString(), files };
  await fetch(EMAIL_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(isi) });
  tulis(m.id, { pct, tahap, t: Date.now() });
  return pct;
}

export async function kirimRps(mkId, paksa = false) {
  const m = S.mk.find(x => x.id === mkId), r = S.rps.find(x => x.mk === mkId);
  if (!EMAIL_URL || !m || !r) return { ok: false, alasan: 'Pengiriman email belum diaktifkan.' };
  const pct = Math.round(rpsLengkap(r)), t = baca(mkId);
  if (!paksa && tahapDari(pct) <= (t.tahap || 0)) return { ok: true, tanpaKirim: true };
  return { ok: true, pct: await kirimSatu(m, r) };
}

/** Kirim manual untuk beberapa MK (satu email per MK). Mengembalikan jumlah terkirim dan yang dilewati karena RPS kosong. */
export async function kirimManual(mkIds, kemajuan = () => {}) {
  if (!EMAIL_URL) return { ok: false, alasan: 'Pengiriman email belum diaktifkan.' };
  let n = 0, lewat = 0;
  for (const id of mkIds) {
    const m = S.mk.find(x => x.id === id), r = S.rps.find(x => x.mk === id);
    if (!m || !r || rpsLengkap(r) <= 0) { lewat++; continue; }
    kemajuan(n + lewat + 1, mkIds.length, m);
    await kirimSatu(m, r); n++;
    await new Promise(z => setTimeout(z, 700));
  }
  return { ok: true, n, lewat };
}
