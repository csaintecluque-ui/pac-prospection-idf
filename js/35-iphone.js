/* Registre · CSC — Mode iPhone et échanges PC ↔ iPhone par un dossier OneDrive.
   iPhone : Aujourd'hui, Comptes, CR à coller (texte libre), Nouveau, Échanges. Les devis y restent en lecture.
   Le PC reste la référence : il écrit « Registre_pour_iPhone.json » dans le dossier relié et le réécrit après
   chaque modification ; l'iPhone renvoie « Registre_iPhone_….json » avec ce qu'il a ajouté ou modifié
   (comptes, contacts, actions et CR). Le PC l'intègre tout seul, la version la plus récente de chaque fiche gagne.
   Chargé avant 18-demarrage.js (toujours en dernier) : partage les déclarations des fichiers précédents. */
"use strict";

const MB_K="registre-iphone",MB_CRK="registre-iphone-cr";
const MB_COLL=[["comptes",knorm],["contacts",ctnorm],["actions",anorm]];
const MB_COPY="Registre_pour_iPhone.json",MB_PRE="Registre_iPhone_";
const MB=(()=>{let d={};try{d=JSON.parse(localStorage.getItem(MB_K)||"{}")}catch(e){}
  return Object.assign({force:"",copieLe:"",recueLe:"",envoyeLe:"",envoyeN:0,envoyeSig:[],pcEcritLe:"",pcDernier:null,dirNom:""},d)})();
const mbSave=()=>{try{localStorage.setItem(MB_K,JSON.stringify(MB))}catch(e){}};
(()=>{const q=new URLSearchParams(location.search);if(q.has("iphone")&&MB.force!=="pc"){MB.force="mob";mbSave()}else if(q.has("pc")){MB.force="pc";mbSave()}})();
let MBB=null,MBD=null,MB_DIRTY=false,MB_T=0,MB_SCAN=0;
const MBV={tab:"jour",k:"",q:"",cr:null,lim:40};
const mbSmall=()=>window.matchMedia("(max-width:700px)").matches&&(navigator.maxTouchPoints>0);
/* Le PC de référence (celui qui écrit la copie) reste en version complète, même en fenêtre étroite sur écran tactile */
const mbOn=()=>!IN_FRAME&&(MB.force==="mob"||(MB.force!=="pc"&&!MB.pcEcritLe&&mbSmall()));
const mbStandalone=()=>window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
const mbFS=()=>!IN_FRAME&&"showDirectoryPicker" in window;
const mbM=x=>x.majLe||x.creeLe||"";
const mbHM=h=>h?String(h).replace(":","h"):"";
const mbTel=t=>String(t||"").replace(/[^+\d]/g,"");

const MI_JOUR=SV+'<rect x="2.5" y="3.5" width="11" height="10" rx="1.5"/><path d="M2.5 6.5h11M5.5 2v3M10.5 2v3"/><circle cx="8" cy="10" r="1.1" fill="currentColor"/></svg>';
const MI_K=SV+'<path d="M3 14V3.5h6.5V14M9.5 7H13v7M2 14h12M5 6h2M5 8.5h2M5 11h2M11 9.5h.5M11 11.8h.5"/></svg>';
const MI_SYNC=SV+'<path d="M13 5.5A5.5 5.5 0 0 0 3.2 4.3M3 10.5a5.5 5.5 0 0 0 9.8 1.2"/><path d="M13 2.5v3h-3M3 13.5v-3h3"/></svg>';
const MI_BACK=SV+'<path d="M10 3 5 8l5 5"/></svg>';
const MI_PASTE=SV+'<rect x="3.5" y="3" width="9" height="11" rx="1.5"/><path d="M6 3V2h4v1M6 7h4M6 9.5h4M6 12h2.5"/></svg>';
const MI_PIN=SV+'<path d="M8 14s4.5-4.2 4.5-7.5a4.5 4.5 0 0 0-9 0C3.5 9.8 8 14 8 14z"/><circle cx="8" cy="6.5" r="1.6"/></svg>';
const MI_PHONE=SV+'<rect x="4.5" y="1.5" width="7" height="13" rx="1.6"/><path d="M7 12.3h2"/></svg>';
const MI_TDB=SV+'<path d="M7 2.6A5.6 5.6 0 1 0 13.4 9H7z"/><path d="M9.2 1.5a5.3 5.3 0 0 1 5.3 5.3H9.2z"/></svg>';
const MI_UP=SV+'<path d="m4 10 4-4 4 4"/></svg>';
const MI_CHK=SV+'<path d="m3 8.5 3 3 7-7"/></svg>';

/* ================= Base : ce que contenait la dernière copie du PC reçue sur cet iPhone ================= */
async function mbBase(){if(MBB)return MBB;try{MBB=(await appGet("iphone-base"))||{}}catch(e){MBB={}}return MBB}
/* À envoyer : nouveau ici, ou modifié depuis la copie du PC */
function mbPending(){const B=MBB||{},out=[];
  MB_COLL.forEach(([c])=>{const b=B[c]||{};S[c].forEach(x=>{if(!(x.id in b)||mbM(x)>(b[x.id]||""))out.push({c,x})})});return out}
const mbSig=P=>P.map(p=>p.c+":"+p.x.id+":"+mbM(p.x));
/* Pas encore envoyé : le badge ne compte que ceux-là ; les envoyés attendent la prochaine copie du PC */
const mbUnsent=P=>{const s=new Set(MB.envoyeSig||[]);return P.filter(p=>!s.has(p.c+":"+p.x.id+":"+mbM(p.x)))};
const mbIsCR=a=>a.statut==="fait"&&!!String(a.details||"").trim()&&a.origine!=="mailing";
function mbCount(P){const n={cr:0,act:0,ct:0,k:0};P.forEach(p=>{if(p.c==="actions")mbIsCR(p.x)?n.cr++:n.act++;else if(p.c==="contacts")n.ct++;else n.k++});return n}
const mbCountTxt=n=>[n.cr&&pl(n.cr,"compte rendu","comptes rendus"),n.act&&pl(n.act,"action"),n.ct&&pl(n.ct,"contact"),n.k&&pl(n.k,"compte")].filter(Boolean).join(", ");

/* ================= iPhone : récupérer la copie du PC (fusion : rien de ce qui reste à envoyer n'est perdu) ================= */
async function mbImportCopy(j){
  if(!j||j.type!=="copie-iphone"||!j.data||j.data.schema!==SCHEMA){toast("Ce fichier n'est pas la copie de Registre pour l'iPhone ("+MB_COPY+").");return null}
  await mbBase();const d=j.data,F=j.fusions||{},pend=mbPending().filter(p=>!F[p.x.id]),B={},st={gardes:0};
  pend.forEach(p=>{["compteId","contactId"].forEach(f=>{if(p.x[f]&&F[p.x[f]])p.x[f]=F[p.x[f]]})});
  MB_COLL.forEach(([c,nf])=>{B[c]={};const L=(d[c]||[]).map(nf),ix=new Map(L.map((x,i)=>[x.id,i]));L.forEach(x=>{B[c][x.id]=mbM(x)});
    pend.filter(p=>p.c===c).forEach(p=>{const i=ix.get(p.x.id);if(i==null){L.push(p.x);st.gardes++}else if(mbM(p.x)>mbM(L[i])){L[i]=p.x;st.gardes++}});
    S[c]=L});
  S.cibles=(d.cibles||[]).map(norm);S.plans=Array.isArray(d.plans)?d.plans:[];S.pac=(d.pac||[]).map(pnorm);S.devis=(d.devis||[]).map(dvnorm);
  S.reunions=(d.reunions||[]).map(rsnorm);S.swot=(d.swot||[]).map(swnorm);S.mailing=[];S.liens=[];
  S.settings=Object.assign({objectif:8},d.settings||{});
  bump();ensurePlans();repairLinks();MBB=B;try{await appPut("iphone-base",B)}catch(e){}
  MB.copieLe=j.exportLe||"";MB.recueLe=now();MB.envoyeSig=[];mbSave();commit();return st}
function mbPickCopy(file){if(!file)return;if(MB.pcEcritLe){toast("Cet appareil est le PC de référence : la copie se charge sur l'iPhone.");return}const r=new FileReader();
  r.onload=async()=>{let j=null;try{j=JSON.parse(r.result)}catch(e){}
    if(j&&j.type==="envoi-iphone"){toast("Ce fichier est un envoi de l'iPhone : il s'intègre sur le PC.");return}
    const st=await mbImportCopy(j);if(!st)return;MBV.tab="jour";mbDraw();
    toast("Copie du PC du "+mbWhen(MB.copieLe)+" chargée"+(st.gardes?" · "+pl(st.gardes,"ajout gardé","ajouts gardés")+" (pas encore sur le PC)":""))};
  r.readAsText(file)}
const mbWhen=iso=>iso?fday(iso.slice(0,10))+" à "+new Date(iso).toTimeString().slice(0,5).replace(":","h"):"";

/* ================= iPhone : envoyer au PC (feuille de partage : Enregistrer dans Fichiers › OneDrive) ================= */
async function mbSend(){const P=mbPending();if(!P.length){toast("Rien à envoyer : tout est déjà dans la copie du PC.");return}
  const env={app:"Registre",type:"envoi-iphone",version:1,schema:SCHEMA,envoyeLe:now(),copieLe:MB.copieLe,comptes:[],contacts:[],actions:[]};
  P.forEach(p=>env[p.c].push(p.x));
  const d=new Date(),name=MB_PRE+todayISO()+"_"+String(d.getHours()).padStart(2,"0")+"h"+String(d.getMinutes()).padStart(2,"0")+".json";
  const file=new File([JSON.stringify(env)],name,{type:"application/json"});let ok=true;
  if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:name})}catch(e){if(e&&e.name==="AbortError"){toast("Envoi annulé");return}ok=false}}
  else ok=false;
  if(!ok)saveBlob(file,name);
  MB.envoyeLe=now();MB.envoyeN=P.length;MB.envoyeSig=mbSig(P);mbSave();mbDraw();
  toast(ok?"Envoyé : "+mbCountTxt(mbCount(P)):"Fichier téléchargé : déplace-le dans ton dossier OneDrive")}

/* ================= PC : dossier OneDrive relié, copie pour l'iPhone, envois de l'iPhone ================= */
async function mbDir(ask){if(!MBD){try{MBD=(await appGet("iphone-dir"))||null}catch(e){}}if(!MBD)return null;
  try{let p=await MBD.queryPermission({mode:"readwrite"});if(p==="granted")return MBD;
    if(ask){p=await MBD.requestPermission({mode:"readwrite"});if(p==="granted")return MBD}}catch(e){}return null}
async function mbPickDir(){try{const h=await window.showDirectoryPicker({id:"registre-iphone",mode:"readwrite",startIn:"documents"});
    MBD=h;await appPut("iphone-dir",h);MB.dirNom=h.name;mbSave();await mbWriteCopy(false);await mbIntegrate(false);mbPcBadge();mbPcDraw()}
  catch(e){if(e&&e.name!=="AbortError")toast("Dossier inaccessible : choisissez un dossier de votre OneDrive.")}}
function mbCopyText(){return JSON.stringify({app:"Registre",type:"copie-iphone",version:1,exportLe:now(),fusions:MB.fus||{},data:mbCopyData()})}
async function mbSaveCopyAs(){const txt=mbCopyText();
  if(window.showSaveFilePicker&&!IN_FRAME){try{const h=await window.showSaveFilePicker({id:"registre-iphone",suggestedName:MB_COPY,types:[{description:"Copie de Registre",accept:{"application/json":[".json"]}}]});
      const w=await h.createWritable();await w.write(txt);await w.close()}catch(e){if(e&&e.name!=="AbortError")toast("Enregistrement impossible.");return}}
  else saveBlob(new Blob([txt],{type:"application/json"}),MB_COPY);
  MB.pcEcritLe=now();mbSave();toast("Copie pour l'iPhone enregistrée");if(MODAL==="mbpc")mbPcDraw()}
