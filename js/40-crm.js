/* Registre · CSC — V4 · Structure façon Salesforce
   Objets : Comptes, Contacts, Opportunités (= devis), Activités, Campagnes (membres = cibles).
   - Navigation par onglets d'objets ; PAC, SWOT et Tournées retirés de l'interface (leurs données restent dans les sauvegardes).
   - Vues de liste (tableau ou Kanban, sélecteur de vue, tri par colonne, recherche dans la liste).
   - Fiches d'enregistrement : en-tête à icône, champs clés, chemin des étapes, onglets Éléments associés / Détails, panneau Activité.
   Rien n'est converti dans les données : chaque objet lit les collections existantes.
   Chargé après 36-lightning.js et avant 18-demarrage.js. */
"use strict";

/* ---------- Icônes d'objet ---------- */
const OI={
  compte:["#5867E8",'<path d="M4 20.5V6.5l7-3v17M11 9h9v11.5M3 20.5h18M7 9h1.5M7 12.5h1.5M7 16h1.5M14.5 13h2M14.5 16.5h2"/>'],
  contact:["#A094ED",'<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.5c.9-4 3.8-6.2 7.5-6.2s6.6 2.2 7.5 6.2"/>'],
  opp:["#FF5D2D",'<circle cx="12" cy="12" r="8.5"/><path d="M15 8.6a4 4 0 1 0 0 6.8M7.5 11h6M7.5 13.5h6"/>'],
  activite:["#B655DE",'<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'],
  campagne:["#F49756",'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="#fff"/>'],
  rapport:["#2DC3B2",'<path d="M6 3h8.5L18 6.5V21H6z"/><path d="M9 17v-3M12 17v-6M15 17v-4.5"/>'],
  tbx:["#EF6E64",'<rect x="3.5" y="3.5" width="7" height="9" rx="1"/><rect x="13.5" y="3.5" width="7" height="5" rx="1"/><rect x="3.5" y="15.5" width="7" height="5" rx="1"/><rect x="13.5" y="11.5" width="7" height="9" rx="1"/>'],
  prev:["#0B827C",'<path d="M3.5 19.5h17M4.5 16l5-5.5 3.5 3 6.5-7"/><path d="M15.5 6.5h4v4"/>']};
const oIco=(o,cls)=>{const x=OI[o]||OI.compte;return '<span class="oi'+(cls?" "+cls:"")+'" style="--lxc:'+x[0]+'" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+x[1]+'</svg></span>'};
const CARET='<svg class="car" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>';
const I_KB='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="2" y="2.5" width="3.4" height="11" rx="1"/><rect x="6.3" y="2.5" width="3.4" height="7" rx="1"/><rect x="10.6" y="2.5" width="3.4" height="9" rx="1"/></svg>';
const I_TB='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="2" y="2.5" width="12" height="11" rx="1"/><path d="M2 6h12M2 9.5h12M6 2.5v11"/></svg>';

/* ---------- Pages et routes ---------- */
const CRM_VIEWS=["contacts","contact","opps","opp","campagnes","campagne","rapports","rapport","tbx","prev"];
(()=>{const app=$("#app");CRM_VIEWS.forEach(v=>{if(!VIEWS_ALL.includes(v))VIEWS_ALL.push(v);if(app&&!$("#view-"+v))app.insertAdjacentHTML("beforeend",'<section id="view-'+v+'" hidden></section>')});
  /* Modules retirés de l'interface : PAC, SWOT, Tournées */
  ["pac","swot","tournees"].forEach(v=>{const i=VIEWS_ALL.indexOf(v);if(i>=0)VIEWS_ALL.splice(i,1);const s=$("#view-"+v);if(s)s.hidden=true})})();
S.arg=S.arg||{};
showTab=function(k,arg,noPush){if(!VIEWS_ALL.includes(k))k="tdb";
  S.tab=k;if(k==="compte")S.kid=arg||S.kid;else if(arg!=null)S.arg[k]=arg;
  VIEWS_ALL.forEach(n=>{const v=$("#view-"+n);if(v)v.hidden=n!==k});["pac","swot","tournees"].forEach(n=>{const v=$("#view-"+n);if(v)v.hidden=true});
  const a=k==="compte"?S.kid:S.arg[k],h="#!"+k+(a&&(k==="compte"||["contact","opp","campagne","rapport","tbx"].includes(k))?":"+encodeURIComponent(a):"");
  if(!noPush&&location.hash!==h){try{history.pushState(null,"",h)}catch(e){}}
  crmMenuOff();render();window.scrollTo(0,0)};
routeFromHash=function(){const h=location.hash;let k="tdb",a="";if(h.startsWith("#!")){const p=h.slice(2),i=p.indexOf(":");k=i<0?p:p.slice(0,i);a=i<0?"":decodeURIComponent(p.slice(i+1))}
  if(!VIEWS_ALL.includes(k))k="tdb";S.tab=k;if(k==="compte")S.kid=a;else if(a)S.arg[k]=a;
  VIEWS_ALL.forEach(n=>{const v=$("#view-"+n);if(v)v.hidden=n!==S.tab})};

/* ---------- Onglets ---------- */
const CRM_NAV=[["tdb","Accueil"],["comptes","Comptes"],["contacts","Contacts"],["opps","Opportunités"],["agenda","Activités"],["campagnes","Campagnes"],["rapports","Rapports"],["tbx","Tableaux de bord"],["prev","Prévisions"]];
const NAV_OF={compte:"comptes",contact:"contacts",opp:"opps",devis:"opps",cr:"agenda",cibles:"campagnes",campagne:"campagnes",rapport:"rapports",bilan:"rapports",analyse:"prev"};
NAV.length=0;CRM_NAV.forEach(([k,l])=>NAV.push([k,l,"",""]));
renderNav=function(){renderQk();const t=todayISO(),late=S.actions.concat(S.reunions).filter(a=>isOpen(a)&&a.date&&a.date<t).length;
  const op=S.devis.filter(d=>opOpen(d)).length,rel=S.devis.filter(dvRel).length;
  const cnt={comptes:[S.comptes.length,0],opps:[op,rel?1:0],agenda:late?[late,1]:["",0]},cur=NAV_OF[S.tab]||S.tab;
  $("#nav").innerHTML=CRM_NAV.map(([k,l])=>{const c=cnt[k]||["",0];return '<button type="button" data-nav="'+k+'"'+(cur===k?' aria-current="page"':'')+' title="'+esc(l)+'"><span class="l">'+esc(l)+'</span>'+(c[0]!==""&&c[0]!=null?'<span class="nb'+(c[1]?' hot':'')+'">'+c[0]+'</span>':'')+'</button>'}).join("")};
/* Recherche globale : contacts et devis ouvrent leur fiche ; plus de résultats SWOT */
gsGo=function(i){const r=GS.R[i];if(!r)return;closeModal();
  if(r.t==="page")showTab(r.id);else if(r.t==="compte")showTab("compte",r.id);else if(r.t==="contact")showTab("contact",r.id);
  else if(r.t==="devis")showTab("opp",r.id);else if(r.t==="action")viewAction(r.id);else if(r.t==="reunion")rsView(r.id)};
swFind=()=>[];
/* Accueil : « Tableau de bord » devient « Accueil » ; plus de bloc PAC */
(()=>{const i=DW.findIndex(x=>x[0]==="pac");if(i>=0)DW.splice(i,1);delete DWT.pac;if(DWT.pipe){DWT.pipe="Membres de campagne par statut";const p=DW.find(x=>x[0]==="pipe");if(p)p[1]=DWT.pipe}
  const j=LX_DASH.findIndex(x=>x[0]==="pac");if(j>=0)LX_DASH.splice(j,1)})();
{const base=renderTdb;renderTdb=function(){base();const V=$("#view-tdb");if(!V)return;const h=V.querySelector(".page-h h2");if(h)h.textContent="Accueil";const c=V.querySelector(".page-h .crumb");if(c)c.textContent="Registre";
  /* L'indicateur « Opportunités » suit désormais les devis ouverts */
  const kp=V.querySelector('.kpi[data-nav="cibles"]');if(kp){const O=S.devis.filter(opOpen),r=S.devis.filter(dvRel).length;kp.dataset.nav="opps";
    kp.innerHTML='<span class="lbl">Opportunités ouvertes</span><span class="v">'+O.length+'</span><span class="d">'+esc(eur(O.reduce((a,d)=>a+dvSum(d).tot,0)))+' HT'+(r?' · '+r+' à relancer':'')+'</span>'}
  /* Le bloc des cibles devient celui des campagnes */
  const pw=V.querySelector('.dw[data-dw="pipe"] .ph');if(pw){const t=pw.querySelector("h2");if(t)t.textContent="Membres de campagne par statut";const b=pw.querySelector('[data-nav="cibles"]');if(b){b.dataset.nav="campagnes";b.textContent="Campagnes"}}}}
/* Liens « devis » de l'accueil et des fiches : ils ouvrent la liste des opportunités, avec la vue correspondante */
const DVV2OP={attente:"ouvertes",relance:"relance",arealiser:"arealiser",acceptes:"gagnees",perdus:"perdues",tous:"toutes"};
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-dvv]");if(!t||S.tab==="devis")return;const v=DVV2OP[t.dataset.dvv];if(!v)return;
  e.stopImmediatePropagation();e.preventDefault();const st=lvSt("opps",LVDEF.opps);st.v=v;st.q="";st.lim=200;lvSave();showTab("opps")},true);

