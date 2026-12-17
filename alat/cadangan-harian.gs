/**
 * Cadangan harian KUREKAM + SIMANTAP ke Google Drive
 * ---------------------------------------------------------------
 * Berjalan di server Google (Apps Script), jadi tidak perlu laptop menyala.
 * Setiap hari membaca seluruh koleksi Firestore proyek simantap-pem (KUREKAM 2027 dan 2023, SIMANTAP, nilai mahasiswa), lalu
 * menyimpan satu berkas ZIP bernama unik per hari ke folder Drive tujuan:
 *     Cadangan_KUREKAM-SIMANTAP_2026-11-25_0200.zip
 * Isi ZIP:
 *   - kurekam.json   : format yang sama dengan tombol "Unduh cadangan" KUREKAM,
 *                      sehingga bisa dipulihkan lewat Data Induk > Basis data > Pulihkan.
 *   - kurekam23.json : koleksi Kurikulum 2023 (awalan kur23_).
 *   - simantap.json  : seluruh koleksi SIMANTAP.
 *   - lainnya.json   : jejak aktivitas, sesi, dan koleksi penghubung.
 *   - ringkasan.txt  : jumlah dokumen per koleksi.
 *
 * PENGATURAN (sekali saja): Project Settings > Script Properties, isi:
 *   API_KEY      = apiKey dari konfigurasi Firebase (sama dengan di tautan ?fb=)
 *   PROJECT_ID   = simantap-pem
 *   EMAIL        = email akun KUREKAM yang berperan Admin/Developer/Wadir
 *   PASSWORD     = kata sandi akun tersebut
 *   FOLDER_ID    = 1rpJqtKXn1SfswXSCSnVkQJT-gx7PuAsL
 *   SALINAN_FOLDER_ID = (opsional) ID folder di akun Drive KEDUA; folder itu dibagikan ke akun pemilik skrip dengan akses Editor. Dipakai salinan bulanan otomatis.
 *   SIMPAN_HARI  = 0   (0 = simpan selamanya; isi 90 agar cadangan harian > 90 hari dihapus, arsip tanggal 1-3 tiap bulan tetap disimpan)
 * Lalu jalankan fungsi pasangJadwal() sekali, dan izinkan aksesnya.
 */

var KUREKAM = ['prodi', 'dosen', 'pl', 'cpl', 'pi', 'capaian', 'tl', 'capstone', 'lulusan', 'ab', 'real', 'bok', 'bk', 'mk', 'cpmk', 'sub', 'rps', 'tugas', 'revisi', 'lama', 'ajar', 'jadwal', 'riset', 'minta', 'pengguna', 'log', 'settings'];
var KUREKAM23 = ['pl', 'cpl', 'pi', 'capaian', 'tl', 'capstone', 'lulusan', 'ab', 'real', 'bok', 'bk', 'mk', 'cpmk', 'sub', 'rps', 'tugas', 'revisi', 'lama', 'ajar', 'jadwal', 'minta', 'settings'];
var SIMANTAP = ['indikator', 'ami', 'rtl', 'rtm', 'dokumen', 'log', 'settings', 'pengguna', 'iabee', 'led', 'lam', 'ppepp'];
var LAINNYA = ['kur_jejak', 'kur_sesi', 'kur_umpan', 'simantap_led', 'skpi_verif', 'kur_nilai', 'kur23_nilai', 'kur_status'];

