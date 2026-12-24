// 版本号：每次更新租车看板时改这里，手机就会下载新版本
const VERSION='2026-12-24-2';
const CACHE='zuche-'+VERSION;
const FILES=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('zuche-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('message',e=>{if(e.data==='skip')self.skipWaiting()});
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET')return;
  // 字体等外部文件：有网就用，没网就跳过（页面会用系统字体）
  if(u.origin!==location.origin){e.respondWith(caches.open(CACHE).then(c=>c.match(r).then(hit=>hit||fetch(r).then(res=>{if(res.ok&&/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))c.put(r,res.clone());return res}))).catch(()=>new Response('',{status:504})));return}
  e.respondWith(caches.open(CACHE).then(c=>c.match(r,{ignoreSearch:true}).then(hit=>hit||(r.mode==='navigate'?c.match('./index.html'):null)).then(hit=>hit||fetch(r))));
});
