/* KUREKAM · Tampilan berbahasa Inggris untuk lembar RPS jalur Internasional.
   Hanya label antarmuka (judul kolom, tombol, kartu ringkasan) yang diganti. Isi RPS tidak disentuh. */
import { kolomIndonesia } from './bahasa.js';

const KAMUS = {
  'RPS terisi': 'RPS completeness (English content)', 'SAP terisi': 'SAP completeness', 'Total bobot asesmen': 'Total assessment weight', 'Sub-CPMK belum terjadwal': 'Sub-CLOs not yet scheduled',
  'Integrasi penelitian atau PKM (opsional)': 'Research or community service integration (optional)', 'Tidak ada integrasi': 'No integration',
  'Penelitian dan PKM yang diintegrasikan (otomatis dari pilihan di pertemuan)': 'Integrated research and community service (automatic from the session selection)',
  'Penelitian:': 'Research:', 'PKM:': 'Community service:',
  'Jam tugas': 'Study hours', 'Kosongkan RPS': 'Clear RPS', 'Unduh RPS': 'Download RPS', 'Unduh SAP': 'Download SAP', 'Unduh ACP': 'Download ACP', 'Unduh paket (RPS + SAP + ACP)': 'Download package (RPS + SAP + ACP)',
  'Kirim ke email': 'Send by email', 'Ajukan ke kaprodi': 'Submit to head of program', 'Sahkan RPS': 'Approve RPS', 'Kembalikan ke dosen': 'Return to lecturer', 'Batalkan pengesahan': 'Revoke approval',
  'Mg': 'Wk', 'Sub-CPMK': 'Sub-CLO', 'Indikator': 'Indicator', 'Kriteria & teknik': 'Criteria & technique', 'Tatap muka': 'Face-to-face', 'Daring': 'Online', 'Materi Pembelajaran': 'Learning Materials', 'Bobot': 'Weight', 'Integrasi': 'Integration',
  'Draf': 'Draft', 'Diajukan': 'Submitted', 'Disahkan': 'Approved', 'Catatan verifikasi': 'Verification notes', 'Belum ada catatan': 'No notes yet', 'Belum ada catatan dari SPM, Akademik, atau kaprodi.': 'No notes from the quality office, academic office, or head of program yet.',
  'Belum ada. Klik pertemuan, lalu pilih penelitian atau PKM dari daftar.': 'None yet. Click a session, then choose research or community service from the list.', 'isi masih berbahasa Indonesia': 'content is still in Indonesian', 'Pertemuan': 'Session', 'Validasi usulan.': 'Proposal validation.'
};
const POLA = [
  [/^(\d+) pertemuan$/, (m) => `${m[1]} sessions`], [/^Asisten RPS( · (\d+) saran)?$/, (m) => `RPS Assistant${m[2] ? ` · ${m[2]} suggestions` : ''}`],
  [/^Generator SAP & ACP(.*)$/, (m) => 'SAP & ACP Generator' + m[1].replace(/ · SAP draf/, ' · SAP draft').replace(/ · ACP draf/, ' · ACP draft').replace('diajukan', 'submitted')],
  [/^Semester (\d+) · (.+?) · ([\d,.]+) jam\/minggu · Pengampu: (.+)$/, (m) => `Semester ${m[1]} · ${m[2]} · ${m[3]} hours/week · Lecturers: ${m[4].replace('belum ditugaskan', 'not yet assigned')}`],
  [/^Total bobot Sub-CPMK: (.+)$/, (m) => `Total Sub-CLO weight: ${m[1]}`]
];
const terjemah = (t) => { const k = t.trim(); if (!k) return null; if (KAMUS[k]) return t.replace(k, KAMUS[k]); for (const [re, f] of POLA) { const m = k.match(re); if (m) return t.replace(k, f(m)); } return null; };

/** Mengganti label antarmuka di dalam wadah (hanya kartu ringkasan, tombol, judul kolom, dan tag status). */
export function labelInggris(wadah, r) {
  const w = document.createTreeWalker(wadah, NodeFilter.SHOW_TEXT), simpul = [];
  while (w.nextNode()) { const n = w.currentNode; if (n.parentElement && !n.parentElement.closest('textarea, input, select')) simpul.push(n); }
  simpul.forEach(n => { const t = terjemah(n.nodeValue); if (t != null) n.nodeValue = t; });
  /* Kartu pemeriksaan bahasa */
  const bi = kolomIndonesia(r), mini = wadah.querySelector('.mini');
  if (mini) {
    const d = document.createElement('div'); d.className = 'ribbon'; d.style.cssText = `margin-top:12px;border:1px solid ${bi.length ? '#f59e0b' : '#10b981'};background:${bi.length ? '#fef3c7' : '#ecfdf5'};border-radius:10px;padding:10px 12px`;
    d.innerHTML = bi.length ? `<b>International class RPS: write all content in English.</b> Language check: these columns are still in Indonesian: ${bi.join(', ')}.` : '<b>International class RPS.</b> Language check: all checked columns are in English.';
    mini.parentNode.insertBefore(d, mini.nextSibling);
  }
}
