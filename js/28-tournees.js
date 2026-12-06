/* Registre · CSC — Tournées de visites : comptes localisés par la Géoplateforme de l'IGN (base adresse nationale),
   ordre de passage au plus court (plus proche voisin, puis amélioration « 2-opt »), distances et horaires estimés,
   itinéraire dans Google Maps, visites ajoutées à l'agenda.
   Trois façons de composer la tournée : les RDV d'une journée, les cibles d'une campagne, les comptes autour d'un compte.
   Distances estimées : vol d'oiseau × 1,3 ; durée de route à la vitesse moyenne réglée.
   Fichier 28 : chargé avant le démarrage, partage les déclarations des fichiers précédents. */
"use strict";

const I_TR=SV+'<circle cx="4" cy="12" r="1.6"/><circle cx="12" cy="4" r="1.6"/><path d="M5.6 12H10a2 2 0 0 0 0-4H6a2 2 0 0 1 0-4h4.4"/></svg>';
(()=>{const i=NAV.findIndex(x=>x[0]==="cr"),j=i>=0?i:NAV.findIndex(x=>x[0]==="agenda");
  if(!NAV.some(x=>x[0]==="tournees"))NAV.splice(j+1,0,["tournees","Tournées de visites",I_TR,""]);
  if(!VIEWS_ALL.includes("tournees"))VIEWS_ALL.push("tournees");
  if(!$("#view-tournees")){const a=$("#view-agenda");if(a)a.insertAdjacentHTML("afterend",'<section id="view-tournees" hidden></section>')}
  XVIEW.tournees=()=>renderTournees()})();

/* ---------- Géolocalisation ---------- */
const GEO_URL="https://data.geopf.fr/geocodage/search";
const GEO_PREC={housenumber:"adresse",street:"rue",locality:"lieu-dit",municipality:"commune"};
const geoQ=k=>[k.adresse,k.cp,k.ville].map(x=>String(x||"").trim()).filter(Boolean).join(" ");
const geoOk=k=>!!(k&&k.geo&&k.geo.lat!=null&&k.geo.q===geoQ(k));
const geoNone=k=>!!(k&&k.geo&&k.geo.none&&k.geo.q===geoQ(k));
const geoTodo=k=>!!geoQ(k)&&!geoOk(k)&&!geoNone(k);
async function geoFetch(q){const r=await fetch(GEO_URL+"?limit=1&q="+encodeURIComponent(q.slice(0,200)));if(!r.ok)throw new Error("http "+r.status);
  const j=await r.json(),f=j&&j.features&&j.features[0];if(!f||!f.geometry)return null;const c=f.geometry.coordinates,p=f.properties||{};
  return {lat:+c[1],lon:+c[0],score:Math.round((+p.score||0)*100)/100,prec:GEO_PREC[p.type]||p.type||"",label:p.label||"",cp:p.postcode||""}}
/* Localise une liste de comptes (4 requêtes à la fois ; la Géoplateforme accepte 50 requêtes par seconde) */
async function geoMany(L,ctl){let i=0,found=0,none=0,fail=null;const N=L.length;
  const one=async()=>{while(i<N&&!fail&&!ctl.stop){const k=L[i++],q=geoQ(k);
    try{const r=await geoFetch(q);if(r){const cd=cpDept(k.cp),rd=cpDept(r.cp);r.doute=r.score<.45||!!(cd&&rd&&cd!==rd);k.geo=Object.assign(r,{q,le:todayISO()});found++}else{k.geo={q,none:true,le:todayISO()};none++}}
    catch(e){fail=e;break}
    ctl.done++;if(ctl.prog)ctl.prog()}};
  await Promise.all([one(),one(),one(),one()]);bump();lsSave();return {found,none,fail}}
const geoTag=k=>!geoQ(k)?'<span class="tr-g bad" title="Ni adresse, ni code postal, ni ville sur la fiche">adresse manquante</span>':geoOk(k)?(k.geo.prec==="adresse"&&!k.geo.doute?'<span class="tr-g ok" title="'+esc(k.geo.label)+'">'+I_CHECK+'localisé</span>':'<span class="tr-g warn" title="'+esc((k.geo.doute?"Résultat à vérifier · ":"")+"Position approximative ("+(k.geo.prec||"?")+") : "+k.geo.label)+'">≈ '+esc(k.geo.doute?"à vérifier":k.geo.prec||"approx.")+'</span>'):geoNone(k)?'<span class="tr-g bad" title="Adresse introuvable dans la base adresse nationale : corrigez la fiche">introuvable</span>':'<span class="tr-g">non localisé</span>';

