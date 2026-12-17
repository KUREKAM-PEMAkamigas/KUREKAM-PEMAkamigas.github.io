/* KUREKAM · Templat dan unggah Excel untuk unsur SN Dikti S, KU, P, dan KK prodi (S dan KU berlaku khusus prodi bila diubah).
   Sikap dan Keterampilan Umum nasional dirujuk dari master; perubahan lewat unggah hanya berlaku untuk prodi yang mengunggah.
   Pemeriksaan aturan ada di sndikti.js (periksaUnsurBaris); berkas ini hanya baca tulis Excel dan simpan ke S.settings.sndikti. */
import { S, saveSettings, addLog, toast, esc } from './app.js';
import { masterSnd, periksaUnsurBaris, ranahPkDari, SND_NAMA, SND_MIN_PK, SND_MAKS_PK, SND_PANJANG_MIN } from './sndikti.js';
import { unduh, loadXLSX, pratinjau } from './views/ui.js';
import { SND_CONTOH_PRODI } from './sndikti-data.js';

const nz = (v) => String(v == null ? '' : v).trim();
const norm = (v) => nz(v).toLowerCase().replace(/[^a-z0-9]/g, '');

export async function templatUnsur(pid) {
  const X = await loadXLSX(), wb = X.utils.book_new(), m = masterSnd(S, pid), jj = m.jenjang;
  const pr = S.prodi.find(x => x.id === pid) || {}, nama = pr.nama || pid;
  const baris = []; ['S', 'KU'].forEach(r => m[r].forEach(x => baris.push([r, x.kode, x.teks]))); ['P', 'KK'].forEach(r => { if (m[r].length) m[r].forEach(x => baris.push([r, x.kode, x.teks])); else for (let i = 1; i <= 5; i++) baris.push([r, `${r}0${i}`, '']); });
  const ws = X.utils.aoa_to_sheet([['Ranah (S, KU, P, atau KK)', 'Kode (kosongkan untuk unsur baru)', 'Bunyi unsur'], ...baris]); ws['!cols'] = [{ wch: 18 }, { wch: 30 }, { wch: 130 }]; ws['!freeze'] = { xSplit: 0, ySplit: 1 };
  X.utils.book_append_sheet(wb, ws, 'UNSUR');
  const awalP = jj === 'D3' ? 'Menguasai konsep teoretis … secara umum …' : 'Menguasai konsep teoretis … secara umum dan … secara mendalam …';
  const awalK = jj === 'D3' ? 'Mampu menyelesaikan pekerjaan berlingkup luas, mengoperasikan, menguji, atau memelihara … sesuai SOP' : 'Mampu menganalisis masalah rekayasa terdefinisi luas / melaksanakan / merancang / mengoptimasi …';
  const ptk = [[`Petunjuk pengisian unsur SN Dikti (P dan KK) · ${nama} · jenjang ${jj}`],
    ['1. Satu baris = satu unsur. Kolom Ranah diisi S, KU, P (Pengetahuan), atau KK (Keterampilan Khusus). Kode sudah diberikan (P01, KK01, dan seterusnya); untuk unsur tambahan, kosongkan kolom Kode dan kode dibuat otomatis.'],
    [`2. Bunyi Pengetahuan WAJIB diawali "Menguasai". Contoh awalan ${jj}: ${awalP}`],
    [`3. Bunyi Keterampilan Khusus WAJIB diawali "Mampu" disusul kata kerja kerja. Contoh awalan ${jj}: ${awalK}`],
    [`4. Tuliskan rumusan lengkap, paling sedikit ${SND_PANJANG_MIN} huruf. Jumlah lazim ${SND_MIN_PK} sampai ${SND_MAKS_PK} butir per ranah per prodi (dokumen Bapak memakai 5).`],
    ['5. Rujukan isi: bidang ilmu inti prodi, Body of Knowledge, SKKNI atau regulasi sektor, dan kriteria LAM Teknik atau IABEE. Batas kedalaman mengikuti Pasal 9 ayat 2 Permendikbud 3/2020: D3 konsep teoretis secara umum; D4 ditambah bagian khusus secara mendalam.'],
    ['6. Baris Sikap (S) dan Keterampilan Umum (KU) di bagian atas lembar UNSUR sudah terisi dari master nasional. Bila tidak diubah, baris itu dilewati. Bila bunyinya Bapak ubah, atau baris S dan KU baru ditambahkan (kosongkan Kode), perubahan itu berlaku KHUSUS untuk prodi ini dan tidak mengubah prodi lain. Bunyi S dan KU tidak dibatasi awalan, tetapi minimal 25 huruf. Unsur nasional sebaiknya tidak diubah kecuali ada kebijakan institusi.'],
    ['7. Setelah diisi, unggah lewat tombol Unggah unsur pada kartu Master unsur SN Dikti di menu CPL. Aplikasi memeriksa aturan, menampilkan ringkasan, dan meminta konfirmasi sebelum menyimpan. Baris yang melanggar aturan wajib menahan penyimpanan dan ditunjukkan nomor barisnya.'],
    ['8. Unsur yang tidak ada di Excel dibiarkan di aplikasi (tidak terhapus). Penghapusan dilakukan di kartu Master.'],
    ['9. Setelah unsur tersimpan, kaitkan tiap CPL dengan 1 sampai 2 unsur yang paling relevan di menu CPL, dan pastikan semua unsur terwakili oleh minimal satu CPL (peringatan WARN-SND-01).']];
  const wp = X.utils.aoa_to_sheet(ptk); wp['!cols'] = [{ wch: 150 }]; X.utils.book_append_sheet(wb, wp, 'PETUNJUK');
  const daf = [[`RUJUKAN (hanya baca): Sikap dan Keterampilan Umum ${jj} menurut Lampiran Permendikbud 3/2020`], [], ['Kode', 'Sikap'], ...m.S.map(x => [x.kode, x.teks]), [], ['Kode', `Keterampilan Umum ${jj}`], ...m.KU.map(x => [x.kode, x.teks])];
  const wd = X.utils.aoa_to_sheet(daf); wd['!cols'] = [{ wch: 12 }, { wch: 140 }]; X.utils.book_append_sheet(wb, wd, 'DAFTAR');
  const ct = SND_CONTOH_PRODI[pid];
  if (ct && !(m.P.length || m.KK.length)) {
    const wc = X.utils.aoa_to_sheet([[`CONTOH ILUSTRASI untuk ${nama} (jenjang ${jj}). Hanya arah, bukan rumusan resmi: kembangkan dan sesuaikan dengan profil lulusan, Body of Knowledge, dan kebutuhan industri prodi. Salin ke lembar UNSUR setelah diubah.`], [], ['Ranah', 'Kode', 'Bunyi unsur (contoh)'], ...['P', 'KK'].flatMap(r => Object.entries(ct[r]).map(([k, v]) => [r, k, v]))]);
    wc['!cols'] = [{ wch: 10 }, { wch: 10 }, { wch: 150 }]; X.utils.book_append_sheet(wb, wc, 'CONTOH');
  }
  unduh(new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })]), `Template_Unsur_SNDikti_${pid}.xlsx`);
}