/* ---------- Petits outils communs ---------- */
const LVK="registre-lv";
const LVS=(()=>{try{return JSON.parse(localStorage.getItem(LVK)||"{}")||{}}catch(e){return {}}})();
const lvSave=()=>{try{localStorage.setItem(LVK,JSON.stringify(LVS))}catch(e){}};
const lvSt=(id,def)=>{const s=LVS[id]=Object.assign({v:def.views[0][0],q:"",sort:def.sort||{k:def.cols[0].k,dir:1},mode:"table",lim:200},LVS[id]||{});if(!def.views.some(x=>x[0]===s.v))s.v=def.views[0][0];return s};
const kLink=k=>k?'<button type="button" class="lk" data-kopen="'+esc(k.id)+'">'+esc(k.nom)+'</button>':'<span class="sub">—</span>';
const ageJ=iso=>iso?Math.max(0,Math.round((Date.parse(todayISO())-Date.parse(iso))/864e5)):null;
const thisY=()=>String(new Date().getFullYear());
let CRM_MENU=null;
function crmMenu(btn,items){crmMenuOff();const r=btn.getBoundingClientRect(),m=document.createElement("div");m.className="lv-menu";m.setAttribute("role","menu");
  m.innerHTML=items.map((x,i)=>x.sep?'<div class="lv-mh">'+esc(x.sep)+'</div>':'<button type="button" role="menuitemradio" aria-checked="'+(!!x.on)+'" data-crmi="'+i+'">'+(x.on?I_CHECK:'<i></i>')+'<span>'+esc(x.l)+'</span>'+(x.n!=null?'<span class="n">'+esc(String(x.n))+'</span>':'')+'</button>').join("");
  document.body.appendChild(m);m.style.left=Math.max(8,Math.min(window.innerWidth-m.offsetWidth-8,r.left))+"px";m.style.top=(r.bottom+6)+"px";CRM_MENU={m,items};
  const f=m.querySelector("button");if(f)f.focus({preventScroll:true})}
function crmMenuOff(){if(CRM_MENU){CRM_MENU.m.remove();CRM_MENU=null}}
document.addEventListener("click",e=>{if(!CRM_MENU)return;const b=e.target.closest&&e.target.closest("[data-crmi]");if(b&&CRM_MENU.m.contains(b)){const it=CRM_MENU.items[+b.dataset.crmi];crmMenuOff();if(it&&it.go)it.go();e.stopPropagation();return}
  if(!e.target.closest(".lv-menu"))crmMenuOff()},true);
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&CRM_MENU)crmMenuOff()});
window.addEventListener("scroll",()=>{if(CRM_MENU)crmMenuOff()},{passive:true});

/* ---------- Vue de liste générique ---------- */
const LVDEF={};
function lvRender(id,target){const def=LVDEF[id],el=target||(id==="membres"?$("#camMembers"):$("#view-"+def.sec));if(!el)return;const st=lvSt(id,def),v=def.views.find(x=>x[0]===st.v)||def.views[0];
  const all=def.rows(),B=all.filter(v[2]),w=nh(st.q).split(" ").filter(Boolean),L=w.length?B.filter(r=>{const h=nh(def.hay(r));return w.every(x=>h.includes(x))}):B;
  const col=def.cols.find(c=>c.k===st.sort.k)||def.cols[0],dir=st.sort.dir||1;
  L.sort((a,b)=>{const x=col.v(a),y=col.v(b);if(x==null||x==="")return 1;if(y==null||y==="")return -1;return (typeof x==="number"&&typeof y==="number"?x-y:String(x).localeCompare(String(y),"fr",{numeric:true}))*dir});
  const kb=!!def.kanban&&st.mode==="kanban";
  let h='<div class="page-h lv-h"><div class="grow"><span class="crumb">'+esc(def.title)+'</span><h2><button type="button" class="lv-vs" data-lvvs="'+id+'" aria-haspopup="menu">'+esc(v[1])+CARET+'</button></h2>'+
    '<p class="sub">'+pl(L.length,def.unit[0],def.unit[1])+(kb?' · regroupés par '+esc(def.kanban.l.toLowerCase()):' · triés par '+esc(col.l.toLowerCase()))+(def.sum?' · '+esc(def.sum(L)):'')+'</p></div>'+
    '<div class="bar">'+(def.tools?def.tools():"")+'</div></div>';
  h+='<div class="lv-bar"><input type="search" class="lv-q" data-lvq="'+id+'" value="'+esc(st.q)+'" placeholder="Rechercher dans cette liste…" aria-label="Rechercher dans cette liste">'+
    (def.kanban?'<div class="seg" role="group" aria-label="Affichage"><button type="button" data-lvmode="'+id+'" data-m="table" aria-pressed="'+!kb+'" title="Tableau">'+I_TB+'</button><button type="button" data-lvmode="'+id+'" data-m="kanban" aria-pressed="'+kb+'" title="Kanban">'+I_KB+'</button></div>':'')+
    (def.extra?def.extra():'')+'</div>';
  if(!L.length)h+='<div class="panel"><div class="empty"><h3>'+esc(def.empty||"Aucun élément")+'</h3><p>'+(w.length?'Aucun résultat pour cette recherche.':'Changez de vue avec le menu ci-dessus.')+'</p></div></div>';
  else if(kb)h+=kbHTML(id,def,L);
  else{const sh=L.slice(0,st.lim);
    h+='<div class="list-wrap"><table class="tbl lv-t"><thead><tr>'+def.cols.map(c=>'<th'+(c.num?' class="r"':'')+(c.w?' style="width:'+c.w+'"':'')+'><button type="button" class="lv-sort" data-lvsort="'+id+'" data-k="'+c.k+'" aria-sort="'+(c.k===col.k?(dir>0?"ascending":"descending"):"none")+'">'+esc(c.l)+(c.k===col.k?(dir>0?' ↑':' ↓'):'')+'</button></th>').join("")+'</tr></thead><tbody>'+
      sh.map(r=>'<tr '+def.rowAttr(r)+'>'+def.cols.map((c,i)=>'<td'+(c.num?' class="r num"':'')+'>'+(c.h?c.h(r,i===0):esc(c.v(r)==null?"":String(c.v(r))))+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>'+
      (L.length>sh.length?'<div class="bar"><button class="btn" type="button" data-lvmore="'+id+'">Afficher '+Math.min(200,L.length-sh.length)+' de plus</button><span class="sub">'+sh.length+' sur '+L.length+'</span></div>':'')}
  el.innerHTML=h}
function kbHTML(id,def,L){const K=def.kanban,cols=K.cols(L);
  return '<div class="kb" data-kbo="'+id+'">'+cols.map(([k,l])=>{const R=L.filter(r=>K.of(r)===k);
    return '<div class="kb-c" data-kbs="'+esc(k)+'"><div class="kb-h"><b>'+esc(l)+'</b><span>'+R.length+(K.sum?' · '+esc(K.sum(R)):'')+'</span></div><div class="kb-l">'+
      R.slice(0,120).map(r=>'<div class="kb-i" draggable="true" data-kbid="'+esc(r.id)+'" '+def.rowAttr(r)+' tabindex="0">'+K.card(r)+'</div>').join("")+(R.length>120?'<p class="sub">+ '+(R.length-120)+' autres : passez en tableau</p>':'')+'</div></div>'}).join("")+'</div>'}
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-lvvs],[data-lvsort],[data-lvmode],[data-lvmore]");if(!t)return;const d=t.dataset;
  if(d.lvvs){const id=d.lvvs,def=LVDEF[id],st=lvSt(id,def),all=def.rows();crmMenu(t,def.views.map(([k,l,f])=>({l,n:all.filter(f).length,on:st.v===k,go:()=>{st.v=k;st.lim=200;lvSave();lvRender(id)}})));return}
  if(d.lvsort){const id=d.lvsort,st=lvSt(id,LVDEF[id]);st.sort=st.sort.k===d.k?{k:d.k,dir:-st.sort.dir}:{k:d.k,dir:LVDEF[id].cols.find(c=>c.k===d.k).num?-1:1};lvSave();lvRender(id);return}
  if(d.lvmode){const id=d.lvmode,st=lvSt(id,LVDEF[id]);st.mode=d.m;lvSave();lvRender(id);return}
  if(d.lvmore){const id=d.lvmore,st=lvSt(id,LVDEF[id]);st.lim+=200;lvRender(id);return}});
