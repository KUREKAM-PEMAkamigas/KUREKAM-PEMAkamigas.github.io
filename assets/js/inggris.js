/* KUREKAM · Judul dan label tetap dokumen RPS, SAP, dan ACP dalam bahasa Inggris untuk jalur kelas internasional.
   Hanya teks tetap templat yang diterjemahkan. Isian dosen (deskripsi, materi, pustaka, rumusan) dibiarkan apa adanya karena ditulis dosen dalam bahasa Inggris. */

import { KAMUS_TETAP, KAMUS_TETAP2, POLA_TETAP } from './inggris-tetap.js';
import { KAMUS_TAMBAH, POLA_TAMBAH, PRODI_TAMBAH } from './inggris-tambah.js';

const BULAN = { Januari: 'January', Februari: 'February', Maret: 'March', April: 'April', Mei: 'May', Juni: 'June', Juli: 'July', Agustus: 'August', September: 'September', Oktober: 'October', November: 'November', Desember: 'December' };
const STATUS = { draf: 'draft', diajukan: 'submitted', disahkan: 'approved', disetujui: 'agreed' };
const PRODI = { ...PRODI_TAMBAH, 'Teknik Produksi Minyak dan Gas': 'Oil and Gas Production Engineering', 'Teknik Instrumentasi Kilang': 'Refinery Instrumentation Engineering' };