/* ---------- Calcul de la tournée ---------- */
const kmBetween=(a,b)=>{const R=6371,r=x=>x*Math.PI/180,dl=r(b.lat-a.lat),dn=r(b.lon-a.lon),s=Math.sin(dl/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.min(1,Math.sqrt(s)))};
const trLen=R=>R.reduce((s,p,i)=>i?s+kmBetween(R[i-1],p):0,0);
function trNN(start,P){const pts=P.slice(),out=[];let cur=start;while(pts.length){let bi=0,bd=Infinity;pts.forEach((p,i)=>{const d=kmBetween(cur,p);if(d<bd){bd=d;bi=i}});cur=pts.splice(bi,1)[0];out.push(cur)}return out}
/* 2-opt : inverse un tronçon tant que cela raccourcit le trajet ; premier point fixe, dernier aussi si retour au départ */
function trOpt(R,fixEnd){const n=R.length;if(n<4)return R;let imp=true,g=0;
  while(imp&&g++<300){imp=false;for(let i=1;i<n-1;i++)for(let k=i+1;k<n-(fixEnd?1:0);k++){const a=R[i-1],b=R[i],c=R[k],e=R[k+1];
    const bef=kmBetween(a,b)+(e?kmBetween(c,e):0),aft=kmBetween(a,c)+(e?kmBetween(b,e):0);if(aft+1e-9<bef){const seg=R.slice(i,k+1).reverse();R.splice(i,seg.length,...seg);imp=true}}}
  return R}
const trSet=()=>Object.assign({vit:30,dur:60,h:"09:00",ret:true},S.settings.trSet||{});
const TR_COEF=1.3;
const hm=m=>{m=Math.round(m);return pad(Math.floor(m/60)%24)+":"+pad(m%60)};
const hmin=s=>{const x=String(s||"").match(/^(\d{1,2}):(\d{2})/);return x?+x[1]*60+ +x[2]:null};
const fkm=v=>(Math.round(v*10)/10).toLocaleString("fr-FR")+" km";
const fdur=m=>{m=Math.round(m);return m>=60?Math.floor(m/60)+" h "+pad(m%60):m+" min"};

/* ---------- État de la page ---------- */
const TRK="pac-idf-tr";
const TR=(()=>{const d={mode:"jour",camp:"",dp:"",ancre:"",rayon:15,ty:"",max:8,lim:150};let o={};try{o=JSON.parse(localStorage.getItem(TRK)||"{}")}catch(e){}
  return Object.assign(d,o,{date:todayISO(),agDate:addD(todayISO(),1),lim:150})})();
const trSave=()=>{try{localStorage.setItem(TRK,JSON.stringify({mode:TR.mode,camp:TR.camp,dp:TR.dp,ancre:TR.ancre,rayon:TR.rayon,ty:TR.ty,max:TR.max}))}catch(e){}};
let TRSEL=new Set(),TRSIG=null,TRBUSY=null,TRHOURS=true;
const trDep=()=>{const d=S.settings.trDep;return d&&d.lat!=null?d:null};
/* Comptes proposés selon le mode ; pre : cochés d'office */
function trCands(){const dep=trDep();
  if(TR.mode==="jour"){const A=S.actions.filter(a=>a.type==="visite"&&a.date===TR.date&&a.statut!=="annule").sort(aSort),seen=new Set(),L=[];
    A.forEach(a=>{const k=kOf(a.compteId);if(k&&!seen.has(k.id)){seen.add(k.id);L.push({k,a})}});return {L,pre:L.map(x=>x.k.id)}}
  if(TR.mode==="camp"){const seen=new Set(),L=[];
    S.cibles.forEach(c=>{if(!isActive(c)||(TR.camp&&c.campagne!==TR.camp))return;const k=kOf(c.compteId);if(!k||seen.has(k.id))return;if(TR.dp&&(k.dept||c.dept)!==TR.dp)return;seen.add(k.id);L.push({k,c})});
    if(dep)L.forEach(x=>{x.d=geoOk(x.k)?kmBetween(dep,x.k.geo):null});
    L.sort((a,b)=>(a.d==null)-(b.d==null)||(a.d||0)-(b.d||0)||a.k.nom.localeCompare(b.k.nom,"fr"));return {L,pre:[],ref:!!dep}}
  const an=findCompte(TR.ancre);if(!an)return {L:[],pre:[],an:null};
  if(!geoOk(an))return {L:[{k:an,d:0,anchor:true}],pre:[an.id],an};
  const ty=TR.ty,L=S.comptes.filter(k=>k.id!==an.id&&geoOk(k)&&(ty===""||(ty==="prosp"?cibOf(k.id).some(isActive):k.type===ty))).map(k=>({k,d:kmBetween(an.geo,k.geo)})).filter(x=>x.d<=TR.rayon).sort((a,b)=>a.d-b.d);
  L.unshift({k:an,d:0,anchor:true});return {L,pre:[an.id],an,ref:true}}
