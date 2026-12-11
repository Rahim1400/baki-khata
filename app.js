const $=s=>document.querySelector(s), app=$('#app'), dlg=$('#dlg');
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num=n=>n.toLocaleString('en-IN');
const toEn=s=>s.replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d));
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
const day=e=>e.date||new Date(e.t-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
let db,root,shops=[],show=false,q='',sort='name',filter=0,saved=true,ready=false,fromCache=true,lastView;

const list=s=>Object.values(s.entries||{}).sort((a,b)=>day(a).localeCompare(day(b))||a.t-b.t);
const balance=s=>Math.round(list(s).reduce((t,e)=>t+e.sign*e.amt,0)*100)/100;
// শেষ জমার পর কত দিন (জমা না থাকলে প্রথম হিসাব থেকে)
function idle(s){
  if(balance(s)<=0) return -1;
  const l=list(s), dep=l.filter(e=>e.type==='dep').pop()||l[0];
  return Math.floor((Date.parse(today())-Date.parse(day(dep)))/864e5);
}
function track(){saved=false;status();db.waitForPendingWrites().then(()=>{saved=true;status()})}
function status(){const x=$('#sync');if(x)x.textContent=!navigator.onLine?'অফলাইন':!saved?'ব্যাকআপ হচ্ছে…':fromCache?'সংযোগ হচ্ছে…':'✓ ব্যাকআপ আছে'}
addEventListener('online',status);addEventListener('offline',status);
const fail=e=>alert('সেভ হয়নি: '+e.message);

function press(el,tap,hold){
  let t,held,x,y;
  el.onpointerdown=e=>{held=false;x=e.clientX;y=e.clientY;t=setTimeout(()=>{held=true;hold()},600)};
  el.onpointerup=el.onpointerleave=el.onpointercancel=()=>clearTimeout(t);
  el.onpointermove=e=>{if(Math.hypot(e.clientX-x,e.clientY-y)>10)clearTimeout(t)};
  el.oncontextmenu=e=>e.preventDefault();
  el.onclick=e=>{if(!held&&!e.target.closest('button'))tap&&tap()};
}
function modal(html){dlg.innerHTML=html;if(!dlg.open)dlg.showModal();const c=dlg.querySelector('.x');if(c)c.onclick=()=>dlg.close()}

function render(){
  if(!ready)return;
  const id=location.hash.slice(1), s=shops.find(x=>x.id===id);
  s?ledger(s):home(); status();
}
addEventListener('hashchange',()=>{dlg.close();render()});

function home(){
  lastView='';app.style.padding=0;
  app.innerHTML=`<header><h1>বাকি খাতা</h1><small id="sync"></small></header>
  <div class="bar"><input id="q" placeholder="দোকানের নাম খুঁজুন" value="${esc(q)}"></div>
  <div class="bar"><button id="eye">${show?'বাকি লুকান':'বাকি দেখুন'}</button>
  <select id="sort"><option value="name">নাম অনুযায়ী</option><option value="new">সর্বশেষ কাজ</option><option value="old">পুরোনো জমা আগে</option></select></div>
  <div class="bar"><select id="fil"><option value="0">সব দোকান</option><option value="7">1 সপ্তাহ জমা নেই</option><option value="14">2 সপ্তাহ জমা নেই</option><option value="c">${filter&&filter!==7&&filter!==14?filter+' দিন জমা নেই':'নিজে দিন লিখুন'}</option></select></div>
  <div id="rows"></div><button class="fab" id="add">🏪 নতুন দোকান</button>`;
  $('#sort').value=sort;$('#fil').value=[0,7,14].includes(filter)?filter:'c';
  $('#q').oninput=e=>{q=e.target.value;rows()};
  $('#eye').onclick=()=>{show=!show;home();status()};
  $('#sort').onchange=e=>{sort=e.target.value;rows()};
  $('#fil').onchange=e=>{let v=e.target.value;if(v==='c')v=toEn(prompt('কত দিন ধরে জমা দেয়নি?','30')||'0');filter=parseInt(v)||0;home();status()};
  $('#add').onclick=()=>{
    modal(`<form><h3>নতুন দোকান</h3><input name="n" placeholder="দোকানের নাম" required><input name="m" placeholder="মার্কেটের নাম" required><button class="on">অ্যাড</button><button type="button" class="x">বাতিল</button></form>`);
    dlg.querySelector('form').onsubmit=e=>{e.preventDefault();const f=e.target;
      root.collection('shops').add({name:f.n.value.trim(),market:f.m.value.trim(),u:Date.now(),entries:{}}).catch(fail);track();dlg.close()};
  };
  rows();
}
function rows(){
  const name=(a,b)=>a.name.localeCompare(b.name,'bn');
  const l=shops.filter(s=>s.name.toLowerCase().includes(q.trim().toLowerCase())&&(!filter||idle(s)>=filter))
    .sort(sort==='new'?(a,b)=>b.u-a.u:sort==='old'?(a,b)=>idle(b)-idle(a):name);
  $('#rows').innerHTML=l.map(s=>`<div class="row ${idle(s)>7?'late':''}" data-id="${s.id}"><div class="dot"></div><div class="grow"><b>${esc(s.name)}</b><br>${esc(s.market)}</div><div class="big">${show?'৳'+num(balance(s)):'••••'}${idle(s)>7?`<br><small class="red">${idle(s)} দিন জমা নেই</small>`:''}</div></div>`).join('')||'<p style="padding:16px">কোনো দোকান নেই</p>';
  document.querySelectorAll('.row').forEach(r=>{const s=shops.find(x=>x.id===r.dataset.id);
    press(r,()=>location.hash=s.id,()=>{
      if(!confirm(`"${s.name}" এবং এর পুরো খাতা মুছে ফেলবেন?`))return;
      list(s).filter(e=>e.pic).forEach(e=>root.collection('pics').doc(e.id).delete());
      root.collection('shops').doc(s.id).delete().catch(fail);track()})});
}

function ledger(s){
  const l=list(s);let t=0;
  const bottom=lastView!==s.id||innerHeight+scrollY>=document.body.scrollHeight-80;lastView=s.id;app.style.padding=0;
  app.innerHTML=`<header><h1><span id="back">←</span> ${esc(s.name)}</h1>${esc(s.market)} · <small id="sync"></small></header>`+
  l.map((e,i)=>{t=Math.round((t+e.sign*e.amt)*100)/100;const d=e.date?e.date.split('-').reverse().join('/')+'<br>':'';
    return `<div class="row e" data-id="${e.id}"><div class="grow">${d}${e.type==='dep'?'জমা':e.type==='memo'?'মেমো '+esc(e.memo):esc(e.memo)}</div><div class="big ${e.sign>0?'green':'red'}">${e.sign>0?'+':'−'} ${num(e.amt)}</div><div class="pic">${e.pic?'<button aria-label="ছবি">🖼️</button>':''}</div></div>
    <div class="row e bal"><div class="grow">${i===l.length-1?'<b>বাকি</b>':''}</div><div class="big">${num(t)}</div><div class="pic"></div></div>`}).join('')+
  `<button class="fab o" id="add">📝 নতুন হিসাব</button>`;
  $('#back').onclick=()=>location.hash='';
  $('#add').onclick=()=>entryForm(s);
  document.querySelectorAll('[data-id]').forEach(r=>{const e=s.entries[r.dataset.id];
    press(r,null,()=>{
      modal(`<form><b>${esc(e.note||'কোনো নোট নেই')}</b><button type="button" id="ed">এডিট</button><button type="button" id="del" class="red">ডিলিট</button><button type="button" class="x">বন্ধ</button></form>`);
      $('#ed').onclick=()=>entryForm(s,e);
      $('#del').onclick=()=>{if(!confirm('এই হিসাবটি মুছবেন?'))return;
        root.collection('shops').doc(s.id).update({['entries.'+e.id]:firebase.firestore.FieldValue.delete(),u:Date.now()}).catch(fail);
        if(e.pic)root.collection('pics').doc(e.id).delete();track();dlg.close()}});
    const b=r.querySelector('button');if(b)b.onclick=async()=>{
      try{const p=await root.collection('pics').doc(e.id).get();modal(`<img src="${p.data().d}"><form><button type="button" class="x">বন্ধ</button></form>`)}
      catch(x){alert('ছবিটি দেখতে একবার ইন্টারনেট চালু করুন')}}});
  if(bottom)scrollTo(0,document.body.scrollHeight);
}

async function shrink(file){
  const img=await createImageBitmap(file), k=Math.min(1,1200/Math.max(img.width,img.height)), c=document.createElement('canvas');
  c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  let quality=.7,d;do{d=c.toDataURL('image/jpeg',quality);quality-=.1}while(d.length>200000&&quality>.2);
  return d;
}

function entryForm(s,old){
  let type=old?.type||'memo', sign=old?.sign||1;
  modal(`<form><h3>${old?'হিসাব এডিট':'নতুন হিসাব'}</h3>
  <div class="bar" style="padding:0">${[['dep','জমা'],['memo','মেমো'],['custom','কাস্টম']].map(a=>`<button type="button" data-t="${a[0]}">${a[1]}</button>`).join('')}</div>
  <input name="memo"><label>তারিখ (ইচ্ছা হলে)<input type="date" name="date" value="${old?old.date:today()}"></label>
  <div class="bar" style="padding:0"><button type="button" id="sg" style="flex:0 0 56px"></button><input name="amt" inputmode="decimal" placeholder="পরিমাণ" required value="${old?old.amt:''}"></div>
  <input name="note" placeholder="নোট (ইচ্ছা হলে)" value="${esc(old?.note)}">
  <label>ছবি (ইচ্ছা হলে)<input type="file" name="file" accept="image/*"></label>
  ${old?.pic?'<label><input type="checkbox" name="rm" style="width:auto;min-height:0"> আগের ছবি মুছুন</label>':''}
  <button class="on">${old?'সেভ':'অ্যাড'}</button><button type="button" class="x">বাতিল</button></form>`);
  const f=dlg.querySelector('form'), m=f.elements.memo;
  const paint=()=>{
    f.querySelectorAll('[data-t]').forEach(b=>b.className=b.dataset.t===type?'on':'');
    if(type!=='custom')sign=type==='dep'?-1:1;
    m.readOnly=type==='dep';m.required=type!=='dep';
    m.placeholder=type==='memo'?'মেমো নং':'কী বাবদ লিখুন';
    if(type==='dep')m.value='জমা';else if(m.value==='জমা')m.value='';
    $('#sg').textContent=sign>0?'+':'−';$('#sg').className=sign>0?'green':'red';
  };
  m.value=old?.memo||'';paint();
  f.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{if(type!==b.dataset.t)m.value='';type=b.dataset.t;paint()});
  $('#sg').onclick=()=>{if(type==='custom'){sign=-sign;paint()}};
  let busy=false;
  f.onsubmit=async ev=>{ev.preventDefault();if(busy)return;
    const amt=Number(toEn(f.elements.amt.value).replace(/,/g,''));
    if(!(amt>0))return alert('সঠিক পরিমাণ লিখুন');
    busy=true;
    const id=old?.id||root.collection('pics').doc().id, file=f.elements.file.files[0];
    let pic=!!old?.pic;
    try{
      if(file){root.collection('pics').doc(id).set({d:await shrink(file)}).catch(fail);pic=true}
      else if(f.elements.rm?.checked){root.collection('pics').doc(id).delete();pic=false}
    }catch(x){busy=false;return alert('ছবিটি নেওয়া যায়নি')}
    const e={id,type,memo:m.value.trim(),date:f.elements.date.value,sign,amt,note:f.elements.note.value.trim(),pic,t:old?.t||Date.now()};
    root.collection('shops').doc(s.id).update({['entries.'+id]:e,u:Date.now()}).catch(fail);track();
    lastView='';dlg.close();render();
  };
}

if(firebaseConfig.apiKey==='PASTE_HERE') app.textContent='সেটআপ বাকি: config.js ফাইলে Firebase-এর তথ্য বসান।';
else{
  firebase.initializeApp(firebaseConfig);db=firebase.firestore();
  db.enablePersistence({synchronizeTabs:true}).catch(()=>alert('এই ব্রাউজারে অফলাইন সেভ চালু করা যায়নি'));
  let stop;
  firebase.auth().onAuthStateChanged(u=>{
    stop&&stop();ready=false;
    if(!u){app.style.padding='40px 16px';app.innerHTML='<h2>বাকি খাতা</h2><button class="on" id="in">Google দিয়ে লগইন</button>';
      $('#in').onclick=()=>firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider()).catch(e=>alert(e.message));return}
    root=db.collection('users').doc(u.uid);
    stop=root.collection('shops').onSnapshot({includeMetadataChanges:true},snap=>{
      shops=snap.docs.map(d=>({id:d.id,...d.data()}));fromCache=snap.metadata.fromCache;ready=true;
      // সার্চ বক্সে লেখার সময় পুরো পেজ নতুন করে আঁকা হবে না
      if(document.activeElement?.id==='q'){rows();status()}else render();
    },fail);
    track();
  });
}
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
