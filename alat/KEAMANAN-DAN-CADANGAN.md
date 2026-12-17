# KUREKAM · Keamanan Data dan Cadangan

Dokumen kerja untuk admin, developer, dan Wadir I. Diperbarui 3 Desember 2026. Perubahan berikutnya dicatat di bagian akhir.

## 1. Gambaran

| Lapisan | Isi | Lokasi |
|---|---|---|
| Aplikasi | Situs statis KUREKAM (kode saja, tanpa data) | GitHub Pages, repositori `kurekam-pemakamigas.github.io` |
| Basis data | Seluruh data kurikulum, RPS, nilai, pengguna | Cloud Firestore, proyek Firebase `simantap-pem` (dipakai bersama SIMANTAP). Koleksi `kur_` (2027) dan `kur23_` (2023) |
| Cadangan 1 | Titik pulih otomatis | Firestore yang sama (`kur_pulih`, `kur_pulihdata`, `kur_pulihprodi`, `kur_pulihproddata`) |
| Cadangan 2 | ZIP harian seluruh data, di luar Firebase | Google Drive, folder `1rpJqtKXn1SfswXSCSnVkQJT-gx7PuAsL` |
| Cadangan 3 | Salinan bulanan di tempat lain (manual) | Disk eksternal atau akun Drive kedua |

Kode aplikasi aman karena riwayatnya ada di Git. Yang perlu dilindungi adalah **data di Firestore**.

## 2. Kontrol keamanan

1. **Login:** Firebase Email/Password. Akun sama dengan SIMANTAP. Ganti sandi bersifat pilihan, tetapi disarankan.
2. **Peran:** daftar `kur_pengguna` menentukan peran. Hanya admin dan developer yang menulis daftar ini (pemilik akun hanya boleh menandai `sandiDiubah`).
3. **Aturan Firestore:** berkas `alat/firestore.rules`. Memakai daftar putih koleksi, supaya peran biasa tidak bisa menulis ke daftar pengguna, titik pulih, atau status cadangan. Berkas acuan gabungan SIMANTAP dan KUREKAM: `alat/firestore-gabungan.rules` (dipublikasikan 4 Des 2026 di Firebase Console > Firestore > Rules; `alat/firestore.rules` hanya blok KUREKAM). Uji dulu di Rules Playground (akun admin, dosen, tanpa login).
4. **Perlindungan di aplikasi:** gerbang tahap, cek bentrok dengan rekan, peringatan pembagian PIC, titik pulih sebelum aksi berisiko.
5. **Data mahasiswa** (NIM, nama, nilai) hanya di koleksi `kur_nilai` dan `kur23_nilai`, terbuka bagi dosen, prodi, dan admin. Tidak ada data mahasiswa di repositori.
6. **Halaman verifikasi SKPI** boleh mengambil satu dokumen `skpi_verif` berdasarkan id dari kode QR, tidak boleh membaca daftar.

Keterbatasan yang diketahui: aturan Firestore tidak membatasi dosen per prodi atau per MK. Pembatasan itu ditegakkan aplikasi. Akun yang sengaja membuka konsol peramban masih bisa menulis ke data kurikulum yang diizinkan perannya. Karena itu cadangan berkala dan jejak aktivitas (`log`) penting.

## 3. Cadangan

### 3.1 Titik pulih di Firebase (otomatis)
- **Harian:** satu titik per hari, dibuat saat admin, developer, atau Wadir I membuka aplikasi. Disimpan 14 terakhir.
- **Per prodi:** otomatis bila prodi ada perubahan (sebelum perubahan pertama setelah jeda 10 menit, dan 5 menit setelah perubahan terakhir), dan sebelum simpan massal.
- **Sebelum aksi berisiko:** impor Ganti semua, impor Tabel OBE, penggantian kode prodi.
- **Pulihkan:** menu Cadangan & Keamanan. Pemulihan prodi tidak menyentuh RPS dan nilai. Prodi yang sudah ditetapkan hanya bisa dipulihkan Wadir I atau admin.

### 3.2 ZIP harian ke Google Drive (di luar Firebase)
Skrip `alat/cadangan-harian.gs` berjalan di server Google (Apps Script), tidak perlu laptop menyala.