const trSig=()=>JSON.stringify(TR.mode==="jour"?[TR.mode,TR.date]:TR.mode==="camp"?[TR.mode,TR.camp,TR.dp]:[TR.mode,TR.ancre]);
/* Tournée des comptes cochés et localisés */
function trRoute(C){const sel=C.L.filter(x=>TRSEL.has(x.k.id)),ok=sel.filter(x=>geoOk(x.k)),ko=sel.filter(x=>!geoOk(x.k));
  const st=trSet(),dep=trDep(),P=ok.map(x=>({lat:x.k.geo.lat,lon:x.k.geo.lon,x}));if(!P.length)return {ok,ko,R:[]};
  const timed=TR.mode==="jour"&&TRHOURS&&P.filter(p=>hmin(p.x.a.heure)!=null).length>=2;let R;
  if(timed){const T=P.filter(p=>hmin(p.x.a.heure)!=null).sort((a,b)=>hmin(a.x.a.heure)-hmin(b.x.a.heure)),U=P.filter(p=>hmin(p.x.a.heure)==null);
    R=(dep?[{lat:dep.lat,lon:dep.lon,dep:true}]:[]).concat(T,trNN(T[T.length-1],U));if(dep&&st.ret)R.push({lat:dep.lat,lon:dep.lon,dep:true,end:true})}
  else if(dep){R=[{lat:dep.lat,lon:dep.lon,dep:true}].concat(trNN(dep,P));if(st.ret)R.push({lat:dep.lat,lon:dep.lon,dep:true,end:true});trOpt(R,st.ret)}
  else{let best=null;P.forEach((p0,i)=>{const r=[p0].concat(trNN(p0,P.filter((_,j)=>j!==i)));const c=trLen(r);if(!best||c<best.c)best={r,c}});R=best.r;trOpt(R,false)}
  const vit=Math.max(5,+st.vit||30),rdvH=p=>!p.dep&&p.x.a?hmin(p.x.a.heure):null;let road=0,drive=0;
  R.forEach((p,i)=>{if(i){p.leg=kmBetween(R[i-1],p)*TR_COEF;p.mn=p.leg/vit*60}});
  /* RDV à heure fixe : départ calculé pour arriver à l'heure au premier RDV ; on attend l'heure d'un RDV si l'on est en avance */
  let t=hmin(st.h);if(t==null)t=540;const f=R.findIndex(p=>!p.dep);if(timed&&f>=0&&rdvH(R[f])!=null)t=rdvH(R[f])-(R[f].mn||0)-(f?5:0);
  R.forEach((p,i)=>{if(i){road+=p.leg;drive+=p.mn;t+=p.mn}const h=timed?rdvH(p):null;if(h!=null){p.late=t>h+5?Math.round(t-h):0;t=Math.max(t,h)}p.arr=t;if(!p.dep)t+=Math.max(0,+st.dur||0)});
  return {ok,ko,R,road,drive,end:t,timed,dep:!!dep,start:R[0].dep?R[0].arr:null}}