let lvQT=null;
document.addEventListener("input",e=>{const t=e.target;if(!t.dataset||!t.dataset.lvq)return;const id=t.dataset.lvq,st=lvSt(id,LVDEF[id]);st.q=t.value;st.lim=200;clearTimeout(lvQT);
  lvQT=setTimeout(()=>{lvRender(id);const i=document.querySelector('[data-lvq="'+id+'"]');if(i){i.focus({preventScroll:true});try{i.setSelectionRange(i.value.length,i.value.length)}catch(_){}}},180)});
/* Kanban : glisser une carte dans une autre colonne */
let KBD=null;
document.addEventListener("dragstart",e=>{const c=e.target.closest&&e.target.closest(".kb-i");if(!c)return;KBD={id:c.dataset.kbid,o:c.closest(".kb").dataset.kbo};c.classList.add("drag");try{e.dataTransfer.setData("text/plain",KBD.id);e.dataTransfer.effectAllowed="move"}catch(_){}});
document.addEventListener("dragend",e=>{document.querySelectorAll(".kb-i.drag,.kb-c.over").forEach(x=>x.classList.remove("drag","over"));KBD=null});
document.addEventListener("dragover",e=>{if(!KBD)return;const c=e.target.closest&&e.target.closest(".kb-c");if(!c)return;e.preventDefault();document.querySelectorAll(".kb-c.over").forEach(x=>{if(x!==c)x.classList.remove("over")});c.classList.add("over")});
document.addEventListener("drop",e=>{if(!KBD)return;const c=e.target.closest&&e.target.closest(".kb-c");if(!c)return;e.preventDefault();const def=LVDEF[KBD.o],id=KBD.id,s=c.dataset.kbs;KBD=null;if(def&&def.kanban.move)def.kanban.move(id,s)});
/* Ouvrir un élément depuis une ligne ou une carte */
document.addEventListener("click",e=>{const r=e.target.closest&&e.target.closest("[data-crmopen]");if(!r||e.target.closest("button,a,input,label")&&!e.target.closest("button[data-crmopen]"))return;
  const [k,id]=r.dataset.crmopen.split("|");showTab(k,id)});
document.addEventListener("keydown",e=>{if(e.key!=="Enter")return;const r=e.target.closest&&e.target.closest(".kb-i[data-crmopen]");if(r){const [k,id]=r.dataset.crmopen.split("|");showTab(k,id)}});

/* ================= Opportunités (= devis) ================= */
const OPS=[["aenv","À envoyer"],["env","Envoyé"],["rel","Relancé"],["won","Gagné"],["lost","Perdu"]];
const OPL=Object.fromEntries(OPS);
const opStage=d=>d.statut==="brouillon"?"aenv":d.statut==="attente"?(dvExp(d)?"lost":(d.relances||[]).length?"rel":"env"):d.statut==="accepte"?"won":"lost";
const opOpen=d=>d.statut==="brouillon"||dvAtt(d);
const opName=d=>{const o=String(d.objet||"").trim();return (o?(o.length>70?o.slice(0,69)+"…":o):d.lignes.map(l=>l.presta).filter(Boolean).slice(0,2).join(", ")||"Devis")};
const opPill=d=>{const s=opStage(d);return '<span class="pill op-'+s+'"'+(dvExp(d)?' title="Comptée perdue : '+esc(dvPJTxt())+'"':'')+'>'+esc(OPL[s])+(dvExp(d)?" · sans réponse":"")+'</span>'};
const opTot=d=>dvSum(d).tot;
function opMove(id,s){const d=S.devis.find(x=>x.id===id),force=s==="lostok";if(force)s="lost";if(!d||(opStage(d)===s&&!force))return;const t=todayISO();
  if((s==="rel"||s==="env"||s==="aenv")&&dvExp(d))d.prolonge=t;   /* remis en cours : le délai sans réponse repart d'aujourd'hui */
  if(s==="rel"){if(d.statut!=="attente"){d.statut="attente";d.dateRep=""}d.majLe=now();bump();lsSave();render();if(typeof dvRelOpen==="function")dvRelOpen(d.id);return}
  if(s==="won"){d.statut="accepte";if(!d.dateRep||d.dateRep<d.date)d.dateRep=t}
  else if(s==="lost"){d.statut="refuse";if(!d.dateRep||d.dateRep<d.date)d.dateRep=t}
  else if(s==="env"){d.statut="attente";d.dateRep=""}
  else if(s==="aenv"){d.statut="brouillon";d.dateRep=""}
  d.majLe=now();bump();const cl=typeof dvClient==="function"&&dvClient(d);commit();
  const k=kOf(d.compteId);toast("Opportunité « "+(k?k.nom:opName(d))+" » : "+OPL[s].toLowerCase()+(cl?" · compte passé en client existant":""))}
LVDEF.opps={sec:"opps",title:"Opportunités",unit:["opportunité","opportunités"],empty:"Aucune opportunité dans cette vue",
  rows:()=>S.devis,
  views:[["ouvertes","Opportunités ouvertes",opOpen],["relance","À relancer",d=>dvRel(d)],["arealiser","Gagnées à réaliser",d=>dvToDo(d)],["devisgagnes","Devis gagnés cette année",d=>d.statut==="accepte"&&!dvCmd(d)&&dAcc(d).slice(0,4)===thisY()],["commandes","Commandes sans devis cette année",d=>dvCmd(d)&&dAcc(d).slice(0,4)===thisY()],
    ["gagnees","Gagnées cette année",d=>d.statut==="accepte"&&dAcc(d).slice(0,4)===thisY()],["perdues","Perdues cette année",d=>dvLost(d)&&dLost(d).slice(0,4)===thisY()],["sansrep","Sans réponse, comptées perdues",dvExp],
    ["mois","Créées ce mois-ci",d=>(d.date||"").slice(0,7)===todayISO().slice(0,7)],["toutes","Toutes les opportunités",()=>true]],
  sort:{k:"date",dir:-1},
  hay:d=>{const k=kOf(d.compteId);return [d.numero,(d.refs||[]).join(" "),d.objet,k?k.nom:"",k?k.ville:"",d.lignes.map(l=>l.presta).join(" ")].join(" ")},
  rowAttr:d=>'data-crmopen="opp|'+esc(d.id)+'"',
  sum:L=>eur(L.reduce((s,d)=>s+opTot(d),0))+" HT",
  cols:[{k:"nom",l:"Opportunité",v:d=>opName(d),h:d=>'<button type="button" class="lk strong" data-crmopen="opp|'+esc(d.id)+'">'+esc(opName(d))+'</button>'+(d.numero||dvCmd(d)?'<div class="sub">'+esc([d.numero?"N° "+d.numero:"",dvCmd(d)?"commande sans devis":""].filter(Boolean).join(" · "))+'</div>':'')},
    {k:"compte",l:"Compte",v:d=>(kOf(d.compteId)||{}).nom||"",h:d=>kLink(kOf(d.compteId))},
    {k:"mt",l:"Montant HT",num:true,v:d=>opTot(d),h:d=>esc(eur(opTot(d)))},
    {k:"etape",l:"Étape",v:d=>OPS.findIndex(x=>x[0]===opStage(d)),h:d=>opPill(d)},
    {k:"date",l:"Date du devis",v:d=>d.date||"",h:d=>esc(fdate(d.date))},
    {k:"age",l:"Ouverte depuis",num:true,v:d=>opOpen(d)?ageJ(d.date):null,h:d=>opOpen(d)&&d.date?pl(ageJ(d.date),"jour"):'<span class="sub">—</span>'},
    {k:"rel",l:"Prochaine relance",v:d=>dvRelDue(d)||"",h:d=>{const r=dvRelDue(d);return r?'<span class="'+(r<=todayISO()?'late':'')+'">'+esc(fdate(r))+'</span>':'<span class="sub">—</span>'}},
    {k:"real",l:"Réalisation",num:true,v:d=>d.statut==="accepte"?dvSum(d).nf/(d.lignes.length||1):null,h:d=>{if(d.statut!=="accepte")return '<span class="sub">—</span>';const s=dvSum(d);return s.nf+' / '+s.n}}],
  kanban:{l:"Étape",of:opStage,cols:L=>{const has=new Set(L.map(opStage));return OPS.filter(([k])=>["aenv","env","rel"].includes(k)||has.has(k))},
    sum:R=>lxK(R.reduce((s,d)=>s+opTot(d),0)),move:opMove,
    card:d=>{const k=kOf(d.compteId),r=dvRelDue(d);return '<b>'+esc(k?k.nom:"Compte introuvable")+'</b><span class="sub">'+esc(opName(d))+'</span><span class="kb-f"><span class="num">'+esc(eur(opTot(d)))+'</span>'+(opOpen(d)&&d.date?'<span class="sub'+(r&&r<=todayISO()?' late':'')+'">'+(r&&r<=todayISO()?'à relancer':pl(ageJ(d.date),"jour"))+'</span>':'<span class="sub">'+esc(fdate(d.dateRep||d.date))+'</span>')+'</span>'}},
  tools:()=>'<button class="btn" type="button" data-nav="devis" title="La page détaillée : regroupement par mois ou par compte, filtres, indicateurs">Suivi détaillé</button><button class="btn" type="button" data-act="dvimp">Importer</button><button class="btn" type="button" data-act="dvcfg">Contrôles et coûts</button><button class="btn primary" type="button" data-dvnew="1">'+I_PLUS+'Nouveau</button>'};
