const { chromium } = require('playwright'); const fs=require('fs');
const seed=JSON.parse(fs.readFileSync('/tmp/ft/seed.json'));
const store={}; for(const [c,arr] of Object.entries(seed)){ if(c==='pengguna') continue; store['kur_'+c]=Object.fromEntries(arr.map(d=>[d.id,d])); }
store.kur_pengguna={'U-uji':{id:'U-uji',email:'uji@example.id',nama:'Uji',peran:['admin']}};
store.kur_settings={app:{...seed.settings[0],id:'app',pedoman:2027,integ5:true,seedVersi:99999}};
const fbjs=fs.readFileSync('/tmp/ft/fb.js','utf8');
(async()=>{ const b=await chromium.launch(); const ctx=await b.newContext(); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{ if(/KUREKAM muat|Salinan|tidak dipakai|Firestore tidak/.test(m.text())) console.log('  console:',m.text().slice(0,160)); });
await ctx.route('**/www.gstatic.com/firebasejs/**', r=>r.fulfill({contentType:'application/javascript',body: r.request().url().includes('firebase-app')? 'window.__stub=1;' : r.request().url().includes('firestore')? fbjs : ''}));
await ctx.addInitScript(({store,cfg})=>{ window.__STORE=store; window.__DELAY=2500; try{localStorage.setItem('kurekam_firebase_config',JSON.stringify(cfg));}catch(e){} },{store,cfg:{projectId:'x',apiKey:'y',authDomain:'z'}});
async function jalan(label){ await p.goto('about:blank'); const t0=Date.now(); await p.goto('http://localhost:8765/#beranda',{waitUntil:'commit'}); 
  let tampil=null; for(let i=0;i<200;i++){ await p.waitForTimeout(50); if(await p.locator('.side-foot').count()){ tampil=Date.now()-t0; break; } }
  const ban=await p.locator('#segar').count(); if(label.includes('2')){ const r=await p.evaluate(async()=>{ const m=await import('/assets/js/db.js'); try{ await m.DB.put('mk',{id:'ZZ'},[]); return 'ditulis'; }catch(e){ return 'ditolak: '+e.message; } }); console.log('  tulis saat disegarkan:',r); }

  await p.waitForTimeout(3500); const ban2=await p.locator('#segar').count();
  console.log(label,'menu tampil ms:',tampil,'banner awal:',ban,'banner akhir:',ban2,'foot:',(await p.locator('.side-foot').innerText()).replace(/\s+/g,' ').slice(0,90)); }
await jalan('Masuk 1 (tanpa salinan)'); const w1=await p.evaluate(()=>window.__WRITES.length);
await p.evaluate(()=>{window.__WRITES=[];});
await jalan('Masuk 2 (dengan salinan)');
const w2=await p.evaluate(()=>window.__WRITES.slice(0,10)); console.log('tulis saat masuk 2:',w2.length,w2);
const hapus=await p.evaluate(async()=>{ const m=await import('/assets/js/db.js'); await m.DB.hapusCache(); return await m.DB.bacaCache(); }); console.log('setelah hapusCache:',hapus); console.log('errors',errs.slice(0,5)); await b.close(); })();
