// Dedicated origin. Never put library or authentication responses in Cache Storage.
const cacheName='atlas-shell-BUILD_ID'
const shell=['./','./manifest.webmanifest','./icon192.png','./icon512.png'].map(path=>new URL(path,self.registration.scope).href)
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(shell))))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith('atlas-shell-')&&name!==cacheName)await caches.delete(name)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 if(event.request.method==='GET'&&shell.includes(event.request.url)){
  const cached=()=>caches.open(cacheName).then(cache=>cache.match(event.request))
  // Online portal redirects and permission denials must reach the browser.
  if(ssoShell&&event.request.mode==='navigate')event.respondWith(fetch(event.request).catch(cached))
  else event.respondWith(cached().then(hit=>hit||fetch(event.request)))
 }
})