XVIEW.opps=()=>lvRender("opps");

/* Fiche d'une opportunité */
function recHead(o,kind,title,sub,actions,hl){return '<div class="rec-h"><div class="rec-t">'+oIco(o,"l")+'<div class="grow"><span class="crumb">'+esc(kind)+'</span><h2>'+title+'</h2>'+(sub?'<div class="rec-s">'+sub+'</div>':'')+'</div><div class="bar">'+actions+'</div></div>'+
  (hl&&hl.length?'<div class="rec-hl">'+hl.filter(Boolean).map(([l,v])=>'<div><span>'+esc(l)+'</span><b>'+(v||'<span class="sub">—</span>')+'</b></div>').join("")+'</div>':'')+'</div>'}
const recTabs=(id,cur,tabs)=>'<div class="rec-tabs" role="tablist">'+tabs.map(([k,l])=>'<button type="button" role="tab" data-rtab="'+id+'" data-k="'+k+'" aria-selected="'+(cur===k)+'">'+esc(l)+'</button>').join("")+'</div>';
const RTAB=(()=>{try{return JSON.parse(localStorage.getItem("registre-rtab")||"{}")||{}}catch(e){return {}}})();
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-rtab]");if(!t)return;RTAB[t.dataset.rtab]=t.dataset.k;try{localStorage.setItem("registre-rtab",JSON.stringify(RTAB))}catch(_){}render()});
const card=(title,n,link,body,o)=>'<div class="panel rel-c"><div class="ph">'+(o?oIco(o,"s"):'')+'<h2>'+esc(title)+(n!=null?' <span class="sub num">('+n+')</span>':'')+'</h2>'+(link||'')+'</div>'+body+'</div>';
const dl=rows=>'<dl class="rec-dl">'+rows.filter(r=>r&&r[1]!=null&&r[1]!=="").map(([l,v])=>'<div><dt>'+esc(l)+'</dt><dd>'+v+'</dd></div>').join("")+'</dl>';

function renderOpp(){const el=$("#view-opp"),d=S.devis.find(x=>x.id===S.arg.opp);
  if(!d){el.innerHTML=pageH('<button type="button" data-nav="opps">Opportunités</button>',"Opportunité introuvable","Ce devis a peut-être été fusionné ou supprimé.","");return}
  const k=kOf(d.compteId),s=dvSum(d),st=opStage(d),ct=ctById(d.contactId)||(k?principal(k.id):null),r=dvRelDue(d),open=opOpen(d),t=todayISO();
  const acts=(open?'<button class="btn" type="button" data-dvrel="'+esc(d.id)+'">'+I_MAIL+'Relancer</button>':'')+'<button class="btn" type="button" data-dvid="'+esc(d.id)+'">Modifier</button>'+
    (k?'<button class="btn" type="button" data-anew="appel" data-k="'+esc(k.id)+'">'+I_EV.appel+'Appel</button>':'');
  let h='<div class="page-h rec-crumb"><span class="crumb"><button type="button" data-nav="opps">Opportunités</button>›<span>'+esc(opName(d))+'</span></span></div>';
  h+=recHead("opp","Opportunité · "+(dvCmd(d)?"commande sans devis":"devis")+(d.numero?" N° "+d.numero:""),esc(opName(d)),(k?kLink(k):'<span class="sub">Compte introuvable</span>')+(d.objet&&d.objet.length>70?'<span class="sub">'+esc(d.objet)+'</span>':''),acts,
    [["Compte",k?kLink(k):""],["Montant HT",esc(eur(s.tot))+(s.estN?' <span class="sub">(prélèvements estimatifs)</span>':'')],["Étape",opPill(d)],["Date du devis",esc(fdate(d.date))],
     open?["Relance",r?'<span class="'+(r<=t?'late':'')+'">'+(r<=t?'due le ':'le ')+esc(fdate(r))+'</span>':"—"]:["Réponse",dvExp(d)?'<span class="late">sans réponse · comptée perdue le '+esc(fdate(dLost(d)))+'</span>':esc(fdate(d.dateRep))],["Contact",ct?esc(ct.nom||ct.mail):""]]);
  /* Chemin des étapes */
  const path=["aenv","env","rel"],cur=path.indexOf(st),closed=!open;
  h+='<div class="path"><ol>'+path.map((p,i)=>'<li class="'+(closed||i<cur?'done':i===cur?'cur':'')+'"><button type="button" data-opst="'+p+'" title="Passer à l\'étape « '+esc(OPL[p])+' »">'+(closed||i<cur?I_CHECK:'')+'<span>'+esc(OPL[p])+'</span></button></li>').join("")+
    '<li class="'+(st==="won"?'won':st==="lost"?'lost':'')+'"><button type="button" data-opst="'+(closed?st:"won")+'">'+(closed?I_CHECK:'')+'<span>'+(st==="won"?"Gagné":st==="lost"?"Perdu":"Conclusion")+'</span></button></li></ol>'+
    '<div class="path-a">'+(dvExp(d)?'<span class="sub op-expn">Comptée perdue dans les chiffres : '+esc(dvPJTxt())+'.</span><button class="btn" type="button" data-opst="lostok">Classer perdu</button><button class="btn" type="button" data-opst="rel">Relancer et remettre en cours</button><button class="btn primary" type="button" data-opst="won">'+I_CHECK+'Marquer comme gagné</button>':open?'<button class="btn" type="button" data-opst="lost">Marquer comme perdu</button><button class="btn primary" type="button" data-opst="won">'+I_CHECK+'Marquer comme gagné</button>':'<button class="btn" type="button" data-opst="env">Rouvrir</button>')+'</div></div>';
  /* Corps */
  const tab=RTAB.opp||"det";
  const lines=d.lignes.length?'<div class="list-wrap"><table class="tbl op-l"><thead><tr><th>Prestation</th><th class="r">Prix</th><th class="r">Prélèvements</th><th class="r">Total HT</th><th>Réalisée</th></tr></thead><tbody>'+
     d.lignes.map(l=>'<tr><td>'+esc(l.presta||"—")+'</td><td class="r num">'+esc(eur(nb0(l.prix)))+'</td><td class="r num">'+(lHasP(l)?'<span class="'+(l.def?'pdef':'pest')+'">'+nb0(l.nb)+' × '+esc(eur(nb0(l.pu)))+'</span>':'<span class="sub">—</span>')+'</td><td class="r num"><b>'+esc(eur(lTot(l)))+'</b></td><td>'+(l.faite?'<span class="pill op-won">'+I_CHECK+'Faite</span>':d.statut==="accepte"?'<span class="sub">À réaliser</span>':'<span class="sub">—</span>')+'</td></tr>').join("")+
     '</tbody><tfoot><tr><td><b>Total</b></td><td class="r num">'+esc(eur(s.presta))+'</td><td class="r num">'+esc(eur(s.prel))+'</td><td class="r num"><b>'+esc(eur(s.tot))+'</b></td><td>'+(d.statut==="accepte"?esc(eur(s.real))+' réalisé':'')+'</td></tr></tfoot></table></div>':'<p class="hint">Aucune prestation saisie.</p>';
  const pres=d.prescId?kOf(d.prescId):null;
  const det=card("Prestations",d.lignes.length,'<button type="button" class="more" data-dvid="'+esc(d.id)+'">Modifier</button>',lines)+
    card("Informations",null,'',dl([["N° de devis",esc(d.numero)],["Autres n° de pièces",esc((d.refs||[]).join(", "))],["Objet",esc(d.objet)],["Statut",esc(DVL[d.statut]||"")],["Date du devis",esc(fdate(d.date))],["Date de réponse",esc(fdate(d.dateRep))],
      ["Prescripteur",pres?kLink(pres):""],["Avoir",d.avoir?esc(typeof d.avoir==="object"?JSON.stringify(d.avoir):String(d.avoir)):""],["Notes",d.notes?'<span style="white-space:pre-line">'+esc(d.notes)+'</span>':""]]));
  const others=k?dvOf(k.id).filter(x=>x.id!==d.id):[],cts=k?ctOf(k.id):[];
  const rel=card("Autres opportunités du compte",others.length,k?'<button type="button" class="more" data-dvnew="1" data-dvk="'+esc(k.id)+'">+ Nouvelle</button>':'',others.length?'<div class="rel-l">'+others.slice(0,8).map(x=>'<button type="button" class="rel-i" data-crmopen="opp|'+esc(x.id)+'"><b>'+esc(opName(x))+'</b><span class="sub">'+esc([x.numero?"N° "+x.numero:"",fdate(x.date)].filter(Boolean).join(" · "))+'</span><span class="v">'+esc(eur(opTot(x)))+opPill(x)+'</span></button>').join("")+'</div>':'<p class="hint">Aucune autre opportunité pour ce compte.</p>',"opp")+
    card("Contacts du compte",cts.length,k?'<button type="button" class="more" data-ctnew="'+esc(k.id)+'">+ Ajouter</button>':'',cts.length?'<div class="rel-l">'+cts.map(c=>'<button type="button" class="rel-i" data-crmopen="contact|'+esc(c.id)+'"><b>'+(c.principal?'★ ':'')+esc(c.nom||c.mail||"Sans nom")+'</b><span class="sub">'+esc([c.fonction,c.mail,c.tel].filter(Boolean).join(" · "))+'</span></button>').join("")+'</div>':'<p class="hint">Aucun contact.</p>',"contact");
  /* Activité : relances et actions du compte qui citent ce devis */
  const num=d.numero?nh(d.numero):"",AA=k?actOf(k.id).filter(a=>num&&nh([a.objet,a.details].join(" ")).includes(num)):[];
  const R=(d.relances||[]).slice().sort().reverse();
  const actv='<div class="panel act-p"><div class="ph"><h2>Activité</h2></div>'+(k?qBtns(k.id,""):"")+
    '<div class="act-g">Relances</div>'+(R.length?R.map(x=>'<div class="act-i"><span class="eic eic-mail">'+I_MAIL+'</span><div><b>Relance</b><span class="sub">'+esc(fdate(x))+'</span></div></div>').join(""):'<p class="hint">Aucune relance notée.'+(open&&r?' Prochaine : '+esc(fdate(r))+'.':'')+'</p>')+
    (AA.length?'<div class="act-g">Actions liées</div><div class="todo">'+AA.sort(aSortDesc).slice(0,10).map(a=>tItem(a,{noCompte:true,full:true})).join("")+'</div>':'')+'</div>';
  h+='<div class="rec-g"><div class="rec-m">'+recTabs("opp",tab,[["det","Détails"],["rel","Éléments associés"]])+(tab==="rel"?rel:det)+'</div><div class="rec-r">'+actv+'</div></div>';
  el.innerHTML=h}
