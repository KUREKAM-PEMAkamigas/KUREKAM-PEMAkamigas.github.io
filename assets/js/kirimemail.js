/* KUREKAM · Pengiriman otomatis hasil kerja RPS ke email (Word dan Excel).
   Dikirim saat kemajuan RPS naik cukup banyak sejak pengiriman terakhir, tanpa menunggu RPS lengkap.
   Berkas dibuat di peramban lalu dikirim ke aplikasi web Apps Script (alat/email-rps.gs) yang meneruskan ke email penerima tetap.
   Tidak memuat nama mahasiswa atau nilai. Mati bila EMAIL_URL kosong. */
import { S, ctx } from './app.js';
import { DB } from './db.js';
import { EMAIL_URL, EMAIL_TOKEN } from './config.js';
import { rpsLengkap } from './rules.js';

const JEDA_MS = 90000, NAIK_MIN = 20, AWAL_MIN = 10, tunda = {};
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

export async function kirimRps(mkId, paksa = false) {
  const m = S.mk.find(x => x.id === mkId), r = S.rps.find(x => x.mk === mkId);
  if (!EMAIL_URL || !m || !r) return { ok: false, alasan: 'Pengiriman email belum diaktifkan.' };
  const pct = Math.round(rpsLengkap(r)), t = baca(mkId);
  if (!paksa && (pct < AWAL_MIN || pct - (t.pct || 0) < NAIK_MIN)) return { ok: true, tanpaKirim: true };
  const { berkasDocxRps } = await import('./rpsdok.js'), { templatDokMk } = await import('./dokmkexcel.js');
  const docx = await berkasDocxRps(m, r), xl = await templatDokMk(m.prodi, [m.id], 'RPS', m.kode, true);
  const files = [{ nama: `RPS_${m.kode}.docx`, mime: docx.type, b64: await b64(docx) }];
  if (xl) files.push({ nama: xl.nama, mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', b64: await b64(xl.blob) });
  const dsn = (S.dosen || []).find(d => d.id === ctx.dosen);
  /* Penerima salinan: dosen yang menyunting (email akun masuk) dan Kaprodi prodi MK ini. Penerima tetap (Wadir I) diatur di skrip. */
  const ok = (e) => /^\S+@\S+\.\S+$/.test(e || '');
  const kp = (S.pengguna || []).find(u => (u.jabatanProdi || []).includes('kaprodi') && u.prodi === m.prodi);
  const salinan = [...new Set([DB.user && DB.user.email, kp && kp.email].filter(ok).map(e => e.toLowerCase()))];
  const isi = { token: EMAIL_TOKEN, salinan, mk: { kode: m.kode, nama: m.nama, prodi: m.prodi }, dosen: (dsn && dsn.nama) || '', persen: pct, waktu: new Date().toISOString(), files };
  await fetch(EMAIL_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(isi) });
  tulis(mkId, { pct, t: Date.now() });
  return { ok: true, pct };
}
