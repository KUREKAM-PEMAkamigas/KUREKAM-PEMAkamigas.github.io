/**
 * Penerus email hasil RPS KUREKAM (aplikasi web Apps Script)
 * ---------------------------------------------------------------
 * Aturan pengiriman:
 *  - Dosen penyunting menerima email berisi RPS, SAP (Word), dan Excel dokumen MK saat kemajuan RPS mencapai 25, 50, 75, dan 100 persen.
 *  - Kaprodi menerima salinan HANYA pada 100 persen.
 *  - Wadir I (PENERIMA) tidak menerima email per MK. Setiap berkas diarsipkan ke Drive (folder "Email RPS KUREKAM" per tanggal),
 *    lalu satu ringkasan harian pukul 05.00 dikirim berisi daftar MK yang berubah dan satu ZIP berkas hari itu (bila ukurannya wajar).
 *
 * PASANG (sekali):
 *   1. Ganti isi berkas Email lama dengan berkas ini.
 *   2. Script Properties: TOKEN dan PENERIMA (alamat Wadir I) sudah ada. Tidak ada properti baru.
 *   3. Jalankan fungsi pasangJadwalEmail() sekali (izinkan akses Drive dan email) untuk menyalakan ringkasan harian.
 *   4. Deploy > Manage deployments > ikon pensil > Version: New version > Deploy (URL tetap sama).
 * Batas Gmail: 100 email per hari (akun biasa), lampiran total sekitar 25 MB per email.
 */
var NAMA_ARSIP = 'Email RPS KUREKAM';

function doPost(e) {
  var sp = PropertiesService.getScriptProperties();
  var d;
  try { d = JSON.parse(e.postData.contents); } catch (x) { return ContentService.createTextOutput('format salah'); }
  if (!d || d.token !== sp.getProperty('TOKEN')) return ContentService.createTextOutput('ditolak');
  if (!d.mk || !d.files || !d.files.length || d.files.length > 4) return ContentService.createTextOutput('tidak lengkap');
  var okMail = function (a) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a); };
  var untuk = (d.untuk || []).filter(okMail).slice(0, 2);
  var kaprodi = (d.tahap >= 100 ? (d.kaprodi || []) : []).filter(okMail).slice(0, 1);
  var lampiran = d.files.map(function (f) {
    return Utilities.newBlob(Utilities.base64Decode(f.b64), f.mime, String(f.nama).replace(/[^\w.\- ]/g, '_'));
  });
  var judul = 'KUREKAM · RPS ' + d.mk.kode + ' ' + d.mk.nama + ' (' + d.persen + '% terisi)';
  var isi = 'Cadangan otomatis RPS dan SAP.\n\nMata kuliah: ' + d.mk.kode + ' ' + d.mk.nama + '\nProdi: ' + d.mk.prodi +
    '\nDosen penyunting: ' + (d.dosen || '-') + '\nKemajuan RPS: ' + d.persen + '%\nWaktu: ' + d.waktu +
    '\n\nTerlampir RPS (Word), SAP (Word), dan Excel dokumen MK. Berkas Excel dapat diunggah kembali di KUREKAM (RPS dan SAP > Unggah Excel) bila diperlukan.';
  if (untuk.length) {
    var opsi = { to: untuk.join(','), subject: judul, body: isi, attachments: lampiran };
    if (kaprodi.length) opsi.cc = kaprodi.join(',');
    MailApp.sendEmail(opsi);
  }
  arsipkan_(d, lampiran);
  return ContentService.createTextOutput('ok');
}

function tanggal_(t) { return Utilities.formatDate(t || new Date(), 'Asia/Jakarta', 'yyyy-MM-dd'); }