function mbCopyData(){const sn=snapshot();return Object.assign({},sn,{mailing:[],liens:[],settings:Object.assign({},sn.settings)})}
async function mbWriteCopy(ask){const d=await mbDir(ask);if(!d)return false;
  try{const fh=await d.getFileHandle(MB_COPY,{create:true}),w=await fh.createWritable();
    await w.write(mbCopyText());await w.close();
    MB.pcEcritLe=now();mbSave();MB_DIRTY=false;return true}catch(e){return false}}
async function mbScan(ask){const d=await mbDir(ask);if(!d)return [];const L=[];
  try{for await(const [n,h] of d.entries()){if(h.kind==="file"&&n.startsWith(MB_PRE)&&/\.json$/i.test(n))L.push({n,h})}}catch(e){}
  return L.sort((a,b)=>a.n.localeCompare(b.n))}
/* Intégration : ajout des nouveautés, la fiche la plus récente gagne ; un compte créé sur l'iPhone sous un nom déjà connu rejoint ce compte */
function mbMergeEnvoi(j){if(!j||j.type!=="envoi-iphone"||j.schema!==SCHEMA)return null;
  const r={ajouts:0,majs:0,pc:0,fusions:0,cr:0,act:0,ct:0,k:0},map={},rk=id=>map[id]||id;
  const lww=(c,o)=>{const i=S[c].findIndex(x=>x.id===o.id);if(i<0)return 0;if(mbM(o)>mbM(S[c][i])){S[c][i]=o;r.majs++;return 2}r.pc++;return 1};
  (j.comptes||[]).map(knorm).forEach(k=>{if(lww("comptes",k))return;const same=findCompte(k.nom);if(same){map[k.id]=same.id;r.fusions++;return}S.comptes.push(k);r.ajouts++;r.k++});
  (j.contacts||[]).map(ctnorm).forEach(c=>{c.compteId=rk(c.compteId);if(lww("contacts",c))return;
    const same=findContact(c.compteId,c);if(same){map[c.id]=same.id;["fonction","tel","mail"].forEach(f=>{if(!same[f]&&c[f])same[f]=c[f]});same.majLe=now();r.fusions++;return}
    S.contacts.push(c);r.ajouts++;r.ct++});
  (j.actions||[]).map(anorm).forEach(a=>{a.compteId=rk(a.compteId);a.contactId=rk(a.contactId);const w=lww("actions",a);if(w){if(w===2&&mbIsCR(a))r.cr++;return}S.actions.push(a);r.ajouts++;mbIsCR(a)?r.cr++:r.act++});
  if(Object.keys(map).length){const F=Object.assign(MB.fus||{},map),K=Object.keys(F);K.slice(0,Math.max(0,K.length-400)).forEach(k=>delete F[k]);MB.fus=F}
  bump();repairLinks();return r}
async function mbIntegrate(ask){const L=await mbScan(ask);if(!L.length)return null;const T={f:0,ajouts:0,majs:0,pc:0,fusions:0,cr:0,act:0,ct:0,k:0};
  for(const {n,h} of L){try{const j=JSON.parse(await (await h.getFile()).text()),r=mbMergeEnvoi(j);if(!r)continue;
      Object.keys(r).forEach(k=>T[k]+=r[k]);T.f++;try{await MBD.removeEntry(n)}catch(e){}}catch(e){}}
  if(!T.f)return null;
  MB.pcDernier=Object.assign({le:now()},T);mbSave();commit();await mbWriteCopy(false);mbPcNotice(T);return T}
function mbPcNotice(T){const txt=mbCountTxt({cr:T.cr,act:T.act,ct:T.ct,k:T.k})||"des mises à jour";
  toast("Depuis l'iPhone : "+txt);const b=$("#banner");if(!b||!b.hidden)return;
  b.hidden=false;b.className="notice";b.innerHTML='<b>Depuis l\'iPhone</b> : '+esc(txt)+' intégré'+(T.cr+T.act+T.ct+T.k>1?'s':'')+(T.pc?' · '+pl(T.pc,"fiche gardée","fiches gardées")+' telle'+(T.pc>1?'s':'')+' sur le PC (plus récente'+(T.pc>1?'s':'')+')':'')+'. '+
    (T.cr?'<button class="btn" type="button" data-mbgo="cr">Voir les comptes rendus</button> ':'')+'<button class="btn ghost" type="button" data-mbgo="ok">OK</button>'}
function mbFileIn(file){if(!file)return;const r=new FileReader();
  r.onload=()=>{let j=null;try{j=JSON.parse(r.result)}catch(e){}const T=mbMergeEnvoi(j);
    if(!T){toast("Ce fichier n'est pas un envoi de Registre sur l'iPhone.");return}MB.pcDernier=Object.assign({le:now(),f:1},T);mbSave();commit();mbWriteCopy(false);mbPcNotice(T);if(MODAL==="mbpc")mbPcDraw()};
  r.readAsText(file)}
function mbDirty(){if(mbOn()||!MBD)return;MB_DIRTY=true;clearTimeout(MB_T);MB_T=setTimeout(()=>{if(MB_DIRTY)mbWriteCopy(false)},20000)}
async function mbPcAuto(){if(mbOn()||!mbFS())return;if(!MBD){try{MBD=(await appGet("iphone-dir"))||null}catch(e){}}
  if(!MBD){mbPcBadge();return}const d=await mbDir(false);mbPcBadge();if(!d)return;
  MB_SCAN=Date.now();const T=await mbIntegrate(false);if(!T&&(!MB.pcEcritLe||MB_DIRTY))mbWriteCopy(false)}
async function mbPcBadge(){const b=$("#mbPcBtn");if(!b)return;let need=false;
  if(MBD){try{need=(await MBD.queryPermission({mode:"readwrite"}))!=="granted"}catch(e){need=true}}
  b.classList.toggle("need",need);b.title=need?"iPhone : cliquez pour autoriser l'accès au dossier OneDrive":"iPhone : échanges par OneDrive"}
async function mbPcDraw(){const fs=mbFS();let st="none";
  if(fs){if(!MBD){try{MBD=(await appGet("iphone-dir"))||null}catch(e){}}if(MBD){try{st=await MBD.queryPermission({mode:"readwrite"})}catch(e){st="prompt"}}}
  const D=MB.pcDernier,url=location.origin+location.pathname.replace(/index\.html$/,"");
  const step=(n,h,body)=>'<div class="mbp-s"><span class="mbp-n num">'+n+'</span><div class="grow"><h4>'+h+'</h4>'+body+'</div></div>';
  showModal(mHead("iPhone","Registre sur l'iPhone")+'<div class="db">'+
    '<p class="hint" style="margin:0">Le PC reste la référence. Il dépose une copie dans un dossier OneDrive ; l\'iPhone la récupère, puis y renvoie ses CR, actions, contacts et comptes. Registre les intègre ici tout seul.</p>'+
    (!fs?'<div class="notice warn">'+(IN_FRAME?'Ouvrez Registre en pleine page (hors Notion), dans Chrome ou Edge, pour relier le dossier OneDrive.':'Ce navigateur ne permet pas de relier un dossier : utilisez Chrome ou Edge.')+'</div>':
    step(1,"Dossier d'échange OneDrive",MBD?'<p><b>'+esc(MBD.name||MB.dirNom)+'</b>'+(st==="granted"?' · <span class="mbp-ok">accès autorisé</span>':' · accès à autoriser')+'</p>'+
        (st!=="granted"?'<button class="btn primary" type="button" data-mbpc="allow">Autoriser l\'accès</button> ':'')+'<button class="btn" type="button" data-mbpc="dir">Changer de dossier</button>'+
        (st!=="granted"?'<p class="hint">Chrome propose « Autoriser à chaque visite » : choisissez-le, les échanges se feront ensuite tout seuls.</p>':''):
      '<p class="hint"><b>Automatique</b> : créez dans votre OneDrive un dossier dédié, vide, par exemple « Registre iPhone », et choisissez-le. Chrome donne alors à Registre l\'accès à ce seul dossier (lecture et écriture), comme pour l\'ancienne sauvegarde automatique : n\'y rangez rien d\'autre.</p><button class="btn primary" type="button" data-mbpc="dir">Choisir le dossier</button>'+
      '<p class="hint"><b>Manuel</b>, sans accès donné à l\'avance : enregistrez la copie vous-même dans OneDrive, et intégrez les fichiers de l\'iPhone un par un (bouton plus bas).</p>')+
    step(2,"Copie pour l'iPhone",'<p>'+(MB.pcEcritLe?'Écrite le '+esc(mbWhen(MB.pcEcritLe)):'Pas encore écrite')+'. '+(MBD?'Réécrite toute seule après vos modifications, tant que Registre est ouvert.':'À enregistrer dans OneDrive avant de la récupérer sur l\'iPhone.')+'</p>'+
      (MBD?'<button class="btn" type="button" data-mbpc="write">Mettre à jour maintenant</button>':'<button class="btn" type="button" data-mbpc="saveas">Enregistrer la copie pour l\'iPhone…</button>'))+
    step(3,"Envois de l'iPhone",'<p>'+(MBD?'Intégrés tout seuls à l\'ouverture de Registre et quand vous revenez sur l\'onglet, puis retirés du dossier.':'Avec le bouton « Intégrer un fichier de l\'iPhone… » ci-dessous.')+
      (D?' Dernier : '+esc(mbWhen(D.le))+', '+esc(mbCountTxt({cr:D.cr,act:D.act,ct:D.ct,k:D.k})||"mises à jour")+'.':'')+'</p>'+
      (MBD?'<button class="btn" type="button" data-mbpc="scan">Vérifier maintenant</button> ':'')))+
    '<label class="btn ghost mbp-file">Intégrer un fichier de l\'iPhone…<input type="file" accept=".json,application/json" data-mbpc="file" hidden></label>'+
    '<details class="ol-help"><summary>Installer Registre sur l\'iPhone</summary><ul>'+
      '<li>Sur l\'iPhone, ouvrez <b>'+esc(url)+'</b> dans Safari.</li>'+
      '<li>Bouton Partager › <b>Sur l\'écran d\'accueil</b>. Ouvrez ensuite Registre depuis l\'icône : ses données sont séparées de Safari.</li>'+
      '<li>Dans Registre sur l\'iPhone : <b>Échanges › Récupérer la copie du PC</b>, puis OneDrive › votre dossier › '+MB_COPY+'.</li></ul></details>'+
  '</div><div class="df"><span class="grow"></span><button class="btn" type="button" data-act="mclose">Fermer</button></div>',"mbpc")}

/* ================= iPhone : écrans ================= */
function mbEnsure(){let m=$("#mob");if(m)return m;
  document.body.insertAdjacentHTML("afterbegin",'<div id="mob"><header class="mb-h" id="mbH"></header><div class="mb-c" id="mbC"></div><nav class="mb-t" id="mbT" aria-label="Navigation"></nav></div>');return $("#mob")}