XVIEW.opp=renderOpp;
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-opst]");if(!t||S.tab!=="opp")return;opMove(S.arg.opp,t.dataset.opst)});

/* ================= Contacts ================= */
const ctLast=c=>{let d="";actOf(c.compteId).forEach(a=>{if(a.contactId===c.id&&a.statut==="fait"&&a.date&&a.date>d)d=a.date});return d};
LVDEF.contacts={sec:"contacts",title:"Contacts",unit:["contact","contacts"],empty:"Aucun contact dans cette vue",
  rows:()=>S.contacts,
  views:[["tous","Tous les contacts",()=>true],["principaux","Contacts principaux",c=>!!c.principal],["clients","Contacts des clients",c=>(kOf(c.compteId)||{}).type==="Client existant"],
    ["prospects","Contacts des prospects",c=>(kOf(c.compteId)||{}).type==="Prospect"],["presc","Contacts des prescripteurs",c=>(kOf(c.compteId)||{}).type==="Prescripteur"],
    ["sansmail","Sans e-mail",c=>!c.mail],["recents","Ajoutés depuis 30 jours",c=>String(c.creeLe||"").slice(0,10)>=addD(todayISO(),-30)]],
  sort:{k:"nom",dir:1},
  hay:c=>[c.nom,c.fonction,c.mail,c.tel,(kOf(c.compteId)||{}).nom].join(" "),
  rowAttr:c=>'data-crmopen="contact|'+esc(c.id)+'"',
  cols:[{k:"nom",l:"Nom",v:c=>c.nom||c.mail||"",h:c=>'<button type="button" class="lk strong" data-crmopen="contact|'+esc(c.id)+'">'+(c.principal?'<span class="star" title="Contact principal">★</span> ':'')+esc(c.nom||c.mail||"Sans nom")+'</button>'},
    {k:"compte",l:"Compte",v:c=>(kOf(c.compteId)||{}).nom||"",h:c=>kLink(kOf(c.compteId))},
    {k:"fonction",l:"Fonction",v:c=>c.fonction||""},
    {k:"tel",l:"Téléphone",v:c=>c.tel||"",h:c=>c.tel?'<a class="dl num" href="tel:'+esc(c.tel.replace(/[^\d+]/g,""))+'">'+esc(c.tel)+'</a>':''},
    {k:"mail",l:"E-mail",v:c=>c.mail||"",h:c=>c.mail?'<a class="dl" href="mailto:'+esc(c.mail)+'">'+esc(c.mail)+'</a>':''},
    {k:"last",l:"Dernier échange",v:c=>ctLast(c),h:c=>esc(fdate(ctLast(c)))}],
  tools:()=>'<button class="btn" type="button" data-msopen="all">Copier des adresses</button><button class="btn primary" type="button" data-ctpick="1">'+I_PLUS+'Nouveau</button>'};
XVIEW.contacts=()=>lvRender("contacts");
/* Nouveau contact depuis la liste : choisir d'abord son compte */
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-ctpick],[data-ctpk]");if(!t)return;
  if(t.dataset.ctpk){closeModal();openContact({compteId:t.dataset.ctpk});return}
  showModal(mHead("Contacts","Nouveau contact : choisissez son compte")+'<div class="db"><input type="search" id="ctpkQ" placeholder="Nom du compte, ville…" autocomplete="off" aria-label="Rechercher le compte"><div class="rel-l" id="ctpkL" style="margin-top:8px"></div></div>',"ctpk");
  const draw=()=>{const L=kSearch(vOf("ctpkQ"),10),b=$("#ctpkL");if(b)b.innerHTML=L.map(k=>'<button type="button" class="rel-i" data-ctpk="'+esc(k.id)+'"><b>'+esc(k.nom)+'</b><span class="sub">'+esc(kInfo(k))+'</span></button>').join("")||'<p class="hint">Aucun compte trouvé.</p>'};
  draw();const i=$("#ctpkQ");if(i){i.focus();i.addEventListener("input",draw)}});

function renderContact(){const el=$("#view-contact"),c=S.contacts.find(x=>x.id===S.arg.contact);
  if(!c){el.innerHTML=pageH('<button type="button" data-nav="contacts">Contacts</button>',"Contact introuvable","Ce contact a peut-être été supprimé.","");return}
  const k=kOf(c.compteId),A=actOf(c.compteId).filter(a=>a.contactId===c.id),open=A.filter(isOpen).sort(aSort),past=A.filter(a=>a.statut!=="afaire").sort(aSortDesc),D=k?dvOf(k.id).filter(d=>d.contactId===c.id||(!d.contactId&&c.principal)):[];
  const acts='<button class="btn" type="button" data-ctedit="'+esc(c.id)+'">Modifier</button>'+(c.mail?'<a class="btn" href="mailto:'+esc(c.mail)+'">'+I_MAIL+'E-mail</a>':'')+(c.tel?'<a class="btn" href="tel:'+esc(c.tel.replace(/[^\d+]/g,""))+'">'+I_TEL+'Appeler</a>':'');
  let h='<div class="page-h rec-crumb"><span class="crumb"><button type="button" data-nav="contacts">Contacts</button>›<span>'+esc(c.nom||c.mail||"Contact")+'</span></span></div>';
  h+=recHead("contact","Contact",(c.principal?'<span class="star" title="Contact principal">★</span> ':'')+esc(c.nom||c.mail||"Sans nom"),[c.fonction?esc(c.fonction):"",k?kLink(k):""].filter(Boolean).join(" · "),acts,
    [["Compte",k?kLink(k):""],["Fonction",esc(c.fonction)],["Téléphone",c.tel?'<a class="dl num" href="tel:'+esc(c.tel.replace(/[^\d+]/g,""))+'">'+esc(c.tel)+'</a>':""],["E-mail",c.mail?'<a class="dl" href="mailto:'+esc(c.mail)+'">'+esc(c.mail)+'</a>':""],["Dernier échange",esc(fdate(ctLast(c)))]]);
  const tab=RTAB.contact||"rel";
  const rel=card("Opportunités",D.length,k?'<button type="button" class="more" data-dvnew="1" data-dvk="'+esc(k.id)+'">+ Nouvelle</button>':'',D.length?'<div class="rel-l">'+D.slice(0,10).map(x=>'<button type="button" class="rel-i" data-crmopen="opp|'+esc(x.id)+'"><b>'+esc(opName(x))+'</b><span class="sub">'+esc([x.numero?"N° "+x.numero:"",fdate(x.date)].filter(Boolean).join(" · "))+'</span><span class="v">'+esc(eur(opTot(x)))+opPill(x)+'</span></button>').join("")+'</div>':'<p class="hint">Aucune opportunité rattachée à ce contact.</p>',"opp")+
    card("Autres contacts du compte",k?ctOf(k.id).length-1:0,'',k&&ctOf(k.id).length>1?'<div class="rel-l">'+ctOf(k.id).filter(x=>x.id!==c.id).map(x=>'<button type="button" class="rel-i" data-crmopen="contact|'+esc(x.id)+'"><b>'+esc(x.nom||x.mail||"Sans nom")+'</b><span class="sub">'+esc([x.fonction,x.mail].filter(Boolean).join(" · "))+'</span></button>').join("")+'</div>':'<p class="hint">Aucun autre contact.</p>',"contact");
  const det=card("Informations",null,'<button type="button" class="more" data-ctedit="'+esc(c.id)+'">Modifier</button>',dl([["Nom",esc(c.nom)],["Fonction",esc(c.fonction)],["Téléphone",esc(c.tel)],["E-mail",esc(c.mail)],["Contact principal",c.principal?"Oui":"Non"],["Compte",k?kLink(k):""],["Notes",c.notes?'<span style="white-space:pre-line">'+esc(c.notes)+'</span>':""],["Créé le",esc(fdate(String(c.creeLe||"").slice(0,10)))]]));
  const actv='<div class="panel act-p"><div class="ph"><h2>Activité</h2></div>'+(k?qBtns(k.id,""):"")+
    '<div class="act-g">À venir et en retard</div>'+(open.length?'<div class="todo">'+open.map(a=>tItem(a,{noCompte:true,full:true})).join("")+'</div>':'<p class="hint">Rien de prévu avec ce contact.</p>')+
    '<div class="act-g">Activité passée</div>'+(past.length?'<div class="tl">'+past.slice(0,30).map(a=>tlItem(a,k?cibOf(k.id):[])).join("")+'</div>':'<p class="hint">Aucun échange enregistré avec ce contact.</p>')+'</div>';
  h+='<div class="rec-g"><div class="rec-m">'+recTabs("contact",tab,[["rel","Éléments associés"],["det","Détails"]])+(tab==="det"?det:rel)+'</div><div class="rec-r">'+actv+'</div></div>';
  el.innerHTML=h}
