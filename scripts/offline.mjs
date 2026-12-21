import {readdirSync,writeFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
const files=readdirSync('dist',{recursive:true,withFileTypes:true}).filter(i=>i.isFile()&&i.name!=='sw.js').map(i=>'./'+(i.parentPath.endsWith('assets')?'assets/':'')+i.name)
writeFileSync('dist/sw.js',`
const cacheName='vanhanh-${randomUUID()}'
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(${JSON.stringify(files)})).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('vanhanh-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{if(e.request.method==='GET')e.respondWith(caches.open(cacheName).then(c=>c.match(e.request.mode==='navigate'?'./index.html':e.request,{ignoreVary:true})).then(r=>r||fetch(e.request)))}
`)
