/* KUREKAM · Rambu visi, tujuan, dan profil lulusan prodi (fungsi murni, tanpa DOM).
   Rantai keselarasan: visi dan misi institusi -> visi keilmuan prodi -> tujuan prodi -> profil lulusan -> CPL.
   Semua temuan berupa anjuran (kuning), tidak mengunci gerbang. */

/* Misi PEM Akamigas (halaman visi dan misi institusi, dibaca 8 Des 2026). Ringkasan di sini hanya untuk pilihan di formulir. */
export const VISI_PT_TEKS = 'Menjadi Politeknik Energi dan Mineral Terbaik di Indonesia serta Berstandar Internasional.';
export const MISI_PT = [
  { k: '1', ringkas: 'Pendidikan vokasi berstandar internasional', teks: 'Menyelenggarakan dan mengembangkan pendidikan vokasi dengan kurikulum, metode pembelajaran, sarana dan prasarana, serta dosen berstandar internasional.' },
  { k: '2', ringkas: 'Penelitian dan pengembangan iptek', teks: 'Berperan aktif dalam penelitian dan pengembangan ilmu pengetahuan dan teknologi di bidang energi dan sumber daya mineral yang berwawasan lingkungan.' },
  { k: '3', ringkas: 'Pengabdian kepada masyarakat', teks: 'Berperan aktif dalam kegiatan pengabdian kepada masyarakat.' },
  { k: '4', ringkas: 'Lulusan siap kerja dan bersaing global', teks: 'Menyiapkan sumber daya manusia yang siap kerja, terampil, profesional dan bermartabat serta mampu bersaing di pasar global di bidang energi dan sumber daya mineral.' }
];
/* kata kunci visi institusi; visi prodi memuat sedikitnya satu */
export const KATA_VISI_PT = ['unggul', 'terbaik', 'internasional', 'berstandar', 'standar'];
const KATA_UMUM = ['teknik', 'teknologi', 'dan', 'program', 'studi', 'diploma', 'sarjana', 'terapan', 'tiga', 'empat', 'bidang', 'dari', 'untuk', 'yang'];

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
export const tujuanOf = (p) => (Array.isArray(p && p.tujuan) ? p.tujuan : []);
/* kata bidang dari nama prodi, tanpa kata umum */
export const kataBidang = (nama) => [...new Set(norm(nama).split(' ').filter(w => (w.length >= 3 || /\d/.test(w)) && !KATA_UMUM.includes(w)))];
/* visi memuat angka atau tahun */
export const adaAngka = (t) => /\d/.test(String(t || ''));

/* Periksa satu prodi. Mengembalikan daftar {kode, judul, ket, tindak}. */
export function cekVisiTujuan(S, pid) {
  const p = (S.prodi || []).find(x => x.id === pid); if (!p) return [];
  const pl = (S.pl || []).filter(x => x.prodi === pid), cpl = (S.cpl || []).filter(x => x.prodi === pid), tj = tujuanOf(p);
  const v = String(p.visiKeilmuan || '').trim(), vn = norm(v), out = [];
  const tambah = (kode, judul, ket, tindak) => out.push({ kode, judul, ket, tindak });
  if (!v) tambah('VIS-01', 'Visi keilmuan prodi belum diisi', 'Tanpa visi keilmuan, tujuan dan profil lulusan tidak punya acuan.', 'Isi visi keilmuan di menu Visi dan Profil Lulusan.');
  else {
    if (adaAngka(v)) tambah('VIS-02', 'Visi memuat angka atau tahun', 'Visi adalah arah jangka panjang yang tidak berubah tiap evaluasi. Angka dan tahun membuat visi cepat usang dan sulit dinilai.', 'Hapus angka atau tahun dari visi. Pindahkan target terukur ke tujuan prodi (kolom Target dan tahun).');
    const kb = kataBidang(p.nama);
    if (kb.length && !kb.some(w => vn.includes(w))) tambah('VIS-03', 'Visi tidak menyebut bidang sesuai nama prodi', `Nama prodi ${p.nama}. Visi sebaiknya memuat bidangnya (mis. ${kb.slice(0, 3).join(', ')}).`, 'Tulis bidang keilmuan prodi dalam visi, selaras dengan nama prodi.');
    if (!KATA_VISI_PT.some(w => vn.includes(w))) tambah('VIS-04', 'Visi belum searah dengan visi institusi', 'Visi institusi menekankan unggul atau terbaik dan berstandar internasional.', 'Gunakan salah satu kata kunci visi institusi (unggul, terbaik, berstandar internasional) dalam visi prodi.');
  }
  if (!tj.length) tambah('VIS-05', 'Tujuan prodi belum dirumuskan', 'Tujuan menjabarkan visi menjadi sasaran yang bisa dievaluasi, dan menghubungkan prodi dengan misi institusi.', 'Tambah 3 sampai 5 tujuan di menu Visi dan Profil Lulusan.');
  tj.forEach((t, i) => {
    const no = `T${i + 1}`;
    if (!(t.misiPt || []).length) tambah('VIS-06', `Tujuan ${no} belum dikaitkan ke misi institusi`, 'Setiap tujuan prodi harus turunan dari sedikitnya satu misi institusi.', `Pilih misi institusi untuk tujuan ${no}.`);
    if (!pl.some(x => (x.tujuan || []).includes(t.id))) tambah('VIS-07', `Tujuan ${no} belum dicapai profil lulusan mana pun`, 'Tujuan tanpa profil lulusan tidak punya jalur sampai ke CPL dan mata kuliah.', `Pada profil lulusan terkait, pilih tujuan ${no}.`);
  });
  if (tj.length) pl.filter(x => !(x.tujuan || []).some(id => tj.some(t => t.id === id))).forEach(x => tambah('VIS-08', `Profil lulusan ${x.kode} belum dikaitkan ke tujuan prodi`, 'Setiap profil lulusan harus menjawab sedikitnya satu tujuan prodi.', `Buka profil lulusan ${x.kode} lalu pilih tujuannya.`));
  pl.filter(x => !cpl.some(c => (c.pl || []).includes(x.id))).forEach(x => tambah('VIS-09', `Profil lulusan ${x.kode} belum didukung CPL`, 'Profil lulusan yang tidak punya CPL tidak dapat dicapai lewat kurikulum.', `Kaitkan CPL ke ${x.kode} di menu CPL.`));
  return out;
}