/* ---------- Affichage ---------- */
function trSvg(R){const W=640,H=280,pd=26;if(!R.length)return "";const lat0=R.reduce((s,p)=>s+p.lat,0)/R.length,cx=Math.cos(lat0*Math.PI/180);
  const X=R.map(p=>p.lon*cx),Y=R.map(p=>-p.lat),mnX=Math.min(...X),mxX=Math.max(...X),mnY=Math.min(...Y),mxY=Math.max(...Y),w=mxX-mnX,h=mxY-mnY;
  const s=w<1e-9&&h<1e-9?1:Math.min((W-2*pd)/Math.max(w,1e-9),(H-2*pd)/Math.max(h,1e-9)),ox=(W-w*s)/2,oy=(H-h*s)/2,px=i=>ox+(X[i]-mnX)*s,py=i=>oy+(Y[i]-mnY)*s;
  let g='<svg viewBox="0 0 '+W+' '+H+'" class="tr-svg" role="img" aria-label="Schéma de la tournée (positions relatives, sans fond de carte)"><polyline fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linejoin="round" stroke-dasharray="1 0" points="'+R.map((_,i)=>px(i).toFixed(1)+","+py(i).toFixed(1)).join(" ")+'"/>';
  let n=0;R.forEach((p,i)=>{if(p.dep){if(!p.end)g+='<rect x="'+(px(i)-9)+'" y="'+(py(i)-9)+'" width="18" height="18" rx="3" fill="var(--ink)"/><text x="'+px(i)+'" y="'+(py(i)+4)+'" text-anchor="middle" font-size="11" font-weight="700" fill="var(--parch)">D</text>';return}
    n++;g+='<circle cx="'+px(i)+'" cy="'+py(i)+'" r="10" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"><title>'+esc(n+". "+p.x.k.nom)+'</title></circle><text x="'+px(i)+'" y="'+(py(i)+4)+'" text-anchor="middle" font-size="11" font-weight="600" fill="var(--fg)">'+n+'</text>'});
  return g+'</svg>'}
function trMaps(R){const pts=R.map(p=>p.lat.toFixed(6)+","+p.lon.toFixed(6)),out=[];if(pts.length<2)return out;
  for(let i=0;i<pts.length-1;i+=10){const seg=pts.slice(i,i+11);out.push("https://www.google.com/maps/dir/?api=1&travelmode=driving&origin="+encodeURIComponent(seg[0])+"&destination="+encodeURIComponent(seg[seg.length-1])+(seg.length>2?"&waypoints="+encodeURIComponent(seg.slice(1,-1).join("|")):""))}
  return out}
const trAddr=k=>(k.geo&&k.geo.label)||[k.adresse,[k.cp,k.ville].filter(Boolean).join(" ")].filter(Boolean).join(", ");
function trText(res){const dt=TR.mode==="jour"?TR.date:TR.agDate;let n=0;
  return "Tournée du "+fdate(dt)+" · "+pl(res.ok.length,"visite")+" · ≈ "+fkm(res.road)+" · "+fdur(res.drive)+" de route\n"+res.R.map(p=>p.dep?(p.end?"Retour au départ":"Départ")+" · "+hm(p.arr)+(p.end?"":" · "+(S.settings.trDep.label||S.settings.trDep.txt||"")):(++n)+". "+p.x.k.nom+" · "+trAddr(p.x.k)+" · arrivée ≈ "+hm(p.arr)).join("\n")}
