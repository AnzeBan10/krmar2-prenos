/* ADRIA – service worker: deluje brez povezave po prvem nalaganju */
const V='krmar2-v11c';
const CORE=["./", "./index.html", "./three.min.js", "./manifest.webmanifest", "./icon.svg", "./icon-192.png", "./icon-512.png", "./fonts/fonts.css", "./fonts/b6-400.woff2", "./fonts/b6-700.woff2", "./fonts/bc-400-ext.woff2", "./fonts/bc-400.woff2", "./fonts/bc-500-ext.woff2", "./fonts/bc-500.woff2", "./fonts/bc-600-ext.woff2", "./fonts/bc-600.woff2", "./fonts/bc-700-ext.woff2", "./fonts/bc-700.woff2", "./fonts/is-italic-ext.woff2", "./fonts/is-italic.woff2", "./fonts/is-normal-ext.woff2", "./fonts/is-normal.woff2", "./fonts/ss-latin-300.woff2", "./fonts/ss-latin-400.woff2", "./fonts/ss-latin-500.woff2", "./fonts/ss-latin-600.woff2", "./fonts/ss-latin-700.woff2", "./fonts/ss-latin-ext-300.woff2", "./fonts/ss-latin-ext-400.woff2", "./fonts/ss-latin-ext-500.woff2", "./fonts/ss-latin-ext-600.woff2", "./fonts/ss-latin-ext-700.woff2"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  e.respondWith(caches.match(r).then(hit=>{
    const net=fetch(r).then(res=>{if(res&&(res.ok||res.type==='opaque')){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp));}return res;}).catch(()=>hit);
    return hit||net;
  }));
});
