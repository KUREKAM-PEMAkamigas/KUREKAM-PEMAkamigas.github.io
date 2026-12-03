/* KUREKAM · Evaluasi Sub-CPMK: bahan evaluasi prodi dan dosen (bukan nilai resmi mahasiswa).
   Kolom nilai dicocokkan ke komponen penilaian di RPS (menurut nama); tiap komponen terikat pada pertemuan dan Sub-CPMK-nya.
   Skor Sub-CPMK mahasiswa = rata-rata berbobot nilai kolom yang mengukur Sub-CPMK itu. Fungsi murni: tidak menyentuh basis data. */
import { cocokKomponen } from './rpsnilai.js';

const pertama = (t) => String(t || '').split(/[;\n,]/)[0].trim().slice(0, 32);

/** Komponen penilaian RPS beserta Sub-CPMK yang diukurnya: [{nama, w:{subId:bobot}, pert:[m]}]. */
export function komponenSub(S, mkId) {
  const r = S.rps.find(x => x.mk === mkId); if (!r || !r.pertemuan) return [];
  const sub = (id) => S.sub.find(s => s.id === id), idx = {}, out = [];
  r.pertemuan.filter(p => +p.bobot > 0).forEach(p => {
    const nama = p.ujian || pertama(p.asesmen) || `Penilaian P${p.m}`;
    const c = idx[nama] || (idx[nama] = { nama, w: {}, pert: [] }); if (!out.includes(c)) out.push(c);
    c.pert.push(p.m);
    const subs = (p.sub || []).map(sub).filter(Boolean), tot = subs.reduce((a, s) => a + (+s.bobot || 1), 0) || 1;
    subs.forEach(s => { c.w[s.id] = (c.w[s.id] || 0) + (+p.bobot) * (+s.bobot || 1) / tot; });
  });
  return out;
}

/** Hitung skor per Sub-CPMK dari dokumen nilai (kur_nilai) satu MK. Mengembalikan {sub:[{id,n,rata,lulus,persen}], kolomTakTerkait:[nama], mhs}. */
export function hitungSub(S, mkId, docs, ambang) {
  const komp = komponenSub(S, mkId), acc = {}, tak = new Set(); let mhs = 0;
  docs.forEach(d => {
    const peta = (d.kolom || []).map(n => cocokKomponen(n, komp));
    (d.kolom || []).forEach((n, j) => { if (!peta[j]) tak.add(n); });
    (d.mhs || []).forEach(m => {
      mhs++;
      const s = {}, b = {};
      peta.forEach((c, j) => { if (!c || m.v[j] == null) return; Object.keys(c.w).forEach(id => { s[id] = (s[id] || 0) + c.w[id] * m.v[j]; b[id] = (b[id] || 0) + c.w[id]; }); });
      Object.keys(s).forEach(id => { const skor = s[id] / b[id], x = acc[id] || (acc[id] = { id, n: 0, jum: 0, lulus: 0 }); x.n++; x.jum += skor; if (skor >= ambang) x.lulus++; });
    });
  });
  const sub = Object.values(acc).map(x => ({ id: x.id, n: x.n, rata: x.jum / x.n, lulus: x.lulus, persen: x.lulus / x.n * 100 }));
  return { sub, kolomTakTerkait: [...tak], mhs };
}