/* Teks tetap yang cocok persis (tanpa tanda tebal ** di tepi). */
const KAMUS = {
  ...Object.fromEntries(Object.entries({ 'Teknik Produksi Minyak dan Gas': 'Oil and Gas Production Engineering', 'Teknik Instrumentasi Kilang': 'Refinery Instrumentation Engineering' })),
  'RENCANA PEMBELAJARAN SEMESTER': 'SEMESTER LEARNING PLAN', 'No Dokumen': 'Document No.', 'Tanggal Terbit': 'Issue Date', 'Revisi': 'Revision', 'Jumlah Halaman': 'Number of Pages',
  'MATA KULIAH (MK)': 'COURSE', 'KODE': 'CODE', 'Rumpun MK': 'Course Group', 'BOBOT (sks)': 'CREDITS', 'SEMESTER': 'SEMESTER', 'Tgl Penyusunan': 'Date Prepared', 'Teori': 'Theory', 'Praktikum': 'Practicum',
  'JUMLAH JAM PEMBELAJARAN': 'TOTAL LEARNING HOURS', 'OTORISASI / PENGESAHAN': 'AUTHORIZATION / APPROVAL', 'Tatap Muka': 'Face-to-face', 'Tugas Terstruktur': 'Structured Assignments', 'Tugas Mandiri': 'Independent Study', 'Tugas Terbimbing': 'Guided Assignments',
  'Dosen Pengembang RPS': 'RPS Developer Lecturer', 'Koordinator RMK': 'Course Group Coordinator', 'Ka Prodi': 'Head of Study Program',
  'Capaian Pembelajaran (CP)': 'Learning Outcomes (LO)', 'CPL-PRODI yang dibebankan pada MK': 'Program Learning Outcomes (PLO) assigned to the course', 'Capaian Pembelajaran Mata Kuliah (CPMK)': 'Course Learning Outcomes (CLO)',
  'Kemampuan Akhir Tiap Tahapan Belajar (Sub-CPMK)': 'Final Abilities at Each Learning Stage (Sub-CLO)', 'Korelasi CPMK terhadap Sub-CPMK': 'Correlation of CLO to Sub-CLO',
  'Deskripsi Singkat MK': 'Course Description', 'Bahan Kajian: Materi pembelajaran': 'Study Materials: Learning topics', 'Pustaka': 'References', 'Dosen Pengampu': 'Teaching Lecturers', 'Mata kuliah syarat': 'Prerequisite Courses', 'Integrasi penelitian dan PKM': 'Research and Community Service Integration',
  'Mg Ke-': 'Week', 'Kemampuan akhir tiap tahapan belajar (Sub-CPMK)': 'Final ability at each learning stage (Sub-CLO)', 'Penilaian': 'Assessment', 'Materi Pembelajaran': 'Learning Materials', 'Bobot Penilaian (%)': 'Assessment Weight (%)', 'Indikator': 'Indicators', 'Kriteria & Teknik': 'Criteria & Techniques',
  'Bentuk Pembelajaran; Metode Pembelajaran;\nPenugasan Mahasiswa;': 'Learning Form; Learning Method;\nStudent Assignments;', 'Tatap Muka (5)': 'Face-to-face (5)', 'Daring (6)': 'Online (6)', 'Jumlah bobot penilaian': 'Total assessment weight',
  'Metode Pembelajaran dan Sifat Pembelajaran': 'Learning Methods and Learning Characteristics', 'Metode Pembelajaran': 'Learning Methods', 'Sifat Pembelajaran': 'Learning Characteristics',
  'Berpusat pada Mahasiswa': 'Student-centered', 'Kolaboratif': 'Collaborative', 'Holistik': 'Holistic', 'Saintifik': 'Scientific', 'Interaktif': 'Interactive', 'Efektif': 'Effective', 'Tematik': 'Thematic',
  'Portofolio Penilaian dan Evaluasi Ketercapaian CPL Mahasiswa': 'Assessment Portfolio and Evaluation of Student PLO Attainment', 'Mg': 'Wk', 'CPL': 'PLO', 'CPMK': 'CLO', 'Sub-CPMK': 'Sub-CLO', 'Bentuk Penilaian': 'Assessment Form', 'Bobot (%)': 'Weight (%)', 'Nilai Mahasiswa': 'Student Score', 'Bobot × Nilai': 'Weight × Score', 'Bobot % CPMK': 'CLO Weight %', 'Ketercapaian CPL pada MK': 'PLO Attainment in the Course', 'Jumlah': 'Total',
  'Evaluasi Ketercapaian Indikator Kinerja (PI) untuk IABEE': 'Evaluation of Performance Indicator (PI) Attainment for IABEE', 'Komponen dan Bobot': 'Components and Weights', 'Aspek dan Bobot': 'Aspects and Weights', 'Nilai Akhir': 'Final Score',
  'Nilai 20 (Sangat Baik)': 'Score 20 (Excellent)', 'Nilai 10 sampai 19 (Baik)': 'Score 10 to 19 (Good)', 'Nilai 5 sampai 9 (Cukup)': 'Score 5 to 9 (Fair)', 'Nilai 0 sampai 4 (Kurang)': 'Score 0 to 4 (Poor)', 'Sangat Baik (4)': 'Excellent (4)', 'Baik (3)': 'Good (3)', 'Cukup (2)': 'Fair (2)', 'Kurang (1)': 'Poor (1)',
  'K1. Rubrik Penilaian Ujian Tulis': 'K1. Written Examination Rubric', 'K2. Rubrik Penilaian Laporan (Praktikum atau Tugas)': 'K2. Report Assessment Rubric (Practicum or Assignment)', 'K4. Rubrik Penilaian Unjuk Kerja Praktik': 'K4. Practical Performance Assessment Rubric', 'K6. Rubrik Penilaian Partisipasi dan Observasi Sikap': 'K6. Participation and Attitude Observation Rubric',
  'Nilai Akhir = (Jumlah nilai yang diperoleh ÷ Jumlah nilai maksimum) × 100': 'Final Score = (Total score obtained ÷ Maximum total score) × 100',
  'Kriteria sama dengan soal sebelumnya; skor maksimum tiap soal ditetapkan dosen dan dijumlahkan.': 'Same criteria as the previous question; the maximum score of each question is set by the lecturer and summed.', 'Dst. (sesuai jumlah soal)': 'Etc. (according to the number of questions)',
  'Menjawab benar tetapi kurang lengkap (kurang dari 3 kata kunci), hubungan antarkonsep benar.': 'Answers correctly but incompletely (fewer than 3 keywords); relationships between concepts are correct.',
  'Struktur dan kelengkapan laporan (20%)': 'Report structure and completeness (20%)', 'Ketepatan data dan perhitungan (30%)': 'Accuracy of data and calculations (30%)', 'Analisis dan interpretasi hasil (35%)': 'Analysis and interpretation of results (35%)', 'Tata bahasa, sitasi, dan referensi (15%)': 'Grammar, citations, and references (15%)',
  'Laporan cukup terorganisir; sebagian besar bagian lengkap.': 'The report is reasonably organized; most sections are complete.', 'Laporan kurang terstruktur; beberapa bagian penting tidak ada.': 'The report is poorly structured; some important sections are missing.', 'Laporan tidak sistematis; banyak bagian tidak disertakan.': 'The report is unsystematic; many sections are not included.',
  'Data lengkap dan konsisten; perhitungan benar, satuan tepat, dan sesuai prosedur atau standar.': 'Data are complete and consistent; calculations are correct, units are accurate, and follow the procedure or standard.', 'Data lengkap dan perhitungan benar; ada sedikit kekeliruan satuan atau pembulatan.': 'Data are complete and calculations are correct; there are minor unit or rounding errors.',
  'Data kurang lengkap atau ada kekeliruan pada sebagian perhitungan.': 'Data are incomplete or some calculations contain errors.', 'Data tidak lengkap dan perhitungan tidak dapat dipertanggungjawabkan.': 'Data are incomplete and the calculations cannot be justified.',
  'Analisis relevan dan sebagian dibandingkan dengan teori; kesimpulan sesuai data.': 'The analysis is relevant and partly compared with theory; conclusions match the data.', 'Analisis bersifat dasar; interpretasi hasil kurang tajam.': 'The analysis is basic; the interpretation of results is not sharp.', 'Analisis dangkal atau tidak sesuai dengan data yang diperoleh.': 'The analysis is shallow or does not match the data obtained.',
  'Tidak ada kesalahan ejaan dan tata bahasa; sitasi dan daftar pustaka konsisten.': 'No spelling or grammar errors; citations and reference list are consistent.', 'Kurang dari 5 kesalahan ketik; sitasi dan daftar pustaka cukup konsisten.': 'Fewer than 5 typing errors; citations and reference list are reasonably consistent.', 'Lebih dari 5 kesalahan; sitasi tidak konsisten.': 'More than 5 errors; citations are inconsistent.', 'Banyak kesalahan; sitasi dan daftar pustaka tidak ada.': 'Many errors; citations and reference list are absent.',
  'Persiapan alat, bahan, dan K3 (20%)': 'Preparation of tools, materials, and safety (20%)', 'Prosedur kerja (30%)': 'Work procedure (30%)', 'Ketepatan hasil dan penggunaan peralatan (30%)': 'Accuracy of results and use of equipment (30%)', 'Ketertiban dan kerja sama (20%)': 'Discipline and teamwork (20%)',
  'Persiapan lengkap; sesekali perlu diingatkan soal K3.': 'Preparation is complete; occasionally needs reminders about safety.', 'Persiapan kurang lengkap; K3 belum konsisten.': 'Preparation is incomplete; safety practice is not yet consistent.', 'Persiapan tidak memadai; mengabaikan prosedur K3.': 'Preparation is inadequate; ignores safety procedures.',
  'Bekerja mandiri, runtut, dan sesuai prosedur atau SOP.': 'Works independently, in sequence, and according to the procedure or SOP.', 'Bekerja sesuai prosedur dengan sedikit arahan.': 'Works according to procedure with little guidance.', 'Masih sering memerlukan bimbingan; urutan kerja kurang tepat.': 'Still often needs guidance; the work sequence is not accurate.', 'Belum mampu mengikuti prosedur.': 'Not yet able to follow the procedure.',
  'Mengoperasikan peralatan dengan benar; hasil kerja tepat, akurat, dan terdokumentasi.': 'Operates equipment correctly; results are precise, accurate, and documented.', 'Penggunaan peralatan benar; hasil sesuai dengan toleransi kecil.': 'Uses equipment correctly; results are within small tolerance.', 'Penggunaan peralatan masih perlu bimbingan; hasil kurang akurat.': 'Use of equipment still needs guidance; results are less accurate.', 'Belum mampu mengoperasikan peralatan; hasil tidak sesuai.': 'Not yet able to operate equipment; results do not match.',
  'Tertib sesuai jadwal, aktif menjalankan peran, merapikan area kerja.': 'Punctual according to schedule, actively fulfils the role, tidies the work area.', 'Tertib dan menjalankan peran dengan baik.': 'Orderly and fulfils the role well.', 'Kontribusi dalam kelompok terbatas.': 'Limited contribution to the group.', 'Tidak menjalankan peran dan tidak berkontribusi.': 'Does not fulfil the role and does not contribute.',
  'Kehadiran (30%)': 'Attendance (30%)', 'Keaktifan dan kontribusi (30%)': 'Activeness and contribution (30%)', 'Disiplin dan kepatuhan K3 (20%)': 'Discipline and safety compliance (20%)', 'Kerja sama dan integritas (20%)': 'Teamwork and integrity (20%)',
  'Hadir 95 persen atau lebih dari pertemuan.': 'Attends 95 percent or more of the sessions.', 'Hadir 85 sampai kurang dari 95 persen.': 'Attends 85 to less than 95 percent.', 'Hadir 75 sampai kurang dari 85 persen.': 'Attends 75 to less than 85 percent.', 'Hadir kurang dari 75 persen.': 'Attends less than 75 percent.',
  'Aktif bertanya, menjawab, dan membantu kelompok pada hampir setiap pertemuan.': 'Actively asks, answers, and helps the group in almost every session.', 'Aktif pada sebagian besar pertemuan.': 'Active in most sessions.', 'Aktif bila diminta.': 'Active when asked.', 'Pasif.': 'Passive.',
  'Tepat waktu, berpakaian dan berperilaku sesuai tata tertib serta K3.': 'Punctual, dresses and behaves according to the rules and safety requirements.', 'Sesekali terlambat; tata tertib dipatuhi.': 'Occasionally late; the rules are followed.', 'Beberapa kali melanggar tata tertib.': 'Violates the rules several times.', 'Sering melanggar tata tertib.': 'Often violates the rules.',
  'Bekerja sama dengan baik, jujur, dan bertanggung jawab atas tugas.': 'Works well with others, is honest, and takes responsibility for tasks.', 'Bekerja sama dengan baik; tanggung jawab cukup.': 'Works well with others; adequate responsibility.', 'Kerja sama terbatas.': 'Limited teamwork.', 'Tidak mau bekerja sama atau ada pelanggaran kejujuran.': 'Unwilling to cooperate or violates honesty.',
  'Draf, belum disahkan': 'Draft, not yet approved', 'Tes tertulis': 'Written test', 'MKW - institusi': 'Institutional compulsory course',
  'Menjawab benar tetapi tidak lengkap (kurang dari 2 kata kunci), hubungan antarkonsep kurang tepat.': 'Answers correctly but incompletely (fewer than 2 keywords); relationships between concepts are not accurate.',
  'Nilai = Σ (skor komponen ÷ 4 × bobot komponen). Skor 0 diberikan bila komponen tidak dikerjakan.': 'Score = Σ (component score ÷ 4 × component weight). A score of 0 is given if the component is not done.',
  /* SAP */
  'SATUAN ACARA PEMBELAJARAN (SAP)': 'LESSON PLAN UNIT (SAP)', 'Mata Kuliah': 'Course', 'Kode Mata Kuliah': 'Course Code', 'Bobot': 'Credits', 'Alokasi Waktu': 'Time Allocation', 'Jumlah SAP': 'Number of SAPs', 'Tahun Penyusunan': 'Year Prepared', 'Status Dokumen': 'Document Status', 'DAFTAR SAP': 'LIST OF SAPs', 'SAP': 'SAP', 'Pertemuan': 'Session', 'Topik': 'Topic',
  'Evaluasi Tengah Semester (UTS)': 'Midterm Examination (UTS)', 'Evaluasi Akhir Semester (UAS)': 'Final Examination (UAS)', 'Ujian Tengah Semester (UTS)': 'Midterm Examination (UTS)', 'Ujian Akhir Semester (UAS)': 'Final Examination (UAS)', 'Dosen Pengembang SAP': 'SAP Developer Lecturer', '(nama Ketua Program Studi belum diisi)': '(name of the Head of Study Program not yet filled in)',
  'Waktu': 'Time', 'I.  SUB-CPMK & CAPAIAN PEMBELAJARAN PERTEMUAN': 'I.  SUB-CLO & SESSION LEARNING OUTCOMES', 'CPL / CPMK': 'PLO / CLO', 'Capaian Pembelajaran': 'Learning Outcomes', '(belum diisi)': '(not yet filled in)', 'II.  BAHAN KAJIAN / MATERI PEMBELAJARAN': 'II.  STUDY MATERIALS / LEARNING TOPICS', 'III.  METODE PEMBELAJARAN': 'III.  LEARNING METHODS', 'IV.  MEDIA PEMBELAJARAN': 'IV.  LEARNING MEDIA',
  'V.  SKENARIO PEMBELAJARAN': 'V.  LEARNING SCENARIO', 'Tahap': 'Stage', 'Kegiatan Pembelajaran': 'Learning Activities', 'Metode & Media': 'Methods & Media', 'Pendahuluan': 'Introduction', 'Penyajian': 'Presentation', 'Penutup & Tindak Lanjut': 'Closing & Follow-up', 'Penutup': 'Closing', 'Kegiatan inti': 'Core activities', 'Media dan alat': 'Media and tools', 'Satuan Acara Perkuliahan (SAP)': 'Lesson Plan Unit (SAP)',
  'VI.  PENILAIAN': 'VI.  ASSESSMENT', '1.  Jenis Penilaian': '1.  Type of Assessment', '2.  Bentuk Penilaian': '2.  Form of Assessment', '3.  Butir Soal / Non Tes': '3.  Questions / Non-test Items', '3.  Kisi-kisi / Butir Soal': '3.  Exam Blueprint / Questions', 'Sumber Belajar': 'Learning Resources', 'Lihat daftar pustaka pada RPS.': 'See the reference list in the RPS.',
  'Seluruh sumber belajar pada pertemuan yang diujikan (lihat daftar pustaka RPS).': 'All learning resources of the examined sessions (see the RPS reference list).', 'Tertulis': 'Written', 'Kinerja': 'Performance', 'Tertulis  /  Kinerja': 'Written  /  Performance', 'Pengarahan': 'Briefing', 'Pengumpulan jawaban': 'Collecting answers', 'Ceramah\nTanya jawab': 'Lecture\nQuestion and answer', 'Tanya jawab\nPenugasan': 'Question and answer\nAssignment',
  '• Ujian tertulis': '• Written examination', '• Ujian praktik': '• Practical examination', 'Penutup\nTanya jawab': 'Closing\nQuestion and answer',
  /* ACP */
  'ANALISIS CAPAIAN PEMBELAJARAN (ACP)': 'LEARNING OUTCOMES ANALYSIS (ACP)', 'Kurikulum': 'Curriculum', 'Dosen Pengembang ACP': 'ACP Developer Lecturer', '1. Identitas Mata Kuliah dan Konteks Kurikulum': '1. Course Identity and Curriculum Context', 'IDENTITAS MATA KULIAH': 'COURSE IDENTITY', 'Nama Mata Kuliah': 'Course Name', 'Program Studi': 'Study Program', 'Jenjang / Level KKNI': 'Level / KKNI Level',
  'Sarjana Terapan (D-IV) / Level 6': 'Applied Bachelor (D-IV) / Level 6', 'Institusi': 'Institution', 'Politeknik Energi dan Mineral Akamigas (PEM Akamigas)': 'Akamigas Energy and Mineral Polytechnic (PEM Akamigas)', 'Bobot SKS': 'Credit Weight', 'CPL yang Dibebankan': 'Assigned PLOs', 'Unsur SN Dikti yang Diacu': 'Referenced SN Dikti Elements', 'CPMK yang Dituju': 'Targeted CLOs', 'Bahan Kajian': 'Study Materials', 'Dosen Pengembang': 'Developer Lecturer',
  '2. Capaian Pembelajaran Lulusan (CPL) yang Dibebankan': '2. Assigned Program Learning Outcomes (PLO)', 'Kode CPL': 'PLO Code', 'Kategori': 'Category', 'Deskripsi CPL': 'PLO Description', 'Butir IABEE': 'IABEE Criterion', 'Sikap': 'Attitude', 'Keterampilan khusus': 'Specific skills', 'Keterampilan umum': 'General skills', 'Pengetahuan': 'Knowledge',
  '3. Capaian Pembelajaran Mata Kuliah (CPMK)': '3. Course Learning Outcomes (CLO)', 'Kode CPMK': 'CLO Code', 'CPL Induk': 'Parent PLO', 'Deskripsi CPMK': 'CLO Description', 'Level Bloom': 'Bloom Level', '4. Kemampuan Akhir Tahapan Belajar (Sub-CPMK)': '4. Final Abilities at Each Learning Stage (Sub-CLO)', 'CPMK Induk': 'Parent CLO', 'Rumusan Sub-CPMK': 'Sub-CLO Statement', 'Bobot*': 'Weight*',
  '* Bobot Sub-CPMK mencakup bagiannya pada UTS dan UAS; jumlah seluruh bobot 100%.': '* Sub-CLO weights include their share in the midterm and final examinations; the total weight is 100%.', 'C1 — Mengingat': 'C1 — Remember', 'C2 — Memahami': 'C2 — Understand', 'C3 — Menerapkan': 'C3 — Apply', 'C4 — Menganalisis': 'C4 — Analyze', 'C5 — Mengevaluasi': 'C5 — Evaluate', 'C6 — Mencipta': 'C6 — Create', 'P1 — Imitasi': 'P1 — Imitation', 'P2 — Manipulasi': 'P2 — Manipulation', 'P3 — Presisi': 'P3 — Precision',
  '5. Diagram Analisis Capaian Pembelajaran (ACP)': '5. Learning Outcomes Analysis (ACP) Diagram', '6. Matriks Keselarasan CPL, CPMK, Sub-CPMK, dan Penilaian': '6. Alignment Matrix of PLO, CLO, Sub-CLO, and Assessment', 'Kemampuan yang Diukur': 'Measured Ability', 'Instrumen Penilaian': 'Assessment Instruments', 'Rubrik': 'Rubric', 'Jumlah bobot': 'Total weight', 'Tes tertulis': 'Written test', 'Unjuk kerja': 'Practical performance', 'Kuis': 'Quiz', 'Tugas': 'Assignment', 'Laporan': 'Report',
  '7. Distribusi Bobot Penilaian': '7. Distribution of Assessment Weights', 'Komponen Penilaian': 'Assessment Component', 'Cakupan Sub-CPMK': 'Sub-CLO Coverage', 'TOTAL BOBOT PENILAIAN': 'TOTAL ASSESSMENT WEIGHT', '8. Target Ketercapaian CPL dan Indikator Kinerja (IABEE)': '8. PLO Attainment Targets and Performance Indicators (IABEE)', 'Bobot CPMK pada MK': 'CLO Weight in the Course', 'Skor maksimum': 'Maximum score', 'Indikator kinerja (PI) yang diukur pada mata kuliah ini': 'Performance indicators (PI) measured in this course',
  '9. Analisis Kesesuaian dan Tindak Lanjut': '9. Alignment Analysis and Follow-up', '9.1 Temuan analisis': '9.1 Analysis findings', '9.2 Rekomendasi tindak lanjut': '9.2 Follow-up recommendations', '10. Landasan dan Referensi': '10. Basis and References', '10.1 Landasan hukum': '10.1 Legal basis', '10.2 Referensi keilmuan': '10.2 Scientific references'
};

