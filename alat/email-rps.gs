/**
 * Penerus email hasil RPS KUREKAM (aplikasi web Apps Script)
 * ---------------------------------------------------------------
 * KUREKAM mengirim Word dan Excel RPS ke alamat aplikasi web ini saat kemajuan RPS naik.
 * Skrip meneruskannya sebagai email ke PENERIMA (tetap, di Script Properties), dengan salinan (cc) ke dosen penyunting dan Kaprodi (maksimal 2 alamat) yang dikirim aplikasi.
 *
 * PASANG (sekali): di proyek Apps Script, tambahkan berkas ini, lalu
 *   1. Project Settings > Script Properties: TOKEN = teks acak panjang (sama dengan EMAIL_TOKEN di assets/js/config.js);
 *      PENERIMA = alamat email penerima, pisah koma.
 *   2. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 *   3. Salin URL aplikasi web ke EMAIL_URL di assets/js/config.js (bersama EMAIL_TOKEN), lalu push.
 * Batas Gmail: 100 email per hari (akun biasa) dan lampiran total sekitar 25 MB per email.
 */
function doPost(e) {
  var sp = PropertiesService.getScriptProperties();
  var d;
  try { d = JSON.parse(e.postData.contents); } catch (x) { return ContentService.createTextOutput('format salah'); }
  if (!d || d.token !== sp.getProperty('TOKEN')) return ContentService.createTextOutput('ditolak');
  var penerima = sp.getProperty('PENERIMA');
  if (!penerima || !d.mk || !d.files || !d.files.length || d.files.length > 4) return ContentService.createTextOutput('tidak lengkap');
  var lampiran = d.files.map(function (f) {
    return Utilities.newBlob(Utilities.base64Decode(f.b64), f.mime, String(f.nama).replace(/[^\w.\- ]/g, '_'));
  });
  var judul = 'KUREKAM · RPS ' + d.mk.kode + ' ' + d.mk.nama + ' (' + d.persen + '% terisi)';
  var isi = 'Cadangan otomatis RPS.\n\nMata kuliah: ' + d.mk.kode + ' ' + d.mk.nama + '\nProdi: ' + d.mk.prodi +
    '\nDosen penyunting: ' + (d.dosen || '-') + '\nKemajuan RPS: ' + d.persen + '%\nWaktu: ' + d.waktu +
    '\n\nTerlampir berkas Word dan Excel RPS pada saat ini.';
  var cc = (d.salinan || []).filter(function (a) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a); }).slice(0, 2).join(',');
  var opsi = { to: penerima, subject: judul, body: isi, attachments: lampiran };
  if (cc) opsi.cc = cc;
  MailApp.sendEmail(opsi);
  return ContentService.createTextOutput('ok');
}