function renderTournees(){const el=$("#view-tournees");if(!el)return;
  const sig=trSig(),C=trCands();if(sig!==TRSIG){TRSIG=sig;TRSEL=new Set(C.pre)}
  const ids=new Set(C.L.map(x=>x.k.id));TRSEL.forEach(id=>{if(!ids.has(id))TRSEL.delete(id)});
  const st=trSet(),dep=S.settings.trDep||{},res=trRoute(C),todo=C.L.filter(x=>geoTodo(x.k)).map(x=>x.k);
  let h=pageH("Actions commerciales","Tournées de visites","Ordre de passage au plus court, distances et horaires estimés, itinéraire dans Google Maps · adresses localisées par la Géoplateforme de l'IGN","");
  /* Départ et réglages */
  h+='<div class="panel tr-set"><div class="ph"><h2>Départ et réglages</h2></div><div class="tr-row">'+
    '<div class="f tr-dep"><label class="lbl" for="trDep">Point de départ (et de retour)</label><div class="tr-inl"><input type="text" id="trDep" value="'+esc(dep.txt||"")+'" placeholder="Adresse de l\'agence ou du domicile"><button class="btn" type="button" data-act="trdep">Localiser</button></div>'+
     '<p class="hint">'+(dep.lat!=null?'<span class="ok-t">'+I_CHECK+esc(dep.label||"Localisé")+'</span>':dep.txt?'<span class="bad-t">Adresse introuvable : précisez-la</span>':'Sans départ, la tournée commence à la visite la plus excentrée.')+'</p></div>'+
    fld("trH","Départ à",st.h,"time")+fld("trDur","Durée d'une visite (min)",st.dur,"number",' min="0" step="5"')+fld("trVit","Vitesse moyenne (km/h)",st.vit,"number",' min="5" max="110" step="5"')+
    '<label class="toggle tr-ret"><input type="checkbox" id="trRet"'+(st.ret?' checked':'')+'> Retour au départ</label></div>'+
    '<p class="hint">Distances estimées : vol d\'oiseau × 1,3. Durées de route à la vitesse moyenne indiquée (30 km/h conviennent en petite couronne, 45 à 50 en grande couronne). Pour le trafic réel, ouvrez l\'itinéraire dans Google Maps.</p></div>';
  /* Composition */
  const camps=campList(),dps=DEPTS.filter(([c])=>S.cibles.some(x=>isActive(x)&&(x.dept||(kOf(x.compteId)||{}).dept)===c));
  h+='<div class="panel"><div class="ph"><h2>Visites</h2><div class="seg" role="group" aria-label="Composer la tournée">'+[["jour","RDV d'une journée"],["camp","Cibles d'une campagne"],["autour","Autour d'un compte"]].map(([k,l])=>'<button type="button" data-trmode="'+k+'" aria-pressed="'+(TR.mode===k)+'">'+l+'</button>').join("")+'</div></div><div class="tr-row">';
  if(TR.mode==="jour")h+=fld("trDate","Journée",TR.date,"date")+'<p class="hint tr-x">Les RDV / visites planifiés ce jour-là dans l\'agenda.'+(C.L.length?'':' Aucun pour l\'instant.')+'</p>';
  else if(TR.mode==="camp")h+='<div class="f"><label class="lbl" for="trCamp">Campagne</label><select id="trCamp"><option value="">Toutes les campagnes</option>'+camps.map(c=>'<option value="'+esc(c)+'"'+(c===TR.camp?' selected':'')+'>'+esc(campLbl(c))+'</option>').join("")+'</select></div>'+
    '<div class="f"><label class="lbl" for="trDp">Département</label><select id="trDp"><option value="">Tous</option>'+dps.map(([c,n])=>'<option value="'+c+'"'+(c===TR.dp?' selected':'')+'>'+esc(c+" · "+n)+'</option>').join("")+'</select></div>'+
    '<p class="hint tr-x">Cibles actives (ni gagnées, ni sans suite), '+(C.ref?'classées de la plus proche à la plus éloignée du départ.':'classées par nom : localisez le départ pour les classer par distance.')+'</p>';
  else h+='<div class="f"><label class="lbl" for="trAn">Compte</label><input type="text" id="trAn" list="kList" value="'+esc(TR.ancre)+'" placeholder="Un RDV déjà calé, par exemple" autocomplete="off">'+comptesDL()+'</div>'+
    '<div class="f"><label class="lbl" for="trRay">Rayon</label><select id="trRay">'+[5,10,15,20,30,50].map(r=>'<option value="'+r+'"'+(+TR.rayon===r?' selected':'')+'>'+r+' km</option>').join("")+'</select></div>'+
    '<div class="f"><label class="lbl" for="trTy">Comptes</label><select id="trTy">'+[["","Tous"],["prosp","En prospection"],["Prospect","Prospects"],["Client existant","Clients"],["Prescripteur","Prescripteurs"]].map(([v,l])=>'<option value="'+v+'"'+(TR.ty===v?' selected':'')+'>'+l+'</option>').join("")+'</select></div>'+
    '<p class="hint tr-x">'+(C.an?(geoOk(C.an)?'Comptes localisés à moins de '+TR.rayon+' km à vol d\'oiseau de '+esc(C.an.nom)+'.':'Ce compte n\'est pas encore localisé : localisez-le pour trouver ses voisins.'):'Choisissez un compte : les comptes voisins s\'affichent, du plus proche au plus éloigné.')+'</p>';
  h+='</div>';
  /* Barre d'outils de la liste */
  const nOther=TR.mode==="autour"?S.comptes.filter(geoTodo).length:0;
  h+='<div class="tr-bar">'+(TRBUSY?'<span class="tr-prog" id="trProg">Localisation… '+TRBUSY.done+' / '+TRBUSY.N+'</span><button class="btn ghost" type="button" data-act="trstop">Arrêter</button>':
     (todo.length?'<button class="btn" type="button" data-act="trgeo" title="Interroge la base adresse nationale (Géoplateforme de l\'IGN) : seuls l\'adresse, le code postal et la ville partent">Localiser '+pl(todo.length,"compte")+'</button>':'')+
     (nOther?'<button class="btn ghost" type="button" data-act="trgeoall" title="Pour trouver les voisins parmi tous vos comptes">Localiser tous les comptes ('+nOther+')</button>':''))+
    (TR.mode!=="jour"&&C.L.length?'<span class="tr-inl"><button class="btn ghost" type="button" data-act="trnear">Cocher les</button><input type="number" id="trMax" min="1" max="25" value="'+TR.max+'" aria-label="Nombre de comptes"><span class="sub">plus proches</span></span>':'')+
    (C.L.length?'<button class="btn ghost" type="button" data-act="trnone">Tout décocher</button>':'')+'<span class="grow"></span><span class="sub">'+pl(TRSEL.size,"compte coché","comptes cochés")+'</span></div>';
  if(C.L.length){const V=C.L.slice(0,TR.lim);
    h+='<div class="list-wrap" style="border:0"><table class="tbl tr-t"><thead><tr><th></th><th>Compte</th><th>Adresse</th><th>Localisation</th>'+(TR.mode==="jour"?'<th>RDV</th>':'<th class="r">Distance</th>')+'</tr></thead><tbody>'+
      V.map(x=>{const k=x.k;return '<tr'+(TRSEL.has(k.id)?' class="on"':'')+'><td class="pick"><label class="pickl"><input type="checkbox" data-trk="'+esc(k.id)+'"'+(TRSEL.has(k.id)?' checked':'')+' aria-label="Inclure '+esc(k.nom)+'"></label></td>'+
        '<td><button type="button" class="lk" data-kopen="'+esc(k.id)+'">'+esc(k.nom)+'</button>'+(x.anchor?' <span class="pill">point de départ de la recherche</span>':'')+'<div class="sub">'+tyTag(k.type)+(x.c?' '+esc(SL[x.c.etape]||""):"")+'</div></td>'+
        '<td class="sub">'+esc([k.adresse,[k.cp,k.ville].filter(Boolean).join(" ")].filter(Boolean).join(", ")||"—")+'</td><td>'+geoTag(k)+'</td>'+
        (TR.mode==="jour"?'<td class="num">'+esc(x.a.heure?x.a.heure.replace(":","h"):"sans heure")+'</td>':'<td class="r num">'+(x.d!=null?fkm(x.d):"—")+'</td>')+'</tr>'}).join("")+'</tbody></table></div>'+
      (C.L.length>V.length?'<button class="btn ghost" type="button" data-act="trmore">Afficher la suite ('+(C.L.length-V.length)+')</button>':'');}
  h+='</div>';
  /* Résultat */
  if(res.R.length){let n=0;const links=trMaps(res.R),hasH=TR.mode==="jour"&&res.ok.some(x=>!x.a.heure);
    h+='<div class="panel tr-res"><div class="ph"><h2>Tournée</h2><span class="sub">'+(res.timed?'dans l\'ordre des heures de RDV':'ordre optimisé')+'</span>'+
      (TR.mode==="jour"&&res.ok.filter(x=>x.a.heure).length>=2?'<label class="toggle" style="margin-left:auto"><input type="checkbox" id="trHours"'+(TRHOURS?' checked':'')+'> Respecter les heures de RDV</label>':'')+'</div>'+
      '<div class="pr-k tr-k"><div><span class="lbl">Visites</span><b class="num">'+res.ok.length+'</b><span class="sub">'+(res.ko.length?res.ko.length+' non localisée'+(res.ko.length>1?'s':'')+', hors tournée':'toutes localisées')+'</span></div>'+
       '<div><span class="lbl">Route estimée</span><b class="num">'+fkm(res.road)+'</b><span class="sub">'+fdur(res.drive)+' de conduite</span></div>'+
       '<div><span class="lbl">Fin estimée</span><b class="num">'+hm(res.end)+'</b><span class="sub">'+(res.timed&&res.start!=null?'départ conseillé '+hm(res.start):'départ '+esc(st.h))+' · '+st.dur+' min par visite</span></div></div>'+
      trSvg(res.R)+
      '<ol class="tr-ol">'+res.R.map(p=>{if(p.dep)return '<li class="dep"><b>'+(p.end?'Retour':'Départ')+'</b> · <span class="num">'+hm(p.arr)+'</span>'+(p.leg?' · <span class="sub">'+fkm(p.leg)+'</span>':'')+'<div class="sub">'+esc(dep.label||dep.txt||"")+'</div></li>';
        n++;const k=p.x.k,a=p.x.a;return '<li><span class="tr-n num">'+n+'</span><div class="grow"><button type="button" class="lk" data-kopen="'+esc(k.id)+'"><b>'+esc(k.nom)+'</b></button><div class="sub">'+esc(trAddr(k))+'</div></div>'+
          '<div class="tr-tm"><span class="num">≈ '+hm(p.arr)+'</span>'+(a&&a.heure?'<span class="sub'+(p.late?' late':'')+'">RDV '+esc(a.heure.replace(":","h"))+(p.late?' · retard ≈ '+p.late+' min':'')+'</span>':'')+(p.leg!=null?'<span class="sub">'+fkm(p.leg)+'</span>':'')+'</div></li>'}).join("")+'</ol>'+
      '<div class="tr-act">'+links.map((u,i)=>'<a class="btn primary" href="'+esc(u)+'" target="_blank" rel="noopener">Ouvrir dans Google Maps'+(links.length>1?' · '+(i+1)+'/'+links.length:'')+'</a>').join("")+'<button class="btn" type="button" data-act="trcopy">Copier l\'itinéraire</button>'+
       (TR.mode==="jour"?(hasH?'<button class="btn" type="button" data-act="trhours" title="Les heures estimées sont notées sur les RDV de ce jour qui n\'en ont pas">Noter les heures sur les RDV sans heure</button>':''):
        '<span class="tr-inl"><button class="btn" type="button" data-act="tragenda">Ajouter les visites à l\'agenda le</button><input type="date" id="trAg" value="'+esc(TR.agDate)+'"></span>')+'</div>'+
      (links.length>1?'<p class="hint">Google Maps accepte une dizaine d\'étapes par itinéraire : la tournée est découpée en '+links.length+' parties.</p>':'')+'</div>';}
  else if(TRSEL.size)h+='<div class="notice">Les comptes cochés ne sont pas encore localisés : cliquez sur « Localiser ».</div>';
  el.innerHTML=h}

