/* Registre · CSC — Contrôles des devis : règles d'alerte sur les prestations associées (modifiables), coûts d'analyses
   saisis par prestation et marge après laboratoire (devis, analyse de l'année).
   Les coûts restent dans le navigateur et dans les sauvegardes : jamais dans le code publié.
   Fichier 30 : chargé avant le démarrage, partage les déclarations des fichiers précédents. */
"use strict";

/* ---------- Règles d'alerte ----------
   type "prel"  : une prestation qui contient « si » doit avoir des prélèvements chiffrés (nombre > 0)
   type "presta": une prestation qui contient « si » appelle une autre prestation qui contient « req » */
const DVR_DEF=[
  {id:"r1",si:"amiante avant travaux",type:"prel",req:"",msg:"Repérage amiante avant travaux sans prélèvement chiffré : prévoir les analyses, au moins en estimatif."},
  {id:"r2",si:"amiante avant démolition",type:"prel",req:"",msg:"Repérage amiante avant démolition sans prélèvement chiffré : prévoir les analyses, au moins en estimatif."},
  {id:"r3",si:"enrobés",type:"prel",req:"",msg:"Enrobés : chiffrer les carottages avec les analyses amiante et HAP."},
  {id:"r4",si:"amiante en industrie",type:"prel",req:"",msg:"Repérage amiante en industrie sans prélèvement chiffré : prévoir les analyses."},
  {id:"r5",si:"amiante avant démolition",type:"presta",req:"PEMD",msg:"Démolition : le diagnostic PEMD est obligatoire au-delà de 1 000 m² de surface de plancher, ou si le bâtiment a accueilli des substances dangereuses. À proposer ?"},
  {id:"r6",si:"plomb avant démolition",type:"presta",req:"amiante avant démolition",msg:"Repérage plomb avant démolition sans repérage amiante avant démolition : à associer ?"}];
const dvRegles=()=>Array.isArray(S.settings.dvRegles)?S.settings.dvRegles:DVR_DEF;
const DV_ANAL=/\b(analyses?|prelevements?|carottages?)\b/;
function dvAlerts(d){const L=(d&&d.lignes)||[],ign=new Set(d.alIgn||[]),out=[];if(!L.length)return out;
  const anal=L.some(l=>lHasP(l)&&DV_ANAL.test(nh(l.presta)));
  dvRegles().forEach(r=>{if(ign.has(r.id))return;const s=nh(r.si);if(!s)return;const M=L.filter(l=>nh(l.presta).includes(s));if(!M.length)return;
    if(r.type==="prel"){if(!M.some(lHasP)&&!anal)out.push(r)}
    else{const q=nh(r.req);if(q&&!L.some(l=>nh(l.presta).includes(q)))out.push(r)}});
  return out}
const dvAlLive=d=>(d.statut==="brouillon"||d.statut==="attente")&&dvAlerts(d).length>0;
function dvAlertsHTML(d){const A=dvAlerts(d);if(!A.length)return "";
  return '<div class="notice warn dv-al"><b>'+pl(A.length,"point à vérifier","points à vérifier")+' avant envoi</b><ul>'+A.map(r=>'<li><span class="grow">'+esc(r.msg||("Prestation « "+r.si+" » : à compléter"))+'</span><button type="button" class="btn ghost" data-dvalign="'+esc(r.id)+'" title="Ne plus signaler ce point pour ce devis">Ignorer pour ce devis</button></li>').join("")+'</ul><p class="hint">Règles modifiables dans Suivi des devis › Contrôles et coûts.</p></div>'}
/* Vue « À vérifier » de la page des devis (devis à envoyer ou en attente) */
if(!DVV.some(x=>x[0]==="alerte"))DVV.splice(4,0,["alerte","À vérifier",dvAlLive]);

/* ---------- Coûts d'analyses et marge ---------- */
const mgCosts=()=>S.settings.coutsLabo||{};
function mgCout(presta){const C=mgCosts();if(C[presta]!=null&&C[presta]!=="")return nb0(C[presta]);
  const n=nh(presta),k=Object.keys(C).find(x=>nh(x)===n&&C[x]!==""&&C[x]!=null);if(k)return nb0(C[k]);
  const def=S.settings.coutLaboDef;return def!=null&&def!==""?nb0(def):null}
/* Marge d'un devis : montant HT moins (nombre de prélèvements × coût unitaire du labo) ; miss : lignes sans coût connu */
function dvMarge(d){let cost=0,miss=0,has=false;(d.lignes||[]).forEach(l=>{if(!lHasP(l))return;has=true;const c=mgCout(l.presta);if(c==null)miss++;else cost+=nb0(l.nb)*c});
  const tot=dvSum(d).tot;return {has,miss,cost,tot,marge:tot-cost,pct:tot?(tot-cost)/tot:null}}
