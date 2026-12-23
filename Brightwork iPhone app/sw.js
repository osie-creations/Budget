/* Brightwork: keeps the app on your device so it opens without internet, and shows Friday/Monday notifications.
   The page itself is fetched fresh whenever there's internet, so updates arrive on their own. */
const VERSION='bloom-2026-12-23b';
const FILES=['./','index.html','supabase.js','manifest.webmanifest','icons/apple-touch-icon.png','icons/icon-192.png','icons/icon-512.png',
 'fonts/baloo-2-latin-600-normal.woff2','fonts/baloo-2-latin-700-normal.woff2','fonts/nunito-latin-400-normal.woff2','fonts/nunito-latin-600-normal.woff2','fonts/nunito-latin-700-normal.woff2','fonts/nunito-latin-800-normal.woff2','fonts/bangers.woff2','fonts/chakra-400.woff2','fonts/chakra-600.woff2','fonts/chakra-700.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const req=e.request; if(req.method!=='GET') return;
  const url=new URL(req.url); if(url.origin!==location.origin) return; // Supabase calls go straight to the network
  if(req.mode==='navigate'||url.pathname.endsWith('/index.html')){
    e.respondWith(fetch(req).then(r=>{ const copy=r.clone(); caches.open(VERSION).then(c=>c.put('index.html',copy)); return r }).catch(()=>caches.match('index.html')));
    return }
  e.respondWith(caches.match(req,{ignoreSearch:true}).then(hit=>hit||fetch(req)));
});
self.addEventListener('push',e=>{
  let m={title:'Bloom Budget',body:'',url:'./'}; try{ m=Object.assign(m,e.data.json()) }catch(_){ if(e.data) m.body=e.data.text() }
  e.waitUntil(self.registration.showNotification(m.title,{body:m.body,icon:'icons/icon-192.png',badge:'icons/icon-192.png',data:{url:m.url},tag:m.url}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close(); const target=new URL((e.notification.data&&e.notification.data.url)||'./',self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{ for(const c of cs){ if('focus' in c){ c.navigate(target).catch(()=>{}); return c.focus() } } return self.clients.openWindow(target) }));
});
