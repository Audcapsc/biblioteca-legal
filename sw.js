// La pantalla se actualiza cuando hay internet; las leyes guardadas se leen del aparato.
const APP='app-4',LEYES='leyes-2',BASE=['./','manifest.json','icono-180.png','icono-512.png','nif.js','pdf/pdf.min.mjs','pdf/pdf.worker.min.mjs'];
self.addEventListener('install',e=>e.waitUntil(caches.open(APP).then(c=>c.addAll(BASE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==APP&&x!==LEYES).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET')return;
 if(u.origin===location.origin&&/\/[pbtr]\/\d+\.json$/.test(u.pathname)){e.respondWith(caches.open(LEYES).then(c=>c.match(r).then(m=>m||fetch(r).then(x=>{if(x.ok)c.put(r,x.clone());return x}))));return}
 if(/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){e.respondWith(caches.open(APP).then(c=>c.match(r).then(m=>m||fetch(r).then(x=>{c.put(r,x.clone());return x}))));return}
 if(u.origin===location.origin){const k=r.mode==='navigate'?'./':r;e.respondWith(fetch(r).then(x=>{if(x.ok){const y=x.clone();caches.open(APP).then(c=>c.put(k,y))}return x}).catch(()=>caches.match(k)))}});