function mbDraw(){const on=mbOn();document.body.classList.toggle("mob",on);const pcb=$("#mbBackMob");if(pcb)pcb.hidden=!(MB.force==="pc"&&mbSmall());
  if(!on){const m=$("#mob");if(m)m.hidden=true;return}
  const m=mbEnsure();m.hidden=false;const P=mbPending(),np=mbUnsent(P).length;
  const TT=[["jour","Agenda",MI_JOUR],["comptes","Comptes",MI_K],["plus","Nouveau",I_PLUS],["tdb","Tableau de bord",MI_TDB],["sync","Échanges",MI_SYNC]];
  const ti={jour:"Agenda",comptes:MBV.k?"Compte":"Comptes",cr:"Compte rendu",plus:"Nouveau",tdb:"Tableau de bord",sync:"Échanges"}[MBV.tab];
  const lg=document.querySelector(".brand svg");
  $("#mbH").innerHTML=(lg?lg.outerHTML.replace("<svg ",'<svg class="lg" '):'')+'<h1>'+esc(ti)+'</h1>'+
    '<button class="mb-pend'+(np?' on':'')+'" type="button" data-mbtab="sync" title="Échanges avec le PC">'+MI_SYNC+(np?'<span class="num">'+np+'</span>':'')+'</button>';
  $("#mbT").innerHTML=TT.map(([k,l,i])=>'<button type="button" data-mbtab="'+k+'" class="'+(k==="plus"?'ctr':'')+'"'+(MBV.tab===k||(k==="plus"&&MBV.tab==="cr")?' aria-current="page"':'')+'>'+i+'<span>'+l+'</span>'+(k==="sync"&&np?'<b class="num">'+np+'</b>':'')+'</button>').join("");
  const C=$("#mbC");C.innerHTML=MBV.tab==="comptes"?(MBV.k?mbFiche(MBV.k):mbComptes()):MBV.tab==="cr"?mbCrView():MBV.tab==="plus"?mbPlus():MBV.tab==="tdb"?mbTdb():MBV.tab==="sync"?mbSync(P):mbJour();
  if(MBV.tab==="cr")mbCrSugg()}
function mbGo(tab,k){MBV.tab=tab;if(k!==undefined)MBV.k=k;mbDraw();window.scrollTo(0,0)}

/* --- Aujourd'hui --- */
function mbIt(a,o){o=o||{};const k=o.noK?null:kOf(a.compteId),late=a.date<todayISO(),showD=a.date!==todayISO()&&!o.noD;
  return '<button type="button" class="mb-it" data-mba="'+esc(a.id)+'"><span class="mb-ico t-'+esc(a.type)+'">'+(I_EV[a.type]||I_EV.autre||"")+'</span><span class="grow"><b>'+esc(a.objet||ALBL[a.type]||"Action")+'</b>'+
    '<small>'+(k?esc(k.nom):!a.compteId&&!o.noK?'Interne':esc(o.noK&&a.details?String(a.details).trim().slice(0,90):''))+'</small></span><span class="mb-when num'+(late?' late':'')+'">'+(showD?esc(fday(a.date))+(a.heure?'<br>':''):'')+esc(mbHM(a.heure))+'</span></button>'}