/** Baca Excel unsur lalu kembalikan hasil pemeriksaan; tidak menyimpan. */
export async function bacaUnsur(file, pid) {
  const X = await loadXLSX(), wb = X.read(await file.arrayBuffer(), { type: 'array' });
  let rows = null, h = null, mulai = 0;
  for (const nm of wb.SheetNames) { const r = X.utils.sheet_to_json(wb.Sheets[nm], { header: 1, defval: '' }); const i = r.findIndex(x => x.some(c => /^bunyi|^rumusan/.test(norm(c))) && x.some(c => /^ranah/.test(norm(c)))); if (i >= 0) { rows = r; h = r[i].map(norm); mulai = i + 1; break; } }
  if (!rows) throw new Error('Kolom Ranah dan Bunyi unsur tidak ditemukan. Gunakan templat dari tombol Templat unsur.');
  const kol = (re) => h.findIndex(x => re.test(x)), c = { ranah: kol(/^ranah/), kode: kol(/^kode/), teks: kol(/^bunyi|^rumusan/) };
  const baris = []; for (let r = mulai; r < rows.length; r++) { const row = rows[r]; if (!nz(row[c.teks]) && !nz(row[c.kode]) && !nz(row[c.ranah])) continue; if (!nz(row[c.teks]) && ranahPkDari(row[c.ranah]) && c.kode >= 0 && nz(row[c.kode])) continue; baris.push({ no: r + 1, ranah: row[c.ranah], kode: c.kode >= 0 ? row[c.kode] : '', teks: row[c.teks] }); }
  const m = masterSnd(S, pid), teks = {}; ['S', 'KU', 'P', 'KK'].forEach(r => m[r].forEach(x => { teks[x.kode] = x.teks; }));
  const ada = { P: m.P.map(x => x.kode), KK: m.KK.map(x => x.kode), S: m.S.map(x => x.kode), KU: m.KU.map(x => x.kode), teks };
  return { ...periksaUnsurBaris(baris, m.jenjang, ada), jenjang: m.jenjang, baris: baris.length };
}