Isi `Cadangan_KUREKAM-SIMANTAP_tanggal_jam.zip`:
- `kurekam.json`: Kurikulum 2027, format yang bisa dipulihkan lewat Data Induk > Basis data > Pulihkan.
- `kurekam23.json`: Kurikulum 2023.
- `simantap.json`: koleksi SIMANTAP.
- `lainnya.json`: jejak, sesi, umpan, verifikasi SKPI, nilai mahasiswa, status.
- `ringkasan.txt`: jumlah dokumen per koleksi.

Pemeliharaan otomatis oleh skrip:
- **Pembanding jumlah:** bila jumlah dokumen satu koleksi turun lebih dari 30% dibanding cadangan sebelumnya, email peringatan dikirim ke pemilik skrip.
- **Penyimpanan:** `SIMPAN_HARI` = 0 menyimpan selamanya. Bila diisi (disarankan 90), cadangan harian lebih tua dari batas dihapus, **kecuali** cadangan tanggal 1 sampai 3 tiap bulan (arsip bulanan).
- **Salinan laporan kurikulum (17 Des 2026):** tombol "Laporan kurikulum lengkap (Word)" juga menyimpan laporan terbaru prodi ke koleksi `kur_laporan`. Tiap Senin 05.00 WIB fungsi `salinLaporanKurikulum` menyalinnya ke subfolder "Laporan Kurikulum" di folder cadangan Drive (hanya bila ada versi baru). Perlu: publikasikan `firestore.rules` terbaru, tempel `cadangan-harian.gs` terbaru, jalankan `pasangJadwal` sekali.
- **Laporan mingguan:** tiap Senin 07.00 WIB, email berisi cadangan terbaru, ukuran, jumlah berkas, dan pengingat pemeliharaan.
- **Gagal:** email langsung, dan status gagal tampil di aplikasi.

### 3.3 Pemasangan skrip (sekali, sekitar 10 menit)
1. Buat akun KUREKAM khusus cadangan (mis. email lembaga) di Data Induk > Pengguna, peran **wadir** (cukup untuk membaca). Jangan memakai akun pribadi.
2. Buka script.google.com dengan akun Google yang memiliki folder Drive tujuan. Proyek baru, tempel isi `alat/cadangan-harian.gs`.
3. Project Settings > Script Properties, isi: `API_KEY`, `PROJECT_ID` = `simantap-pem`, `EMAIL`, `PASSWORD` (akun langkah 1), `FOLDER_ID` = `1rpJqtKXn1SfswXSCSnVkQJT-gx7PuAsL`, `SIMPAN_HARI` = `90`.
4. Pilih fungsi `pasangJadwal`, Run, setujui izin akses. Ini membuat jadwal harian 02.00 WIB, jadwal laporan mingguan, dan cadangan pertama.
5. Periksa folder Drive: ada ZIP baru. Di aplikasi, menu Cadangan & Keamanan menampilkan lampu hijau "Cadangan harian ke Google Drive".
6. Skrip hanya membaca data. Nilai mahasiswa ikut tercadang, jadi folder Drive harus dibagikan terbatas (hanya admin dan Wadir I).

### 3.4 Salinan kedua di akun Drive lain (bulanan, otomatis)
Alasan: bila akun Google pemilik folder terkunci atau terhapus, Drive ikut hilang. Pemasangan (sekali): (1) buat folder di akun Drive kedua, (2) bagikan folder itu ke akun pemilik skrip dengan akses Editor, (3) isi Script Property `SALINAN_FOLDER_ID` dengan ID folder itu, (4) jalankan `pasangJadwal` sekali lagi agar jadwal bulanan terbentuk. Setiap tanggal 4 pukul 04.00 WIB fungsi `tugasBulanan` membuka ZIP terbaru (uji baca: berkas lengkap, JSON terbaca, koleksi penting tidak kosong) lalu menyalinnya ke folder kedua. Email hanya dikirim bila ada masalah.

## 4. Jadwal pemeliharaan berkala