/* --- Agenda : calendrier (semaine ou mois), journée choisie en dessous --- */
const mbWk0=d=>addD(d,-((dObj(d).getDay()+6)%7));
const mbMAdd=(iso,n)=>{const [y,m]=iso.split("-").map(Number),d=new Date(y,m-1+n,1);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-01"};
const mbCap=x=>x?x.charAt(0).toUpperCase()+x.slice(1):x;
const mbLong=d=>mbCap(dObj(d).toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"}));
function mbCal(){if(!MBV.cal)MBV.cal={view:MB.calView==="semaine"?"semaine":"mois",sel:todayISO(),ref:todayISO()};return MBV.cal}
function mbDays(){const c=mbCal();if(c.view==="semaine"){const a=mbWk0(c.ref);return Array.from({length:7},(_,i)=>addD(a,i))}
  const m1=c.ref.slice(0,8)+"01",last=addD(mbMAdd(m1,1),-1),L=[];let d=mbWk0(m1);while(d<=last||L.length%7){L.push(d);d=addD(d,1)}return L}
function mbDayMap(from,to){const m=new Map(),g=d=>{if(!m.has(d))m.set(d,{a:[],r:[],d:[]});return m.get(d)};
  S.actions.forEach(a=>{if(a.date&&a.date>=from&&a.date<=to&&a.statut!=="annule"&&a.origine!=="mailing")g(a.date).a.push(a)});
  S.reunions.forEach(r=>{if(r.date&&r.date>=from&&r.date<=to&&r.statut!=="annule")g(r.date).r.push(r)});
  S.devis.forEach(d=>{const due=dvRelDue(d);if(due&&due>=from&&due<=to)g(due).d.push(d)});return m}
const mbDotK=a=>a.statut==="fait"?"done":isRdv(a.type)||a.type==="evenement"?"rdv":a.type==="appel"?"appel":"rappel";
function mbJour(){const c=mbCal(),t=todayISO(),D=mbDays(),M=mbDayMap(D[0]<c.sel?D[0]:c.sel,D[D.length-1]>c.sel?D[D.length-1]:c.sel),mo=c.ref.slice(0,7);
  const late=S.actions.filter(a=>isOpen(a)&&a.date&&a.date<t&&a.origine!=="mailing").length,rel=S.devis.filter(d=>{const due=dvRelDue(d);return due&&due<=t}).length;
  const [y,m]=c.ref.split("-").map(Number);
  const MC=["janv.","févr.","mars","avr.","mai","juin","juil.","août","sept.","oct.","nov.","déc."];
  const lbl=c.view==="mois"?mbCap(MOIS[m-1])+(y!==+t.slice(0,4)?" "+y:""):(()=>{const a=D[0],b=D[6],ma=MC[+a.slice(5,7)-1],mb=MC[+b.slice(5,7)-1];return +a.slice(8)+(ma!==mb?" "+ma:"")+" – "+(+b.slice(8))+" "+mb})();
  const cell=d=>{const x=M.get(d)||{a:[],r:[],d:[]},dots=x.a.map(mbDotK).concat(x.r.map(()=>"reu"),x.d.map(()=>"rel")).slice(0,4);
    return '<button type="button" class="mb-dc'+(c.view==="mois"&&d.slice(0,7)!==mo?' out':'')+(d===t?' today':'')+(d===c.sel?' sel':'')+'" data-mbday="'+d+'"><span>'+(+d.slice(8))+'</span><i>'+dots.map(k=>'<b class="'+k+'"></b>').join("")+'</i></button>'};
  const x=M.get(c.sel)||{a:[],r:[],d:[]};
  const A=x.a.slice().sort((p,q)=>(p.heure||"").localeCompare(q.heure||"")||(p.statut==="fait")-(q.statut==="fait"));
  const R=x.r.slice().sort((p,q)=>(p.heure||"").localeCompare(q.heure||""));
  const row=a=>{const k=kOf(a.compteId),done=a.statut==="fait",end=a.heure&&/^\d{1,2}:\d{2}$/.test(a.heure)?(()=>{const [h,mi]=a.heure.split(":").map(Number),e=h*60+mi+(OL_DUR[a.type]||30);return String(Math.floor(e/60)%24).padStart(2,"0")+"h"+String(e%60).padStart(2,"0")})():"";
    return '<button type="button" class="mb-ev k-'+mbDotK(a)+(done?' done':'')+(!done&&a.date<t?' late':'')+'" '+(done?'data-mbread':'data-mba')+'="'+esc(a.id)+'"><span class="mb-tm">'+(a.heure?esc(mbHM(a.heure))+(end&&isRdv(a.type)?'<small>'+end+'</small>':''):'<small>Journée</small>')+'</span>'+
      '<span class="grow"><b>'+(done?MI_CHK:'')+esc(a.objet||ALBL[a.type]||"Action")+'</b><small>'+esc([ALBL[a.type],k?k.nom:a.compteId?"":"Interne"].filter(Boolean).join(" · "))+'</small></span></button>'};
  const rrow=r=>'<button type="button" class="mb-ev k-reu'+(r.statut==="fait"?' done':'')+'" data-mbrs="'+esc(r.id)+'"><span class="mb-tm">'+(r.heure?esc(mbHM(r.heure)):'<small>Journée</small>')+'</span><span class="grow"><b>'+esc(rsTitle(r))+'</b><small>'+esc(["Réunion",r.agence].filter(Boolean).join(" · "))+'</small></span></button>';
  const drow=d=>{const k=kOf(d.compteId),ct=ctById(d.contactId)||(k?principal(k.id):null);
    return '<div class="mb-ev k-rel"><span class="mb-tm"><small>Relance</small></span><span class="grow"><b>'+esc(k?k.nom:"Devis")+'</b><small>'+esc((d.numero?"Devis n° "+d.numero+" · ":"")+eur(dvSum(d).tot)+" HT")+'</small></span>'+
      (ct&&mbTel(ct.tel)?'<a class="mb-ic" href="tel:'+esc(mbTel(ct.tel))+'" title="Appeler '+esc(ct.nom)+'">'+I_TEL+'</a>':'')+(ct&&ct.mail?'<a class="mb-ic" href="mailto:'+esc(ct.mail)+'" title="Écrire à '+esc(ct.nom)+'">'+I_MAIL+'</a>':'')+'</div>'};
  const n=A.length+R.length+x.d.length;
  return (!MB.recueLe&&!S.comptes.filter(k=>!/sans compte/i.test(k.nom)).length?'<section class="mb-card mb-hello"><h3>Bienvenue</h3><p>Commence par récupérer la copie de Registre déposée par le PC dans ton OneDrive.</p><button class="btn primary" type="button" data-mbtab="sync">Récupérer la copie du PC</button></section>':'')+
    '<section class="mb-card mb-cal"><div class="mb-calh"><button type="button" class="mb-nav" data-mbcal="prev" aria-label="Précédent">'+MI_BACK+'</button><b>'+esc(lbl)+'</b><button type="button" class="mb-nav nx" data-mbcal="next" aria-label="Suivant">'+MI_BACK+'</button><span class="grow"></span>'+
      (c.sel!==t||!D.includes(t)?'<button type="button" class="mb-today" data-mbcal="today">Auj.</button>':'')+
      '<div class="mb-seg sm"><button type="button" data-mbcal="semaine" aria-pressed="'+(c.view==="semaine")+'">Sem.</button><button type="button" data-mbcal="mois" aria-pressed="'+(c.view==="mois")+'">Mois</button></div></div>'+
      '<div class="mb-g7 hd">'+["L","M","M","J","V","S","D"].map(w=>'<span>'+w+'</span>').join("")+'</div><div class="mb-g7" id="mbCalG">'+D.map(cell).join("")+'</div></section>'+
    (late||rel?'<div class="mb-chips">'+(late?'<button type="button" class="mb-chip bad" data-mblist="late">En retard · '+late+'</button>':'')+(rel?'<button type="button" class="mb-chip" data-mblist="rel">Devis à relancer · '+rel+'</button>':'')+'</div>':'')+
    '<section class="mb-card mb-dayl"><div class="mb-row"><h3 class="mb-dayt">'+esc(mbLong(c.sel))+(c.sel===t?' · aujourd\'hui':'')+'</h3><button class="btn" type="button" data-mbnew="visite" data-date="'+esc(c.sel)+'">'+I_PLUS+'Ajouter</button></div>'+
      (n?A.filter(a=>!a.heure).map(row).join("")+R.filter(r=>!r.heure).map(rrow).join("")+x.d.map(drow).join("")+
          A.filter(a=>a.heure).concat(R.filter(r=>r.heure)).sort((p,q)=>(p.heure||"").localeCompare(q.heure||"")).map(o=>S.reunions.includes(o)?rrow(o):row(o)).join(""):
        '<p class="mb-empty">Rien ce jour-là.</p>')+'</section>'}
function mbList(kind){const t=todayISO();
  if(kind==="late"){const L=S.actions.filter(a=>isOpen(a)&&a.date&&a.date<t&&a.origine!=="mailing").sort((a,b)=>b.date.localeCompare(a.date));
    showModal(mHead("Agenda","En retard · "+L.length)+'<div class="db mb-list">'+L.map(a=>mbIt(a)).join("")+'</div><div class="df"><span class="grow"></span><button class="btn" type="button" data-act="mclose">Fermer</button></div>',"mblist");return}
  const R=S.devis.filter(d=>{const due=dvRelDue(d);return due&&due<=t}).sort((a,b)=>dvRelDue(a).localeCompare(dvRelDue(b)));
  showModal(mHead("Devis","À relancer · "+R.length)+'<div class="db mb-list">'+R.map(d=>{const k=kOf(d.compteId),ct=ctById(d.contactId)||(k?principal(k.id):null);
      return '<div class="mb-it ro"><span class="grow"><b>'+esc(k?k.nom:"Devis")+'</b><small>'+esc((d.numero?"n° "+d.numero+" · ":"")+eur(dvSum(d).tot)+" HT · depuis le "+fday(dvRelDue(d)))+'</small></span>'+
        (ct&&mbTel(ct.tel)?'<a class="mb-ic" href="tel:'+esc(mbTel(ct.tel))+'" title="Appeler '+esc(ct.nom)+'">'+I_TEL+'</a>':'')+(ct&&ct.mail?'<a class="mb-ic" href="mailto:'+esc(ct.mail)+'" title="Écrire à '+esc(ct.nom)+'">'+I_MAIL+'</a>':'')+'</div>'}).join("")+
    '<p class="mb-note">La relance se note sur le PC.</p></div><div class="df"><span class="grow"></span><button class="btn" type="button" data-act="mclose">Fermer</button></div>',"mblist")}
function mbCalNav(k){const c=mbCal(),t=todayISO();
  if(k==="today"){c.sel=c.ref=t}
  else if(k==="semaine"||k==="mois"){c.view=k;MB.calView=k;mbSave();c.ref=c.sel}
  else{const n=k==="prev"?-1:1;if(c.view==="semaine"){c.ref=addD(c.ref,7*n);c.sel=addD(c.sel,7*n)}
    else{c.ref=mbMAdd(c.ref.slice(0,8)+"01",n);c.sel=c.ref.slice(0,7)===t.slice(0,7)?t:c.ref}}
  mbDraw()}
function mbSheet(id){const a=S.actions.find(x=>x.id===id);if(!a)return;const k=kOf(a.compteId),ct=ctById(a.contactId)||(k?principal(k.id):null);
  showModal(mHead(ALBL[a.type]||"Action",esc(a.objet||ALBL[a.type]||"Action"))+'<div class="db mb-sheet">'+
    '<p class="sub">'+esc(fday(a.date))+(a.heure?' · '+esc(mbHM(a.heure)):'')+(k?' · '+esc(k.nom):'')+'</p>'+
    (crOK(a.type)?'<button class="btn primary" type="button" data-mbcrfor="'+esc(a.id)+'">'+I_CR+'Saisir le CR</button>':'')+
    '<button class="btn" type="button" data-mbfait="'+esc(a.id)+'">'+MI_CHK+'Marquer comme fait</button>'+
    (ct&&mbTel(ct.tel)?'<a class="btn" href="tel:'+esc(mbTel(ct.tel))+'">'+I_TEL+'Appeler '+esc(ct.nom)+'</a>':'')+
    (ct&&ct.mail?'<a class="btn" href="mailto:'+esc(ct.mail)+'">'+I_MAIL+'Écrire à '+esc(ct.nom)+'</a>':'')+
    '<button class="btn" type="button" data-mbedit="'+esc(a.id)+'">Modifier</button>'+
    (k?'<button class="btn ghost" type="button" data-mbk="'+esc(k.id)+'">'+MI_K+'Ouvrir le compte</button>':'')+
  '</div><div class="df"><span class="grow"></span><button class="btn" type="button" data-act="mclose">Fermer</button></div>',"mbsheet")}

/* --- Comptes --- */
function mbLastMap(){const m=new Map();S.actions.forEach(a=>{const d=a.date||"";if(d&&d<=todayISO()&&d>(m.get(a.compteId)||""))m.set(a.compteId,d)});return m}
function mbComptes(){const q=nh(MBV.q),last=mbLastMap();let L=S.comptes.filter(k=>!/sans compte/i.test(k.nom));
  if(q){const ctk=new Set(S.contacts.filter(c=>nh(c.nom).includes(q)||nh(c.mail).includes(q)).map(c=>c.compteId));
    L=L.filter(k=>nh(k.nom+" "+k.ville+" "+k.cp).includes(q)||ctk.has(k.id)).sort((a,b)=>(nh(a.nom).startsWith(q)?0:1)-(nh(b.nom).startsWith(q)?0:1)||a.nom.localeCompare(b.nom,"fr"))}
  else L=L.sort((a,b)=>(last.get(b.id)||mbM(b)).localeCompare(last.get(a.id)||mbM(a)));
  const n=L.length;L=L.slice(0,MBV.lim);
  return '<div class="mb-search"><input id="mbQ" type="search" placeholder="Compte, ville ou contact" value="'+esc(MBV.q)+'" autocomplete="off" enterkeyhint="search"></div><div id="mbKL">'+mbKList(L,n,q)+'</div>'}
function mbKList(L,n,q){
  return '<section class="mb-card"><h3>'+(q?pl(n,"résultat"):"Récemment actifs")+'</h3>'+(L.length?L.map(k=>'<button type="button" class="mb-it" data-mbk="'+esc(k.id)+'"><span class="mb-ico">'+MI_K+'</span><span class="grow"><b>'+esc(k.nom)+'</b><small>'+esc([k.type,k.ville].filter(Boolean).join(" · "))+(ctOf(k.id).length?' · '+pl(ctOf(k.id).length,"contact"):'')+'</small></span></button>').join(""):'<p class="mb-empty">Aucun compte.</p>')+
    (n>L.length?'<button class="btn ghost mb-more" type="button" data-mbmore="1">Afficher plus</button>':'')+'</section>'}
function mbKRefresh(){const box=$("#mbKL");if(!box){mbDraw();return}const tmp=document.createElement("div");tmp.innerHTML=mbComptes();const nb=tmp.querySelector("#mbKL");if(nb)box.innerHTML=nb.innerHTML}
function mbFiche(id){const k=kOf(id);if(!k){MBV.k="";return mbComptes()}const t=todayISO();
  const A=S.actions.filter(a=>a.compteId===id&&a.statut!=="annule"&&a.origine!=="mailing");
  const nx=A.filter(a=>isOpen(a)).sort((a,b)=>(a.date||"9").localeCompare(b.date||"9")),H=A.filter(a=>a.statut==="fait").sort((a,b)=>(b.date||"").localeCompare(a.date||"")).slice(0,10);
  const D=S.devis.filter(d=>d.compteId===id).sort((a,b)=>(b.date||"").localeCompare(a.date||"")).slice(0,8);
  const adr=[k.adresse,[k.cp,k.ville].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const DST={attente:"En attente",accepte:"Accepté",refuse:"Refusé",perdu:"Perdu",annule:"Annulé"};
  return '<button class="mb-back" type="button" data-mbk="">'+MI_BACK+'Comptes</button>'+
    '<section class="mb-card mb-k"><div class="mb-row"><h2>'+esc(k.nom)+'</h2><button class="btn ghost" type="button" data-mbkedit="'+esc(id)+'">Modifier</button></div><p class="sub">'+esc([k.type,k.typologie||k.segment,k.agence].filter(Boolean).join(" · "))+'</p>'+
      (adr?'<a class="mb-line" href="https://maps.apple.com/?q='+encodeURIComponent(adr)+'">'+MI_PIN+esc(adr)+'</a>':'')+(mbTel(k.tel)?'<a class="mb-line" href="tel:'+esc(mbTel(k.tel))+'">'+I_TEL+esc(k.tel)+'</a>':'')+
      '<div class="mb-acts"><button class="btn primary" type="button" data-mbcrk="'+esc(id)+'">'+I_CR+'CR</button><button class="btn" type="button" data-mbnew="visite" data-k="'+esc(id)+'">'+I_PLUS+'Action</button><button class="btn" type="button" data-mbct="'+esc(id)+'">'+I_PLUS+'Contact</button></div></section>'+
    '<section class="mb-card"><h3>Contacts · '+ctOf(id).length+'</h3>'+(ctOf(id).length?ctOf(id).map(c=>'<div class="mb-it ro"><button type="button" class="grow mb-ctn" data-mbctedit="'+esc(c.id)+'"><b>'+esc(c.nom||c.mail)+(c.principal?' <span class="pill">principal</span>':'')+'</b><small>'+esc(c.fonction||"")+'</small></button>'+
      (mbTel(c.tel)?'<a class="mb-ic" href="tel:'+esc(mbTel(c.tel))+'" title="Appeler">'+I_TEL+'</a>':'')+(c.mail?'<a class="mb-ic" href="mailto:'+esc(c.mail)+'" title="Écrire">'+I_MAIL+'</a>':'')+'</div>').join(""):'<p class="mb-empty">Aucun contact.</p>')+'</section>'+
    (nx.length?'<section class="mb-card"><h3>À venir · '+nx.length+'</h3>'+nx.slice(0,12).map(a=>mbIt(a,{noK:true})).join("")+'</section>':'')+
    '<section class="mb-card"><h3>Historique</h3>'+(H.length?H.map(a=>'<button type="button" class="mb-it mb-h1" data-mbread="'+esc(a.id)+'"><span class="mb-ico t-'+esc(a.type)+'">'+(I_EV[a.type]||"")+'</span><span class="grow"><b>'+esc(a.objet||ALBL[a.type])+'</b><small>'+esc(fday(a.date))+(String(a.details||"").trim()?' · '+esc(String(a.details).trim().slice(0,110)):'')+'</small></span></button>').join(""):'<p class="mb-empty">Aucun échange noté.</p>')+'</section>'+
    (D.length?'<section class="mb-card"><h3>Devis · lecture seule</h3>'+D.map(d=>'<div class="mb-it ro"><span class="grow"><b>'+esc(d.numero?"n° "+d.numero:(d.objet||"Devis"))+'</b><small>'+esc([fday(d.date),d.objet&&d.numero?d.objet:""].filter(Boolean).join(" · "))+'</small></span><span class="mb-when num">'+esc(eur(dvSum(d).tot))+'<br><small>'+esc(DST[d.statut]||d.statut||"")+'</small></span></div>').join("")+'</section>':'')}
function mbRead(id){const a=S.actions.find(x=>x.id===id);if(!a)return;const k=kOf(a.compteId),ct=ctById(a.contactId),c=a.cr||{};
  const parts=[["Contexte",c.contexte],["Besoins",c.besoins],[a.cr?"Points abordés":"Compte rendu",a.details],["Décisions",c.decisions],["Suites",c.suites||a.suite]].filter(x=>String(x[1]||"").trim());
  showModal(mHead(esc(fday(a.date))+(k?' · '+esc(k.nom):''),esc(a.objet||ALBL[a.type]))+'<div class="db mb-read">'+(ct?'<p class="sub">Avec '+esc(ct.nom)+'</p>':'')+
    (parts.length?parts.map(p=>'<h4>'+esc(p[0])+'</h4><p>'+esc(p[1]).replace(/\n/g,"<br>")+'</p>').join(""):'<p class="mb-empty">Pas de notes.</p>')+
  '</div><div class="df"><button class="btn ghost" type="button" data-mbedit="'+esc(a.id)+'">Modifier</button><span class="grow"></span><button class="btn" type="button" data-act="mclose">Fermer</button></div>',"mbread")}

/* --- CR : texte libre collé (dicté à BlueGen), compte et contact proposés d'après le texte --- */
const MB_CRT={visite:"Compte rendu de RDV",visio:"Compte rendu de visio",appel:"Compte rendu d'appel",autre:"Compte rendu"};
const mbCrBlank=()=>({interne:false,txt:"",kid:"",kq:"",ctid:"",type:"visite",date:todayISO(),objet:"",aid:"",su:false,sut:"appel",sud:addD(todayISO(),7),suo:"",done:null});
function mbCr(){if(!MBV.cr){let d=null;try{d=JSON.parse(localStorage.getItem(MB_CRK)||"null")}catch(e){}MBV.cr=Object.assign(mbCrBlank(),d||{},{done:null})}return MBV.cr}
const mbCrKeep=()=>{try{const c=Object.assign({},MBV.cr);delete c.done;localStorage.setItem(MB_CRK,JSON.stringify(c))}catch(e){}};
function mbDetect(txt){const T=" "+nh(txt)+" ";if(T.trim().length<3)return {k:[],ct:[]};const ks=[],cts=[];
  S.comptes.forEach(k=>{const n=nh(k.nom);if(n.length>=4&&!/sans compte/.test(n)&&T.includes(" "+n+" "))ks.push(k)});
  S.contacts.forEach(c=>{const n=nh(c.nom);if(n.length>=5&&n.includes(" ")&&T.includes(" "+n+" "))cts.push(c)});
  cts.forEach(c=>{const k=kOf(c.compteId);if(k&&!ks.includes(k))ks.push(k)});
  return {k:ks.sort((a,b)=>b.nom.length-a.nom.length).slice(0,4),ct:cts}}
function mbAuto(c){if(!c.kid)return;const det=mbDetect(c.txt).ct.find(x=>x.compteId===c.kid);if(det&&!c.ctid)c.ctid=det.id;
  if(!c.aid){const td=mbCands(c).find(a=>a.date===todayISO()&&isRdv(a.type));if(td)c.aid=td.id}
  const a=c.aid?S.actions.find(x=>x.id===c.aid):null;if(a&&a.contactId&&!c.ctid)c.ctid=a.contactId}
function mbCands(c){if(!c.kid)return [];const t=todayISO();
  return S.actions.filter(a=>a.compteId===c.kid&&isOpen(a)&&crOK(a.type)&&a.date&&a.date>=addD(t,-10)&&a.date<=addD(t,1)).sort((a,b)=>b.date.localeCompare(a.date))}
function mbCrView(){const c=mbCr(),k=kOf(c.kid),t=todayISO();
  if(c.done){const dk=kOf(c.done.kid);return '<section class="mb-card mb-done"><h3>Enregistré</h3><p><b>CR enregistré'+(dk?' pour '+esc(dk.nom):'')+'</b>'+(c.done.suite?' · suite prévue le '+esc(fday(c.done.suite)):'')+'.</p><p class="sub">Il partira au PC avec ton prochain envoi.</p>'+
    '<div class="mb-acts"><button class="btn primary" type="button" data-mbsend="1">'+MI_SYNC+'Envoyer au PC</button><button class="btn" type="button" data-mbcrnew="1">Nouveau CR</button>'+(dk?'<button class="btn ghost" type="button" data-mbk="'+esc(dk.id)+'" data-mbtabk="1">Voir le compte</button>':'')+'</div></section>'}
  const C=mbCands(c),at=c.aid?S.actions.find(a=>a.id===c.aid):null;
  const seg=(name,cur,opts)=>'<div class="mb-seg">'+opts.map(([v,l])=>'<button type="button" data-mbset="'+name+'" data-v="'+esc(v)+'" aria-pressed="'+(cur===v)+'">'+esc(l)+'</button>').join("")+'</div>';
  return '<section class="mb-card"><div class="mb-row"><h3>Texte du compte rendu</h3><button class="btn" type="button" data-mbpaste="1">'+MI_PASTE+'Coller</button></div>'+
      '<textarea id="mbcrT" rows="9" placeholder="Dicte ton compte rendu à ton agent BlueGen, copie-le, puis colle-le ici.">'+esc(c.txt)+'</textarea><p class="mb-note" id="mbcrN">'+(c.txt?pl(c.txt.trim().split(/\s+/).length,"mot"):'Le brouillon est gardé si tu passes d\'une appli à l\'autre.')+'</p></section>'+
    '<section class="mb-card"><h3>Compte</h3>'+(c.interne?'<div class="mb-chosen"><b>Interne</b><small>sans compte · AO, réunion, tâche…</small><button class="btn ghost" type="button" data-mbset="interne" data-v="">Changer</button></div>':k?'<div class="mb-chosen"><b>'+esc(k.nom)+'</b><small>'+esc([k.type,k.ville].filter(Boolean).join(" · "))+'</small><button class="btn ghost" type="button" data-mbset="kid" data-v="">Changer</button></div>':
      '<input id="mbcrK" type="text" placeholder="Nom du compte" value="'+esc(c.kq)+'" autocomplete="off"><div id="mbcrS" class="mb-chips"></div>')+
    (k?'<h3 class="mb-sub">Contact</h3><div class="mb-chips">'+ctOf(k.id).map(x=>'<button type="button" class="mb-chip" data-mbset="ctid" data-v="'+esc(c.ctid===x.id?"":x.id)+'" aria-pressed="'+(c.ctid===x.id)+'">'+esc(x.nom||x.mail)+'</button>').join("")+
      '<button type="button" class="mb-chip add" data-mbct="'+esc(k.id)+'">'+I_PLUS+'Contact</button></div>':'')+'</section>'+
    (k&&C.length?'<section class="mb-card"><h3>Rattacher à</h3><div class="mb-chips"><button type="button" class="mb-chip" data-mbset="aid" data-v="" aria-pressed="'+(!c.aid)+'">Nouvel échange</button>'+
      C.map(a=>'<button type="button" class="mb-chip" data-mbset="aid" data-v="'+esc(a.id)+'" aria-pressed="'+(c.aid===a.id)+'">'+esc((ALBL[a.type]||"Action")+" · "+fday(a.date)+(a.heure?" "+mbHM(a.heure):""))+'</button>').join("")+'</div></section>':'')+
    '<section class="mb-card"><h3>Échange</h3>'+(at?'<p>'+esc(at.objet||ALBL[at.type])+' · '+esc(fday(at.date))+(at.heure?' · '+esc(mbHM(at.heure)):'')+'</p><p class="mb-note">Cette action passera en « réalisée » avec ce compte rendu.</p>':
      seg("type",c.type,[["visite","RDV"],["visio","Visio"],["appel","Appel"],["autre","Autre"]])+'<label class="mb-f">Date<input id="mbcrD" type="date" value="'+esc(c.date)+'" max="'+esc(addD(t,1))+'"></label>'+
      '<label class="mb-f">Objet<input id="mbcrO" type="text" placeholder="'+esc(MB_CRT[c.type]||"Compte rendu")+'" value="'+esc(c.objet)+'"></label>')+'</section>'+
    '<section class="mb-card"><label class="mb-tg"><input type="checkbox" data-mbset="su"'+(c.su?' checked':'')+'> Prévoir une suite</label>'+(c.su?
      seg("sut",c.sut,[["appel","Appel"],["visite","RDV"],["tache","Rappel"],["mail","Mail"]])+
      '<div class="mb-chips">'+[[3,"Dans 3 jours"],[7,"1 semaine"],[14,"2 semaines"],[30,"1 mois"]].map(([n,l])=>'<button type="button" class="mb-chip" data-mbset="sud" data-v="'+addD(t,n)+'" aria-pressed="'+(c.sud===addD(t,n))+'">'+l+'</button>').join("")+'</div>'+
      '<label class="mb-f">Le<input id="mbcrSD" type="date" value="'+esc(c.sud)+'" min="'+esc(t)+'"></label><label class="mb-f">Objet<input id="mbcrSO" type="text" placeholder="Ex. : envoyer le devis, rappeler pour le planning" value="'+esc(c.suo)+'"></label>':'')+'</section>'+
    '<button class="btn primary mb-save" type="button" data-mbcrsave="1">'+MI_CHK+'Enregistrer le CR</button>'+
    (c.txt||c.kid?'<button class="btn ghost mb-more" type="button" data-mbcrnew="1">Effacer ce brouillon</button>':'')}
function mbCrSugg(){const c=mbCr(),box=$("#mbcrS");if(!box||c.kid)return;const q=nh(c.kq),det=mbDetect(c.txt);
  let L=det.k.map(k=>({k,why:"cité dans le texte"}));
  if(q.length>=2)S.comptes.filter(k=>!/sans compte/i.test(k.nom)&&nh(k.nom).includes(q)&&!L.some(x=>x.k.id===k.id)).sort((a,b)=>(nh(a.nom).startsWith(q)?0:1)-(nh(b.nom).startsWith(q)?0:1)||a.nom.length-b.nom.length).slice(0,6).forEach(k=>L.push({k,why:k.ville||k.type}));
  const exact=q&&S.comptes.some(k=>nh(k.nom)===q);
  box.innerHTML=L.map(x=>'<button type="button" class="mb-chip" data-mbset="kid" data-v="'+esc(x.k.id)+'"><b>'+esc(x.k.nom)+'</b>'+(x.why?' <small>'+esc(x.why)+'</small>':'')+'</button>').join("")+
    (c.kq.trim()&&!exact?'<button type="button" class="mb-chip add" data-mbkcreate="1">'+I_PLUS+'Créer « '+esc(c.kq.trim())+' »</button>':'')+
    '<button type="button" class="mb-chip" data-mbset="interne" data-v="1">Interne, sans compte</button>'+
    (!L.length&&!c.kq.trim()?'<span class="mb-note">Tape le nom, ou colle le texte : les comptes cités sont proposés.</span>':'')}
function mbCrSave(){const c=mbCr(),txt=String(c.txt||"").trim(),t=todayISO();
  if(!txt){toast("Colle d'abord le texte du compte rendu.");const e=$("#mbcrT");if(e)e.focus();return}
  if(!c.kid&&!c.interne){toast("Choisis le compte, ou « Interne ».");const e=$("#mbcrK");if(e)e.focus();return}
  let a=c.aid?S.actions.find(x=>x.id===c.aid):null;
  if(a){a=clone(a);a.statut="fait";a.faitLe=t;a.details=(String(a.details||"").trim()?a.details.trim()+"\n\n":"")+txt;if(c.ctid)a.contactId=c.ctid}
  else{const ty=c.type||"visite";a=anorm({id:uid(),creeLe:now(),compteId:c.kid||"",contactId:c.kid?(c.ctid||((principal(c.kid)||{}).id||"")):"",type:ty,date:c.date||t,statut:"fait",faitLe:t,
      objet:c.objet.trim()||MB_CRT[ty]||"Compte rendu",details:txt,origine:"iphone"});
    if(!isRdv(ty)&&ty!=="evenement")a.cr={client:"",interne:"",contexte:"",besoins:"",prestas:[],potentiel:"",concurrence:"",decisions:"",suites:""}}
  put("actions",a);let su="";
  if(c.su&&c.sud){su=c.sud;put("actions",anorm({id:uid(),creeLe:now(),compteId:c.kid||"",contactId:a.contactId,type:c.sut||"appel",date:c.sud,statut:"afaire",objet:c.suo.trim()||(ALBL[c.sut]||"Suite"),origine:"iphone"}))}
  if(c.kid)restage(c.kid);MBV.cr=Object.assign(mbCrBlank(),{done:{kid:c.kid,suite:su}});try{localStorage.removeItem(MB_CRK)}catch(e){}commit();window.scrollTo(0,0)}

/* --- Nouveau --- */
function mbPlus(){const k=kOf(MBV.k);const B=[["visite","RDV",I_EV.visite],["appel","Appel",I_EV.appel],["tache","Rappel / tâche",I_EV.tache],["note","Note",I_EV.note||I_CR],["mail","Mail",I_MAIL]];
  return '<button type="button" class="btn primary mb-save" data-mbtab="cr">'+I_CR+'Compte rendu'+(k?' · '+esc(k.nom):'')+'</button>'+
    '<section class="mb-card"><h3>Action'+(k?' · '+esc(k.nom):'')+'</h3><div class="mb-grid">'+B.map(([t,l,i])=>'<button type="button" class="mb-big" data-mbnew="'+t+'"'+(k?' data-k="'+esc(k.id)+'"':'')+'>'+(i||"")+'<span>'+l+'</span></button>').join("")+
    '</div></section>'+
    '<section class="mb-card"><h3>Fiches</h3><div class="mb-grid"><button type="button" class="mb-big" data-mbct="'+esc(k?k.id:"")+'">'+MI_PHONE+'<span>Contact</span></button><button type="button" class="mb-big" data-mbknew="1">'+MI_K+'<span>Compte</span></button></div>'+
    '<p class="mb-note">Les devis se créent et se modifient sur le PC.</p></section>'}
function mbPickCompte(then){showModal(mHead("Contact","Pour quel compte ?")+'<div class="db"><input id="mbPk" type="search" placeholder="Nom du compte" autocomplete="off"><div id="mbPkL" class="mb-list"></div></div><div class="df"><span class="grow"></span><button class="btn" type="button" data-act="mclose">Annuler</button></div>',"mbpick");
  MBV._pick=then;const draw=()=>{const q=nh(vOf("mbPk")),L=S.comptes.filter(k=>!/sans compte/i.test(k.nom)&&(!q||nh(k.nom).includes(q))).slice(0,30);
    $("#mbPkL").innerHTML=L.map(k=>'<button type="button" class="mb-it" data-mbpk="'+esc(k.id)+'"><span class="grow"><b>'+esc(k.nom)+'</b><small>'+esc(k.ville||"")+'</small></span></button>').join("")||'<p class="mb-empty">Aucun compte.</p>'};
  draw();$("#mbPk").addEventListener("input",draw);setTimeout(()=>{const e=$("#mbPk");if(e)e.focus()},60)}

/* --- Tableau de bord : blocs du tableau de bord du PC, choisis et rangés sur cet iPhone --- */
const MB_DEF=["suividevis","kpis"];
function mbDashCfg(){const ids=DW.map(x=>x[0]);let c=Array.isArray(MB.dash)?MB.dash.filter(x=>x&&ids.includes(x.id)):MB_DEF.map(id=>({id,on:true}));
  ids.forEach(id=>{if(!c.some(x=>x.id===id))c.push({id,on:false})});MB.dash=c;return c}
const mbDvPer=()=>{const t=todayISO(),p=MB.dvPer||"annee";return p==="tout"?S.devis:p==="12m"?S.devis.filter(d=>(d.date||"")>addD(t,-365)):S.devis.filter(d=>(d.date||"").slice(0,4)===t.slice(0,4))};
function mbArc(R,r,a0,a1){const P=(q,a)=>(100+q*Math.cos(a)).toFixed(2)+" "+(100+q*Math.sin(a)).toFixed(2),L=a1-a0>Math.PI?1:0;
  return "M"+P(R,a0)+"A"+R+" "+R+" 0 "+L+" 1 "+P(R,a1)+"L"+P(r,a1)+"A"+r+" "+r+" 0 "+L+" 0 "+P(r,a0)+"Z"}
/* Un devis sorti est gagné ou perdu : les « sans suite » comptent avec les perdus */
function mbDvSegs(K){return [["acc","Gagnés",K.accM,K.acc,"ok"],["per","Perdus",(K.refM||0)+(K.ssM||0)+(K.expM||0),(K.ref||0)+(K.ss||0)+(K.exp||0),"bad"],["att","En attente",K.attM,K.att,"warn"]].filter(x=>x[2]>0||x[3]>0)}
let MB_DV=null;
function mbDvBlock(){const K=dvKpis(mbDvPer()),G=mbDvSegs(K),byM=G.reduce((a,x)=>a+x[2],0)>0,tot=G.reduce((a,x)=>a+(byM?x[2]:x[3]),0),y=todayISO().slice(0,4),per=MB.dvPer||"annee";
  const pc=v=>tot?Math.round(v/tot*100):0;MB_DV={K,G,byM,tot};
  let svg="";if(tot){let a=-Math.PI/2;const gap=G.length>1?.025:0;
    G.forEach(x=>{const v=byM?x[2]:x[3];if(!v)return;const da=v/tot*2*Math.PI;let a0=a+gap/2,a1=a+da-gap/2;
      if(da>=2*Math.PI-1e-6)svg+='<path class="mb-sg '+x[4]+'" data-seg="'+x[0]+'" d="'+mbArc(92,60,-Math.PI/2,Math.PI/2)+mbArc(92,60,Math.PI/2,3*Math.PI/2)+'"/>';
      else svg+='<path class="mb-sg '+x[4]+'" data-seg="'+x[0]+'" d="'+mbArc(92,60,a0,Math.max(a0+.001,a1))+'"/>';a+=da})}
  const chips=[["annee","Année "+y],["12m","12 mois"],["tout","Tout"]].map(([v,l])=>'<button type="button" class="mb-chip" data-mbdvper="'+v+'" aria-pressed="'+(per===v)+'">'+l+'</button>').join("");
  return '<div class="mb-chips mb-per">'+chips+'</div>'+(tot?
    '<div class="mb-donut"><svg viewBox="0 0 200 200" id="mbDv" role="img" aria-label="Répartition des devis">'+svg+'</svg><button type="button" class="mb-dnc" id="mbDvC" data-mbdvseg="">'+mbDvCenter("")+'</button></div>'+
    '<p class="mb-note mb-hint">Pose le doigt sur une part pour voir son détail.</p>'+
    '<div class="mb-dvl">'+G.map(x=>'<button type="button" class="mb-dvr" data-mbdvseg="'+x[0]+'"><i class="'+x[4]+'"></i><span class="grow">'+x[1]+'<small>'+pl(x[3],"devis","devis")+'</small></span><b class="num">'+eur(x[2])+'</b><span class="mb-pc num">'+pc(byM?x[2]:x[3])+' %</span></button>').join("")+'</div>'+
    '<div class="mb-kv">'+
      (K.taux!=null?'<div><span>Transformation</span><b class="num">'+K.tauxM+' %</b><small>en montant · '+K.taux+' % en nombre</small></div>':'<div><span>Transformation</span><b>—</b><small>aucun devis décidé</small></div>')+
      '<div><span>Émis</span><b class="num">'+eur(K.emisM)+'</b><small>'+pl(K.emis,"devis","devis")+(K.bro?' · '+K.bro+' à envoyer':'')+'</small></div>'+
      '<div><span>Réalisé</span><b class="num">'+eur(K.real)+'</b><small>reste à réaliser '+eur(K.reste)+'</small></div>'+
      '<button type="button" data-mblist="rel"><span>À relancer</span><b class="num">'+K.rel+'</b><small>devis en attente</small></button></div>'+
    '<p class="mb-note">Transformation : gagnés ÷ (gagnés + perdus). Les devis en attente ne comptent pas.</p>':
    '<p class="mb-empty">Aucun devis sur cette période.</p>')}
function mbDvCenter(k){const D=MB_DV;if(!D)return "";const x=D.G.find(g=>g[0]===k);
  if(!x){const K=D.K;return '<span class="l">Transformation</span><b class="num">'+(K.taux!=null?K.tauxM+' %':'—')+'</b><small>'+(K.taux!=null?K.taux+' % en nombre':'aucun devis décidé')+'</small>'}
  return '<span class="l '+x[4]+'">'+x[1]+'</span><b class="num">'+eur(x[2])+'</b><small>'+pl(x[3],"devis","devis")+' · '+(D.tot?Math.round((D.byM?x[2]:x[3])/D.tot*100):0)+' %</small>'}
function mbDvSel(k){const c=$("#mbDvC");if(!c)return;c.innerHTML=mbDvCenter(k);
  document.querySelectorAll("#mbDv .mb-sg").forEach(p=>p.classList.toggle("dim",!!k&&p.dataset.seg!==k));
  document.querySelectorAll(".mb-dvr").forEach(r=>r.classList.toggle("on",r.dataset.mbdvseg===k))}
function mbTdbBlock(id){const t=todayISO(),A=S.actions,O=A.filter(isOpen),ti=DWT[id]||id;
  const card=(body,n,more)=>'<section class="mb-card mb-w" data-w="'+id+'"><div class="mb-row"><h3>'+esc(ti)+(n!=null?' · '+n:'')+'</h3>'+(more||'')+'</div>'+body+'</section>';
  const krow=(k,sub,right)=>{const ct=principal(k.id);return '<div class="mb-it ro"><button type="button" class="grow mb-ctn" data-mbk="'+esc(k.id)+'"><b>'+esc(k.nom)+'</b><small>'+sub+'</small></button>'+(right||'')+(ct&&mbTel(ct.tel)?'<a class="mb-ic" href="tel:'+esc(mbTel(ct.tel))+'" title="Appeler '+esc(ct.nom)+'">'+I_TEL+'</a>':'')+'</div>'};
  if(id==="suividevis")return card(mbDvBlock());
  if(id==="kpis"){const late=O.filter(a=>a.date&&a.date<t),tod=O.filter(a=>a.date===t),rdv7=O.filter(a=>isRdv(a.type)&&a.date>=t&&a.date<=addD(t,7)).sort((a,b)=>(a.date+(a.heure||"")).localeCompare(b.date+(b.heure||"")));
    const mk=t.slice(0,7),visM=A.filter(a=>a.type==="visite"&&a.statut==="fait"&&a.compteId&&(a.date||"").slice(0,7)===mk).length,obj=Number(S.settings.objectif)||0;
    const opps=S.cibles.filter(c=>c.opp&&c.opp.creee),oo=opps.filter(c=>c.opp.statut==="Ouvert"),won=opps.filter(c=>c.opp.statut==="Conclue");
    const tile=(cls,l,v,d,act)=>'<'+(act?'button type="button" '+act:'div')+' class="mb-kpi '+cls+'"><span>'+l+'</span><b class="num">'+v+'</b><small>'+d+'</small></'+(act?'button':'div')+'>';
    return card('<div class="mb-kpis">'+tile(late.length?'bad':'','En retard',late.length,late.length?'à rattraper':'aucune',late.length?'data-mblist="late"':'')+
      tile(tod.length?'warn':'',"Aujourd'hui",tod.length,pl(tod.filter(a=>isRdv(a.type)).length,"RDV"),'data-mbcal="today" data-mbtab="jour"')+
      tile('','RDV · 7 jours',rdv7.length,rdv7.length?esc(fday(rdv7[0].date)):'aucun')+
      '<div class="mb-kpi"><span>Visites ce mois</span><b class="num">'+visM+(obj?'<small> / '+obj+'</small>':'')+'</b><div class="meter"><b style="width:'+(obj?Math.min(100,visM/obj*100):0)+'%"></b></div></div>'+
      tile('','Opportunités',oo.length,eur(oo.reduce((s,c)=>s+(Number(c.opp.montant)||0),0))+' · '+pl(won.length,"gagnée"))+'</div>')}
  if(id==="cal"){const L=O.filter(a=>a.date>=t&&a.date<=addD(t,6)&&a.origine!=="mailing").sort((a,b)=>(a.date+(a.heure||"99")).localeCompare(b.date+(b.heure||"99")));return card(L.length?L.slice(0,10).map(a=>mbIt(a)).join(""):'<p class="mb-empty">Rien de prévu cette semaine.</p>',null,'<button class="lk" type="button" data-mbtab="jour">Agenda</button>')}
  if(id==="todo"){const L=O.filter(a=>a.date&&a.origine!=="mailing").sort((a,b)=>(a.date+(a.heure||"99")).localeCompare(b.date+(b.heure||"99")));return card(L.length?L.slice(0,8).map(a=>mbIt(a)).join(""):'<p class="mb-empty">Rien à faire.</p>',L.length)}
  if(id==="prioA"){const seen=new Set(),L=S.cibles.filter(c=>isActive(c)&&c.priorite==="A"&&!nextFor(c)).filter(c=>{if(seen.has(c.compteId))return false;seen.add(c.compteId);return true});
    return card(L.length?L.slice(0,8).map(c=>{const k=kOf(c.compteId);return k?krow(k,esc(campShort(c))+' · '+esc(SL[c.etape]||"")):''}).join(""):'<p class="mb-empty">Toutes tes cibles A ont une prochaine action.</p>',L.length)}
  if(id==="recent"){const L=A.filter(a=>a.statut==="fait"&&a.origine!=="mailing").sort((a,b)=>String(b.faitLe||b.date).localeCompare(String(a.faitLe||a.date))).slice(0,8);
    return card(L.length?L.map(a=>{const k=kOf(a.compteId);return '<button type="button" class="mb-it" data-mbread="'+esc(a.id)+'"><span class="mb-ico t-'+esc(a.type)+'">'+(I_EV[a.type]||"")+'</span><span class="grow"><b>'+esc(a.objet||ALBL[a.type])+'</b><small>'+esc(fday(a.date))+(k?' · '+esc(k.nom):'')+'</small></span></button>'}).join(""):'<p class="mb-empty">Aucune action réalisée.</p>')}
  if(id==="crs"){const L=A.filter(isCR).concat(S.reunions.filter(rsIsCR)).sort(aSortDesc).slice(0,6);
    return card(L.length?L.map(a=>{if(isRs(a))return '<button type="button" class="mb-it" data-mbrs="'+esc(a.id)+'"><span class="mb-ico">'+I_CR+'</span><span class="grow"><b>'+esc(rsTitle(a))+'</b><small>'+esc(fday(a.date))+' · réunion</small></span></button>';
      const k=kOf(a.compteId);return '<button type="button" class="mb-it" data-mbread="'+esc(a.id)+'"><span class="mb-ico">'+I_CR+'</span><span class="grow"><b>'+esc(k?k.nom:(a.objet||"Compte rendu"))+'</b><small>'+esc(fday(a.date))+(String(a.details||"").trim()?' · '+esc(String(a.details).trim().slice(0,90)):'')+'</small></span></button>'}).join(""):'<p class="mb-empty">Aucun compte rendu.</p>')}
  if(id==="notes"){const L=(S.settings.notes||[]).slice().sort((a,b)=>(b.p?1:0)-(a.p?1:0)||String(b.c).localeCompare(String(a.c)));
    return card(L.length?L.slice(0,8).map(n=>'<div class="mb-nt'+(n.p?' pin':'')+'">'+esc(n.t).replace(/\n/g,"<br>")+'</div>').join("")+'<p class="mb-note">Les notes se modifient sur le PC.</p>':'<p class="mb-empty">Aucune note.</p>',L.length||null)}
  if(id==="devis"||id==="perdus"){const KH=S.comptes.filter(k=>k.histo),yp=String(new Date().getFullYear()-1);
    const L=id==="devis"?KH.filter(k=>k.histo.dv&&k.histo.dv.n).sort((a,b)=>b.histo.dv.m-a.histo.dv.m):KH.filter(k=>k.histo.st==="perdu"||k.histo.st==="relance").sort((a,b)=>hCA(b,yp)-hCA(a,yp));
    const tot=L.reduce((s,k)=>s+(id==="devis"?k.histo.dv.m:hCA(k,yp)),0);
    return card(L.length?'<p class="mb-note" style="margin:0 0 4px">'+eur(tot)+(id==="perdus"?' en '+yp:'')+'</p>'+L.slice(0,8).map(k=>krow(k,id==="devis"?pl(k.histo.dv.n,"devis","devis")+(k.histo.dv.d?' · dernier le '+esc(fday(k.histo.dv.d)):''):'Dernière facture le '+esc(fday(k.histo.last)),'<span class="mb-when num">'+eur(id==="devis"?k.histo.dv.m:hCA(k,yp))+'</span>')).join(""):'<p class="mb-empty">Rien à afficher.</p>',L.length)}
  if(id==="pipe"){const C=S.cibles,by=STAGES.map(st=>({st,n:C.filter(c=>c.etape===st.k).length})),mx=Math.max(1,...by.map(x=>x.n));
    const col={a_qualifier:"var(--grey)",cible:"var(--info)",rdv:"var(--warn)",visite:"var(--accent)",opportunite:"var(--opp-open)",gagne:"var(--ok)",sans_suite:"var(--bad)"};
    return card('<div class="mb-bars">'+by.map(x=>'<div class="mb-bar"><span>'+esc(x.st.l)+'</span><i><b style="width:'+(x.n/mx*100)+'%;background:'+(col[x.st.k]||"var(--accent)")+'"></b></i><b class="num">'+x.n+'</b></div>').join("")+'</div>')}
  if(id==="visites")return card('<div class="mb-chart">'+chartVisits()+'</div>');
  if(id==="pac"){const pp=curPlan(),L=S.pac.filter(l=>l.planId===pp.id).sort(byPrio);
    return card(L.length?L.slice(0,7).map(l=>'<div class="mb-it ro"><span class="prio prio-'+(PCLS[l.prio]||'0')+'">'+(l.prio?'P'+l.prio:'–')+'</span><span class="grow"><b>'+esc(l.element)+'</b><small>'+esc(l.decision||"À décider")+'</small></span></div>').join(""):'<p class="mb-empty">Aucune ligne dans ce plan.</p>',null,'<span class="mb-note" style="margin:0">'+esc(pp.nom||"")+'</span>')}
  return ""}
function mbTdb(){const c=mbDashCfg().filter(x=>x.on);
  return (c.length?c.map(x=>{try{return mbTdbBlock(x.id)}catch(e){return ''}}).join(""):'<p class="mb-empty">Aucun bloc choisi.</p>')+
    '<button class="btn ghost mb-more" type="button" data-mbdash="1">Choisir les blocs</button>'}
function mbDashEdit(){const c=mbDashCfg();
  showModal(mHead("Tableau de bord","Choisir les blocs")+'<div class="db mb-dash">'+
    '<p class="hint" style="margin:0">Les blocs du tableau de bord du PC. Coche ceux à afficher sur l\'iPhone et range-les avec les flèches.</p>'+
    c.map((x,i)=>'<div class="mb-dr"><label class="mb-tg grow"><input type="checkbox" data-mbdon="'+x.id+'"'+(x.on?' checked':'')+'> '+esc(DWT[x.id])+'</label>'+
      '<button type="button" class="mb-ar" data-mbdmv="'+x.id+'" data-dir="-1" aria-label="Monter"'+(i?'':' disabled')+'>'+MI_UP+'</button><button type="button" class="mb-ar dn" data-mbdmv="'+x.id+'" data-dir="1" aria-label="Descendre"'+(i<c.length-1?'':' disabled')+'>'+MI_UP+'</button></div>').join("")+
  '</div><div class="df"><button class="btn ghost" type="button" data-mbdreset="1">Par défaut</button><span class="grow"></span><button class="btn primary" type="button" data-act="mclose">Terminé</button></div>',"mbdash")}

/* --- Échanges --- */
function mbSync(P){const U=mbUnsent(P),wait=P.length-U.length,th=thGet();
  const nm=p=>p.c==="actions"?(mbIsCR(p.x)?"CR · ":"")+(p.x.objet||ALBL[p.x.type]||"Action")+(kOf(p.x.compteId)?" · "+kOf(p.x.compteId).nom:""):p.c==="contacts"?"Contact · "+(p.x.nom||p.x.mail):"Compte · "+p.x.nom;
  return '<section class="mb-card"><h3>À envoyer au PC'+(U.length?' · '+U.length:'')+'</h3>'+(U.length?'<p>'+esc(mbCountTxt(mbCount(U)))+'</p>'+
        '<ul class="mb-pl">'+U.slice(0,12).map(p=>'<li>'+esc(nm(p))+'</li>').join("")+(U.length>12?'<li>+ '+(U.length-12)+' autres</li>':'')+'</ul>'+
        '<button class="btn primary mb-save" type="button" data-mbsend="1">'+MI_SYNC+'Envoyer au PC</button>'+
        '<p class="mb-note">Dans la feuille de partage : <b>Enregistrer dans Fichiers</b> › OneDrive › ton dossier d\'échange.</p>':
      '<p class="mb-empty">Rien de nouveau à envoyer'+(MB.envoyeLe?' · dernier envoi le '+esc(mbWhen(MB.envoyeLe)):'')+'.</p>')+
      (wait?'<p class="mb-note">'+pl(wait,"élément envoyé","éléments envoyés")+', en attente du PC : ouvre Registre sur le PC, puis récupère ici la nouvelle copie. <button class="lk" type="button" data-mbsend="1">Renvoyer</button></p>':'')+'</section>'+
    '<section class="mb-card"><h3>Copie du PC</h3><p>'+(MB.recueLe?'Copie du <b>'+esc(mbWhen(MB.copieLe))+'</b>, chargée le '+esc(mbWhen(MB.recueLe))+'.':'Aucune copie chargée pour l\'instant.')+'</p>'+
      '<label class="btn primary mb-file">'+MI_SYNC+'Récupérer la copie du PC<input type="file" accept=".json,application/json" data-mbcopy="1" hidden></label>'+
      '<p class="mb-note">OneDrive › ton dossier d\'échange › '+MB_COPY+'. Ce que le PC n\'a pas encore reçu est gardé.</p></section>'+
    (!mbStandalone()?'<section class="mb-card"><h3>Installer</h3><p>Pour l\'ouvrir comme une appli : bouton <b>Partager</b> de Safari › <b>Sur l\'écran d\'accueil</b>. Ouvre-le ensuite depuis l\'icône et récupère la copie du PC : ses données sont séparées de Safari.</p></section>':'')+
    '<section class="mb-card"><h3>Affichage</h3><div class="mb-seg">'+TH.map(([v,l])=>'<button type="button" data-mbth="'+v+'" aria-pressed="'+(th===v)+'">'+l+'</button>').join("")+'</div>'+
      '<button class="btn ghost mb-more" type="button" data-mbforce="pc">Version complète</button><p class="mb-note">'+esc(VERSION)+' · CSC</p></section>'}

/* ================= Branchements ================= */
document.addEventListener("click",async e=>{const t=e.target.closest&&e.target.closest("[data-mbdash],[data-mbdmv],[data-mbdreset],[data-mbdvper],[data-mbdvseg],[data-mbday],[data-mbcal],[data-mblist],[data-mbrs],[data-mbtab],[data-mba],[data-mbk],[data-mbfait],[data-mbedit],[data-mbcrfor],[data-mbcrk],[data-mbnew],[data-mbct],[data-mbctedit],[data-mbkedit],[data-mbknew],[data-mbread],[data-mbset],[data-mbpaste],[data-mbcrsave],[data-mbcrnew],[data-mbkcreate],[data-mbsend],[data-mbmore],[data-mbth],[data-mbforce],[data-mbpk],[data-mbpc],[data-mbgo]");
  if(!t)return;const d=t.dataset;
  if(d.mbpc!=null){if(d.mbpc==="open"){mbPcOpen();return}if(d.mbpc==="dir"){mbPickDir();return}
    if(d.mbpc==="allow"){const x=await mbDir(true);mbPcBadge();if(x){await mbIntegrate(false);await mbWriteCopy(false)}mbPcDraw();return}
    if(d.mbpc==="saveas"){mbSaveCopyAs();return}
    if(d.mbpc==="write"){toast(await mbWriteCopy(true)?"Copie pour l'iPhone écrite":"Écriture impossible : autorisez l'accès au dossier");mbPcDraw();return}
    if(d.mbpc==="scan"){const T=await mbIntegrate(true);if(!T)toast("Aucun envoi de l'iPhone dans le dossier");mbPcDraw();return}return}
  if(d.mbgo!=null){const b=$("#banner");if(b){b.hidden=true;b.innerHTML=""}if(d.mbgo==="cr")showTab("cr");return}
  if(d.mbforce!=null){MB.force=d.mbforce;mbSave();mbDraw();render();window.scrollTo(0,0);return}
  if(!mbOn())return;
  if(d.mbtab!=null){if(MODAL)closeModal();mbGo(d.mbtab);return}
  if(d.mba!=null){mbSheet(d.mba);return}
  if(d.mbdash!=null){mbDashEdit();return}
  if(d.mbdmv!=null){const c=mbDashCfg(),i=c.findIndex(x=>x.id===d.mbdmv),j=i+(+d.dir);if(i>=0&&j>=0&&j<c.length){[c[i],c[j]]=[c[j],c[i]];mbSave();mbDashEdit();mbDraw()}return}
  if(d.mbdreset!=null){MB.dash=null;mbSave();mbDashEdit();mbDraw();return}
  if(d.mbdvper!=null){MB.dvPer=d.mbdvper;mbSave();mbDraw();return}
  if(d.mbdvseg!=null){mbDvSel(d.mbdvseg);return}
  if(d.mbday!=null){const c=mbCal();c.sel=d.mbday;if(c.view==="mois"&&d.mbday.slice(0,7)!==c.ref.slice(0,7))c.ref=d.mbday;mbDraw();return}
  if(d.mbcal!=null){if(d.mbtab!=null)MBV.tab=d.mbtab;mbCalNav(d.mbcal);return}
  if(d.mblist!=null){mbList(d.mblist);return}
  if(d.mbrs!=null){rsOpen({id:d.mbrs});return}
  if(d.mbk!=null){if(MODAL)closeModal();mbGo("comptes",d.mbk);return}
  if(d.mbread!=null){mbRead(d.mbread);return}
  if(d.mbfait!=null){const a=S.actions.find(x=>x.id===d.mbfait);if(a){const o=clone(a);o.statut="fait";o.faitLe=todayISO();put("actions",o);closeModal();commit();toast("Fait · "+(o.objet||ALBL[o.type]))}return}
  if(d.mbedit!=null){closeModal();openAction({id:d.mbedit});return}
  if(d.mbcrfor!=null){const a=S.actions.find(x=>x.id===d.mbcrfor);closeModal();if(!a)return;const c=mbCr();c.done=null;Object.assign(c,{kid:a.compteId,aid:a.id,ctid:a.contactId||c.ctid});mbCrKeep();mbGo("cr");return}
  if(d.mbcrk!=null){const c=mbCr();c.done=null;if(c.kid!==d.mbcrk){c.kid=d.mbcrk;c.aid="";c.ctid=""}mbAuto(c);mbCrKeep();mbGo("cr");return}
  if(d.mbnew!=null){if(MODAL)closeModal();openAction({type:d.mbnew,compteId:d.k||"",date:d.date||undefined});return}
  if(d.mbct!=null){if(d.mbct){if(MODAL)closeModal();openContact({compteId:d.mbct})}else mbPickCompte(id=>openContact({compteId:id}));return}
  if(d.mbpk!=null){const f=MBV._pick;closeModal();if(f)f(d.mbpk);return}
  if(d.mbctedit!=null){openContact({id:d.mbctedit});return}
  if(d.mbkedit!=null){openCompte(d.mbkedit);return}
  if(d.mbknew!=null){openCompte(null);return}
  if(d.mbmore!=null){MBV.lim+=60;mbKRefresh();return}
  if(d.mbth!=null){const v=d.mbth;try{if(v)localStorage.setItem(THK,v);else localStorage.removeItem(THK)}catch(_){}thApply(v);mbDraw();return}
  if(d.mbsend!=null){mbSend();return}
  if(d.mbpaste!=null){try{const x=await navigator.clipboard.readText();if(!x){toast("Le presse-papiers est vide.");return}const c=mbCr();c.txt=x;mbAuto(c);mbCrKeep();mbDraw()}catch(_){toast("Appuie longuement dans la zone de texte, puis « Coller ».");const ta=$("#mbcrT");if(ta)ta.focus()}return}
  if(d.mbcrsave!=null){mbCrSave();return}
  if(d.mbcrnew!=null){MBV.cr=mbCrBlank();try{localStorage.removeItem(MB_CRK)}catch(_){}mbDraw();return}
  if(d.mbkcreate!=null){const c=mbCr(),nm=c.kq.trim();if(!nm)return;const k=ensureCompte(nm,{origine:"iphone"});c.kid=k.id;c.kq="";mbCrKeep();commit();toast("Compte « "+k.nom+" » créé");return}
  if(d.mbset!=null){const c=mbCr(),f=d.mbset;
    if(f==="su"){c.su=t.checked}else if(f==="interne"){c.interne=!!d.v;if(c.interne){c.kid="";c.aid="";c.ctid=""}}else c[f]=d.v;
    if(f==="kid"&&c.kid)c.interne=false;
    if(f==="kid"){c.aid="";c.ctid="";mbAuto(c)}
    if(f==="aid"&&c.aid){const a=S.actions.find(x=>x.id===c.aid);if(a&&a.contactId&&!c.ctid)c.ctid=a.contactId}
    mbCrKeep();mbDraw();return}});
let MB_IT=0,MB_TX=null,MB_PD=false;
const mbSegAt=(x,y)=>{const el=document.elementFromPoint(x,y);return el&&el.closest?el.closest("#mbDv .mb-sg"):null};
document.addEventListener("pointerdown",e=>{const g=e.target.closest&&e.target.closest("#mbDv");if(!g)return;MB_PD=true;const sg=mbSegAt(e.clientX,e.clientY);if(sg)mbDvSel(sg.dataset.seg)});
document.addEventListener("pointermove",e=>{if(!MB_PD)return;const sg=mbSegAt(e.clientX,e.clientY);if(sg)mbDvSel(sg.dataset.seg)});
document.addEventListener("pointerup",()=>{MB_PD=false});document.addEventListener("pointercancel",()=>{MB_PD=false});
document.addEventListener("touchstart",e=>{const g=e.target.closest&&e.target.closest("#mbCalG");MB_TX=g&&e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null},{passive:true});
document.addEventListener("touchend",e=>{if(!MB_TX)return;const t=e.changedTouches[0],dx=t.clientX-MB_TX.x,dy=t.clientY-MB_TX.y;MB_TX=null;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)mbCalNav(dx<0?"next":"prev")},{passive:true});
document.addEventListener("input",e=>{const t=e.target;if(!t||!t.id)return;
  if(t.id==="mbQ"){MBV.q=t.value;MBV.lim=40;clearTimeout(MB_IT);MB_IT=setTimeout(mbKRefresh,150);return}
  if(!MBV.cr)return;const c=MBV.cr;
  if(t.id==="mbcrT"){c.txt=t.value;if(c.kid&&!c.ctid){mbAuto(c);if(c.ctid){clearTimeout(MB_IT);MB_IT=setTimeout(()=>{const ta=$("#mbcrT"),f=document.activeElement===ta,p=ta?ta.selectionStart:0;mbDraw();const n=$("#mbcrT");if(f&&n){n.focus();try{n.setSelectionRange(p,p)}catch(_){}}},900)}}mbCrKeep();const n=$("#mbcrN");if(n)n.textContent=c.txt.trim()?pl(c.txt.trim().split(/\s+/).length,"mot"):"";clearTimeout(MB_IT);MB_IT=setTimeout(mbCrSugg,350);return}
  if(t.id==="mbcrK"){c.kq=t.value;mbCrKeep();clearTimeout(MB_IT);MB_IT=setTimeout(mbCrSugg,150);return}
  const F={mbcrD:"date",mbcrO:"objet",mbcrSD:"sud",mbcrSO:"suo"}[t.id];if(F){c[F]=t.value;mbCrKeep()}});
document.addEventListener("change",e=>{const t=e.target;if(!t||!t.dataset)return;
  if(t.dataset.mbdon!=null){const x=mbDashCfg().find(y=>y.id===t.dataset.mbdon);if(x){x.on=t.checked;mbSave();mbDraw()}return}
  if(t.dataset.mbcopy!=null){mbPickCopy(t.files&&t.files[0]);t.value="";return}
  if(t.dataset.mbpc==="file"){mbFileIn(t.files&&t.files[0]);t.value="";return}});
window.matchMedia("(max-width:700px)").addEventListener("change",()=>{mbDraw();if(!mbOn())render()});
document.addEventListener("visibilitychange",()=>{if(mbOn())return;
  if(document.visibilityState==="hidden"){if(MB_DIRTY)mbWriteCopy(false)}
  else if(Date.now()-MB_SCAN>20000){MB_SCAN=Date.now();mbIntegrate(false)}});
/* Compte « Interne » : ses actions deviennent des actions internes, sans compte (le compte reste, à supprimer si on veut) */
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-intmig]");if(!b)return;const id=b.dataset.intmig,L=S.actions.filter(a=>a.compteId===id);
  if(!L.length)return;L.forEach(a=>{const o=clone(a);o.compteId="";o.contactId="";o.cibleId="";put("actions",o)});commit();toast(pl(L.length,"action passée","actions passées")+" en interne, sans compte")});
