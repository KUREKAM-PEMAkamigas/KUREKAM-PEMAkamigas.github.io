(function(){
  const user={email:'uji@example.id',uid:'uid-uji',displayName:'Uji'};
  const S=window.__STORE=window.__STORE||{}; window.__WRITES=[];
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const snap=arr=>({docs:arr.map(d=>({id:d.id,data:()=>JSON.parse(JSON.stringify(d)),ref:{}})),empty:!arr.length,size:arr.length,forEach(f){this.docs.forEach(f)}});
  function coll(name){ const q={ get:async()=>{await sleep(window.__DELAY||0); return snap(Object.values(S[name]||{}));}, orderBy:()=>q, limit:()=>q, where:()=>q, onSnapshot:()=>()=>{}, add:async()=>({id:'x'}),
    doc:(id)=>({ id, get:async()=>({exists:!!(S[name]||{})[id],data:()=>(S[name]||{})[id],id}), set:async(v)=>{(S[name]=S[name]||{})[id]=v;window.__WRITES.push(name+'/'+id);}, update:async()=>{}, delete:async()=>{delete (S[name]||{})[id];window.__WRITES.push('del '+name+'/'+id);}, onSnapshot:()=>()=>{} }) }; return q; }
  const fsx={collection:coll, batch:()=>({set(){},delete(){},update(){},commit:async()=>{}}), runTransaction:async f=>f({get:async()=>({exists:false}),set(){},update(){}}), enablePersistence:async()=>{}, settings(){}};
  const authx={ currentUser:null, setPersistence:async()=>{}, onAuthStateChanged:(cb)=>{setTimeout(()=>cb(user),20);return()=>{}}, signOut:async()=>{}, onIdTokenChanged:()=>()=>{} };
  const app={firestore:()=>fsx,auth:()=>authx};
  const auth=()=>authx; auth.Auth={Persistence:{LOCAL:'l',SESSION:'s',NONE:'n'}}; auth.EmailAuthProvider={credential:()=>({})};
  const fb={apps:[],app:()=>app,initializeApp:()=>{fb.apps.push(app);return app;},auth,firestore:Object.assign(()=>fsx,{FieldValue:{serverTimestamp:()=>'ts',delete:()=>null,arrayUnion:(...a)=>a,increment:n=>n}})};
  window.firebase=fb;
})();
