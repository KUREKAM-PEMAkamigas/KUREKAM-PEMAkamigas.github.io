/* KUREKAM · Label antarmuka berbahasa Inggris pada laci formulir pertemuan dan Asisten RPS untuk jalur RPS Internasional.
   Hanya label dan kalimat bentukan program; isi yang diketik dosen tidak disentuh. */
const KAMUS = {
  'Tutup': 'Close', 'Batal': 'Cancel', 'Simpan': 'Save', 'Belum ada pilihan.': 'No options yet.',
  '1. Sub-CPMK yang dicapai': '1. Sub-CLOs achieved', 'Pastikan materi, metode, dan indikator di bawah sesuai dengan rumusan Sub-CPMK ini.': 'Make sure the materials, methods, and indicators below match the wording of this Sub-CLO.',
  '2. Indikator penilaian (satu kotak per indikator; tiga per Sub-CPMK, nomor otomatis)': '2. Assessment indicators (one box per indicator; three per Sub-CLO, numbered automatically)', 'Tambah indikator': 'Add indicator',
  '3. Teknik asesmen (pilih; kriteria atau rubrik mengikuti otomatis)': '3. Assessment technique (choose; criteria or rubric follow automatically)',
  'Tes tulis · Rubrik K1': 'Written test · Rubric K1', 'Laporan · Rubrik K2': 'Report · Rubric K2', 'Presentasi · Rubrik K3': 'Presentation · Rubric K3', 'Unjuk kerja · Rubrik K4': 'Practical performance · Rubric K4', 'Tes lisan · Rubrik K5': 'Oral test · Rubric K5', 'Partisipasi dan observasi · Rubrik K6': 'Participation and observation · Rubric K6',
  'Kriteria:': 'Criteria:', 'Teknik:': 'Technique:', 'Rubrik K1 (Ujian Tulis)': 'Rubric K1 (Written Exam)', 'Tes tulis': 'Written test',
  '4. Tatap muka (bentuk, metode, alokasi waktu TM, penugasan PT)': '4. Face-to-face (form, method, TM time allocation, PT assignment)', 'Tambah isian sendiri': 'Add own entry', 'Isi baris standar': 'Fill standard rows', 'atau pilih cepat:': 'or quick pick:',
  '5. Daring (bila ada)': '5. Online (if any)', '6. Materi Pembelajaran': '6. Learning Materials', 'Ketik, atau tempel dari RPS lama. Pustaka dipilih di kotak berikutnya, tidak perlu diketik di sini.': 'Type, or paste from an old RPS. References are chosen in the next box and need not be typed here.',
  '7. Daftar pustaka pertemuan ini (pilih dari daftar pustaka, lalu tulis babnya)': '7. References for this session (choose from the reference list, then write the chapter)', 'Tambah pustaka': 'Add reference', '8. Bobot penilaian (%)': '8. Assessment weight (%)',
  '9. Penelitian atau PKM yang diintegrasikan (pilih dari daftar pengampu)': '9. Research or community service integrated (choose from the lecturer list)', '10. Integrasi: dipakai sebagai': '10. Integration: used as', 'Pilih bentuk': 'Choose a form',
  'Bahan ajar': 'Teaching material', 'Studi kasus': 'Case study', 'Data praktikum': 'Practicum data', 'Proyek mahasiswa': 'Student project', 'Keterlibatan mahasiswa di PKM': 'Student involvement in community service', 'Lainnya (tulis sendiri)': 'Other (write your own)', 'Bila memilih Lainnya, tulis bentuknya': 'If Other is chosen, write the form',
  'Kaitan dengan materi (boleh kosong, terisi otomatis dari pilihan penelitian atau PKM)': 'Relation to the material (may be empty, filled automatically from the research or community service choice)',
  'SAP diisi terpisah': 'The SAP is filled in separately', 'lewat tombol pada kolom SAP di tabel RPS. Judul, Sub-CPMK, indikator, dan materi di sini otomatis menjadi dasar SAP, jadi tidak perlu diisi dua kali.': 'using the button in the SAP column of the RPS table. The title, Sub-CLOs, indicators, and materials here automatically become the basis of the SAP, so they need not be filled in twice.',
  'Daftar penelitian atau PKM pengampu masih kosong. Isi dulu di menu': 'The lecturer\'s research or community service list is still empty. Fill it in first in the menu', 'Penelitian & PKM Dosen': 'Lecturer Research & Community Service', '(bisa unggah Excel), lalu kembali ke sini.': '(Excel upload is possible), then return here.',
  'Contoh: Materi pengayaan, tugas proyek akhir': 'Example: enrichment material, final project assignment',
  'Asisten RPS': 'RPS Assistant', 'Butir': 'Item', 'Temuan': 'Finding', 'Saran pengisian': 'Filling suggestion', 'Perbaiki di': 'Fix in', 'Acuan': 'Reference', 'Status': 'Status', 'Dosen pengampu': 'Teaching lecturers', 'Sesuai': 'Compliant', 'Belum sesuai': 'Not yet compliant', 'Perlu perhatian': 'Needs attention', 'Terisi': 'Filled', 'Belum diisi': 'Not yet filled',
  'Komponen RPS menurut SN Dikti dan LAM Teknik butir 15': 'RPS components according to SN Dikti and LAM Teknik item 15', 'CPL yang dibebankan': 'PLOs assigned', 'Kurikulum OBE, IABEE kriteria 1 dan 2': 'OBE curriculum, IABEE criteria 1 and 2',
  'Kata kerja CPMK': 'CLO verbs', 'Semua CPMK memakai kata kerja operasional': 'All CLOs use operational verbs', 'Taksonomi Bloom, Buku Pedoman': 'Bloom\'s Taxonomy, Guidebook', 'CPMK terhubung ke CPL': 'CLOs linked to PLOs', 'Semua CPMK terhubung': 'All CLOs are linked',
  'Tingkat kognitif': 'Cognitive level', 'Bobot Sub-CPMK': 'Sub-CLO weight', 'Buku Pedoman Kurikulum 2027': 'Curriculum Guidebook 2027', 'Jumlah pertemuan': 'Number of sessions', '16 pertemuan': '16 sessions', 'UTS dan UAS': 'Midterm and final examinations',
  'Materi Pembelajaran': 'Learning Materials', 'Terisi di semua pertemuan': 'Filled in all sessions', 'Tatap muka (bentuk dan metode)': 'Face-to-face (form and method)', 'Indikator penilaian': 'Assessment indicators', 'Tulis bukti terukur ketercapaian Sub-CPMK.': 'Write measurable evidence of Sub-CLO attainment.',
  'Kriteria dan teknik asesmen': 'Assessment criteria and techniques', 'Indikator per Sub-CPMK': 'Indicators per Sub-CLO', 'Tulis tiga indikator untuk setiap Sub-CPMK, satu per baris. Bila satu pertemuan memuat dua Sub-CPMK, indikatornya enam.': 'Write three indicators for each Sub-CLO, one per line. If a session contains two Sub-CLOs, there are six indicators.',
  'Pertemuan terhubung Sub-CPMK': 'Sessions linked to Sub-CLOs', 'Semua terhubung': 'All linked', 'Sub-CPMK terjadwal': 'Sub-CLOs scheduled', 'Semua Sub-CPMK terjadwal': 'All Sub-CLOs are scheduled', 'Bobot Sub-CPMK menurut panduan': 'Sub-CLO weights according to the guide',
  'Tekan "Terapkan bobot panduan" pada laci Asisten. Bobot tidak dibagi rata, tetapi dihitung dari kedalaman Bloom dikali minggu efektif.': 'Press "Apply guide weights" in the Assistant drawer. Weights are not divided equally but calculated from Bloom depth multiplied by effective weeks.',
  'Terapkan bobot panduan, atau ubah level I/R/M atau porsi CPL pada menu Peta kurikulum.': 'Apply the guide weights, or change the I/R/M level or PLO share in the Curriculum Map menu.', 'Peta kurikulum': 'Curriculum map',
  'Porsi CPL pada MK (Top-Down)': 'PLO share in the course (Top-Down)', 'Matriks komponen × Sub-CPMK': 'Component × Sub-CLO matrix', 'Minggu efektif': 'Effective weeks', 'Bobot penilaian': 'Assessment weight', 'Deskripsi mata kuliah': 'Course description', 'Bahan kajian': 'Study materials', 'Bisa diisi otomatis lalu disunting.': 'Can be filled automatically and then edited.', 'Bahan kajian (menu CPMK & Sub-CPMK)': 'Study materials (CLO & Sub-CLO menu)',
  'Pustaka': 'References', 'Tulis pustaka utama dan pendukung. Asisten tidak mengarang pustaka.': 'Write the main and supporting references. The Assistant does not invent references.', 'Deskripsi Singkat MK': 'Course Description', 'Integrasi penelitian dan PKM': 'Research and community service integration',
  'SN Dikti standar proses, LAM Teknik (penelitian dan PkM)': 'SN Dikti process standard, LAM Teknik (research and community service)', 'Pembelajaran aktif': 'Active learning', 'Ada metode kasus, proyek, atau praktik': 'There are case, project, or practice methods', 'Karakter vokasi, IKU pembelajaran berbasis kasus dan proyek': 'Vocational character, KPI on case-based and project-based learning', 'SAP': 'SAP', 'SAP lengkap': 'SAP complete',
  'Isi otomatis menyusun kerangka sesuai aturan (16 pertemuan, sebaran Sub-CPMK, metode, asesmen, bobot, SAP). Pokok bahasan, pustaka, serta judul penelitian dan PKM tetap diisi dosen. Semua hasil bisa disunting dengan mengklik baris pertemuan.': 'Auto-fill builds the framework according to the rules (16 sessions, Sub-CLO distribution, methods, assessment, weights, SAP). Topics, references, and research and community service titles are still filled in by the lecturer. All results can be edited by clicking a session row.',
  'Isi otomatis bagian yang kosong': 'Auto-fill empty parts', 'Sesuaikan bobot ke 100%': 'Adjust weights to 100%', 'Terapkan bobot panduan': 'Apply guide weights', 'Susun ulang seluruh pertemuan': 'Rebuild all sessions'
};
const POLA = [
  [/^Pertemuan (\d+)( · (UTS|UAS))?$/, (m) => `Session ${m[1]}${m[2] || ''}`],
  [/^(.+) · durasi tatap muka (\d+) menit (teori|praktik)$/, (m, h) => `${m[1]} · face-to-face duration ${m[2]} minutes ${m[3] === 'teori' ? 'theory' : 'practice'}`],
  [/^· (CPMK\d+) · bobot ([\d,.]+)%$/, (m) => `· ${m[1]} · weight ${m[2]}%`],
  [/^(\d+) sesuai$/, (m) => `${m[1]} compliant`], [/^(\d+) perlu perhatian$/, (m) => `${m[1]} need attention`], [/^(\d+) belum sesuai$/, (m) => `${m[1]} not yet compliant`],
  [/^(\d+) penugasan$/, (m) => `${m[1]} assignment${m[1] === '1' ? '' : 's'}`], [/^(\d+) CPL$/, (m) => `${m[1]} PLO${m[1] === '1' ? '' : 's'}`], [/^(\d+) pertemuan terintegrasi$/, (m) => `${m[1]} integrated sessions`],
  [/^(.+) · semester (\d+) · (\d+)T \+ (\d+)P$/, (m) => `${m[1]} · semester ${m[2]} · ${m[3]}T + ${m[4]}P`],
  [/^Tertinggi (\w+), anjuran semester (\d+) (\w+) sampai (\w+)$/, (m) => `Highest ${m[1]}, recommendation for semester ${m[2]} ${m[3]} to ${m[4]}`],
  [/^Total ([\d,.]+)%$/, (m) => `Total ${m[1]}%`], [/^UTS pertemuan (\d+), UAS pertemuan (\d+)$/, (m) => `Midterm in session ${m[1]}, final in session ${m[2]}`],
  [/^(\d+) pertemuan di luar UTS dan UAS$/, (m) => `${m[1]} sessions excluding the midterm and final examinations`],
  [/^Kosong di pertemuan (.+)$/, (m) => `Empty in sessions ${m[1]}`], [/^Kurang dari 3 indikator di pertemuan (.+)$/, (m) => `Fewer than 3 indicators in sessions ${m[1]}`],
  [/^Sesuai porsi CPL: (.+)$/, (m) => `Matches the PLO share: ${m[1]}`], [/^Sesuai: Sj × Wj, jumlah tepat 100% \(mode Top-Down\)$/, () => 'Compliant: Sj × Wj, total exactly 100% (Top-Down mode)'],
  [/^Seimbang: jumlah baris = bobot Sub-CPMK, jumlah kolom = bobot komponen \((\d+) komponen\)$/, (m) => `Balanced: row totals = Sub-CLO weights, column totals = component weights (${m[1]} components)`],
  [/^(\d+) Sub-CPMK belum sesuai skor Bloom × minggu efektif \(mode Top-Down\): (.+)$/, (m) => `${m[1]} Sub-CLOs do not yet match the Bloom score × effective weeks (Top-Down mode): ${m[2].replace(/seharusnya/g, 'should be')}`],
  [/^Jumlah bobot CPMK tidak sama dengan porsi CPL: (.+)$/, (m) => `The CLO weights do not match the PLO share: ${m[1].replace(/seharusnya/g, 'should be')}`],
  [/^\+ Bentuk: (.+)$/, (m) => `+ Form: ${m[1]}`], [/^\+ Metode: (.+)$/, (m) => `+ Method: ${m[1]}`],
  [/^(.+) dinilai dengan Rubrik (K\d) \((.+)\)$/, (m) => `${({ 'Tes tulis': 'Written test', Laporan: 'Report', Presentasi: 'Presentation', 'Unjuk kerja': 'Practical performance', 'Tes lisan': 'Oral test', 'Partisipasi dan observasi': 'Participation and observation' })[m[1]] || m[1]} is assessed with Rubric ${m[2]} (${({ 'Rubrik Penilaian Ujian Tulis': 'Written Examination Rubric', 'Rubrik Penilaian Laporan (Praktikum atau Tugas)': 'Report Assessment Rubric (Practicum or Assignment)', 'Rubrik Penilaian Presentasi': 'Presentation Assessment Rubric', 'Rubrik Penilaian Unjuk Kerja Praktik': 'Practical Performance Assessment Rubric', 'Rubrik Penilaian Tes Lisan dan Diskusi': 'Oral Test and Discussion Assessment Rubric', 'Rubrik Penilaian Partisipasi dan Observasi Sikap': 'Participation and Attitude Observation Assessment Rubric' })[m[3]] || m[3]})`]
];
const ganti = (t) => { const k = t.trim(); if (!k) return null; if (KAMUS[k]) return t.replace(k, KAMUS[k]); for (const [re, f] of POLA) { const m = k.match(re); if (m) return t.replace(k, f(m)); } return null; };
export function inggriskanLaci(akar) {
  const w = document.createTreeWalker(akar, NodeFilter.SHOW_TEXT), simpul = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) if (n.parentElement && !n.parentElement.closest('textarea, input, select, script, style')) simpul.push(n);
  simpul.forEach(n => { const t = ganti(n.nodeValue); if (t != null) n.nodeValue = t; });
  akar.querySelectorAll('option').forEach(o => { const x = ganti(o.textContent); if (x != null) o.textContent = x; });
  akar.querySelectorAll('[placeholder], [title]').forEach(e => {
    const p = e.getAttribute('placeholder'), t = e.getAttribute('title');
    if (p) { const x = ganti(p); if (x != null) e.setAttribute('placeholder', x); }
    if (t) { const x = ganti(t); if (x != null) e.setAttribute('title', x); }
  });
}
let pengamat = null, tunda = null;
/** Pasang pengamat pada laci: setiap laci yang terbuka saat jalur Internasional diinggriskan. */
export function pasangLaciInggris(aktif) {
  if (pengamat) return;
  pengamat = new MutationObserver(() => {
    if (!aktif()) return;
    const d = document.getElementById('drawer'); if (!d || tunda) return;
    tunda = setTimeout(() => { tunda = null; const x = document.getElementById('drawer'); if (x) inggriskanLaci(x); }, 60);
  });
  pengamat.observe(document.body, { childList: true, subtree: true });
}