const poin = (s) => s.replace(/(\d)\.(\d{3})\b/g, '$1,$2').replace(/(\d),(\d)/g, '$1.$2');
const bulan = (s) => s.replace(/\b(Januari|Februari|Maret|Mei|Juni|Juli|Agustus|Oktober|Desember)\b/g, (x) => BULAN[x]);

/* Pola teks tersusun (angka dan nama disisipkan oleh generator dokumen). */
const POLA = [
  [/^(\d[\d.]*) menit$/, (m) => `${poin(m[1])} minutes`],
  [/^Ke-(\d+) \(SAP (\d+) dari (\d+)\)$/, (m) => `Session ${m[1]} (SAP ${m[2]} of ${m[3]})`], [/^Ke-(\d+)$/, (m) => `Session ${m[1]}`],
  [/^(\d+) SAP \(pertemuan (\d+) sampai (\d+)\)$/, (m) => `${m[1]} SAPs (sessions ${m[2]} to ${m[3]})`],
  [/^([\d,.]+) SKS Teori$/, (m) => `${poin(m[1])} credits Theory`], [/^([\d,.]+) SKS Praktik$/, (m) => `${poin(m[1])} credits Practice`], [/^([\d,.]+) SKS (Teori|Praktik)(.*)$/, (m) => `${poin(m[1])} credits ${m[2] === 'Teori' ? 'Theory' : 'Practice'}${m[3]}`],
  [/^(\d+) × (\d+) Menit \((.+)\), total (\d+) menit per pertemuan$/, (m) => `${m[1]} × ${m[2]} Minutes (${m[3].replace('Tatap Muka', 'Face-to-face').replace('Praktik', 'Practice')}), total ${m[4]} minutes per session`],
  [/^Pertemuan ke-(\d+): (.+)$/, (m) => `Session ${m[1]}: ${baris(m[2])}`], [/^Pertemuan (\d+): (.+)$/, (m) => `Session ${m[1]}: ${baris(m[2])}`],
  [/^Mg ([\d, ]+)$/, (m) => `Wk ${m[1]}`], [/^(Kuis|Tugas|Laporan praktik dan observasi) \(Pertemuan (\d+)\)$/, (m) => `${{ Kuis: 'Quiz', Tugas: 'Assignment', 'Laporan praktik dan observasi': 'Practice report and observation' }[m[1]]} (Session ${m[2]})`],
  [/^(SUB-CPMK\d+) s\.d\. (SUB-CPMK\d+)$/, (m) => m[0].replace(/SUB-CPMK/g, 'SUB-CLO').replace('s.d.', 'to')],
  [/^Kurikulum (\d+) · Status RPS: (\w+)(.*?)· Dihasilkan dari KUREKAM\.$/, (m) => `Curriculum ${m[1]} · RPS status: ${STATUS[m[2]] || m[2]}${m[3].replace(/(\d{2})-(\d{2})-(\d{4})/, '$1-$2-$3')}· Generated by KUREKAM.`],
  [/^Perhatian: jumlah bobot penilaian ([\d,]+)%, seharusnya 100%\.$/, (m) => `Note: the total assessment weight is ${poin(m[1])}%, it should be 100%.`],
  [/^Distribusi bobot selaras dengan RPS\. Total bobot ([\d,]+)%, seharusnya 100%\.$/, (m) => `The weight distribution matches the RPS. Total weight ${poin(m[1])}%, it should be 100%.`],
  [/^Evaluasi (Tengah|Akhir) Semester \((UTS|UAS)\), mencakup (\d+) Sub-CPMK$/, (m) => `${m[1] === 'Tengah' ? 'Midterm' : 'Final'} Examination (${m[2]}), covering ${m[3]} Sub-CLOs`],
  [/^(\d+) poin$/, (m) => `${m[1]} points`], [/^Kriteria: (.+)\nTeknik: (.+)$/, (m) => `Criteria: ${sisaIstilah(m[1])}\nTechnique: ${({ Kuis: 'Quiz', Tugas: 'Assignment' })[m[2]] || sisaIstilah(m[2])}`],
  [/^Metode: (.+)$/, (m) => `Method: ${m[1]}`], [/^Bobot penilaian pertemuan ini: ([\d,]+)% dari nilai akhir$/, (m) => `Assessment weight of this session: ${poin(m[1])}% of the final score`],
  [/^• (Ujian tulis|Ujian praktik|Laporan) — Rubrik (K\d)$/, (m) => `• ${{ 'Ujian tulis': 'Written examination', 'Ujian praktik': 'Practical examination', Laporan: 'Report' }[m[1]]} — Rubric ${m[2]}`],
  [/^Kurikulum (\d{4})$/, (m) => `Curriculum ${m[1]}`], [/^\*\*(UTS|UAS)\*\*: (.+)$/, (m) => `**${m[1]}**: ${KAMUS[m[2]] || sisaIstilah(m[2])}`],
  [/^PROGRAM STUDI (.+)$/, (m) => `STUDY PROGRAM OF ${(() => { const k = Object.keys(PRODI).find(x => x.toLowerCase() === m[1].toLowerCase()); return k ? PRODI[k].toUpperCase() : m[1]; })()}`]
];

