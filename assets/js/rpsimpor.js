/* KUREKAM · Impor RPS dari berkas Word (format FM-BPPAK.01-06).
   Berkas dibaca di peramban (tanpa pustaka luar, tanpa dikirim ke server), hasilnya ditampilkan sebagai draf untuk ditinjau. */
import { DB } from './db.js';
import { S, ctx, can, save, saveMany, remove, rerender, esc, icon, toast, openDrawer, addLog, uid } from './app.js';
import { prodiTag } from './views/ui.js';
import { mkTanpaCpl, kodeBerikut, dosenTerkunci, dosenUtamaMk, rpsSudahDiunggah, mkPunyaInt, dosenKelasInt } from './rules.js';
import { asesmenBersih } from './rubrik.js';
import { pecahPustaka, gabungUtama, gabungPend, pecahBahan, gabungBahan } from './rpsisi.js';
import { bacaRpsLama, terapkanPeta, BIDANG } from './rpslama.js';
import { kosong } from './impor.js';
import { titikOtomatis } from './pulih.js';

const norm = (s) => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
const rapi = (s) => String(s == null ? '' : s).replace(/ /g, ' ').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
const satu = (s) => rapi(s).replace(/\n+/g, ' ');

/* ---------- membuka .docx (zip) tanpa pustaka ---------- */
async function bacaZipEntri(buf, nama) {
  const v = new DataView(buf), u8 = new Uint8Array(buf);
  let e = u8.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Berkas bukan format Word (.docx) yang valid.');
  const n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true);
  for (let i = 0; i < n; i++) {
    const met = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), el = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
    const nm = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl));
    if (nm === nama) {
      const lh = off, dstart = lh + 30 + v.getUint16(lh + 26, true) + v.getUint16(lh + 28, true), data = u8.subarray(dstart, dstart + csize);
      if (met === 0) return new TextDecoder().decode(data);
      const ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter(); w.write(data); w.close();
      return new TextDecoder().decode(await new Response(ds.readable).arrayBuffer());
    }
    p += 46 + nl + el + cl;
  }
  throw new Error('Isi dokumen Word tidak ditemukan.');
}

/** Semua baris tabel pada dokumen, tiap baris berupa daftar teks sel. */
function barisTabel(xml) {
  const d = new DOMParser().parseFromString(xml, 'application/xml'), W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const kids = (el, tag) => Array.from(el.childNodes).filter(n => n.localName === tag && n.namespaceURI === W);
  const par = (p) => { let t = ''; const walk = (n) => { for (const c of n.childNodes) { if (c.namespaceURI !== W) continue; if (c.localName === 't') t += c.textContent; else if (c.localName === 'tab') t += ' '; else if (c.localName === 'br') t += '\n'; else walk(c); } }; walk(p); return t; };
  const rows = [];
  const body = d.getElementsByTagNameNS(W, 'body')[0];
  kids(body, 'tbl').forEach(tb => kids(tb, 'tr').forEach(tr => rows.push(kids(tr, 'tc').map(tc => rapi(kids(tc, 'p').map(par).join('\n'))))));
  return rows;
}

/** Isi dokumen berurutan: paragraf dan tabel (sel gabungan diratakan: gridSpan diulang kosong, vMerge lanjutan kosong). */
export async function bacaDokumenDocx(file) {
  const buf = await file.arrayBuffer(), xml = await bacaZipEntri(buf, 'word/document.xml');
  const d = new DOMParser().parseFromString(xml, 'application/xml'), W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const kids = (el, tag) => Array.from(el.childNodes).filter(n => n.localName === tag && n.namespaceURI === W);
  const par = (p) => { let t = ''; const walk = (n) => { for (const c of n.childNodes) { if (c.namespaceURI !== W) continue; if (c.localName === 't') t += c.textContent; else if (c.localName === 'tab') t += ' '; else if (c.localName === 'br') t += '\n'; else walk(c); } }; walk(p); return t; };
  const body = d.getElementsByTagNameNS(W, 'body')[0], blok = [];
  Array.from(body.childNodes).forEach(n => {
    if (n.namespaceURI !== W) return;
    if (n.localName === 'p') { const t = par(n); if (rapi(t)) blok.push({ k: 'p', t }); }
    else if (n.localName === 'tbl') {
      const grid = [];
      kids(n, 'tr').forEach(tr => { const row = []; kids(tr, 'tc').forEach(tc => { const pr = kids(tc, 'tcPr')[0], gs = pr && kids(pr, 'gridSpan')[0], vm = pr && kids(pr, 'vMerge')[0]; const span = gs ? +gs.getAttributeNS(W, 'val') || 1 : 1; const lanjut = vm && vm.getAttributeNS(W, 'val') !== 'restart'; const t = lanjut ? '' : rapi(kids(tc, 'p').map(par).join('\n')); row.push(t); for (let i = 1; i < span; i++) row.push(''); }); grid.push(row); });
      blok.push({ k: 'tbl', grid });
    }
  });
  return blok;
}

const kodeProdi = (raw) => { const s = norm(raw); const p = S.prodi.find(x => norm(x.id) === s || norm(x.nama) === s); if (p) return p.id; if (s === 'lg' || s === 'lo' || /logistik/.test(s)) return 'LG'; if (/produksi/.test(s)) return 'TP'; if (/pengolahan/.test(s)) return 'TO'; if (/instrumentasi/.test(s)) return 'TI'; if (/mesin/.test(s)) return 'TM'; return null; };
const angka = (s) => { const m = String(s || '').replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? +m[0] : 0; };

