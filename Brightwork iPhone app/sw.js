/* Brightwork: keeps the app on your device so it opens without internet, and shows Friday/Monday notifications.
   The page itself is fetched fresh whenever there's internet, so updates arrive on their own. */
const VERSION='bloom-2026-12-23c';
const FILES=['./','index.html','supabase.js','manifest.webmanifest','icons/apple-touch-icon.png','icons/icon-192.png','icons/icon-512.png',
 'fonts/baloo-2-latin-600-normal.woff2','fonts/baloo-2-latin-700-normal.woff2','fonts/nunito-latin-400-normal.woff2','fonts/nunito-latin-600-normal.woff2','fonts/nunito-latin-700-normal.woff2','fonts/nunito-latin-800-normal.woff2',
 'v2/','v2/index.html','v2/style.css','v2/app.js','v2/city.js','v2/manifest.webmanifest','v2/icon-180.png','v2/icon-192.png','v2/icon-512.png','fonts/marker.woff2','fonts/oxanium-400.woff2','fonts/oxanium-600.woff2','fonts/oxanium-700.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION&&k!=='bloom-look').map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const req=e.request; if(req.method!=='GET') return;
  const url=new URL(req.url); if(url.origin!==location.origin) return; // Supabase calls go straight to the network
  if(req.mode==='navigate'||url.pathname.endsWith('/index.html')){
    const key=/\/v2\/(index\.html)?$/.test(url.pathname)?'v2/index.html':'index.html'; // two apps, two saved pages
    e.respondWith(fetch(req).then(r=>{ if(r.ok){ const copy=r.clone(); caches.open(VERSION).then(c=>c.put(key,copy)) } return r }).catch(()=>caches.match(key)));
    return }
  e.respondWith(caches.match(req,{ignoreSearch:true}).then(hit=>hit||fetch(req)));
});
self.addEventListener('push',e=>{
  let m={title:'Bloom Budget',body:'',url:'./'}; try{ m=Object.assign(m,e.data.json()) }catch(_){ if(e.data) m.body=e.data.text() }
  e.waitUntil(caches.open('bloom-look').then(c=>c.match('look')).then(r=>r?r.text():'').catch(()=>'').then(look=>{ const v2=look==='v2',tidy=t=>v2?String(t).replace(/\p{Extended_Pictographic}\uFE0F?/gu,'').replace(/ so your plant gets its water/,'').trim():t;
    const icon=v2?'v2/icon-192.png':'icons/icon-192.png'; return self.registration.showNotification(tidy(m.title),{body:tidy(m.body),icon,badge:icon,data:{url:v2?m.url.replace('./','./v2/'):m.url},tag:m.url}) }));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close(); const target=new URL((e.notification.data&&e.notification.data.url)||'./',self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{ for(const c of cs){ if('focus' in c){ c.navigate(target).catch(()=>{}); return c.focus() } } return self.clients.openWindow(target) }));
});
