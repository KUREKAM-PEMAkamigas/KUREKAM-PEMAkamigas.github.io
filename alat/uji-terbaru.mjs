/* Uji nilai terbaru dan penanda mengulang: node alat/uji-terbaru.mjs */
import { urutSmt, angkatanNormal, mengulang } from '../assets/js/nilaicpl.js';
import { digantikan, rekapTanpa } from '../assets/js/rapor.js';
let gagal = 0; const ok = (c, t) => { if (!c) { gagal++; console.log('GAGAL', t); } else console.log('lulus', t); };
ok(angkatanNormal('Ganjil 2026/2027', 5) === 2024, 'Ganjil 2026 semester 5 = angkatan 2024');
ok(angkatanNormal('Genap 2026/2027', 6) === 2024, 'Genap 2026 semester 6 = angkatan 2024');
ok(angkatanNormal('Ganjil 2026/2027', 7) === 2023, 'Ganjil 2026 semester 7 = angkatan 2023');
ok(mengulang('2023', 2024) && !mengulang('2024', 2024) && !mengulang('?', 2024) && !mengulang('2023', null), 'penanda mengulang');
ok(urutSmt('Genap 2025/2026') > urutSmt('Ganjil 2025/2026') && urutSmt('Ganjil 2026/2027') > urutSmt('Genap 2025/2026'), 'urutan semester');
const docs = [{ id: 'a', mk: 'M', smt: 'Ganjil 2025/2026', mhs: [{ nim: '231' }, { nim: '241' }] }, { id: 'b', mk: 'M', smt: 'Ganjil 2026/2027', mhs: [{ nim: '231' }, { nim: '242' }] }];
const g = digantikan(docs);
ok(g.a.has('231') && !g.a.has('241') && g.b.size === 0, 'NIM yang mengulang digantikan di semester lama');
const S = { cpmk: [{ id: 'C1', mk: 'M', cpl: ['L1'] }], sub: [] };
const doc = { mk: 'M', kelas: 'A', kolom: ['UAS'], peta: { UAS: { cpmk: 'C1', bobot: 1 } }, mhs: [{ nim: '231', v: [40] }, { nim: '241', v: [80] }] };
const r = rekapTanpa(S, doc, new Set(['231']), 65, 1, 2);
ok(r.length === 1 && r[0].angkatan === '2024' && r[0].n === 1 && r[0].lulus === 1, 'rekap tanpa NIM yang digantikan');
process.exit(gagal ? 1 : 0);