function mbPcOpen(){if(MODAL)closeModal();mbPcDraw()}

/* Bouton « iPhone » du PC, bouton de retour au mode iPhone, hors connexion */
(()=>{const ex=document.querySelector('.side-f [data-act="export"]');if(ex&&!$("#mbPcBtn"))ex.insertAdjacentHTML("afterend",'<button class="btn" type="button" id="mbPcBtn" data-mbpc="open" title="iPhone : échanges par OneDrive">'+MI_PHONE+'<span>iPhone</span><i class="mb-dot"></i></button>');
  document.body.insertAdjacentHTML("beforeend",'<button class="btn primary" type="button" id="mbBackMob" data-mbforce="" hidden>'+MI_PHONE+'Mode iPhone</button>');
  if(!IN_FRAME&&"serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost"))window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}))})();
/* Le rendu et l'enregistrement passent par ici : l'écran iPhone suit, le PC réécrit la copie */
{const _render=render;render=function(){const r=_render.apply(this,arguments);if(mbOn()&&$("#mbC"))mbDraw();return r}}
{const _ls=lsSave;lsSave=function(){const r=_ls.apply(this,arguments);mbDirty();return r}}
{const _init=init;init=async function(){await mbBase();const r=await _init.apply(this,arguments);mbDraw();mbPcAuto();return r}}