function mgTile(d){const m=dvMarge(d);if(!m.has)return "";
  if(m.miss)return '<div><span class="lbl">Après analyses</span><b class="num mg-na">—</b><span class="sub">coût labo à saisir pour '+pl(m.miss,"ligne")+' (Contrôles et coûts)</span></div>';
  return '<div><span class="lbl">Après analyses</span><b class="num">'+eur2(m.marge)+'</b><span class="sub">labo '+eur2(m.cost)+(m.pct!=null?' · reste '+Math.round(m.pct*100)+' %':'')+'</span></div>'}
/* Analyse des devis : marge après analyses des devis acceptés de l'année */
function mgAnTile(y,tile){const A=S.devis.filter(d=>d.statut==="accepte"&&dAcc(d).slice(0,4)===y).map(d=>dvMarge(d)).filter(m=>m.has);if(!A.length)return "";
  const ok=A.filter(m=>!m.miss),noCost=!Object.values(mgCosts()).some(v=>v!==""&&v!=null)&&(S.settings.coutLaboDef==null||S.settings.coutLaboDef==="");
  if(noCost)return tile("Après analyses "+y,"–",'<button type="button" class="lk" data-act="dvcfg">Saisir vos coûts d\'analyses</button> pour voir la marge après labo');
  const tot=ok.reduce((s,m)=>s+m.tot,0),cost=ok.reduce((s,m)=>s+m.cost,0);
  return tile("Après analyses "+y,eur(tot-cost),"labo "+eur(cost)+(tot?" · reste "+Math.round((tot-cost)/tot*100)+" %":"")+" · "+pl(ok.length,"devis","devis")+" avec prélèvements"+(A.length>ok.length?" ("+(A.length-ok.length)+" sans coût connu)":""))}

/* ---------- Fenêtre « Contrôles et coûts » ---------- */
let CFG=null;
function cfgPrestas(){const L=DV_ALL.filter(dvPrelDef),seen=new Set(L.map(nh));
  S.devis.forEach(d=>d.lignes.forEach(l=>{if(l.pOn&&l.presta&&!seen.has(nh(l.presta))){seen.add(nh(l.presta));L.push(l.presta)}}));
  Object.keys(mgCosts()).forEach(p=>{if(!seen.has(nh(p))){seen.add(nh(p));L.push(p)}});return L}
function dvCfgOpen(){CFG={regles:clone(dvRegles()),couts:Object.assign({},mgCosts()),def:S.settings.coutLaboDef==null?"":S.settings.coutLaboDef,armed:false};dvCfgDraw()}
function dvCfgRead(){if(!CFG||!$("#cfgForm"))return;
  document.querySelectorAll("#cfgForm [data-cout]").forEach(i=>{const v=String(i.value).trim();if(v==="")delete CFG.couts[i.dataset.cout];else CFG.couts[i.dataset.cout]=v});
  CFG.def=vOf("cfg-def");
  CFG.regles=[...document.querySelectorAll("#cfgForm .cfg-r")].map(r=>{const q=s=>r.querySelector(s);return {id:r.dataset.rid,si:q("[data-rf=si]").value.trim(),type:q("[data-rf=type]").value,req:q("[data-rf=req]").value.trim(),msg:q("[data-rf=msg]").value.trim()}})}
