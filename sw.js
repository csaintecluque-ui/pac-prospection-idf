/* Registre · CSC — Hors connexion : réseau d'abord, copie en cache si le réseau manque (iPhone en rendez-vous).
   Aucune donnée n'est mise en cache ici : seulement les fichiers de l'application. */
"use strict";
const C="registre-app-v1";
const LIBS=/^(fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com)$/;
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;
  const u=new URL(r.url);if(u.origin!==self.location.origin&&!LIBS.test(u.hostname))return;
  e.respondWith(fetch(r).then(res=>{if(res&&(res.ok||res.type==="opaque")){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp)).catch(()=>{})}return res})
    .catch(()=>caches.match(r).then(m=>m||(r.mode==="navigate"?caches.match(r,{ignoreSearch:true}).then(x=>x||caches.match("./index.html",{ignoreSearch:true})):undefined))
      .then(m=>m||Response.error())))});
