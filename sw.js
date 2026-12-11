const C='khata-v1';
const FILES=['./','index.html','app.js','config.js','manifest.json','icon-192.png','icon-512.png',
...['app','auth','firestore'].map(n=>`https://www.gstatic.com/firebasejs/10.14.1/firebase-${n}-compat.js`)];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||![location.host,'www.gstatic.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.host))return;
  // আগে ক্যাশ থেকে দেখাও, পেছনে নতুন কপি নামাও
  e.respondWith(caches.open(C).then(async c=>{
    const hit=await c.match(e.request);
    const net=fetch(e.request).then(r=>{if(r.ok||r.type==='opaque')c.put(e.request,r.clone());return r});
    if(hit){e.waitUntil(net.catch(()=>{}));return hit}
    return net;
  }));
});