function dvCfgDraw(){const X=CFG,P=cfgPrestas();
  showModal(mHead("Suivi des devis","Contrôles et coûts")+'<div class="db"><form id="cfgForm" onsubmit="return false" class="cfg">'+
   '<div class="dv-sec"><div class="dv-sh"><h3>Coûts d\'analyses (laboratoire)</h3></div>'+
    '<p class="hint">Coût HT d\'un prélèvement analysé, par prestation : la marge après analyses de chaque devis se calcule avec. Pour les enrobés, additionnez amiante et HAP. Ces coûts restent dans ce navigateur et dans vos sauvegardes.</p>'+
    '<div class="cfg-c">'+P.map(p=>'<label class="cfg-ci"><span>'+esc(p)+'</span><span class="dv-eu"><input type="number" min="0" step="any" inputmode="decimal" data-cout="'+esc(p)+'" value="'+esc(X.couts[p]!=null?X.couts[p]:"")+'" placeholder="—"><i>€</i></span></label>').join("")+
    '<label class="cfg-ci cfg-dflt"><span>Toute autre prestation avec prélèvements</span><span class="dv-eu"><input type="number" min="0" step="any" inputmode="decimal" id="cfg-def" value="'+esc(X.def)+'" placeholder="—"><i>€</i></span></label></div></div>'+
   '<div class="dv-sec"><div class="dv-sh"><h3>Règles d\'alerte</h3><button class="btn ghost" type="button" data-act="cfgadd">'+I_PLUS+'Règle</button><button class="btn ghost'+(X.armed?' armed':'')+'" type="button" data-act="cfgdef">'+(X.armed?'Confirmer : revenir aux règles proposées':'Règles proposées')+'</button></div>'+
    '<p class="hint">Sur chaque devis à envoyer ou en attente : si une prestation contient le texte indiqué (sans tenir compte des accents ni des majuscules), il lui faut des prélèvements chiffrés, ou une autre prestation. Les devis concernés apparaissent dans la vue « À vérifier ».</p>'+
    (X.regles.length?X.regles.map(r=>'<div class="cfg-r" data-rid="'+esc(r.id)+'"><div class="cfg-rl"><label class="f"><span class="lbl">Si une prestation contient</span><input type="text" data-rf="si" value="'+esc(r.si)+'" placeholder="ex. amiante avant travaux"></label>'+
      '<label class="f"><span class="lbl">Alors il faut</span><select data-rf="type"><option value="prel"'+(r.type==="prel"?' selected':'')+'>des prélèvements chiffrés</option><option value="presta"'+(r.type==="presta"?' selected':'')+'>une prestation contenant…</option></select></label>'+
      '<label class="f"'+(r.type==="presta"?'':' hidden')+' data-rq><span class="lbl">Prestation attendue</span><input type="text" data-rf="req" value="'+esc(r.req)+'" placeholder="ex. PEMD"></label>'+
      '<button type="button" class="dv-del" data-cfgdel="'+esc(r.id)+'" title="Supprimer cette règle" aria-label="Supprimer cette règle">'+SV+'<path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 9h5.8l.6-9"/></svg></button></div>'+
      '<label class="f"><span class="lbl">Message affiché</span><input type="text" data-rf="msg" value="'+esc(r.msg)+'"></label></div>').join(""):'<p class="hint">Aucune règle : aucun devis ne sera signalé.</p>')+'</div>'+
  '</form></div><div class="df"><span class="grow"></span><button class="btn" type="button" data-act="mclose">Annuler</button><button class="btn primary" type="button" data-act="cfgsave">Enregistrer</button></div>',"dvcfg");modalBig()}
function dvCfgSave(){dvCfgRead();const X=CFG;
  S.settings.coutsLabo=Object.fromEntries(Object.entries(X.couts).filter(([,v])=>v!==""&&v!=null&&isFinite(nb0(v))).map(([k,v])=>[k,nb0(v)]));
  S.settings.coutLaboDef=X.def===""?"":nb0(X.def);
  S.settings.dvRegles=X.regles.filter(r=>r.si).map(r=>({id:r.id||uid(),si:r.si,type:r.type==="presta"?"presta":"prel",req:r.type==="presta"?r.req:"",msg:r.msg}));
  CFG=null;closeModal();commit();toast("Contrôles et coûts enregistrés")}
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("button");if(!t)return;const d=t.dataset;
  if(d.act==="dvcfg"){e.stopPropagation();dvCfgOpen();return}
  if(d.dvalign&&DV&&MODAL==="devis"){dvRead();DV.alIgn=[...new Set((DV.alIgn||[]).concat(d.dvalign))];dvDraw();toast("Point ignoré pour ce devis (enregistrez le devis)");return}
  if(MODAL!=="dvcfg"||!CFG)return;
  if(d.act==="cfgsave"){dvCfgSave();return}
  if(d.act==="cfgadd"){dvCfgRead();CFG.regles.push({id:uid(),si:"",type:"prel",req:"",msg:""});CFG.armed=false;dvCfgDraw();const L=document.querySelectorAll('#cfgForm [data-rf="si"]');if(L.length)L[L.length-1].focus({preventScroll:true});return}
  if(d.act==="cfgdef"){dvCfgRead();if(!CFG.armed){CFG.armed=true;dvCfgDraw();return}CFG.regles=clone(DVR_DEF);CFG.armed=false;dvCfgDraw();toast("Règles proposées rétablies (enregistrez pour les garder)");return}
  if(d.cfgdel){dvCfgRead();CFG.regles=CFG.regles.filter(r=>r.id!==d.cfgdel);dvCfgDraw();return}});
document.addEventListener("change",e=>{const t=e.target;if(MODAL!=="dvcfg"||!t||!t.dataset||t.dataset.rf!=="type")return;const r=t.closest(".cfg-r"),q=r&&r.querySelector("[data-rq]");if(q)q.hidden=t.value!=="presta"});
/* Alertes du devis ouvert mises à jour pendant la saisie (après la mise à jour des lignes par le module des devis) */
const dvAlRefresh=()=>{if(MODAL!=="devis"||!DV)return;const b=$("#dvAl");if(b)b.innerHTML=dvAlertsHTML(DV)};
document.addEventListener("input",e=>{if(e.target&&e.target.closest&&e.target.closest("#dvForm .dv-l"))dvAlRefresh()});
document.addEventListener("change",e=>{if(e.target&&e.target.closest&&e.target.closest("#dvForm .dv-l"))setTimeout(dvAlRefresh,0)});
