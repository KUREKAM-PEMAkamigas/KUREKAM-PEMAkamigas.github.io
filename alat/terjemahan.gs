/**
 * KUREKAM · Terjemahan otomatis RPS ke bahasa Inggris (Apps Script, LanguageApp).
 * Proyek BARU, terpisah dari proyek "Cadangan KUREKAM" (satu proyek hanya boleh punya satu doPost).
 *
 * Langkah pemasangan (sekali saja):
 *   1. script.google.com > Proyek baru, beri nama "Terjemahan KUREKAM". Hapus isi bawaan, tempel seluruh berkas ini, Simpan.
 *   2. Setelan proyek (ikon roda gigi) > Properti skrip > Tambah properti: nama TOKEN, nilai sama dengan EMAIL_TOKEN di assets/js/config.js.
 *   3. Terapkan > Deployment baru > Jenis: Aplikasi web. Jalankan sebagai: Saya. Yang memiliki akses: Siapa saja. Terapkan, lalu setujui izin.
 *   4. Salin URL aplikasi web (berakhiran /exec) dan kirim ke asisten untuk dipasang di config.js (TERJEMAH_URL).
 * Hanya teks isian RPS yang dikirim. Tidak ada nama dosen, nama mahasiswa, atau nilai. Hasilnya draf mesin yang harus dikoreksi dosen.
 */
function doPost(e) {
  var d; try { d = JSON.parse(e.postData.contents); } catch (x) { return jawab({ error: 'format' }); }
  if (!d || d.token !== PropertiesService.getScriptProperties().getProperty('TOKEN')) return jawab({ error: 'ditolak' });
  var t = d.teks; if (!Array.isArray(t) || t.length > 40) return jawab({ error: 'jumlah' });
  var hasil = t.map(function (s) {
    s = String(s || ''); if (!s.trim()) return '';
    return LanguageApp.translate(s.slice(0, 4000), '', 'en');   /* bahasa asal dikenali otomatis */
  });
  return jawab({ hasil: hasil });
}
function jawab(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