export async function imporUnsur(file, pid) {
  const h = await bacaUnsur(file, pid), daftar = (a) => a.length ? `<ul style="margin:6px 0 0 18px">${a.slice(0, 12).map(x => `<li>${x.no ? `Baris ${x.no}: ` : ''}${esc(x.pesan)}</li>`).join('')}${a.length > 12 ? `<li>dan ${a.length - 12} lainnya</li>` : ''}</ul>` : '';
  if (h.galat.length) { await pratinjau('Unsur belum dapat disimpan', `<div class="ribbon bad">${h.galat.length} baris melanggar aturan wajib. Perbaiki di Excel lalu unggah ulang; belum ada yang disimpan.</div>${daftar(h.galat)}${h.peringatan.length ? `<p><b>Peringatan:</b></p>${daftar(h.peringatan)}` : ''}`, 'Mengerti'); return null; }
  if (!h.ok.length) { toast('Tidak ada baris unsur yang berubah atau baru di Excel (S, KU, P, atau KK).'); return null; }
  const baru = h.ok.filter(x => x.baru).length, ubah = h.ok.length - baru, yes = await pratinjau('Simpan unsur SN Dikti?', `<p>Jenjang ${h.jenjang}: <b>${baru}</b> unsur baru dan <b>${ubah}</b> unsur yang sudah ada diperbarui. Unsur yang tidak ada di Excel dibiarkan.</p>${h.ok.slice(0, 14).map(x => `<div class="small"><b>${x.kode}</b> ${esc(x.teks)}</div>`).join('')}${h.ok.length > 14 ? `<div class="small muted">dan ${h.ok.length - 14} lainnya</div>` : ''}${h.peringatan.length ? `<p><b>Peringatan (tidak menahan):</b></p>${daftar(h.peringatan)}` : ''}${h.catatan.length ? `<p class="small muted">${h.catatan.slice(0, 6).map(esc).join('<br>')}</p>` : ''}`, 'Simpan');
  if (!yes) return null;
  const st = S.settings.sndikti = S.settings.sndikti || {}; st.prodi = st.prodi || {}; const t = st.prodi[pid] = st.prodi[pid] || {};
  h.ok.forEach(x => { t[x.ranah] = { ...(t[x.ranah] || {}), [x.kode]: x.teks }; });
  await saveSettings(); await addLog(`Unggah unsur SN Dikti ${pid}: ${baru} baru, ${ubah} diperbarui`); toast(`Unsur SN Dikti ${pid} disimpan (${h.ok.length}).`);
  return h;
}