/* ---------- Actions ---------- */
async function trGeo(L){if(TRBUSY||!L.length)return;const ctl={done:0,N:L.length,stop:false,prog:()=>{const p=$("#trProg");if(p)p.textContent="Localisation… "+ctl.done+" / "+ctl.N}};TRBUSY=ctl;render();
  const r=await geoMany(L,ctl);TRBUSY=null;render();
  if(r.fail)toast("Localisation interrompue : la base adresse nationale ne répond pas (connexion ?). "+pl(r.found,"compte localisé","comptes localisés")+".");
  else toast(pl(r.found,"compte localisé","comptes localisés")+(r.none?" · "+r.none+" adresse"+(r.none>1?"s":"")+" introuvable"+(r.none>1?"s":"")+" : corrigez la fiche":"")+(ctl.stop?" · arrêté":""))}
async function trDepGeo(){const v=vOf("trDep");if(!v){S.settings.trDep=null;lsSave();render();return}
  try{const r=await geoFetch(v);S.settings.trDep=r?{txt:v,lat:r.lat,lon:r.lon,label:r.label}:{txt:v};lsSave();render();toast(r?"Départ localisé : "+r.label:"Adresse de départ introuvable : précisez-la")}
  catch(e){toast("La base adresse nationale ne répond pas : vérifiez la connexion.")}}