XVIEW.contact=renderContact;

/* ================= Campagnes (membres = cibles) ================= */
const camKey=c=>c.campagne||"";
function camStats(name){const M=S.cibles.filter(c=>camKey(c)===name),n=k=>M.filter(c=>c.etape===k).length,opp=M.filter(c=>c.opp&&c.opp.creee);
  return {M,n:M.length,act:M.filter(isActive).length,rdv:n("rdv"),vis:n("visite"),opp:opp.length,oppM:opp.reduce((s,c)=>s+(Number(c.opp.montant)||0),0),won:n("gagne"),ko:n("sans_suite"),
    sans:M.filter(c=>isActive(c)&&!nextFor(c)).length,touch:M.filter(c=>SIDX[c.etape]>=SIDX.rdv&&c.etape!=="sans_suite").length}}
const camList=()=>{const L=campList().slice();if(S.cibles.some(c=>!c.campagne))L.push("");return L.map(id=>Object.assign({id,nom:id?campLbl(id):"Sans campagne"},camStats(id)))};
LVDEF.campagnes={sec:"campagnes",title:"Campagnes",unit:["campagne","campagnes"],empty:"Aucune campagne",
  rows:camList,
  views:[["actives","Campagnes actives",c=>c.act>0],["toutes","Toutes les campagnes",()=>true]],
  sort:{k:"act",dir:-1},
  hay:c=>c.nom,
  rowAttr:c=>'data-crmopen="campagne|'+esc(c.id||"~")+'"',
  cols:[{k:"nom",l:"Campagne",v:c=>c.nom,h:c=>'<button type="button" class="lk strong" data-crmopen="campagne|'+esc(c.id||"~")+'">'+esc(c.nom)+'</button>'},
    {k:"n",l:"Membres",num:true,v:c=>c.n},{k:"act",l:"Actifs",num:true,v:c=>c.act},{k:"rdv",l:"RDV pris",num:true,v:c=>c.rdv},{k:"vis",l:"Visités",num:true,v:c=>c.vis},
    {k:"opp",l:"Opportunités",num:true,v:c=>c.opp,h:c=>c.opp+(c.oppM?'<div class="sub">'+esc(eur(c.oppM))+'</div>':'')},{k:"won",l:"Gagnés",num:true,v:c=>c.won},
    {k:"sans",l:"Sans prochaine action",num:true,v:c=>c.sans,h:c=>c.sans?'<span class="late">'+c.sans+'</span>':'0'},
    {k:"tx",l:"Touchés",num:true,v:c=>c.n?c.touch/c.n:0,h:c=>c.n?Math.round(c.touch/c.n*100)+" %":"—"}],
  tools:()=>'<button class="btn" type="button" data-cmgo="manage">Gérer les campagnes</button><button class="btn" type="button" data-cmgo="import">Importer</button><button class="btn" type="button" data-nav="cibles">Tous les membres</button><button class="btn primary" type="button" data-cmgo="new">'+I_PLUS+'Nouveau membre</button>'};
XVIEW.campagnes=()=>lvRender("campagnes");
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-cmgo]");if(!t)return;const g=t.dataset.cmgo,nm=t.dataset.cm||"";
  if(g==="manage"){const b=$("#btnCamps");if(b)b.click();return}
  if(g==="import"){const b=$("#btnImport");if(b)b.click();return}
  if(g==="new"){openDrawer(null,nm?{campagne:nm}:{});return}
  if(g==="list"){const s=$("#fCa");if(s){if(![...s.options].some(o=>o.value===nm))s.insertAdjacentHTML("beforeend",'<option value="'+esc(nm)+'">'+esc(campLbl(nm))+'</option>');s.value=nm}showTab("cibles");return}});
/* Membres d'une campagne : tableau ou Kanban par statut */
LVDEF.membres={sec:"campagne",title:"Membres",unit:["membre","membres"],empty:"Aucun membre dans cette vue",
  rows:()=>S.cibles.filter(c=>camKey(c)===(S.arg.campagne==="~"?"":S.arg.campagne||"")),
  views:[["actifs","Membres actifs",isActive],["tous","Tous les membres",()=>true],["sans","Sans prochaine action",c=>isActive(c)&&!nextFor(c)],["prioA","Priorité A",c=>c.priorite==="A"],["opp","Avec opportunité",c=>c.opp&&c.opp.creee]],
  sort:{k:"etape",dir:1},
  hay:c=>[(kOf(c.compteId)||{}).nom,c.apporteur,c.agence,c.notes].join(" "),
  rowAttr:c=>'data-cib="'+esc(c.id)+'"',
  cols:[{k:"compte",l:"Compte",v:c=>(kOf(c.compteId)||{}).nom||c.compte||"",h:c=>'<button type="button" class="lk strong" data-cib="'+esc(c.id)+'">'+esc((kOf(c.compteId)||{}).nom||c.compte||"Sans compte")+'</button>'+tyTag((kOf(c.compteId)||{}).type)},
    {k:"etape",l:"Statut",v:c=>SIDX[c.etape],h:c=>'<span class="pill st-'+esc(c.etape)+'">'+esc(SL[c.etape])+'</span>'},
    {k:"prio",l:"Priorité",v:c=>c.priorite||"Z",h:c=>'<span class="prio prio-'+esc(c.priorite)+'">'+esc(c.priorite||"–")+'</span>'},
    {k:"next",l:"Prochaine action",v:c=>{const n=nextFor(c);return n?(n.date||"9998"):""},h:c=>{const n=nextFor(c);return n?'<span class="'+(n.date&&n.date<todayISO()?'late':'')+'">'+esc(n.date?fdate(n.date):"Sans date")+'</span><div class="sub">'+esc(n.objet||ALBL[n.type]||"")+'</div>':'<span class="sub">Aucune</span>'}},
    {k:"last",l:"Dernier contact",v:c=>lastContact(c),h:c=>esc(fdate(lastContact(c)))},
    {k:"opp",l:"Opportunité",num:true,v:c=>c.opp&&c.opp.creee?Number(c.opp.montant)||0:null,h:c=>c.opp&&c.opp.creee?esc(c.opp.statut)+(c.opp.montant?'<div class="sub">'+esc(eur(c.opp.montant))+'</div>':''):'<span class="sub">—</span>'}],
  kanban:{l:"Statut",of:c=>c.etape,cols:()=>STAGES.map(s=>[s.k,s.l]),
    move:(id,s)=>{const c=S.cibles.find(x=>x.id===id);if(!c||c.etape===s)return;c.etape=s;c.majLe=now();bump();commit();toast("Membre passé à « "+SL[s]+" »")},
    card:c=>{const k=kOf(c.compteId),n=nextFor(c);return '<b>'+esc(k?k.nom:c.compte||"Sans compte")+'</b><span class="sub">'+esc([c.priorite?"Priorité "+c.priorite:"",k?dLabel(k.dept):""].filter(Boolean).join(" · "))+'</span><span class="kb-f"><span class="sub'+(n&&n.date&&n.date<todayISO()?' late':'')+'">'+(n?esc(n.date?fdate(n.date):"Sans date"):"Aucune action")+'</span>'+(c.opp&&c.opp.creee&&c.opp.montant?'<span class="num">'+esc(eur(c.opp.montant))+'</span>':'')+'</span>'}}};
