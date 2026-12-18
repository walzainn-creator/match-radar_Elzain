const CACHE = 'match-radar-v2';
const FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return; // live API calls go straight to the network
  e.respondWith(
    fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});

/* ===== Background reminders for Al Hilal & Al Nassr (Android, installed app) ===== */
async function checkAlerts(){
  try{
    const c = await caches.open('mr-alerts');
    const r = await c.match('./alerts.json'); if(!r) return;
    const list = await r.json();
    const sr = await c.match('./sent.json'); const sent = sr ? await sr.json() : {};
    const now = Date.now();
    for(const a of list){
      if(!a.ts) continue;
      const mins = (a.ts - now)/60000;
      const key = a.id + '_bg';
      if(mins <= 120 && mins > -30 && !sent[key]){
        sent[key] = 1;
        await self.registration.showNotification((a.team==='النصر'?'💛 ':'💙 ') + a.m,
          {body: (mins>0 ? 'تبدأ بعد ' + Math.round(mins) + ' دقيقة' : 'بدأت المباراة') + ' · ' + a.c, tag: key, icon:'icon-192.png', dir:'rtl', lang:'ar'});
      }
    }
    await c.put('./sent.json', new Response(JSON.stringify(sent), {headers:{'Content-Type':'application/json'}}));
  }catch(e){}
}
self.addEventListener('periodicsync', e => { if(e.tag === 'mr-alerts') e.waitUntil(checkAlerts()); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({type:'window'}).then(ws => ws.length ? ws[0].focus() : clients.openWindow('./index.html')));
});