function trNear(){const C=trCands(),n=Math.max(1,Math.min(25,parseInt(vOf("trMax"),10)||TR.max));TR.max=n;trSave();
  const L=C.L.filter(x=>geoOk(x.k)&&x.d!=null);if(!L.length){toast(TR.mode==="camp"?"Localisez d'abord le départ et les comptes.":"Localisez d'abord les comptes.");return}
  TRSEL=new Set(C.L.filter(x=>x.anchor).map(x=>x.k.id));L.filter(x=>!x.anchor).slice(0,n).forEach(x=>TRSEL.add(x.k.id));render()}
function trAgenda(){const C=trCands(),res=trRoute(C),d=vOf("trAg")||TR.agDate;if(!res.R.length)return;TR.agDate=d;let n=0,skip=0;
  res.R.forEach(p=>{if(p.dep)return;const k=p.x.k;if(actOf(k.id).some(a=>a.type==="visite"&&a.date===d&&a.statut!=="annule")){skip++;return}
    const cs=cibOf(k.id).filter(isActive),hh=hm(Math.round(p.arr/5)*5);
    put("actions",anorm({id:uid(),creeLe:now(),compteId:k.id,cibleId:cs.length===1?cs[0].id:"",contactId:(principal(k.id)||{}).id||"",type:"visite",date:d,heure:hh,statut:"afaire",objet:"Visite de prospection (tournée)",lieu:trAddr(k),origine:"tournée"}));restage(k.id);n++});
  commit();toast(n?pl(n,"visite ajoutée","visites ajoutées")+" à l'agenda le "+fdate(d)+(skip?" · "+skip+" déjà planifiée"+(skip>1?"s":"")+" ce jour-là":""):"Ces comptes ont déjà une visite planifiée ce jour-là.")}
