/* Registre · CSC — Thème : automatique (celui du système), clair ou sombre, au choix ; mémorisé dans ce navigateur.
   Le thème est appliqué dès le chargement de la page (petit script dans index.html) pour éviter un flash.
   Fichier 31 : chargé avant le démarrage, partage les déclarations des fichiers précédents. */
"use strict";
const THK="pac-idf-theme";
const TH=[["","Automatique",'<circle cx="8" cy="8" r="5.5"/><path d="M8 2.5v11a5.5 5.5 0 0 0 0-11z" fill="currentColor"/>'],["light","Clair",'<circle cx="8" cy="8" r="3"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4"/>'],["dark","Sombre",'<path d="M13 9.8A5.5 5.5 0 0 1 6.2 3a5.5 5.5 0 1 0 6.8 6.8z"/>']];
const thGet=()=>{try{return localStorage.getItem(THK)||""}catch(e){return ""}};
function thApply(v){const r=document.documentElement;if(v)r.dataset.theme=v;else delete r.dataset.theme;
  const b=$("#thBtn");if(b){const x=TH.find(t=>t[0]===v)||TH[0];b.innerHTML=SV+x[2]+'</svg><span>'+x[1]+'</span>';b.title="Thème : "+x[1].toLowerCase()+" · cliquer pour changer"}}
(()=>{const v=document.querySelector(".side-f .ver");if(v&&!$("#thBtn")){const r=document.createElement("div");r.className="th-row";v.parentNode.insertBefore(r,v);r.appendChild(v);r.insertAdjacentHTML("beforeend",'<button class="btn ghost th-btn" type="button" id="thBtn"></button>')}thApply(thGet())})();
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("#thBtn");if(!t)return;
  const cur=thGet(),i=TH.findIndex(x=>x[0]===cur),nx=TH[(i+1)%TH.length][0];try{if(nx)localStorage.setItem(THK,nx);else localStorage.removeItem(THK)}catch(_){}
  thApply(nx);toast("Thème : "+(TH.find(x=>x[0]===nx)||TH[0])[1].toLowerCase())});