function renderCampagne(){const el=$("#view-campagne"),id=S.arg.campagne==="~"?"":(S.arg.campagne||""),s=camStats(id),nom=id?campLbl(id):"Sans campagne";
  if(!s.n&&id){el.innerHTML=pageH('<button type="button" data-nav="campagnes">Campagnes</button>',"Campagne introuvable","Elle a peut-être été renommée ou fusionnée.","");return}
  let h='<div class="page-h rec-crumb"><span class="crumb"><button type="button" data-nav="campagnes">Campagnes</button>›<span>'+esc(nom)+'</span></span></div>';
  h+=recHead("campagne","Campagne",esc(nom),'',
    '<button class="btn" type="button" data-cmgo="list" data-cm="'+esc(id)+'" title="Filtres détaillés, sélection multiple, export">Liste détaillée</button><button class="btn" type="button" data-cmgo="manage">Gérer</button><button class="btn primary" type="button" data-cmgo="new" data-cm="'+esc(id)+'">'+I_PLUS+'Ajouter un membre</button>',
    [["Membres",String(s.n)],["Actifs",String(s.act)],["RDV pris",String(s.rdv)],["Visités",String(s.vis)],["Opportunités",s.opp+(s.oppM?" · "+esc(eur(s.oppM)):"")],["Gagnés",String(s.won)],["Sans prochaine action",s.sans?'<span class="late">'+s.sans+'</span>':"0"]]);
  /* La vue de liste des membres s'affiche sous l'en-tête de la campagne */
  el.innerHTML=h+'<div id="camMembers" class="lv-sub"></div>';lvRender("membres")}
XVIEW.campagne=renderCampagne;

/* ================= Fiche compte façon Salesforce ================= */
renderCompte=function(){const el=$("#view-compte"),k=kOf(S.kid);
  if(!k){el.innerHTML=pageH('<button type="button" data-nav="comptes">Comptes</button>',"Compte introuvable","Ce compte a peut-être été fusionné ou supprimé.","");return}
  const t=todayISO(),cts=ctOf(k.id).slice().sort((a,b)=>(b.principal-a.principal)||String(a.nom).localeCompare(String(b.nom),"fr")),cs=cibOf(k.id),A=actOf(k.id);
  const open=A.filter(isOpen).sort(aSort),la=lastOf(k.id),ca=caOf(k.id),n=open[0];
  const hist=A.filter(a=>a.statut!=="afaire").map(a=>Object.assign({},a));grpHist(k,hist);hist.sort(aSortDesc);
  const hf=UI.histF,hm=(x,f)=>f==="cr"?!!x.cr:hGroup(x)===f,H=hist.filter(x=>!hf||hm(x,hf));
  const acts='<button class="btn" type="button" data-ctnew="'+esc(k.id)+'">'+I_PLUS+'Contact</button><button class="btn" type="button" data-dvnew="1" data-dvk="'+esc(k.id)+'">'+I_PLUS+'Opportunité</button>'+
    '<button class="btn" type="button" data-kedit="'+esc(k.id)+'">Modifier</button><button class="btn" type="button" data-kmore="'+esc(k.id)+'" aria-haspopup="menu" title="Plus d\'actions">'+CARET+'</button>';
  let h='<div class="page-h rec-crumb"><span class="crumb"><button type="button" data-nav="comptes">Comptes</button>›<span>'+esc(k.nom)+'</span></span></div>';
  h+=recHead("compte","Compte",esc(k.nom),tyTag(k.type)+grpTags(k)+(secteurOf(k)?'<span class="tag bu">'+esc(secteurOf(k))+'</span>':'')+(k.ville?'<span class="sub">'+esc(k.ville)+(k.dept?' ('+esc(k.dept)+')':'')+'</span>':'')+(k.contrat?'<span class="tag bu">Contrat cadre</span>':''),acts,
    [["Famille",esc(FNOM[famOf(k)]||"")],["Téléphone",k.tel?'<a class="dl num" href="tel:'+esc(k.tel.replace(/[^\d+]/g,""))+'">'+esc(k.tel)+'</a>':""],["Agence",esc(k.agence)],
     k.histo?["CA facturé "+k.histo.y1,esc(eur(hCA(k)))]:["CA connu",ca?esc(eur(ca)):""],["Dernier contact",la?esc(fdate(la.date))+' <span class="sub">'+esc(la.label)+'</span>':""],
     ["Prochaine action",n?'<span class="'+(n.date&&n.date<t?'late':'')+'">'+esc(n.date?fdate(n.date):"Sans date")+'</span> <span class="sub">'+esc(n.objet||ALBL[n.type]||"")+'</span>':""]]);
  const tab=RTAB.compte||"rel";
  const ctCard=card("Contacts",cts.length,'<button type="button" class="more" data-ctnew="'+esc(k.id)+'">+ Ajouter</button>',cts.length?'<div class="rel-l">'+cts.map(c=>'<div class="rel-i rel-ct" data-crmopen="contact|'+esc(c.id)+'"><b>'+(c.principal?'<span class="star" title="Contact principal">★</span> ':'')+'<button type="button" class="lk" data-crmopen="contact|'+esc(c.id)+'">'+esc(c.nom||c.mail||"Sans nom")+'</button></b><span class="sub">'+esc(c.fonction||"")+'</span>'+
      '<span class="v">'+(c.tel?'<a class="dl num" href="tel:'+esc(c.tel.replace(/[^\d+]/g,""))+'">'+esc(c.tel)+'</a>':'')+(c.mail?'<a class="dl" href="mailto:'+esc(c.mail)+'">'+esc(c.mail)+'</a>':'')+'</span></div>').join("")+'</div>':'<p class="hint">Aucun contact. Ajoutez vos interlocuteurs : ils seront proposés dans chaque action.</p>',"contact");
  const D=dvOf(k.id),dK=D.length?dvKpis(D):null;
  const oppCard=card("Opportunités",D.length,'<button type="button" class="more" data-dvnew="1" data-dvk="'+esc(k.id)+'">+ Nouvelle</button>',
    (dK?'<p class="sub" style="margin:-4px 0 0">'+[dK.acc?pl(dK.acc,"gagnée","gagnées")+" · "+eur(dK.accM):"",dK.att?dK.att+" ouverte"+(dK.att>1?"s":"")+" · "+eur(dK.attM):"",dK.real?eur(dK.real)+" réalisé":""].filter(Boolean).join(" · ")+'</p>':'')+
    (D.length?'<div class="rel-l">'+D.slice(0,8).map(x=>'<button type="button" class="rel-i" data-crmopen="opp|'+esc(x.id)+'"><b>'+esc(opName(x))+'</b><span class="sub">'+esc([x.numero?"N° "+x.numero:"",fdate(x.date)].filter(Boolean).join(" · "))+'</span><span class="v">'+esc(eur(opTot(x)))+opPill(x)+'</span></button>').join("")+(D.length>8?'<button type="button" class="more" data-dvk="'+esc(k.id)+'" data-kdv="'+esc(k.id)+'">Voir les '+D.length+' opportunités</button>':'')+'</div>':'<p class="hint">Aucune opportunité pour ce compte.</p>'),"opp");
  const camCard=card("Campagnes",cs.length,'<button type="button" class="more" data-cibnew="'+esc(k.id)+'">+ Ajouter</button>',cs.length?'<div class="rel-l">'+cs.map(c=>'<button type="button" class="rel-i" data-cib="'+esc(c.id)+'"><b>'+esc(campShort(c))+'</b><span class="sub">'+esc([c.priorite?"Priorité "+c.priorite:"",c.apporteur?"via "+c.apporteur:"",c.opp&&c.opp.creee?"Opportunité "+c.opp.statut+(c.opp.montant?" · "+eur(c.opp.montant):""):""].filter(Boolean).join(" · "))+'</span><span class="v"><span class="pill st-'+esc(c.etape)+'">'+esc(SL[c.etape])+'</span></span></button>').join("")+'</div>':'<p class="hint">Ce compte n\'est dans aucune campagne.</p>',"campagne");
  const histCard='<div class="panel rel-c"><div class="ph"><h2>Antécédents de facturation</h2>'+(k.histo?'<span class="sub">import du '+fdate(k.histo.imp)+' · '+pl(k.histo.nb,"pièce")+'</span>':'')+'</div>'+histoHead(k)+'<div id="histoList"></div></div>';
  const antCard=k.antListe&&(k.antListe.mission||k.antListe.ca||k.antListe.nbFact)?card("Antécédents",null,'<span class="sub">'+esc(k.antListe.src||"Liste clients")+'</span>','<p class="sub" style="margin:0">'+esc([k.antListe.mission?"Dernière mission : "+k.antListe.mission:"",k.antListe.ca?"CA "+eur(k.antListe.ca):"",k.antListe.nbFact?pl(k.antListe.nbFact,"facture"):""].filter(Boolean).join(" · "))+'</p>'):"";
  const rel=ctCard+oppCard+camCard+grpPanel(k)+prPanel(k)+histCard+antCard+rsAccPanel(k)+lkBlock("compte",k.id,"panel");
  const kv=(l,v)=>v?[l,v]:null;
  const det=card("Informations",null,'<button type="button" class="more" data-kedit="'+esc(k.id)+'">Modifier</button>',
     dl([kv("Nom du compte",esc(k.nom)),kv("Type",esc(k.type)),kv("Famille",esc(FNOM[famOf(k)]||"")+(famOf(k)&&!k.famille?' <span class="sub">(déduite)</span>':'')),kv("Segment",esc(k.segment)),kv("Typologie",esc(k.typologie)+(k.sousTypo&&k.sousTypo!==k.typologie?' · '+esc(k.sousTypo):'')),
       kv("SIRET",esc(k.siret)+sirBadge(k.siret)),kv("Adresse",esc([k.adresse,[k.cp,k.ville].filter(Boolean).join(" ")].filter(Boolean).join(", "))),kv("Département",esc(dLabel(k.dept))),
       kv("Téléphone",esc(k.tel)),kv("Site web",k.web?'<a class="dl" href="'+esc(/^https?:/.test(k.web)?k.web:"https://"+k.web)+'" target="_blank" rel="noopener">'+esc(k.web)+'</a>':""),kv("Agence",esc(k.agence)),kv("Apporteur",esc(k.apporteur)),
       kv("Origine",esc(k.origine)),kv("Créé le",esc(fdate(String(k.creeLe||"").slice(0,10))))])+'<dl class="kvl">'+grpKv(k)+prKv(k)+'</dl>'+
     (k.notes?'<div class="rec-notes"><span class="lbl">Notes</span><p class="dnotes">'+esc(k.notes)+'</p></div>':'<p class="hint">Aucune note. Ajoutez l\'organisation, le patrimoine, les contrats en place…</p>')+grpHint(k));
  const actv='<div class="panel act-p"><div class="ph"><h2>Activité</h2></div>'+qBtns(k.id,cs.length===1?cs[0].id:"")+
    '<div class="act-g">À venir et en retard <span class="num">'+open.length+'</span></div>'+(open.length?'<div class="todo">'+open.map(a=>tItem(a,{noCompte:true,full:true})).join("")+'</div>':'<p class="hint">Aucune action prévue : planifiez un RDV, un appel ou un rappel.</p>')+
    '<div class="act-g">Activité passée <span class="num">'+hist.length+'</span>'+grpHistBtn(k)+(H.some(x=>x.details||x.cr)?'<button type="button" class="more" data-act="tlall">'+(H.every(x=>!(x.details||x.cr||x.suite)||TLO.has("a"+x.id))?'Tout replier':'Tout déplier')+'</button>':'')+'</div>'+
    (hist.length?'<div class="chips echips">'+HF.filter(([f])=>!f||hist.some(x=>hm(x,f))).map(([f,l])=>'<button type="button" class="chip" data-hf="'+f+'" aria-pressed="'+(hf===f)+'">'+l+'<span class="n num">'+(f?hist.filter(x=>hm(x,f)).length:hist.length)+'</span></button>').join("")+'</div>':'')+
    (H.length?'<div class="tl">'+H.map(x=>tlItem(x,cs)).join("")+'</div>':'<p class="hint">'+(hist.length?'Rien pour ce filtre.':'Aucun échange enregistré.')+'</p>')+'</div>';
  h+='<div class="rec-g"><div class="rec-m">'+recTabs("compte",tab,[["rel","Éléments associés"],["det","Détails"]])+(tab==="det"?det:rel)+'</div><div class="rec-r">'+actv+'</div></div>';
  el.innerHTML=h;if(k.histo&&tab!=="det")loadHisto(k.id)};