| Kapan | Siapa | Tugas |
|---|---|---|
| Harian (otomatis) | Sistem | ZIP ke Drive, titik pulih harian |
| Mingguan (otomatis) | Sistem | Memeriksa umur cadangan terbaru; email hanya bila bermasalah |
| Bulanan (otomatis, tanggal 4) | Sistem | Uji baca ZIP terbaru dan salinan ke folder akun kedua; email hanya bila bermasalah |
| Triwulan | Admin | Pemulihan penuh ke proyek Firebase uji (bagian 5.3); tinjau log aktivitas yang tidak wajar |
| Triwulan | Admin dan Wadir I | Tinjau daftar admin dan akun yang tidak aktif; ganti sandi akun cadangan; tinjau aturan Firestore dan publish bila `alat/firestore.rules` berubah; perbarui dokumen ini |
| Sebelum tahun akademik baru | Admin | Titik pulih manual dan ZIP khusus, sebelum impor atau pergantian besar |

## 5. Pemulihan (runbook)

### 5.1 Satu prodi tertimpa atau hilang sebagian
Menu Cadangan & Keamanan > Cadangan per prodi > pilih prodi > pilih titik pulih (lihat jam) > Pulihkan. RPS dan nilai tidak berubah. Setelah pulih, periksa jumlah CPL, MK, dan CPMK.

### 5.2 Banyak data rusak (satu kurikulum)
Menu Cadangan & Keamanan > titik pulih global terakhir yang sehat > Pulihkan. Bila titik pulih Firebase juga rusak, pakai ZIP Drive (5.3).

### 5.3 Pemulihan dari ZIP Drive
1. Unduh ZIP tanggal yang sehat dari folder Drive, ekstrak `kurekam.json`.
2. Masuk sebagai admin. Data Induk > Basis data > Pulihkan, pilih `kurekam.json`.
3. Untuk Kurikulum 2023, pilih kurikulum 2023 di pojok atas, lalu pulihkan dari `kurekam23.json` bila fitur pulihkan menerimanya. Bila tidak, minta developer mengimpor lewat skrip.
4. Periksa jumlah dokumen dengan `ringkasan.txt`.
5. **Latihan bulanan:** lakukan langkah ini pada salinan uji (proyek Firebase terpisah atau mode demo `?demo`), bukan di data produksi.

### 5.4 Proyek Firebase hilang atau terkunci
Buat proyek Firebase baru, pasang aturan `alat/firestore.rules`, daftarkan konfigurasi di aplikasi (Data Induk > Basis data), buat ulang akun admin, lalu pulihkan dari ZIP Drive. Data SIMANTAP dipulihkan dari `simantap.json` oleh pengelola SIMANTAP.

## 6. Insiden
1. Hentikan perubahan: minta tim tidak menyimpan sampai ada kabar.
2. Catat waktu, akun, dan menu yang terlibat dari log aktivitas (Data Induk > Log).
3. Buat titik pulih manual dari kondisi sekarang (bukti), lalu pulihkan sesuai bagian 5.
4. Bila ada dugaan akun disalahgunakan: ganti sandi akun itu (Firebase Console > Authentication) dan cabut perannya di Data Induk > Pengguna.
5. Tulis ringkasan di bagian 7.

## 7. Catatan perubahan
- 3 Des 2026: dokumen dibuat. Skrip cadangan: tambah Kurikulum 2023, nilai mahasiswa, pembanding jumlah, arsip bulanan, laporan mingguan. Aturan Firestore: daftar putih koleksi, penanda sandi oleh pemilik akun, verifikasi SKPI publik hanya per dokumen. Aplikasi: pengingat di Beranda bagi pengelola bila cadangan Drive belum ada atau terlambat.
- 4 Des 2026: skrip cadangan harian terpasang (ZIP pertama 10.22 WIB, folder Drive terhubung); aturan Firestore gabungan diuji di Rules Playground lalu dipublikasikan; blok kur_umpan yang tidak tertutup diperbaiki sehingga aturan titik pulih dan status berlaku.
- 14 Des 2026: salinan kedua bulanan dan uji baca ZIP dibuat otomatis (`tugasBulanan`); email mingguan hanya dikirim bila ada masalah. Salinan pertama (ZIP 4 Des dan 14 Des) sudah ditaruh manual di folder akun kedua.