/** Catatan harian disimpan sebagai berkas JSON di folder arsip (tanpa batas ukuran properti). */
function berkasLog_(tgl, buat) {
  var induk = DriveApp.getFoldersByName(NAMA_ARSIP), f = induk.hasNext() ? induk.next() : DriveApp.createFolder(NAMA_ARSIP);
  var it = f.getFilesByName('log_' + tgl + '.json');
  return it.hasNext() ? it.next() : (buat ? f.createFile('log_' + tgl + '.json', '[]', 'application/json') : null);
}
function bacaLog_(tgl) { var b = berkasLog_(tgl, false); return b ? JSON.parse(b.getBlob().getDataAsString() || '[]') : []; }
function tulisLog_(tgl, log) { berkasLog_(tgl, true).setContent(JSON.stringify(log)); }

function folderArsip_(tgl, prodi) {
  var induk = DriveApp.getFoldersByName(NAMA_ARSIP);
  var f = induk.hasNext() ? induk.next() : DriveApp.createFolder(NAMA_ARSIP);
  [tgl, prodi || 'umum'].forEach(function (nama) {
    var it = f.getFoldersByName(nama);
    f = it.hasNext() ? it.next() : f.createFolder(nama);
  });
  return f;
}

/** Simpan berkas ke Drive dan catat satu baris untuk ringkasan harian. */
function arsipkan_(d, lampiran) {
  var tgl = tanggal_(), folder = folderArsip_(tgl, d.mk.prodi), ids = [];
  lampiran.forEach(function (b) { ids.push(folder.createFile(b).getId()); });
  var log = bacaLog_(tgl);
  log.push({ k: d.mk.kode, n: d.mk.nama, p: d.mk.prodi, d: d.dosen || '', t: d.persen, f: ids });
  tulisLog_(tgl, log);
}

/** Ringkasan harian untuk Wadir I: dijalankan pukul 05.00 untuk hari sebelumnya. */
function ringkasanHarian() {
  var sp = PropertiesService.getScriptProperties(), penerima = sp.getProperty('PENERIMA');
  var kemarin = tanggal_(new Date(Date.now() - 24 * 3600 * 1000));
  var log = bacaLog_(kemarin);
  if (!log.length || !penerima) return;
  // pertahankan entri terbaru per MK
  var per = {};
  log.forEach(function (x) { per[x.p + '|' + x.k] = x; });
  var daftar = Object.keys(per).map(function (k) { return per[k]; }).sort(function (a, b) { return (a.p + a.k).localeCompare(b.p + b.k); });
  var baris = daftar.map(function (x) { return x.p + ' · ' + x.k + ' ' + x.n + ' · ' + x.t + '% · ' + (x.d || '-'); });
  var blobs = [], ukuran = 0;
  daftar.forEach(function (x) {
    x.f.forEach(function (id) {
      var b = DriveApp.getFileById(id).getBlob(); ukuran += b.getBytes().length;
      b.setName(x.p + '_' + b.getName()); blobs.push(b);
    });
  });
  var opsi = {
    to: penerima, subject: 'KUREKAM · Ringkasan RPS dan SAP ' + kemarin + ' (' + daftar.length + ' MK)',
    body: 'MK yang berubah pada ' + kemarin + ':\n\n' + baris.join('\n') + '\n\nSeluruh berkas diarsipkan di Drive pada folder "' + NAMA_ARSIP + '" per tanggal dan prodi.' + (ukuran > 20 * 1024 * 1024 ? '\nBerkas tidak dilampirkan karena ukurannya besar; ambil dari folder arsip.' : '\nBerkas terlampir dalam satu ZIP.')
  };
  if (ukuran <= 20 * 1024 * 1024) opsi.attachments = [Utilities.zip(blobs, 'RPS_SAP_' + kemarin + '.zip')];
  MailApp.sendEmail(opsi);
}

/** Jalankan sekali untuk menyalakan ringkasan harian pukul 05.00 WIB. */
function pasangJadwalEmail() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'ringkasanHarian') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('ringkasanHarian').timeBased().everyDays(1).atHour(5).inTimezone('Asia/Jakarta').create();
}