function cadanganHarian() {
  var P = PropertiesService.getScriptProperties().getProperties();
  ['API_KEY', 'PROJECT_ID', 'EMAIL', 'PASSWORD', 'FOLDER_ID'].forEach(function (k) { if (!P[k]) throw new Error('Script Property ' + k + ' belum diisi.'); });
  var token = masuk_(P);
  var hasil = { kurekam: {}, kurekam23: {}, simantap: {}, lainnya: {} }, catatan = [];
  KUREKAM.forEach(function (c) { hasil.kurekam[c] = bacaKoleksi_(P, token, 'kur_' + c); catatan.push('kur_' + c + ': ' + hasil.kurekam[c].length); });
  KUREKAM23.forEach(function (c) { hasil.kurekam23[c] = bacaKoleksi_(P, token, 'kur23_' + c); catatan.push('kur23_' + c + ': ' + hasil.kurekam23[c].length); });
  SIMANTAP.forEach(function (c) { hasil.simantap[c] = bacaKoleksi_(P, token, c); catatan.push(c + ': ' + hasil.simantap[c].length); });
  LAINNYA.forEach(function (c) { hasil.lainnya[c] = bacaKoleksi_(P, token, c); catatan.push(c + ': ' + hasil.lainnya[c].length); });

  var tz = 'Asia/Jakarta', now = new Date();
  var tgl = Utilities.formatDate(now, tz, 'yyyy-MM-dd'), jam = Utilities.formatDate(now, tz, 'HHmm');
  var nama = 'Cadangan_KUREKAM-SIMANTAP_' + tgl + '_' + jam;
  var ring = 'Cadangan ' + Utilities.formatDate(now, tz, 'dd MMM yyyy HH:mm') + ' WIB\nProyek: ' + P.PROJECT_ID + '\n\n' + catatan.join('\n');
  var berkas = [
    Utilities.newBlob(JSON.stringify(hasil.kurekam), 'application/json', 'kurekam.json'),
    Utilities.newBlob(JSON.stringify(hasil.kurekam23), 'application/json', 'kurekam23.json'),
    Utilities.newBlob(JSON.stringify(hasil.simantap), 'application/json', 'simantap.json'),
    Utilities.newBlob(JSON.stringify(hasil.lainnya), 'application/json', 'lainnya.json'),
    Utilities.newBlob(ring, 'text/plain', 'ringkasan.txt')
  ];
  var zip = Utilities.zip(berkas, nama + '.zip');
  var folder = DriveApp.getFolderById(P.FOLDER_ID);
  folder.createFile(zip);
  bersihkan_(folder, +P.SIMPAN_HARI || 0);
  var hitung = {}; ['kurekam', 'kurekam23', 'simantap'].forEach(function (g) { Object.keys(hasil[g]).forEach(function (c) { hitung[g + '.' + c] = hasil[g][c].length; }); });
  var banding = bandingkan_(P, hitung); if (banding) kabari_('Peringatan cadangan KUREKAM: jumlah data turun tajam', banding + '\n\nPeriksa aplikasi sebelum cadangan lama dihapus. Berkas: ' + nama + '.zip');
  PropertiesService.getScriptProperties().setProperty('HITUNG_TERAKHIR', JSON.stringify(hitung));
  if (!hasil.kurekam.mk.length) kabari_('Peringatan cadangan KUREKAM', 'Cadangan ' + nama + ' tersimpan, tetapi koleksi mata kuliah kosong. Periksa aplikasi.\n\n' + ring);
  tulisStatus_(P, token, { ok: true, berkas: nama + '.zip' });
  Logger.log(ring);
}

/** Melapor ke aplikasi (koleksi kur_status, dokumen drive) agar menu Cadangan & Keamanan menampilkan status Drive. Gagal menulis tidak menggagalkan cadangan. */
function tulisStatus_(P, token, s) {
  try {
    var f = { t: { stringValue: new Date().toISOString() }, ok: { booleanValue: s.ok !== false }, berkas: { stringValue: s.berkas || '' }, galat: { stringValue: s.galat || '' } };
    UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + P.PROJECT_ID + '/databases/(default)/documents/kur_status/drive', {
      method: 'patch', contentType: 'application/json', headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true,
      payload: JSON.stringify({ fields: Object.assign({ id: { stringValue: 'drive' } }, f) })
    });
  } catch (e) { Logger.log('Status tidak terkirim: ' + e); }
}

