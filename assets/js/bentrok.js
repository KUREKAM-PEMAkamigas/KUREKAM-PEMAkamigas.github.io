/* KUREKAM · Antisipasi bentrok kerja tim.
   1. Setiap dokumen rancangan prodi (PL, BoK, BK, CPL, PI, MK, CPMK, Sub-CPMK) dicap waktu dan pengubah terakhir (ubahT, ubahOleh).
      Sebelum menyimpan, basis data dibaca: bila dokumen itu sudah diubah rekan sejak data Anda dimuat, atau ternyata sudah ada
      (misalnya id yang sama dibuat rekan), penyimpanan DITOLAK dan pengguna diminta memuat ulang. Perubahan rekan tidak tertimpa.
   2. Pembagian PIC per tahap (S.settings.pembagian[prodi][tahap] = {email, nama}): mengubah tahap yang dipegang rekan meminta
      konfirmasi dulu. Wadir I, SPM, admin, dan developer tidak dibatasi. Ini peringatan, bukan penguncian. */
import { S, ctx, dalamSimulasi, toast } from './app.js';
import { DB } from './db.js';
import { tanya } from './views/ui.js';

export const KOL_KONTROL = ['pl', 'bok', 'bk', 'cpl', 'pi', 'mk', 'cpmk', 'sub'];
/** Tahap gerbang yang memuat tiap koleksi (1 landasan, 2 BoK/BK/MK, 3 CPMK, 4 Sub-CPMK, 5 PI). */
export const TAHAP_KOL = { pl: 1, cpl: 1, bok: 2, bk: 2, mk: 2, cpmk: 3, sub: 4, pi: 5 };
export const NAMA_TAHAP = { 1: 'Landasan (visi, profil, CPL)', 2: 'BoK, bahan kajian, dan MK', 3: 'CPMK', 4: 'Sub-CPMK', 5: 'Indikator kinerja (PI)' };
const BEBAS_PIC = ['wadir', 'spm', 'admin', 'developer'];
const aktif = () => DB.mode === 'firebase' && !dalamSimulasi();
export const emailSaya = () => ((DB.user && DB.user.email) || '').toLowerCase();
const jam = (t) => { try { return new Date(t).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };

/** Cap pengubah pada dokumen yang akan disimpan. */
export function tandai(col, doc) {
  if (!doc || !KOL_KONTROL.includes(col)) return;
  doc.ubahT = new Date().toISOString(); doc.ubahOleh = emailSaya() || ctx.role || '-';
}

export const pegangTahap = (pid, tahap) => ((S.settings.pembagian || {})[pid] || {})[tahap] || null;
const sudahSetuju = {};

/** Peringatan pembagian PIC. Mengembalikan false bila pengguna membatalkan. */
async function izinTahap(col, docs) {
  const tahap = TAHAP_KOL[col]; if (!tahap || !S.settings.pembagian || BEBAS_PIC.includes(ctx.role)) return true;
  for (const pid of [...new Set(docs.map(d => d && d.prodi).filter(Boolean))]) {
    const h = pegangTahap(pid, tahap); if (!h || !h.email || h.email.toLowerCase() === emailSaya()) continue;
    const k = pid + ':' + tahap;
    if (sudahSetuju[k] && Date.now() - sudahSetuju[k] < 10 * 60 * 1000) continue;
    if (!(await tanya(`Tahap ${tahap} (${NAMA_TAHAP[tahap]}) prodi ${pid} dipegang ${h.nama || h.email}.\n\nUbah bagian rekan hanya bila sudah disepakati bersama, supaya pekerjaan tidak saling menimpa. Tetap ubah?`, 'Tetap ubah'))) return false;
    sudahSetuju[k] = Date.now();
  }
  return true;
}

/** Mencari dokumen yang sudah berubah di basis data sejak dimuat. Mengembalikan {col, id, oleh, t} bila bentrok, selain itu null. */
async function cariBentrok(col, docs) {
  for (let i = 0; i < docs.length; i += 15) {
    const hasil = await Promise.all(docs.slice(i, i + 15).map(async d => {
      if (!d || d.id == null) return null;
      let jauh = null; try { jauh = await Promise.race([DB.dok.baca(col, d.id), new Promise(r => setTimeout(() => r(null), 2500))]); } catch (e) { return null; } /* gagal membaca: jangan menghalangi kerja */
      if (!jauh) return null;
      const lokal = (S[col] || []).find(x => x.id === d.id);
      if (!lokal) return { col, id: d.id, oleh: jauh.ubahOleh, t: jauh.ubahT, baru: true };
      if (jauh.ubahT && jauh.ubahT !== lokal.ubahT) return { col, id: d.id, oleh: jauh.ubahOleh, t: jauh.ubahT };
      return null;
    }));
    const b = hasil.find(Boolean); if (b) return b;
  }
  return null;
}

/** Dipanggil sebelum menyimpan atau menghapus. true = lanjut, false = dibatalkan (pesan sudah ditampilkan). */
export async function lolosKontrol(col, docs) {
  if (!KOL_KONTROL.includes(col) || !(docs || []).length) return true;
  if (!(await izinTahap(col, docs))) return false;
  if (!aktif()) return true;
  if (docs.length > 12) return true; /* simpan massal (impor): dilindungi titik pulih per prodi, tidak membaca satu per satu */
  const b = await cariBentrok(col, docs);
  if (!b) return true;
  const siapa = b.oleh ? b.oleh : 'rekan';
  const ya = await tanya(b.baru
    ? `Data ini sudah dibuat ${siapa}${b.t ? ' pukul ' + jam(b.t) : ''} dan belum ada di layar Anda.\n\nPerubahan Anda BELUM disimpan supaya data rekan tidak tertimpa. Muat ulang untuk melihat versi terbaru, lalu ulangi perubahan Anda.`
    : `Data ini sudah diubah ${siapa}${b.t ? ' pukul ' + jam(b.t) : ''} sejak layar Anda dimuat.\n\nPerubahan Anda BELUM disimpan supaya perubahan rekan tidak tertimpa. Muat ulang untuk melihat versi terbaru, lalu ulangi perubahan Anda.`, 'Muat ulang sekarang');
  if (ya) location.reload(); else toast('Perubahan belum disimpan karena bentrok dengan rekan. Muat ulang halaman sebelum melanjutkan.');
  return false;
}