function trHoursSet(){const C=trCands(),res=trRoute(C);let n=0;res.R.forEach(p=>{if(p.dep||!p.x.a||p.x.a.heure)return;const a=S.actions.find(x=>x.id===p.x.a.id);if(a){a.heure=hm(Math.round(p.arr/5)*5);a.majLe=now();n++}});
  bump();commit();toast(n?pl(n,"heure notée","heures notées")+" sur les RDV du "+fdate(TR.date):"Tous les RDV ont déjà une heure.")}
document.addEventListener("click",async e=>{if(S.tab!=="tournees"||!e.target.closest)return;const t=e.target.closest("button");if(!t)return;const d=t.dataset;
  if(d.trmode){TR.mode=d.trmode;TR.lim=150;trSave();render();return}
  if(d.act==="trdep"){await trDepGeo();return}
  if(d.act==="trgeo"){trGeo(trCands().L.filter(x=>geoTodo(x.k)).map(x=>x.k));return}
  if(d.act==="trgeoall"){trGeo(S.comptes.filter(geoTodo));return}
  if(d.act==="trstop"){if(TRBUSY)TRBUSY.stop=true;return}
  if(d.act==="trnear"){trNear();return}
  if(d.act==="trnone"){TRSEL=new Set();render();return}
  if(d.act==="trmore"){TR.lim+=150;render();return}
  if(d.act==="tragenda"){trAgenda();return}
  if(d.act==="trhours"){trHoursSet();return}
  if(d.act==="trcopy"){const res=trRoute(trCands());if(!res.R.length)return;try{await navigator.clipboard.writeText(trText(res));toast("Itinéraire copié")}catch(_){toast("Copie bloquée ici : ouvrez Registre dans un onglet.")}return}});
document.addEventListener("change",e=>{if(S.tab!=="tournees")return;const t=e.target;if(!t)return;
  if(t.dataset&&t.dataset.trk){t.checked?TRSEL.add(t.dataset.trk):TRSEL.delete(t.dataset.trk);render();return}
  const set=(k,v)=>{S.settings.trSet=Object.assign(trSet(),{[k]:v});lsSave();render()};
  if(t.id==="trH"){set("h",t.value||"09:00");return}
  if(t.id==="trDur"){set("dur",Math.max(0,parseInt(t.value,10)||0));return}
  if(t.id==="trVit"){set("vit",Math.min(110,Math.max(5,parseInt(t.value,10)||30)));return}
  if(t.id==="trRet"){set("ret",t.checked);return}
  if(t.id==="trHours"){TRHOURS=t.checked;render();return}
  if(t.id==="trDate"){TR.date=t.value||todayISO();render();return}
  if(t.id==="trCamp"){TR.camp=t.value;trSave();render();return}
  if(t.id==="trDp"){TR.dp=t.value;trSave();render();return}
  if(t.id==="trAn"){TR.ancre=t.value.trim();trSave();render();return}
  if(t.id==="trRay"){TR.rayon=+t.value||15;trSave();render();return}
  if(t.id==="trTy"){TR.ty=t.value;trSave();render();return}
  if(t.id==="trAg"){TR.agDate=t.value;return}
  if(t.id==="trMax"){TR.max=Math.max(1,Math.min(25,parseInt(t.value,10)||8));trSave();return}});
document.addEventListener("keydown",e=>{if(S.tab==="tournees"&&e.key==="Enter"&&e.target&&e.target.id==="trDep"){e.preventDefault();trDepGeo()}});
/* Fiche compte : un raccourci vers les voisins du compte */
function trNearBtn(k){return '<button class="btn" type="button" data-trnear="'+esc(k.id)+'" title="Comptes à proximité, pour compléter une tournée autour de ce compte">'+I_TR+'Autour</button>'}
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("button[data-trnear]");if(!t)return;const k=kOf(t.dataset.trnear);if(!k)return;
  TR.mode="autour";TR.ancre=k.nom;trSave();showTab("tournees");if(geoTodo(k))trGeo([k])});
