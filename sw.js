// 版本号：每次更新页面时改这里，手机就会下载新版本
const VERSION='2026-12-24-3';
const CACHE='jizhang-'+VERSION;
const FILES=['./','./index.html','./owe.css','./owe.js','./sec.css','./sec.js','./hq.css','./hq.js','./bk.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('jizhang-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('message',e=>{if(e.data==='skip')self.skipWaiting()});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  // 租车看板（zuche/）有自己的离线缓存，这里不接管
  if(new URL(r.url).pathname.includes('/zuche/'))return;
  e.respondWith(caches.open(CACHE).then(c=>c.match(r,{ignoreSearch:true}).then(hit=>hit||(r.mode==='navigate'?c.match('./index.html'):null)).then(hit=>hit||fetch(r))));
});