/** Mengurai satu berkas RPS menjadi objek terstruktur. */
export async function bacaRps(file) {
  const buf = await file.arrayBuffer(), xml = await bacaZipEntri(buf, 'word/document.xml'), R = barisTabel(xml);
  const o = { file: file.name, cpl: [], cpmk: [], sub: [], korelasi: [], minggu: [], ujian: [], peringatan: [], deskripsi: '', bahan: '', pustaka: '', pengampu: '', syarat: '', prodiTeks: '' };
  const ada = (r, re) => r.some(c => re.test(c));
  for (let i = 0; i < R.length; i++) {
    const r = R[i], j = r.filter(c => c);
    if (!j.length) continue;
    if (!o.prodiTeks) { const x = j.find(c => /program studi/i.test(c)); if (x) o.prodiTeks = satu(x.match(/program studi[^\n]*/i)[0]); }
    if (r[0] && /^mata kuliah \(mk\)/i.test(r[0]) && R[i + 1]) {
      /* baris isi = baris pertama sesudah judul yang memuat kode MK (baris "Teori | Praktikum" dilewati) */
      const isi = R.slice(i + 1, i + 4).find(x => x.some(c => /^[A-Za-z]{2,4}\d{3,5}$/.test(satu(c)))) || R[i + 1];
      const d = isi.filter(c => c !== ''); o.nama = satu(d[0] || ''); o.kode = (d.find(c => /^[A-Za-z]{2,4}\d{3,5}$/.test(satu(c))) || '').trim(); o.rumpun = satu(d[2] || '');
      const idx = d.findIndex(c => /^[A-Za-z]{2,4}\d{3,5}$/.test(satu(c))); const ang = d.slice(idx + 2).filter(c => /^\d+([.,]\d+)?$/.test(satu(c)));
      o.T = angka(ang[0]); o.P = angka(ang[1]); o.smt = angka(ang[2]); o.tgl = satu(d[d.length - 1] || '');
    }
    const kj = j.findIndex(c => /^cpl-?\s*\d+(-\s*[a-z]{1,2}\d+)*$/i.test(satu(c))); if (kj >= 0 && j[kj + 1] && j[kj + 1].length > 15) o.cpl.push({ kode: satu(j[kj]).toUpperCase().replace(/\s+/g, ''), teks: satu(j[kj + 1]) });
    const kc = j.findIndex(c => /^cpmk-?\s*\d+$/i.test(satu(c))); if (kc >= 0 && j[kc + 1] && j[kc + 1].length > 25) o.cpmk.push({ kode: satu(j[kc]).toUpperCase(), teks: satu(j[kc + 1]) });
    const ks = j.findIndex(c => /^sub-?\s*cpmk-?\s*\d+$/i.test(satu(c))); if (ks >= 0 && j[ks + 1] && j[ks + 1].length > 25) o.sub.push({ kode: satu(j[ks]).replace(/\s+/g, '').replace(/^sub-?cpmk-?/i, 'Sub-CPMK-'), teks: satu(j[ks + 1]).replace(/\s*\((?:[CPA]\d(?:,\s*)?)+\)(\s*\.?)$/, '$1') });
    /* korelasi CPMK terhadap Sub-CPMK */
    if (r.filter(c => /^sub-?\s*cpmk-?\s*\d+$/i.test(satu(c))).length >= 2) o._kh = r.map(c => (satu(c).match(/^sub-?\s*cpmk-?\s*(\d+)$/i) || [])[1] || null);
    else if (o._kh && j.length > 1 && /^cpmk-?\s*\d+$/i.test(satu(j[0])) && r.some(c => /[✓✔vV√]/.test(c))) o.korelasi.push({ cpmk: satu(j[0]).toUpperCase().replace(/^CPMK-?/, ''), sub: r.map((c, x) => /[✓✔√]/.test(c) && o._kh[x] ? o._kh[x] : null).filter(Boolean) });
    /* tabel portofolio penilaian (unduhan KUREKAM): kolom CPL dan CPMK menunjukkan CPL yang didukung tiap CPMK */
    if (/^mg$/i.test(satu(r[0])) && /^cpl$/i.test(satu(r[1] || '')) && /^cpmk$/i.test(satu(r[2] || ''))) { o._pf = { cpl: '' }; continue; }
    if (o._pf) { if (!/^\d{1,2}$/.test(satu(r[0]))) o._pf = null; else { if (satu(r[1])) o._pf.cpl = satu(r[1]); const kc = (satu(r[2] || '').match(/^cpmk-?\s*0*(\d+)$/i) || [])[1]; if (kc && o._pf.cpl) { o.cpmkCpl = o.cpmkCpl || {}; (o.cpmkCpl[+kc] = o.cpmkCpl[+kc] || []).includes(o._pf.cpl) || o.cpmkCpl[+kc].push(o._pf.cpl); } continue; } }
    const isiSel = (x) => /^\.{3,}$/.test(satu(x)) ? '' : rapi(x || '');
    if (/^d[ei]s?kripsi/i.test(r[0])) o.deskripsi = isiSel(r[1]);
    if (/^bahan kajian/i.test(r[0])) o.bahan = isiSel(r[1]);
    if (/^dosen pengampu/i.test(r[0])) o.pengampu = satu(isiSel(r[1]));
    if (/^mata ?kuliah syarat/i.test(r[0])) o.syarat = satu(r[1] || '').replace(/^-$/, '');
    /* pustaka: isi di sel sebelah judul (format unduhan KUREKAM) atau di baris-baris sesudah judul (format lama) */
    if (/^pustaka/i.test(r[0])) {
      o._pus = true; const v = isiSel(r[1]);
      if (v && !/^(utama|pendukung):?$/i.test(satu(v))) o.pustaka += (/pendukung/i.test(r[0]) ? 'Pendukung:\n' : /utama/i.test(r[0]) ? 'Utama:\n' : '') + v + '\n';
    } else if (o._pus && !/^dosen pengampu/i.test(r[0])) { const t = j.join('\n'); if (/^(utama|pendukung):?$/i.test(satu(t))) o.pustaka += (o.pustaka ? '\n' : '') + satu(t).replace(':', '') + ':\n'; else o.pustaka += rapi(t) + '\n'; }
    if (/^dosen pengampu/i.test(r[0])) o._pus = false;
    /* tabel 16 pertemuan */
    const ujianBaris = /^\d{1,2}$/.test(satu(r[0])) && /^\s*(\*\*)?(uts|uas|ujian|evaluasi tengah|evaluasi akhir)\b/i.test(r[1] || '');
    if (ujianBaris) {
      const t = rapi(r[1]), tek = (t.match(/Teknik:\s*([^\n·]+)(?:·\s*([^\n]+))?/i) || []);
      o.ujian.push({ m: +satu(r[0]), jenis: /tengah|uts/i.test(t.split('\n')[0]) ? 'UTS' : 'UAS', teks: satu(tek[1] || t).replace(/^-$/, ''), metode: satu(tek[2] || ''), materi: satu((t.split('\n')[0].match(/^(?:uts|uas)\s*:\s*(.+)$/i) || [])[1] || ''), bobot: angka(r[r.length - 1]) });
    } else if (/^\d{1,2}$/.test(satu(r[0])) && r.length >= 7 && /sub-?\s*cpmk/i.test(r[1] || '')) {
      const b = rapi(r[4] || ''), dg = rapi(r[5] || '');
      const bentuk = (b.match(/Bentuk:\s*([^\n]+)/i) || [])[1] || '', metode = (b.match(/Metode:\s*([\s\S]*?)(?=\n\s*(?:\[|Tugas|Bentuk:)|$)/i) || [])[1] || '';
      /* Sub-CPMK: semua kode di sel (satu pertemuan boleh memuat beberapa); indikator: nomor "3.1" dari unduhan dibuang; baris Integrasi pada sel tatap muka bukan isian tatap muka */
      const kodeSub = (satu(r[1]).match(/sub-?\s*cpmk-?\s*\d+/gi) || []).map(k => k.replace(/\D/g, ''));
      const tatap = b.split('\n').filter(l => !/^integrasi\b/i.test(l.trim())).join('\n');
      o.minggu.push({ m: +satu(r[0]), subKode: kodeSub[0] || '', subKodeSemua: kodeSub, capaian: rapi(r[1]).split('\n').slice(1).join(' '), indikator: rapi(r[2] || '').split('\n').map(l => l.replace(/^\d+\.\d+\s+/, '')).join('\n'), asesmen: satu(r[3] || ''), asesmenTeknik: satu((rapi(r[3] || '').match(/Teknik\s*:\s*([^\n]+)/i) || [])[1] || ''), tatap: /^metode:/i.test(tatap) && !/\n/.test(tatap) ? '' : tatap, daring: dg, bentuk: satu(bentuk), metode: satu(metode), materi: rapi(r[6] || ''), bobot: angka(r[r.length - 1]) });
    } else if (/^\d{1,2}$/.test(satu(r[0])) && r.length <= 4 && /(evaluasi|ujian|uts|uas)/i.test(r[1] || '')) {
      o.ujian.push({ m: +satu(r[0]), jenis: /tengah|uts/i.test(r[1]) ? 'UTS' : 'UAS', teks: satu(r[1]), bobot: angka(r[r.length - 1]) });
    }
  }
  delete o._kh; delete o._pus; delete o._pf; o.pustaka = o.pustaka.trim();
  if (!o.nama) o.peringatan.push('Nama dan kode mata kuliah tidak terbaca. Pastikan memakai format RPS baku.');
  if (!o.minggu.length) o.peringatan.push('Tabel pertemuan tidak terbaca.');
  return o;
}

/** Kurikulum 2023 (longgar): bila RPS tidak cocok dengan MK mana pun, usulkan MK baru dari identitas RPS. MK usulan ditinjau prodi; dosen pengunggah otomatis tercatat sebagai pengampu. */
const mkBaruDariRps = (o, pid) => {
  const dosen = ctx.role === 'dosen' ? S.dosen.find(d => d.id === ctx.dosen) : null;
  const prodi = pid || ctx.prodi || (dosen && dosen.homebase) || (S.prodi[0] || {}).id;
  return { id: uid(prodi + '-MK'), _baru: true, usulanDosen: true, prodi, kode: (o.kode || '').toUpperCase(), nama: o.nama, smt: +o.smt || 1, T: +o.T || 0, P: +o.P || 0, kel: '', cpl: [], bk: [], dosenBuat: ctx.dosen || '' };
};
const cariMkAtauBaru = (o) => {
  const r = cariMk(o);
  if (!r.mk && DB.kurikulum === '2023' && o.nama && ['dosen', 'prodi', 'admin', 'developer'].includes(ctx.role)) return { ...r, mk: mkBaruDariRps(o, r.prodi), cara: 'MK baru usulan dari RPS' };
  return r;
};

/** Mencocokkan hasil bacaan dengan MK rancangan: kode, lalu nama pada prodi yang sama. */
function cariMk(o) {
  const pid = kodeProdi(o.prodiTeks) || (S.prodi.find(p => o.kode && o.kode.toUpperCase().startsWith(p.id)) || {}).id || null;
  const dalam = S.mk.filter(m => !pid || m.prodi === pid);
  let m = dalam.find(x => o.kode && norm(x.kode) === norm(o.kode)); let cara = m ? 'kode' : '';
  if (!m && o.nama) { m = dalam.find(x => norm(x.nama) === norm(o.nama)); cara = m ? 'nama' : ''; }
  if (!m && o.nama) { const n = norm(o.nama); m = dalam.find(x => norm(x.nama).length > 5 && (n.includes(norm(x.nama)) || norm(x.nama).includes(n))); cara = m ? 'nama mirip' : ''; }
  return { prodi: pid, mk: m || null, cara };
}

/** Kurikulum 2023 (berjalan): dosen pengampu boleh mengisi CPMK dan Sub-CPMK dari RPS bila prodi belum mengisi MK itu. Hasilnya berupa usulan yang ditinjau prodi. Kurikulum 2027 tetap ketat. */
export const dosenBolehIsiCpmk = (mk) => DB.kurikulum === '2023' && ctx.role === 'dosen' && can('rps', { mk: mk.id, prodi: mk.prodi }) && !S.cpmk.some(c => c.mk === mk.id && !c.dosenIsi);
const bolehIsi = (mk) => can('susun', mk) || dosenBolehIsiCpmk(mk) || !!(mk && mk._baru && DB.kurikulum === '2023');

/** Menyusun CPMK, Sub-CPMK, dan RPS untuk MK terpilih (belum disimpan). */
function susun(o, mk) {
  const penuh = bolehIsi(mk), ada = S.cpmk.filter(c => c.mk === mk.id);
  const cplP = S.cpl.filter(c => c.prodi === mk.prodi), pes = [];
  /* kode CPL pada berkas boleh berupa "CPL01", "CPL-1", atau "CPL01-S01" (kode + unsur SN Dikti): dicocokkan menurut nomor CPL */
  const noCpl = (k) => parseInt((String(k).match(/cpl\D{0,2}0*(\d+)/i) || [])[1], 10);
  const petaCpl = (k) => { const n = noCpl(k); const x = cplP.find(c => norm(c.kode) === norm(k)) || cplP.find(c => noCpl(c.kode) === n) || cplP[n - 1]; return x ? x.id : null; };
  const cplIds = Array.from(new Set(o.cpl.map(c => petaCpl(c.kode)).filter(Boolean)));
  o.cpl.forEach(c => { if (!petaCpl(c.kode)) pes.push(`${c.kode} tidak ditemukan pada CPL prodi ${mk.prodi}. Hubungkan manual di menu CPMK.`); });
  const cpmk = (!penuh || !o.cpmk.length) ? ada : (() => { const pk = []; return o.cpmk.map((c, i) => { const nt = (t) => norm(t), ex = S.cpmk.find(x => x.prodi === mk.prodi && x.mk === mk.id && nt(x.teks) === nt(c.teks)); const kd = ex ? ex.kode : kodeBerikut(S, 'cpmk', mk.prodi, { pakai: pk }); pk.push(kd); const nf = parseInt(String(c.kode).replace(/\D/g, ''), 10), cl = ((o.cpmkCpl || {})[nf] || []).map(petaCpl).filter(Boolean); return { id: ex ? ex.id : `${mk.id}-C${i + 1}`, mk: mk.id, prodi: mk.prodi, kode: kd, _n: nf, teks: c.teks, cpl: cl.length ? Array.from(new Set(cl)) : cplIds }; }); })();
  const nCp = (x) => x._n != null ? x._n : parseInt(String(x.kode).replace(/\D/g, ''), 10);
  /* CPMK induk Sub-CPMK: dari tabel korelasi; bila tidak ada, dari kode baku SUB-CPMK + nomor CPMK + urut (0501 -> CPMK05) */
  const noCp = (kodeSub) => { const ns = parseInt(kodeSub, 10), k = o.korelasi.find(x => x.sub.some(v => parseInt(v, 10) === ns)); let c = k && cpmk.find(x => nCp(x) === parseInt(k.cpmk, 10)); if (!c && String(kodeSub).length >= 4) c = cpmk.find(x => nCp(x) === parseInt(String(kodeSub).slice(0, -2), 10)); return (c || cpmk[0] || {}).id; };
  const tot = {}; o.minggu.forEach(w => { const ks = (w.subKodeSemua || [w.subKode]).filter(Boolean); ks.forEach(k => { const n = parseInt(k, 10); tot[n] = (tot[n] || 0) + w.bobot / ks.length; }); }); const jum = Object.values(tot).reduce((a, b) => a + b, 0) || 1;
  /* Sub-CPMK adalah rancangan prodi: bila sudah ada dan pengunggah dosen, tidak ditimpa; pertemuan RPS hanya dikaitkan ke Sub-CPMK yang ada menurut nomornya. */
  const exSub = S.sub.filter(x => x.mk === mk.id).sort((x, y) => String(x.kode).localeCompare(String(y.kode), 'id', { numeric: true })), tetap = !penuh && exSub.length > 0;
  const pakaiS = [], sub = tetap ? [] : o.sub.map((s, i) => { const n = parseInt(s.kode.replace(/\D/g, ''), 10), cid = noCp(s.kode.replace(/\D/g, '')), par = cpmk.find(x => x.id === cid); const nt = (t) => norm(t), ex = S.sub.find(x => x.mk === mk.id && nt(x.teks) === nt(s.teks)); const kd = ex ? ex.kode : par ? kodeBerikut(S, 'sub', mk.prodi, { cpmk: par, pakai: pakaiS }) : s.kode; pakaiS.push(kd); return { id: ex ? ex.id : `${mk.id}-S${i + 1}`, cpmk: cid, mk: mk.id, prodi: mk.prodi, kode: kd, teks: s.teks, bobot: Math.round((tot[n] || 0) / jum * 1000) / 10, _n: n }; });
  if (penuh && !can('susun', mk)) pes.push('Kurikulum 2023: CPMK dan Sub-CPMK dari RPS ini disimpan sebagai usulan dosen dan akan ditinjau prodi (setujui, gabungkan, atau ubah).');
  if (!penuh) pes.push(ada.length ? 'Peran Dosen: CPL, CPMK, dan Sub-CPMK rancangan prodi tidak diubah; yang diperbarui hanya isi RPS (pertemuan, deskripsi, pustaka). Bila Sub-CPMK belum dirancang prodi, Sub-CPMK dari file dipakai dan dikaitkan ke CPMK yang ada.' : 'MK ini belum punya CPMK. Minta Tim Kurikulum Prodi menyusun atau mengunggah RPS-nya terlebih dahulu.');
  else if (!cpmk.length) pes.push('CPMK tidak terbaca.');
  if (tetap) pes.push('Sub-CPMK sudah dirancang prodi dan tidak diubah. Pertemuan RPS dikaitkan ke Sub-CPMK prodi menurut urutan nomornya (Sub-CPMK 1 = Sub-CPMK pertama prodi).'); else if (!sub.length) pes.push('Sub-CPMK tidak terbaca.');
  const sumB = sub.reduce((a, s) => a + s.bobot, 0); if (sub.length && Math.abs(sumB - 100) > 0.5) { const d = Math.round((100 - sumB) * 10) / 10; sub[sub.length - 1].bobot = Math.round((sub[sub.length - 1].bobot + d) * 10) / 10; }
  /* Sub-CPMK prodi yang sudah ada dicocokkan menurut kode lengkap (0501 = SUB-CPMK0501), lalu menurut nomor urut (1 = Sub-CPMK pertama). */
  const noSub = (x) => parseInt(String(x.kode).replace(/\D/g, ''), 10);
  const subFile = o.sub.map(x => ({ n: parseInt(String(x.kode).replace(/\D/g, ''), 10), teks: x.teks }));
  const subTetap = (v) => { const f = subFile.findIndex(x => x.n === v), t = f >= 0 ? norm(subFile[f].teks) : ''; return (t && exSub.find(s => norm(s.teks) === t)) || exSub.find(s => noSub(s) === v) || (f >= 0 && subFile.length === exSub.length ? exSub[f] : null) || exSub[v - 1]; };
  const semua = tetap ? exSub.map(s => s.id) : sub.map(s => s.id), subById = (n) => { const v = parseInt(n, 10); return tetap ? (subTetap(v) || {}).id : (sub.find(s => s._n === v) || {}).id; };
  const subMinggu = (w) => Array.from(new Set((w.subKodeSemua && w.subKodeSemua.length ? w.subKodeSemua : [w.subKode]).map(subById).filter(Boolean)));
  if (tetap) { const tak = Array.from(new Set(o.minggu.filter(w => w.subKode && !subMinggu(w).length).map(w => 'Sub-CPMK ' + w.subKode))); if (tak.length) pes.push(`Nomor ${tak.join(', ')} pada file tidak ada di Sub-CPMK prodi; pertemuan terkait dibiarkan tanpa Sub-CPMK, silakan pilih manual.`); }
  const per = [];
  o.minggu.forEach(w => per.push({ m: w.m, sub: subMinggu(w), materi: w.materi, metode: [w.bentuk, w.metode].filter(Boolean).join('; '), asesmen: w.asesmenTeknik || asesmenBersih(w.asesmen), bobot: w.bobot, indikator: w.indikator, tatap: w.tatap, daring: w.daring, integ: '', integUraian: '', sap: {} }));
  o.ujian.forEach(u => per.push({ m: u.m, ujian: u.jenis, sub: semua, materi: u.materi || (u.jenis === 'UTS' ? 'Ujian Tengah Semester' : 'Ujian Akhir Semester'), metode: u.metode || 'Ujian', asesmen: u.teks, bobot: u.bobot, sap: {} }));
  per.sort((a, b) => a.m - b.m);
  if (per.length && per.length !== 16) pes.push(`RPS memuat ${per.length} pertemuan (Pedoman umumnya 16 termasuk UTS dan UAS). Dibaca apa adanya.`);
  const bobotTot = per.reduce((a, p) => a + (+p.bobot || 0), 0); if (per.length && Math.abs(bobotTot - 100) > 0.5) pes.push(`Total bobot penilaian ${bobotTot}% (seharusnya 100%).`);
  if (o.T != null && (+o.T !== +mk.T || +o.P !== +mk.P)) pes.push(`Bobot SKS pada RPS ${o.T}T+${o.P}P berbeda dengan MK rancangan ${mk.T}T+${mk.P}P.`);
  sub.forEach(s => delete s._n); cpmk.forEach(c => delete c._n);
  const pu = pecahPustaka(o.pustaka), bl = pecahBahan(o.bahan);
  const rps = { id: mk.id, mk: mk.id, prodi: mk.prodi, deskripsi: o.deskripsi, bahan: bl.length ? gabungBahan(bl) : o.bahan, bahanList: bl, pustaka: gabungUtama(pu.utama), pustakaPendukung: gabungPend(pu.pend), penelitian: '', pkm: '', pengampuRps: o.pengampu, syarat: o.syarat, pertemuan: per, status: 'draf', oleh: 'Impor RPS Word', unggahDosen: ctx.role === 'dosen' ? ctx.dosen : ((S.rps.find(r => r.mk === mk.id) || {}).unggahDosen || ''), tgl: new Date().toISOString().slice(0, 10), sumber: o.file };
  return { cpmk, sub, rps, cplIds, pes };
}

/* ---------- antarmuka ---------- */
let jalurUnggah = 'reg';
export function tombolUnggahRps(el, draw) {
  const wadah = el.querySelector('#rps-unggah'); if (!wadah) return;
  wadah.innerHTML = `<button class="btn pri sm" id="rps-up">${icon('upload')} Unggah RPS (Word)</button><input type="file" id="rps-file" accept=".docx,.doc" multiple style="display:none"><span class="muted small">RPS format baku maupun RPS lama yang susunannya berbeda (.docx). Aplikasi mengenali tabel pertemuan dari judul kolomnya dan menampilkan hasilnya untuk Anda periksa dulu.</span>`;
  wadah.insertAdjacentHTML('afterbegin', `<select class="inp" id="rps-jalur-up" style="width:auto" title="RPS Internasional hanya mengisi teks pada RPS Internasional yang sudah dibuat dari RPS Reguler, dan tidak mengubah CPMK, Sub-CPMK, atau RPS Reguler"><option value="reg" ${jalurUnggah === 'reg' ? 'selected' : ''}>Unggah ke RPS Reguler</option><option value="int" ${jalurUnggah === 'int' ? 'selected' : ''}>Unggah ke RPS Internasional</option></select>`);
  wadah.querySelector('#rps-jalur-up').onchange = (e) => { jalurUnggah = e.target.value; };
  const f = wadah.querySelector('#rps-file'); wadah.querySelector('#rps-up').onclick = () => { f.value = ''; f.click(); };
  if (dosenTerkunci(S, ctx.role, ctx.dosen)) { const u = wadah.querySelector('#rps-up'); u.disabled = true; u.title = 'Menunggu penetapan kurikulum oleh prodi'; u.onclick = null; }
  f.onchange = async () => {
    const hasil = [];
    for (const file of Array.from(f.files)) { try { const o = await bacaRpsLama(file); hasil.push({ o, ...cariMkAtauBaru(o) }); } catch (e) { console.error(e); hasil.push({ o: { file: file.name, peringatan: [e.message], cpl: [], cpmk: [], sub: [], minggu: [], ujian: [] }, mk: null, prodi: null, cara: '', gagal: true }); } }
    if (hasil.length) tinjau(hasil, draw);
  };
}

/** CPMK hasil bacaan hanya menimpa CPMK yang ada bila CPMK itu memang dibaca dari berkas (bukan turunan). */
const o_baru = (h) => !!(h.o && h.o.cpmk && h.o.cpmk.length);

function tinjau(hasil, draw) {
  const boleh = S.mk.filter(m => can('rps', { prodi: m.prodi, mk: m.id }) && m.smt <= 8 && (!mkTanpaCpl(m) || bolehIsi(m)) && (ctx.role !== 'dosen' || jalurUnggah === 'int' || !rpsSudahDiunggah(S, m.id) || dosenUtamaMk(S, m.id) === ctx.dosen));
  const kartu = (h, i) => {
    const o = h.o, opsi = boleh.filter(m => !h.prodi || m.prodi === h.prodi).sort((a, b) => a.smt - b.smt || a.nama.localeCompare(b.nama));
    const sem = h.mk ? susun(o, h.mk) : null; h.sem = sem;
    const ada = h.mk ? S.cpmk.filter(c => c.mk === h.mk.id).length : 0;
    return `<div class="card" data-k="${i}" style="margin-bottom:12px"><div class="filters" style="margin:0"><label class="cp ${h.mk && !h.gagal ? 'on' : ''}"><input type="checkbox" data-pakai ${h.mk && !h.gagal && (h.mk._baru || boleh.includes(h.mk)) ? 'checked' : ''} ${h.gagal ? 'disabled' : ''}>Simpan</label><b>${esc(o.nama || o.file)}</b> <span class="muted small">${esc(o.kode || '')} · ${esc(o.file)}</span></div>
      ${h.gagal ? '' : `<div class="field" style="margin-top:8px"><label>Dicocokkan dengan MK rancangan ${h.cara ? `<span class="muted small">(lewat ${h.cara})</span>` : '<span class="st bad">belum cocok, pilih manual</span>'}${h.mk && !h.mk._baru && !boleh.includes(h.mk) ? '<span class="st bad">peran Anda tidak berwenang mengunggah RPS MK ini (dosen hanya untuk MK yang ditugaskan kepadanya, dan bila RPS sudah diunggah, penggantinya hanya dosen koordinator; dosen anggota mengisi bagiannya lewat menu RPS & SAP). Ganti ke Admin atau Tim Kurikulum ' + h.mk.prodi + ', atau minta Kaprodi menugaskan Anda pada MK ini di menu Penugasan & Beban Dosen</span>' : ''}</label><select class="inp" data-mk><option value="">— pilih MK —</option>${DB.kurikulum === '2023' && h.o.nama && ['dosen', 'prodi', 'admin', 'developer'].includes(ctx.role) ? `<option value="__baru__" ${h.mk && h.mk._baru ? 'selected' : ''}>+ Buat MK baru (usulan) dari RPS ini</option>` : ''}${opsi.map(m => `<option value="${m.id}" ${h.mk && h.mk.id === m.id ? 'selected' : ''}>${m.prodi} · S${m.smt} · ${esc(m.kode)} · ${esc(m.nama)}</option>`).join('')}</select>${boleh.length || (h.mk && h.mk._baru) ? '' : `<div class="small" style="color:#b45309;margin-top:6px">Belum ada MK yang dapat dipilih. Prodi perlu menyiapkan MK (Excel Kurikulum 2023 atau menu Penyusunan) dan menugaskan dosen pada MK ini; setelah itu unggah ulang RPS-nya.</div>`}</div>
      <div class="small" style="margin:6px 0">${o.cpl.length} CPL · ${o.cpmk.length} CPMK · ${o.sub.length} Sub-CPMK · ${o.minggu.length + o.ujian.length} pertemuan ${sem ? '· ' + (sem.rps.pertemuan.reduce((a, p) => a + (+p.bobot || 0), 0)) + '% bobot' : ''}${ada ? `<br><span class="st near">MK ini sudah punya ${ada} CPMK. Menyimpan akan menggantikan ${can('susun', h.mk) ? 'CPMK, ' : ''}Sub-CPMK dan RPS yang ada.</span>` : ''}</div>`}
      ${(o.kepercayaan || []).length ? `<div class="filters" style="margin:4px 0">${o.kepercayaan.map(k => `<span class="st ${k.tingkat === 'yakin' ? 'ok' : k.tingkat === 'ragu' ? 'near' : 'bad'}" title="${esc(k.ket || '')}">${esc(k.bagian)}: ${k.tingkat === 'yakin' ? 'terbaca' : k.tingkat === 'ragu' ? 'periksa' : 'tidak terbaca'}</span>`).join(' ')}</div>` : ''}
      ${o.tabel ? `<details ${(o.kepercayaan || []).some(k => k.tingkat !== 'yakin') ? 'open' : ''}><summary class="small">Pemetaan kolom tabel pertemuan (koreksi bila ada yang salah)</summary><div class="tbl-wrap" style="max-height:30vh"><table class="tbl"><thead><tr>${o.tabel.kepala.map((k, c) => `<th><select class="inp" data-peta="${c}">${Object.entries(BIDANG).map(([f, t]) => { const v = f === 'abaikan' ? '' : f; return `<option value="${v}" ${(o.peta[c] || '') === v ? 'selected' : ''}>${esc(t)}</option>`; }).join('')}</select><div class="small muted" style="white-space:normal">${esc(k || '(tanpa judul)')}</div></th>`).join('')}</tr></thead><tbody>${o.tabel.contoh.map(r => `<tr>${r.map(c => `<td class="small" style="white-space:normal">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>` : ''}
      ${[...(o.peringatan || []), ...((sem && sem.pes) || [])].map(p => `<div class="ribbon bad" style="margin:4px 0">${esc(p)}</div>`).join('')}
      ${sem ? `<details><summary class="small">Lihat hasil bacaan</summary><div class="small" style="margin-top:6px"><b>Deskripsi:</b> ${esc((o.deskripsi || '').slice(0, 260))}…<br>${o.cpmk.map(c => `<b>${esc(c.kode)}</b> ${esc(c.teks)}`).join('<br>')}<br>${o.sub.map(s => `<b>${esc(s.kode)}</b> ${esc(s.teks)}`).join('<br>')}<br><b>Pertemuan:</b> ${sem.rps.pertemuan.map(p => `${p.m}${p.ujian ? ' ' + p.ujian : ''}: ${esc(String(p.materi || '').replace(/^Materi Inti[^\n]*\n?/i, '').replace(/\s*\n\s*/g, ' ').slice(0, 60))}`).join(' · ')}</div></details>` : ''}</div>`;
  };
  openDrawer(`<div class="card-h"><span class="ico-badge" style="--c:#10b981">${icon('upload')}</span><div><h3>Tinjau RPS yang dibaca</h3><div class="sub">${hasil.length} berkas. Periksa kecocokan MK dan peringatan, lalu simpan sebagai draf. Revisi lanjutan lewat menu CPMK & Sub-CPMK dan RPS.</div></div><div class="sp"></div><button class="btn ghost" data-close>${icon('close')}</button></div>
    <div class="card" style="margin-bottom:12px;padding:10px"><div class="small"><b>Cara simpan bila MK sudah punya RPS</b> (pertemuan dicocokkan menurut nomor, tidak ada data ganda):
      <label style="display:block;margin:4px 0"><input type="radio" name="tj-mode" value="lengkapi"> <b>Isi yang kosong saja</b>: hanya bagian RPS yang masih kosong di aplikasi yang diisi dari Word.</label>
      <label style="display:block;margin:4px 0"><input type="radio" name="tj-mode" value="tambah" checked> <b>Perbarui</b>: bagian yang terbaca dari Word menggantikan isian aplikasi; bagian yang tidak terbaca dibiarkan.</label>
      <label style="display:block;margin:4px 0"><input type="radio" name="tj-mode" value="timpa"> <b>Timpa semua</b>: RPS dibuat sama persis dengan Word; isian aplikasi yang tidak ada di Word hilang. Titik pulih dibuat lebih dulu.</label></div></div>
    <div id="tj">${hasil.map(kartu).join('')}</div>
    <div class="drawer-act"><div class="sp"></div><button class="btn ghost" data-close>Batal</button><button class="btn pri" id="tj-ok">${icon('check')} Simpan yang dicentang</button></div>`, (dr) => {
    dr.querySelectorAll('[data-peta]').forEach(sel => sel.onchange = () => { const k = +sel.closest('[data-k]').dataset.k, o = hasil[k].o, c = sel.dataset.peta; if (sel.value === 'm') Object.keys(o.peta).forEach(x => { if (o.peta[x] === 'm') o.peta[x] = ''; }); o.peta[c] = sel.value; terapkanPeta(o); tinjau(hasil, draw); });
    dr.querySelectorAll('[data-mk]').forEach(sel => sel.onchange = () => { const k = +sel.closest('[data-k]').dataset.k, m = sel.value === '__baru__' ? mkBaruDariRps(hasil[k].o, hasil[k].prodi) : S.mk.find(x => x.id === sel.value); hasil[k].mk = m || null; hasil[k].cara = m ? (m._baru ? 'MK baru usulan dari RPS' : 'pilihan manual') : ''; dr.querySelector('#tj').innerHTML = hasil.map(kartu).join(''); dr.querySelectorAll('[data-mk]').forEach(s2 => s2.onchange = sel.onchange); });
    dr.querySelector('#tj-ok').onclick = async () => {
      let n = 0; const modeS = (dr.querySelector('input[name=tj-mode]:checked') || {}).value || 'tambah';
      if (modeS === 'timpa' && hasil.some(h => h.mk && S.rps.some(r => r.mk === h.mk.id))) await titikOtomatis('Sebelum unggah RPS Word (Timpa semua)');
      for (const [i, h] of hasil.entries()) {
        const kt = dr.querySelector(`[data-k="${i}"]`); if (!kt || !kt.querySelector('[data-pakai]').checked || !h.mk || !h.sem) continue;
        const s = h.sem, mk = h.mk;
        if (!s.rps.pertemuan || !s.rps.pertemuan.length) continue;
        if (jalurUnggah === 'int') {
          /* Jalur Internasional: hanya menimpa teks pada RPS Internasional di dalam rekaman RPS Reguler. CPMK, Sub-CPMK, MK, penugasan, dan RPS Reguler tidak disentuh. */
          const lamaR = S.rps.find(r => r.mk === mk.id);
          if (!lamaR || mk._baru || !mkPunyaInt(S, mk.id)) continue;
          if (ctx.role === 'dosen' && !dosenKelasInt(S, mk.id).includes(ctx.dosen)) continue;
          if (ctx.role === 'dosen' && lamaR.int && lamaR.int.status === 'disahkan') continue;
          await save('rps', { ...lamaR, int: gabungInt(lamaR, s.rps) }, `Unggah RPS Word ke jalur Internasional: ${mk.nama}`); n++; continue;
        }
        if (!bolehIsi(mk) && !s.cpmk.length) continue;
        if (mk._baru) {
          const baru = { ...mk }; delete baru._baru; await save('mk', baru, `MK usulan dari RPS: ${baru.nama} (${baru.prodi})`);
          if (ctx.role === 'dosen' && ctx.dosen) await save('tugas', { id: uid('T-' + baru.id), mk: baru.id, prodi: baru.prodi, dosen: ctx.dosen, kelas: 1, porsiT: 1, porsiP: 1, sksT: baru.T, sksP: baru.P, koordinator: false, usulanDosen: true }, `Penugasan otomatis dosen pengunggah RPS: ${baru.nama}`);
        }
        if (S.rps.find(r => r.mk === mk.id && r.status === 'disahkan') && ctx.role === 'dosen') continue;
        { const lamaR = S.rps.find(r => r.mk === mk.id); s.rps = gabungRps(lamaR, s.rps, modeS);
          /* Isi yang kosong saja: CPMK dan Sub-CPMK yang sudah ada tidak diganti */
          if (modeS === 'lengkapi' && (S.cpmk.some(c => c.mk === mk.id) || S.sub.some(x => x.mk === mk.id))) { const ada = new Set(S.sub.filter(x => x.mk === mk.id).map(x => x.id)); (s.rps.pertemuan || []).forEach(p => { p.sub = (p.sub || []).filter(id => ada.has(id)); }); await save('rps', s.rps); n++; continue; } }
        if (bolehIsi(mk) && s.cpmk.length && o_baru(h)) for (const c of S.cpmk.filter(x => x.mk === mk.id)) await remove('cpmk', c.id);
        if (s.sub.length) for (const c of S.sub.filter(x => x.mk === mk.id)) await remove('sub', c.id);
        if (!can('susun', mk) && bolehIsi(mk)) { s.cpmk.forEach(c => { c.dosenIsi = true; }); s.sub.forEach(x => { x.dosenIsi = true; }); }
        if (bolehIsi(mk) && s.cpmk.length && o_baru(h)) await saveMany('cpmk', s.cpmk);
        const cp0 = s.cpmk[0] || S.cpmk.find(c => c.mk === mk.id); if (!cp0) { if (mk.usulanDosen) { await save('rps', s.rps); n++; } continue; }
        s.sub.forEach(x => { if (!x.cpmk) x.cpmk = cp0.id; });
        await saveMany('sub', s.sub); await save('rps', s.rps);
        if (can('susun', mk) && s.cplIds.length) { mk.cpl = Array.from(new Set([...(mk.cpl || []), ...s.cplIds])); await save('mk', mk); }
        n++;
      }
      await addLog(`Impor RPS Word: ${n} MK`); toast(`${n} RPS disimpan sebagai draf`);
      document.querySelectorAll('[data-close]')[0] && document.querySelectorAll('[data-close]')[0].click(); draw ? draw() : rerender();
    };
  }, true);
  void prodiTag; void ctx;
}

/**
 * Gabungkan RPS hasil baca Word dengan RPS yang ada menurut cara simpan:
 * 'timpa' = sama persis dengan berkas; 'tambah' (Perbarui) = bagian yang terbaca menggantikan, yang tidak terbaca dibiarkan;
 * 'lengkapi' (Isi yang kosong saja) = hanya bagian yang masih kosong di aplikasi yang diisi. Pertemuan dicocokkan menurut nomor.
 */
export function gabungRps(lama, baru, mode) {
  if (!lama || mode === 'timpa') return lama && lama.int ? { ...baru, int: lama.int } : baru;
  const lk = mode === 'lengkapi', pakai = (v, kini) => !kosong(v) && (!lk || kosong(kini)), r = JSON.parse(JSON.stringify(lama));
  const tetapKunci = new Set(['id', 'mk', 'prodi', 'pertemuan', 'bahanList', 'status']);
  Object.keys(baru).forEach(k => { if (tetapKunci.has(k)) return; if (['oleh', 'tgl', 'sumber', 'unggahDosen'].includes(k)) { r[k] = baru[k]; return; } if (pakai(baru[k], lama[k])) { r[k] = baru[k]; if (k === 'bahan') r.bahanList = baru.bahanList || []; } });
  (baru.pertemuan || []).forEach(pb => {
    const p = (r.pertemuan || []).find(x => x.m === pb.m); if (!p) { (r.pertemuan = r.pertemuan || []).push(pb); return; }
    Object.keys(pb).forEach(k => { if (k === 'm' || k === 'ujian') return; if (k === 'sap' && pb.sap) { p.sap = p.sap || {}; Object.keys(pb.sap).forEach(f => { if (pakai(pb.sap[f], p.sap[f])) p.sap[f] = pb.sap[f]; }); return; } if (k === 'bobot' ? (+pb.bobot && (!lk || !(+p.bobot))) : pakai(pb[k], p[k])) p[k] = pb[k]; });
  });
  r.status = 'draf';
  return r;
}

/** Menumpuk teks RPS Word (bahasa Inggris) ke RPS Internasional. Dasarnya RPS Internasional yang ada, atau salinan RPS Reguler.
 *  Hanya teks yang berubah: urutan pertemuan, kaitan Sub-CPMK, bobot, dan status tidak diganti dari berkas. */
export function gabungInt(lamaR, baru) {
  const { int, id, mk, prodi, sapStatus, acpStatus, sapOleh, sapTgl, tgl, sumber, unggahDosen, oleh, ...salin } = JSON.parse(JSON.stringify(lamaR));
  const r = lamaR.int ? JSON.parse(JSON.stringify(lamaR.int)) : { ...salin, status: 'draf' };
  ['deskripsi', 'bahan', 'pustaka', 'pustakaPendukung', 'penelitian', 'pkm'].forEach(k => { if (!kosong(baru[k])) r[k] = baru[k]; });
  if (!kosong(baru.bahan) && baru.bahanList) r.bahanList = baru.bahanList;
  (baru.pertemuan || []).forEach(pb => {
    const p = (r.pertemuan || []).find(x => x.m === pb.m); if (!p) return;
    Object.keys(pb).forEach(k => { if (['m', 'ujian', 'sub', 'bobot', 'sap'].includes(k)) return; if (!kosong(pb[k])) p[k] = pb[k]; });
    if (pb.sap) { p.sap = p.sap || {}; Object.keys(pb.sap).forEach(f => { if (!kosong(pb.sap[f])) p.sap[f] = pb.sap[f]; }); }
  });
  r.status = 'draf';
  return r;
}

/* untuk uji otomatis (alat/uji-sinkron.cjs) */
export { susun as susunRps, cariMkAtauBaru as cariMkRps };