function masuk_(P) {
  var r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + P.API_KEY, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ email: P.EMAIL, password: P.PASSWORD, returnSecureToken: true })
  });
  var j = JSON.parse(r.getContentText());
  if (!j.idToken) throw new Error('Gagal masuk ke Firebase: ' + r.getContentText());
  return j.idToken;
}

function bacaKoleksi_(P, token, col, ukuran) {
  var out = [], halaman = '', base = 'https://firestore.googleapis.com/v1/projects/' + P.PROJECT_ID + '/databases/(default)/documents/' + col + '?pageSize=' + (ukuran || 300);
  do {
    var r = UrlFetchApp.fetch(base + (halaman ? '&pageToken=' + encodeURIComponent(halaman) : ''), { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
    if (r.getResponseCode() === 403) { Logger.log('Tidak punya izin membaca ' + col); return out; }
    if (r.getResponseCode() !== 200) throw new Error('Gagal membaca ' + col + ': ' + r.getContentText().slice(0, 300));
    var j = JSON.parse(r.getContentText());
    (j.documents || []).forEach(function (d) { out.push(nilaiMap_(d.fields || {})); });
    halaman = j.nextPageToken || '';
  } while (halaman);
  return out;
}

function nilai_(v) {
  if (v == null) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('mapValue' in v) return nilaiMap_(v.mapValue.fields || {});
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(nilai_);
  if ('referenceValue' in v) return v.referenceValue;
  if ('geoPointValue' in v) return v.geoPointValue;
  if ('bytesValue' in v) return v.bytesValue;
  return null;
}
function nilaiMap_(f) { var o = {}; Object.keys(f).forEach(function (k) { o[k] = nilai_(f[k]); }); return o; }

/** Hapus cadangan harian yang lebih tua dari batas hari, KECUALI cadangan pertama tiap bulan (arsip bulanan, disimpan selamanya). */
function bersihkan_(folder, hari) {
  if (!hari) return;
  var batas = Date.now() - hari * 864e5, it = folder.getFiles();
  while (it.hasNext()) {
    var f = it.next(), n = f.getName(); if (!/^Cadangan_KUREKAM-SIMANTAP_/.test(n) || f.getDateCreated().getTime() >= batas) continue;
    var m = /_(\d{4}-\d{2})-(\d{2})_/.exec(n); if (m && +m[2] <= 3) continue; /* tanggal 1 sampai 3 = arsip bulanan */
    f.setTrashed(true);
  }
}
/** Membandingkan jumlah dokumen dengan cadangan sebelumnya. Mengembalikan teks peringatan bila ada koleksi yang turun lebih dari 30 persen. */
function bandingkan_(P, hitung) {
  var lama = {}; try { lama = JSON.parse(PropertiesService.getScriptProperties().getProperty('HITUNG_TERAKHIR') || '{}'); } catch (e) { return ''; }
  var baris = []; Object.keys(lama).forEach(function (k) { if (lama[k] >= 10 && (hitung[k] || 0) < lama[k] * 0.7) baris.push(k + ': ' + lama[k] + ' menjadi ' + (hitung[k] || 0)); });
  return baris.length ? 'Jumlah dokumen turun lebih dari 30 persen dibanding cadangan sebelumnya:\n' + baris.join('\n') : '';
}
function kabari_(judul, isi) { try { MailApp.sendEmail(Session.getEffectiveUser().getEmail(), judul, isi); } catch (e) { Logger.log(e); } }

/** Jalankan sekali: membuat jadwal harian pukul 02.00 WIB, dan langsung membuat cadangan pertama. */
function pasangJadwal() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'cadanganHarian' || t.getHandlerFunction() === 'cadanganAman') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('cadanganAman').timeBased().everyDays(1).atHour(2).inTimezone('Asia/Jakarta').create();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'laporanMingguan') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('laporanMingguan').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(7).inTimezone('Asia/Jakarta').create();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'tugasBulanan') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('tugasBulanan').timeBased().onMonthDay(4).atHour(4).inTimezone('Asia/Jakarta').create();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'salinLaporanKurikulum') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('salinLaporanKurikulum').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(5).inTimezone('Asia/Jakarta').create();
  cadanganHarian();
}
/** Mingguan (Senin 05.00 WIB): menyalin laporan kurikulum terbaru tiap prodi (koleksi kur_laporan, dibuat tombol "Laporan kurikulum lengkap (Word)")
 *  ke subfolder "Laporan Kurikulum" di FOLDER_ID. Berkas yang sama (waktu pembuatan sama) tidak disalin dua kali. Email hanya bila gagal. */