const SAMPUL = { 'KEMENTERIAN ENERGI DAN SUMBER DAYA MINERAL': 'MINISTRY OF ENERGY AND MINERAL RESOURCES', 'BADAN PENGEMBANGAN SUMBER DAYA MANUSIA ENERGI DAN SUMBER DAYA MINERAL': 'ENERGY AND MINERAL RESOURCES HUMAN RESOURCES DEVELOPMENT AGENCY', 'POLITEKNIK ENERGI DAN MINERAL AKAMIGAS': 'AKAMIGAS ENERGY AND MINERAL POLYTECHNIC' };

/* Sisa istilah teknik penilaian, rubrik, dan label pustaka yang dihasilkan dari kode. */
const EXTRA = {
  'Pustaka Utama': 'Main References', 'Pustaka Pendukung': 'Supporting References',
  'K1. Rubrik Penilaian Ujian Tulis': 'K1. Written Examination Rubric', 'K3. Rubrik Penilaian Presentasi': 'K3. Presentation Assessment Rubric',
  'K4. Rubrik Penilaian Unjuk Kerja Praktik': 'K4. Practical Performance Assessment Rubric', 'K5. Rubrik Penilaian Tes Lisan dan Diskusi': 'K5. Oral Test and Discussion Assessment Rubric',
  'K6. Rubrik Penilaian Partisipasi dan Observasi Sikap': 'K6. Participation and Attitude Observation Assessment Rubric',
  'Nilai = Σ (skor aspek ÷ 4 × bobot aspek). Pelanggaran kejujuran akademik diproses sesuai peraturan akademik.': 'Score = Σ (aspect score ÷ 4 × aspect weight). Academic dishonesty is handled according to the academic regulations.',
  'Nilai = Σ (skor aspek ÷ 4 × bobot aspek). Pelanggaran K3 berat dapat menggugurkan penilaian sesi tersebut.': 'Score = Σ (aspect score ÷ 4 × aspect weight). A serious safety (K3) violation may void the assessment of that session.',
};
const ISTILAH = [[/Laporan praktik dan observasi/g, 'Practical report and observation'], [/Ujian praktik/g, 'Practical examination'], [/Ujian tertulis/g, 'Written examination'], [/Partisipasi dan observasi/g, 'Participation and observation'], [/Unjuk kerja praktik/g, 'Practical performance'], [/Unjuk kerja/g, 'Practical performance'], [/Ujian Tulis/g, 'Written Exam'], [/Tes tulis/g, 'Written test'], [/Tes lisan/g, 'Oral test'], [/Laporan/g, 'Report'], [/Presentasi/g, 'Presentation'], [/Observasi/g, 'Observation'], [/Partisipasi/g, 'Participation'], [/Rubrik/g, 'Rubric'], [/Kriteria/g, 'Criteria'], [/Teknik/g, 'Technique'], [/Kuis/g, 'Quiz'], [/Tugas/g, 'Assignment']];
const PEMBATAS = /^(?:(?:Kriteria|Teknik|Criteria|Technique|UTS|UAS):\s*)?(?:(?:Rubrik K\d(?: \((?:[^()]+)\))?|Laporan praktik dan observasi|Partisipasi dan observasi|Unjuk kerja(?: praktik)?|Tes tulis|Tes lisan|Laporan|Presentasi|Observasi|Partisipasi|Ujian Tulis|Kuis|Tugas|Written Exam|Written exam|Report|[·,]|\s+|dan)+)$/;
const sisaIstilah = (t) => ISTILAH.reduce((x, [re, en]) => x.replace(re, en), t).replace(/ dan /g, ' and ');
function baris(s) {
  const lepas = s.trim();
  if (!lepas) return s;
  const tebal = lepas.match(/^\*\*(.+)\*\*$/);
  if (tebal) return `**${baris(tebal[1])}**`;
  if (KAMUS[lepas] != null) return s.replace(lepas, KAMUS[lepas]);
  if (KAMUS_TETAP[lepas] != null) return s.replace(lepas, KAMUS_TETAP[lepas]);
  if (KAMUS_TETAP2[lepas] != null) return s.replace(lepas, KAMUS_TETAP2[lepas]);
  for (const [re, f] of POLA_TETAP) { const m = lepas.match(re); if (m) return s.replace(lepas, f(m)); }
  if (EXTRA[lepas] != null) return s.replace(lepas, EXTRA[lepas]);
  if (KAMUS_TAMBAH[lepas] != null) return s.replace(lepas, KAMUS_TAMBAH[lepas]);
  for (const [re, f] of POLA_TAMBAH) { const m = lepas.match(re); if (m) return s.replace(lepas, f(m)); }
  const ses = lepas.match(/^Session (\d+): (.+)$/); if (ses) { const d = baris(ses[2]); if (d !== ses[2]) return s.replace(lepas, `Session ${ses[1]}: ${d}`); }
  const nomor = lepas.match(/^(\d+\.\s+|–\s+)(.+)$/s);
  if (nomor) { const d = baris(nomor[2]); if (d !== nomor[2]) return s.replace(lepas, nomor[1] + d); }
  if (SAMPUL[lepas] != null) return s.replace(lepas, SAMPUL[lepas]);
  for (const [re, f] of POLA) { const m = lepas.match(re); if (m) return s.replace(lepas, f(m)); }
  if (PEMBATAS.test(lepas)) return s.replace(lepas, sisaIstilah(lepas));
  return bulan(s);
}
/** Terjemahkan satu teks sel atau paragraf; teks bertingkat baris diterjemahkan per baris bila tidak cocok utuh. */
const sisa = (x) => x.replace(/Pertemuan (\d+)/g, 'Session $1').replace(/topik pertemuan ini/g, 'the topic of this session');
export function teksInggris(t) {
  if (typeof t !== 'string' || !t) return t;
  const utuh = baris(t), hasil = utuh !== t ? utuh : t;
  if (hasil.includes('\n')) return sisa(hasil.split('\n').map(baris).join('\n'));
  return sisa(hasil);
}
/** Salinan blok dokumen dengan semua teks tetap diterjemahkan ke bahasa Inggris. */
export function inggris(blocks) {
  return blocks.map(b => {
    const n = { ...b };
    if (typeof n.t === 'string') n.t = teksInggris(n.t);
    if (n.rows) n.rows = n.rows.map(row => row.map(c => typeof c === 'string' ? teksInggris(c) : c && typeof c === 'object' && typeof c.t === 'string' ? { ...c, t: teksInggris(c.t) } : c));
    return n;
  });
}