/* Menu « Plus » de la fiche compte */
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-kmore]");if(!t)return;const k=kOf(t.dataset.kmore);if(!k)return;
  const click=sel=>()=>{const b=document.createElement("button");b.type="button";Object.entries(sel).forEach(([a,v])=>b.setAttribute(a,v));b.hidden=true;document.body.appendChild(b);b.click();b.remove()};
  crmMenu(t,[{l:"Préparer le RDV (fiche imprimable)",go:click({"data-prep":k.id})},{l:"Nouveau RDV",go:click({"data-anew":"visite","data-k":k.id})},{l:"Nouvelle campagne pour ce compte",go:click({"data-cibnew":k.id})},
    {l:"Relier un fichier",go:click({"data-lkadd":"compte","data-lkfor":k.id})},{l:"Sites et groupe",go:()=>{RTAB.compte="det";render()}}])});
/* « Voir les opportunités » d'un compte : liste des opportunités filtrée sur ce compte */
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-kdv]");if(!t)return;const k=kOf(t.dataset.kdv);if(!k)return;const st=lvSt("opps",LVDEF.opps);st.v="toutes";st.q=k.nom;lvSave();showTab("opps")});

/* ================= Listes existantes : sélecteur de vue façon Salesforce ================= */
/* Les boutons de vue (puces) des pages Comptes, Activités et Membres deviennent un menu sous le titre de la liste */
function lxViewSwitch(sec,chipsSel,obj){const el=$("#view-"+sec);if(!el)return;const box=el.querySelector(chipsSel);if(!box)return;const chips=[...box.querySelectorAll(".chip")];if(!chips.length)return;
  box.classList.add("lv-chipsrc");const on=chips.find(c=>c.getAttribute("aria-pressed")==="true")||chips[0],lab=c=>{const x=c.cloneNode(true);x.querySelectorAll(".n").forEach(n=>n.remove());return x.textContent.trim()};
  const ph=el.querySelector(".page-h");if(!ph)return;ph.classList.add("lv-h");const h2=ph.querySelector("h2"),cr=ph.querySelector(".crumb");
  if(cr)cr.textContent=obj;else if(h2)h2.insertAdjacentHTML("beforebegin",'<span class="crumb">'+esc(obj)+'</span>');
  if(h2)h2.innerHTML='<button type="button" class="lv-vs" data-lvx="'+sec+'" aria-haspopup="menu">'+esc(lab(on))+CARET+'</button>';
  el._lvChips=chips.map(c=>({l:lab(c),n:(c.querySelector(".n")||{}).textContent,on:c===on,c}))}
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-lvx]");if(!t)return;const el=$("#view-"+t.dataset.lvx);if(!el||!el._lvChips)return;
  crmMenu(t,el._lvChips.map(x=>({l:x.l,n:x.n,on:x.on,go:()=>{const c=x.c;if(document.body.contains(c))c.click()}})))});
{const b=renderComptes;renderComptes=function(){b();lxViewSwitch("comptes",".chips","Comptes")}}
{const b=renderAgenda;renderAgenda=function(){b();lxViewSwitch("agenda",".chips","Activités");const h2=document.querySelector("#view-agenda .page-h");if(h2&&!h2.querySelector("[data-nav=cr]")){const bar=h2.querySelector(".bar");if(bar)bar.insertAdjacentHTML("afterbegin",'<button class="btn" type="button" data-nav="cr" title="Recherche plein texte et impression des comptes rendus">Comptes rendus</button>')}}}
{const b=renderCibles;renderCibles=function(){b();lxViewSwitch("cibles","#views","Membres de campagne");const cr=document.querySelector("#view-cibles .page-h .crumb");if(cr)cr.innerHTML='<button type="button" data-nav="campagnes">Campagnes</button>›<span>Membres de campagne</span>'}}
{const b=renderDevis;renderDevis=function(){b();const ph=document.querySelector("#view-devis .page-h");if(!ph)return;const cr=ph.querySelector(".crumb");if(cr)cr.innerHTML='<button type="button" data-nav="opps">Opportunités</button>›<span>Suivi détaillé</span>'}}
{const b=renderCR;renderCR=function(){b();const cr=document.querySelector("#view-cr .page-h .crumb");if(cr)cr.innerHTML='<button type="button" data-nav="agenda">Activités</button>›<span>Comptes rendus</span>'}}
{const b=renderBilan;renderBilan=function(){b();const cr=document.querySelector("#view-bilan .page-h .crumb");if(cr)cr.innerHTML='<button type="button" data-nav="rapports">Rapports</button>›<span>Bilan d\'activité</span>'}}
{const b=renderAnalyse;renderAnalyse=function(){b();const cr=document.querySelector("#view-analyse .page-h .crumb");if(cr)cr.innerHTML='<button type="button" data-nav="prev">Prévisions</button>›<span>Analyse des devis</span>'}}