function salinLaporanKurikulum() {
  try {
    var P = PropertiesService.getScriptProperties().getProperties(), token = masuk_(P);
    var potong = bacaKoleksi_(P, token, 'kur_laporan', 5), grup = {};
    potong.forEach(function (d) { var k = d.kur + '|' + d.prodi; (grup[k] = grup[k] || []).push(d); });
    var induk = DriveApp.getFolderById(P.FOLDER_ID), it = induk.getFoldersByName('Laporan Kurikulum'), tujuan = it.hasNext() ? it.next() : induk.createFolder('Laporan Kurikulum');
    var sudah = {}; try { sudah = JSON.parse(P.LAPORAN_TERAKHIR || '{}'); } catch (e) { sudah = {}; }
    var baru = 0, tz = 'Asia/Jakarta';
    Object.keys(grup).forEach(function (k) {
      var arr = grup[k], tmax = arr.reduce(function (a, d) { return d.t > a ? d.t : a; }, ''), bagian = arr.filter(function (d) { return d.t === tmax; });
      if (sudah[k] === tmax || bagian.length !== bagian[0].n) return; /* belum berubah, atau unggahan belum lengkap */
      bagian.sort(function (a, b) { return a.i - b.i; });
      var b64 = bagian.map(function (d) { return d.data; }).join('');
      var tgl = Utilities.formatDate(new Date(tmax), tz, 'yyyy-MM-dd');
      var blob = Utilities.newBlob(Utilities.base64Decode(b64), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'Laporan_Kurikulum_' + bagian[0].prodi + '_' + bagian[0].kur + '_' + tgl + '.docx');
      tujuan.createFile(blob); sudah[k] = tmax; baru++;
    });
    PropertiesService.getScriptProperties().setProperty('LAPORAN_TERAKHIR', JSON.stringify(sudah));
    Logger.log('Laporan kurikulum disalin: ' + baru + ' berkas baru.');
  } catch (e) { kabari_('Salinan laporan kurikulum KUREKAM gagal', String(e && e.stack || e)); throw e; }
}
/** Pemeriksaan mingguan (Senin pagi). Email dikirim HANYA bila ada masalah (belum ada cadangan atau cadangan terbaru lebih dari 2 hari). Bila normal, tidak ada email. */
function laporanMingguan() {
  var P = PropertiesService.getScriptProperties().getProperties(), folder = DriveApp.getFolderById(P.FOLDER_ID), it = folder.getFiles(), terbaru = null, n = 0, total = 0;
  while (it.hasNext()) { var f = it.next(); if (!/^Cadangan_KUREKAM-SIMANTAP_/.test(f.getName())) continue; n++; total += f.getSize(); if (!terbaru || f.getDateCreated() > terbaru.getDateCreated()) terbaru = f; }
  var umur = terbaru ? Math.floor((Date.now() - terbaru.getDateCreated().getTime()) / 864e5) : null;
  if (umur != null && umur <= 2) return;
  kabari_('Cadangan KUREKAM bermasalah', (terbaru ? 'Cadangan terbaru ' + terbaru.getName() + ' berumur ' + umur + ' hari.' : 'BELUM ADA berkas cadangan di folder Drive.') + '\nPeriksa jadwal skrip (menu Pemicu), akun cadangan, dan status di menu Cadangan aplikasi.\nJumlah berkas: ' + n + ', total ' + Math.round(total / 1048576) + ' MB.');
}
/** Tugas bulanan (tanggal 4): (1) uji baca cadangan terbaru, (2) salin ke folder akun kedua. Email hanya bila ada masalah. */
function tugasBulanan() {
  var P = PropertiesService.getScriptProperties().getProperties(), masalah = [];
  var terbaru = berkasTerbaru_(DriveApp.getFolderById(P.FOLDER_ID));
  if (!terbaru) { kabari_('Cadangan bulanan KUREKAM bermasalah', 'Tidak ada berkas cadangan di folder Drive.'); return; }
  try { var h = ujiBacaZip_(terbaru); if (h) masalah.push(h); } catch (e) { masalah.push('Uji baca gagal: ' + e); }
  if (P.SALINAN_FOLDER_ID) {
    try {
      var tujuan = DriveApp.getFolderById(P.SALINAN_FOLDER_ID);
      var nama = terbaru.getName().replace(/\.zip$/, '') + '_bulanan.zip';
      var ada = tujuan.getFilesByName(nama);
      if (!ada.hasNext()) terbaru.makeCopy(nama, tujuan);
    } catch (e) { masalah.push('Salinan ke akun kedua gagal: ' + e); }
  } else { masalah.push('SALINAN_FOLDER_ID belum diisi, salinan kedua belum berjalan.'); }
  if (masalah.length) kabari_('Cadangan bulanan KUREKAM bermasalah', masalah.join('\n'));
  PropertiesService.getScriptProperties().setProperty('BULANAN_TERAKHIR', JSON.stringify({ t: new Date().toISOString(), ok: !masalah.length, berkas: terbaru.getName() }));
}
function berkasTerbaru_(folder) {
  var it = folder.getFiles(), t = null;
  while (it.hasNext()) { var f = it.next(); if (!/^Cadangan_KUREKAM-SIMANTAP_.*\.zip$/.test(f.getName())) continue; if (!t || f.getDateCreated() > t.getDateCreated()) t = f; }
  return t;
}
/** Membuka ZIP, memastikan keempat berkas JSON terbaca dan koleksi penting tidak kosong. Mengembalikan teks masalah, atau '' bila baik. */
function ujiBacaZip_(f) {
  var isi = Utilities.unzip(f.getBlob()), peta = {};
  isi.forEach(function (b) { peta[b.getName()] = b; });
  var wajib = ['kurekam.json', 'kurekam23.json', 'simantap.json', 'lainnya.json', 'ringkasan.txt'], hilang = wajib.filter(function (n) { return !peta[n]; });
  if (hilang.length) return 'Berkas hilang di dalam ZIP: ' + hilang.join(', ');
  var k = JSON.parse(peta['kurekam.json'].getDataAsString()), kosong = ['mk', 'cpl', 'rps', 'prodi'].filter(function (c) { return !(k[c] && k[c].length); });
  JSON.parse(peta['kurekam23.json'].getDataAsString()); JSON.parse(peta['simantap.json'].getDataAsString()); JSON.parse(peta['lainnya.json'].getDataAsString());
  return kosong.length ? 'Koleksi kosong di cadangan: ' + kosong.join(', ') : '';
}
/** Dipanggil jadwal: bila gagal, pemilik skrip dikirimi email. */
function cadanganAman() {
  try { cadanganHarian(); } catch (e) {
    kabari_('Cadangan KUREKAM gagal', String(e && e.stack || e));
    try { var P = PropertiesService.getScriptProperties().getProperties(); tulisStatus_(P, masuk_(P), { ok: false, galat: String(e && e.message || e).slice(0, 200) }); } catch (x) { /* abaikan */ }
    throw e;
  }
}
