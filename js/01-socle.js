/* Registre · CSC — Socle : référentiels, utilitaires, modèle de données (comptes, contacts, actions, cibles), migration, enregistrement
   Fichier 1/18 : les fichiers se chargent dans l'ordre et partagent leurs déclarations. */
"use strict";

/* ---------- Référentiels ---------- */
const STAGES=[
  {k:"a_qualifier",l:"À qualifier"},{k:"cible",l:"Ciblé"},{k:"rdv",l:"RDV pris"},
  {k:"visite",l:"Visité"},{k:"opportunite",l:"Opportunité créée"},{k:"gagne",l:"Gagné"},{k:"sans_suite",l:"Sans suite"}];
const SL=Object.fromEntries(STAGES.map(s=>[s.k,s.l]));
const SIDX=Object.fromEntries(STAGES.map((s,i)=>[s.k,i]));
const BUS=["Construction","Équipements","Environnement","Infrastructures","Autre BU"];
const SEGMENTS=["Industriel","Logistique / entrepôts","Tertiaire / bureaux","Bailleur social","Foncière / investisseur","Promoteur","Syndic / administrateur de biens","Property / facility management","Collectivité / établissement public","Maîtrise d'œuvre / architecte / BET","Entreprise de travaux (prescripteur)","Expert d'assurance / après sinistre","Autre"];
const PRESTA=[["AMI","Amiante"],["CREP","Plomb"],["DPE","DPE / audit énergétique"],["GAZ","Gaz"],["ÉLEC","Électricité"],["TERM","Termites"],["PEMD","PEMD (avant démolition)"],["VENTE","Avant vente / relocation"],["AUTRE","Autre"]];
const PLABEL=Object.fromEntries(PRESTA);
const SOURCES=["Autre BU","Café Commerce","Réunion inter-BU","Événement client","Prospection directe","Lead Athena"];
const MOTIFS=["Accord-cadre concurrent","Pas de besoin","Prix","Pas de réponse","Autre"];
const VSTAT=["Planifiée","Réalisée","Annulée"];
const OSTAT=["Ouvert","Conclue","Perdu"];
const TYPES=["Client existant","Prospect","Prescripteur"];
/* Tous les départements français (métropole, Corse, outre-mer) */
const DEPTS=[["01","Ain"],["02","Aisne"],["03","Allier"],["04","Alpes-de-Haute-Provence"],["05","Hautes-Alpes"],["06","Alpes-Maritimes"],["07","Ardèche"],["08","Ardennes"],["09","Ariège"],["10","Aube"],["11","Aude"],["12","Aveyron"],["13","Bouches-du-Rhône"],["14","Calvados"],["15","Cantal"],["16","Charente"],["17","Charente-Maritime"],["18","Cher"],["19","Corrèze"],["2A","Corse-du-Sud"],["2B","Haute-Corse"],["21","Côte-d'Or"],["22","Côtes-d'Armor"],["23","Creuse"],["24","Dordogne"],["25","Doubs"],["26","Drôme"],["27","Eure"],["28","Eure-et-Loir"],["29","Finistère"],["30","Gard"],["31","Haute-Garonne"],["32","Gers"],["33","Gironde"],["34","Hérault"],["35","Ille-et-Vilaine"],["36","Indre"],["37","Indre-et-Loire"],["38","Isère"],["39","Jura"],["40","Landes"],["41","Loir-et-Cher"],["42","Loire"],["43","Haute-Loire"],["44","Loire-Atlantique"],["45","Loiret"],["46","Lot"],["47","Lot-et-Garonne"],["48","Lozère"],["49","Maine-et-Loire"],["50","Manche"],["51","Marne"],["52","Haute-Marne"],["53","Mayenne"],["54","Meurthe-et-Moselle"],["55","Meuse"],["56","Morbihan"],["57","Moselle"],["58","Nièvre"],["59","Nord"],["60","Oise"],["61","Orne"],["62","Pas-de-Calais"],["63","Puy-de-Dôme"],["64","Pyrénées-Atlantiques"],["65","Hautes-Pyrénées"],["66","Pyrénées-Orientales"],["67","Bas-Rhin"],["68","Haut-Rhin"],["69","Rhône"],["70","Haute-Saône"],["71","Saône-et-Loire"],["72","Sarthe"],["73","Savoie"],["74","Haute-Savoie"],["75","Paris"],["76","Seine-Maritime"],["77","Seine-et-Marne"],["78","Yvelines"],["79","Deux-Sèvres"],["80","Somme"],["81","Tarn"],["82","Tarn-et-Garonne"],["83","Var"],["84","Vaucluse"],["85","Vendée"],["86","Vienne"],["87","Haute-Vienne"],["88","Vosges"],["89","Yonne"],["90","Territoire de Belfort"],["91","Essonne"],["92","Hauts-de-Seine"],["93","Seine-Saint-Denis"],["94","Val-de-Marne"],["95","Val-d'Oise"],["971","Guadeloupe"],["972","Martinique"],["973","Guyane"],["974","La Réunion"],["976","Mayotte"]];
/* Pour retrouver un département dans un texte : les noms longs d'abord (« Seine-et-Marne » avant « Marne », « Haute-Loire » avant « Loire ») */
const DEPTS_LONG=DEPTS.slice().sort((a,b)=>b[1].length-a[1].length);
/* Code postal → département (Corse 2A/2B, outre-mer sur 3 chiffres) */
function cpDept(cp){cp=String(cp||"").replace(/\s/g,"");if(!/^\d{5}$/.test(cp))return "";if(cp.startsWith("97"))return DNAME[cp.slice(0,3)]?cp.slice(0,3):"";if(cp.startsWith("20"))return Number(cp)<20200?"2A":"2B";return DNAME[cp.slice(0,2)]?cp.slice(0,2):""}
const DNAME=Object.fromEntries(DEPTS);const dLabel=d=>d?(DNAME[d]?d+" · "+DNAME[d]:d):"";
const CAMPAGNE_DEF="Clients autres BU – T4 2026";

/* ---------- Utilitaires ---------- */
const $=s=>document.querySelector(s);
const esc=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>String(n).padStart(2,"0");
const todayISO=()=>{const d=new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
const addDaysISO=(n)=>{const d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
const fdate=iso=>{if(!iso)return "";const [y,m,d]=iso.split("-");return d+"/"+m+"/"+y};
const eur=n=>(Number(n)||0).toLocaleString("fr-FR",{maximumFractionDigits:0})+" €";
const uid=()=>"c"+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const clone=o=>JSON.parse(JSON.stringify(o));
const isActive=c=>c.etape!=="gagne"&&c.etape!=="sans_suite";
let toastT;
function toast(msg){const t=$("#toast");t.textContent=msg;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,2800)}


/* ================= V3 · État, modèle Comptes / Contacts / Actions, migration ================= */
const nh=x=>String(x==null?"":x).normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const now=()=>new Date().toISOString();
const S={open:new Set(),mode:"wait",cibles:[],comptes:[],contacts:[],actions:[],plans:[],pac:[],mailing:[],devis:[],reunions:[],liens:[],swot:[],settings:{objectif:8},writable:true,view:"actives",tab:"tdb",kid:"",db:null,downloads:null,ver:0};
const LS_KEY="pac-idf-v1",BK_KEY="pac-idf-copie-v2",SCHEMA=3,VERSION="V4.2.1";
let STORE="ls"; /* "idb" dès que les données sont dans la base du navigateur */
const IN_FRAME=(()=>{try{return window.self!==window.top}catch(e){return true}})();
const TYPE_RANK={"Client existant":3,"Prescripteur":2,"Prospect":1};

/* Cible = un compte suivi dans une campagne de prospection (étape, priorité, potentiel, opportunité) */
function blank(){
  return {compteId:"",compte:"",dept:"",campagne:CAMPAGNE_DEF,source:"Autre BU",bu:[],apporteur:"",prestations:[],potentiel:"",priorite:"B",etape:"a_qualifier",agence:"",accompagnant:"",
    motif:"",notes:"",leadIds:[],opp:{creee:false,montant:"",statut:"Ouvert",devis:"",date:""}};
}
function guessDept(c){
  const nx=x=>String(x||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();
  const camp=nx(c.campagne);for(const [code,name] of DEPTS_LONG){if(camp.includes(nx(name)))return code}
  const m=String(c.notes||"").match(/(?:Site|Siège)\s*:[^·]*?\b(7[5789]|9[1-5])\d{3}\b/);if(m)return m[1];
  const m2=String(c.notes||"").match(/\b(7[5789]|9[1-5])\d{3}\b/);if(m2)return m2[1];
  return ""}
function norm(c){const b=blank();const o=Object.assign(b,c||{});o.opp=Object.assign(blank().opp,(c&&c.opp)||{});
  o.bu=Array.isArray(o.bu)?o.bu:[];o.prestations=Array.isArray(o.prestations)?o.prestations:[];o.leadIds=Array.isArray(o.leadIds)?o.leadIds:[];
  if(!SIDX.hasOwnProperty(o.etape))o.etape="a_qualifier";if(!o.dept)o.dept=guessDept(o);return o}
/* Compte, contact, action */
function kblank(){return {nom:"",type:"Prospect",segment:"",typologie:"",famille:"",siret:"",cp:"",dept:"",adresse:"",ville:"",web:"",tel:"",agence:"",apporteur:"",notes:"",origine:"",contrat:false,sousTypo:"",fiab:"",histo:null,groupeId:"",prescId:"",geo:null}}
const knorm=x=>Object.assign(kblank(),x||{});
function ctblank(){return {compteId:"",nom:"",fonction:"",tel:"",mail:"",notes:"",principal:false}}
const ctnorm=x=>{const o=Object.assign(ctblank(),x||{});o.principal=!!o.principal;return o};
function ablank(){return {compteId:"",cibleId:"",contactId:"",type:"appel",date:"",heure:"",statut:"afaire",objet:"",details:"",resultat:"",accompagnant:"",interlocuteur:"",lieu:"",suite:"",faitLe:""}}
const anorm=x=>{const o=Object.assign(ablank(),x||{});if(!["afaire","fait","annule"].includes(o.statut))o.statut="afaire";return o};
/* Réunions (synergie, équipe, direction, formation…) : comptes rendus sans compte obligatoire ; les affaires évoquées peuvent citer un compte */
const RTYPES=[["cafe","Café Commerce"],["interbu","Réunion inter-BU"],["equipe","Réunion d'équipe"],["direction","Réunion de direction"],["formation","Formation / atelier"],["interne","Autre réunion"]];
const rsAff=x=>Object.assign({compte:"",compteId:"",apporteur:"",besoin:"",suite:""},x||{});
/* statut : afaire = planifiée (dans l'agenda), fait = tenue (compte rendu), annule ; actionId : point d'agenda relié (action) */
const rsblank=()=>({id:"",creeLe:"",majLe:"",type:"cafe",statut:"fait",date:"",heure:"",titre:"",agence:"",participants:"",points:"",affaires:[],decisions:"",actionId:""});
/* Fichiers reliés : un lien vers un fichier du PC (rien n'est copié). L'accès au fichier reste dans ce navigateur (09 · base « app ») */
const lnorm=x=>Object.assign({id:"",owner:"",ownerId:"",nom:"",type:"",taille:0,modifLe:"",ajouteLe:""},x||{});
const isRs=x=>!!x&&Array.isArray(x.affaires)&&RTYPES.some(t=>t[0]===x.type);
const rsnorm=x=>{const o=Object.assign(rsblank(),x||{});if(!RTYPES.some(t=>t[0]===o.type))o.type="interne";if(!["afaire","fait","annule"].includes(o.statut))o.statut="fait";o.affaires=(Array.isArray(o.affaires)?o.affaires:[]).map(rsAff);return o};
/* Analyses SWOT (24) : forces et faiblesses (interne), opportunités et menaces (externe), sur l'entreprise (entite : son nom, saisi), un compte, un secteur ou une campagne ;
   axes stratégiques croisés (S×O, W×O, S×T, W×T), chacun pouvant devenir une ligne du PAC (pacId). src : repère chiffré d'origine */
const SWQ=[["s","Forces"],["w","Faiblesses"],["o","Opportunités"],["t","Menaces"]];
const SWX=[["so","Offensive"],["wo","Réorientation"],["st","Défensive"],["wt","Repli"]];
const SWPORT=[["activite","L'entreprise"],["compte","Un compte"],["secteur","Un secteur"],["campagne","Une campagne"],["libre","Autre sujet"]];
const swItem=x=>{const o=Object.assign({id:"",q:"s",txt:"",imp:2,src:""},x||{});if(!SWQ.some(q=>q[0]===o.q))o.q="s";o.imp=[1,2,3].includes(+o.imp)?+o.imp:2;o.txt=String(o.txt||"");if(!o.id)o.id=uid();return o};
const swAxe=x=>{const o=Object.assign({id:"",st:"so",txt:"",pacId:""},x||{});if(!SWX.some(s=>s[0]===o.st))o.st="so";o.txt=String(o.txt||"");if(!o.id)o.id=uid();return o};
const swnorm=x=>{const o=Object.assign({id:"",titre:"",portee:"activite",entite:"",compteId:"",secteur:"",campagne:"",periode:"",notes:"",items:[],axes:[],creeLe:"",majLe:""},x||{});
  if(!SWPORT.some(p=>p[0]===o.portee))o.portee="activite";o.items=(Array.isArray(o.items)?o.items:[]).map(swItem);o.axes=(Array.isArray(o.axes)?o.axes:[]).map(swAxe);return o};

/* Index recalculés à chaque modification */
let IXC=null,IXV=-1;
const bump=()=>{S.ver++};
function IX(){if(IXC&&IXV===S.ver)return IXC;
  const g=(arr,k)=>{const m=new Map();for(const x of arr){const v=x[k];if(!v)continue;let l=m.get(v);if(!l)m.set(v,l=[]);l.push(x)}return m};
  const byName=new Map();S.comptes.forEach(k=>{const n=nh(k.nom);if(n&&!byName.has(n))byName.set(n,k)});
  IXC={compte:new Map(S.comptes.map(k=>[k.id,k])),byName,cib:g(S.cibles,"compteId"),ct:g(S.contacts,"compteId"),act:g(S.actions,"compteId"),grp:g(S.comptes,"groupeId"),
    contact:new Map(S.contacts.map(c=>[c.id,c])),cible:new Map(S.cibles.map(c=>[c.id,c]))};
  IXV=S.ver;return IXC}
const kOf=id=>id?IX().compte.get(id)||null:null;
const cibOf=kid=>IX().cib.get(kid)||[];
const ctOf=kid=>IX().ct.get(kid)||[];
const actOf=kid=>IX().act.get(kid)||[];
const ctById=id=>id?IX().contact.get(id)||null:null;
const cibById=id=>id?IX().cible.get(id)||null:null;
const findCompte=name=>{const n=nh(name);return n?IX().byName.get(n)||null:null};
const secteurOf=k=>k?(k.segment||k.typologie||""):"";
const typeOf=c=>{const k=kOf(c.compteId);return k?k.type:""};
const principal=kid=>{const L=ctOf(kid);return L.find(x=>x.principal)||L[0]||null};
/* V3.65 · Créneaux repris de l'agenda Outlook (src « outlook ») : visibles dans l'agenda, mais ni comptes rendus ni retards */
const isOl=a=>!!a&&a.src==="outlook";
const isOpen=a=>a.statut==="afaire"&&!(isOl(a)&&a.date&&a.date<todayISO());
const rsIsCR=r=>r.statut==="fait"&&!isOl(r);
const isRdv=t=>t==="visite"||t==="visio";
const aSort=(a,b)=>(a.date||"9999").localeCompare(b.date||"9999")||(a.heure||"99").localeCompare(b.heure||"99");
const aSortDesc=(a,b)=>(b.date||"").localeCompare(a.date||"")||(b.heure||"").localeCompare(a.heure||"")||String(b.majLe||"").localeCompare(String(a.majLe||""));
function nextOf(kid){let best=null;for(const a of actOf(kid)){if(!isOpen(a))continue;if(!best||aSort(a,best)<0)best=a}return best}
const nextFor=c=>nextOf(c.compteId);
/* Dernier contact réel : action faite (hors notes) */
function lastOf(kid){let d="",lab="";const t=todayISO();
  actOf(kid).forEach(a=>{if(a.statut==="fait"&&a.type!=="note"&&a.date&&a.date<=t&&a.date>d){d=a.date;lab=ALBL[a.type]||a.type}});
  return d?{date:d,label:lab}:null}
const visitsOf=c=>actOf(c.compteId).filter(a=>a.type==="visite"&&(!a.cibleId||a.cibleId===c.id));
const visitsDone=c=>visitsOf(c).filter(a=>a.statut==="fait").length;
const lastDone=c=>{const d=visitsOf(c).filter(a=>a.statut==="fait"&&a.date).map(a=>a.date).sort();return d.length?d[d.length-1]:""};
const lastContact=c=>{const l=lastOf(c.compteId);return l?l.date:""};
/* CA connu par les anciennes listes clients (repris du mailing en V3.65) */
const caOf=kid=>{const k=kOf(kid);return k&&k.antListe?Number(k.antListe.ca)||0:0};
function autoStage(c){
  if(c.etape==="sans_suite"||c.etape==="gagne")return;
  let t=SIDX[c.etape];const V=visitsOf(c);
  if(V.some(a=>a.statut==="afaire"))t=Math.max(t,SIDX.rdv);
  if(V.some(a=>a.statut==="fait"))t=Math.max(t,SIDX.visite);
  if(c.opp.creee)t=Math.max(t,SIDX.opportunite);
  if(c.opp.creee&&c.opp.statut==="Conclue")t=SIDX.gagne;
  c.etape=STAGES[t].k;
}
/* Recalcule l'étape des cibles d'un compte après une action (RDV planifié, visite réalisée) */
function restage(kid){cibOf(kid).forEach(c=>{const b=c.etape;autoStage(c);if(c.etape!==b){c.majLe=now()}});bump()}

/* ---------- Création / rapprochement ---------- */
function ensureCompte(name,init){const n=String(name||"").trim()||"Sans nom";let k=findCompte(n);if(k)return k;
  k=Object.assign(kblank(),init||{},{id:uid(),nom:n,creeLe:now(),majLe:now()});S.comptes.push(k);
  if(IXC&&IXV===S.ver){IXC.compte.set(k.id,k);const m=nh(k.nom);if(m&&!IXC.byName.has(m))IXC.byName.set(m,k)}else bump();return k}
function findContact(kid,d){const L=ctOf(kid),mail=String(d.mail||"").trim().toLowerCase(),n=nh(d.nom);
  return (mail&&L.find(x=>String(x.mail||"").toLowerCase()===mail))||(n&&L.find(x=>nh(x.nom)===n))||null}
function ensureContact(kid,d){let ct=findContact(kid,d);
  if(ct){["nom","fonction","tel","mail"].forEach(f=>{if(!ct[f]&&d[f])ct[f]=String(d[f]).trim()});return ct}
  ct=Object.assign(ctblank(),{id:uid(),compteId:kid,nom:String(d.nom||"").trim(),fonction:String(d.fonction||"").trim(),tel:String(d.tel||"").trim(),mail:String(d.mail||"").trim(),principal:!ctOf(kid).length,creeLe:now(),majLe:now()});
  S.contacts.push(ct);
  if(IXC&&IXV===S.ver){IXC.contact.set(ct.id,ct);let l=IXC.ct.get(kid);if(!l)IXC.ct.set(kid,l=[]);l.push(ct)}else bump();return ct}
/* Statut d'un ancien échange ou d'une ancienne visite */
const legStat=r=>/^(Planifi|À faire|A faire)/i.test(r||"")?"afaire":/^Annul/i.test(r||"")?"annule":"fait";
function addLegacyAction(x,k,c,ctId){
  const id=String(x.id||uid());if(S.actions.some(a=>a.id===id))return;
  const ty=x.k==="v"?"visite":(["visite","visio","appel","mail","evenement","autre"].includes(x.type)?x.type:"autre");
  const res=x.k==="v"?(x.statut||""):(x.resultat||"");
  let ct=ctId;if(x.interlocuteur){const f=findContact(k.id,{nom:x.interlocuteur});if(f)ct=f.id}
  S.actions.push(anorm({id,compteId:k.id,cibleId:c.id,contactId:ct,type:ty,date:x.date||"",statut:legStat(res),
    resultat:/^(Planifi|Réalis|Annul|Rencontr|Fait|À faire)/i.test(res)?"":res,objet:x.objet||"",details:x.cr||x.details||"",accompagnant:x.accompagnant||"",
    interlocuteur:x.interlocuteur||"",suite:[x.suite,x.relance?"le "+fdate(x.relance):""].filter(Boolean).join(" "),faitLe:legStat(res)==="fait"?(x.date||""):"",creeLe:c.creeLe||now(),majLe:c.majLe||now(),origine:"V2"}));bump()}
/* Une fiche « cible » de la V2 (ou d'un import Excel) : le compte, le contact, les visites, les échanges et la prochaine action
   partent dans le compte ; la cible garde le suivi de prospection */
const LEGACY=["contact","fonction","tel","mail","visites","echanges","prochaineAction","prochaineLibelle","type","segment","copieDe"];
function absorbCible(raw){
  const L={};const src=Object.assign({},raw||{});LEGACY.forEach(f=>{if(f in src){L[f]=src[f];delete src[f]}});
  const c=norm(src);if(!c.id)c.id=uid();
  let k=kOf(c.compteId);
  if(!k)k=ensureCompte(c.compte||"Sans nom",{type:L.type||"Prospect",segment:L.segment||"",dept:c.dept||"",origine:"cible"});
  if(L.type&&(TYPE_RANK[L.type]||0)>(TYPE_RANK[k.type]||0))k.type=L.type;
  if(L.segment&&!k.segment)k.segment=L.segment;
  if(!k.dept&&c.dept)k.dept=c.dept;
  c.compteId=k.id;c.compte=k.nom;
  let ctId="";
  if(L.contact||L.tel||L.mail){const ct=ensureContact(k.id,{nom:L.contact||"",fonction:L.fonction||"",tel:L.tel||"",mail:L.mail||""});ctId=ct.id}
  (Array.isArray(L.visites)?L.visites:[]).forEach(v=>addLegacyAction(Object.assign({},v,{k:"v"}),k,c,ctId));
  (Array.isArray(L.echanges)?L.echanges:[]).forEach(e=>addLegacyAction(Object.assign({},e,{k:"e"}),k,c,ctId));
  if(L.prochaineAction||L.prochaineLibelle){const ob=String(L.prochaineLibelle||"Relancer").trim(),d=L.prochaineAction||"";
    if(!actOf(k.id).some(a=>isOpen(a)&&nh(a.objet)===nh(ob)&&(a.date||"")===d)){
      S.actions.push(anorm({id:uid(),compteId:k.id,cibleId:"",contactId:ctId,type:"tache",date:d,objet:ob,statut:"afaire",creeLe:c.majLe||c.creeLe||now(),majLe:now(),origine:"prochaine action"}));bump()}}
  return c}
/* V3.65 · Mailing retiré. Avant d'effacer les listes, chaque compte garde ce qu'elles lui apportaient
   (CA connu, nombre de factures, dernière mission, famille) dans k.antListe. Les mails envoyés restent dans l'historique (actions). */
let ML_DROP=0;
function mlRetire(raw){raw=Array.isArray(raw)?raw:[];S.mailing=[];if(!raw.length)return 0;
  const K=new Map(S.comptes.map(k=>[k.id,k])),acc=new Map(),num=v=>Number(String(v==null?"":v).replace(/[^\d,.\-]/g,"").replace(",","."))||0;
  raw.forEach(m=>{const k=m&&K.get(m.compteId);if(!k)return;let a=acc.get(k.id);if(!a){a={src:[],ca:0,nbFact:0,mission:"",famille:""};acc.set(k.id,a)}
    a.ca+=num(m.ca);a.nbFact+=num(m.nbFact);if(m.liste&&!a.src.includes(m.liste))a.src.push(String(m.liste));
    if(!a.mission&&m.mission)a.mission=String(m.mission);if(!a.famille&&m.famille)a.famille=String(m.famille)});
  acc.forEach((a,id)=>{if(a.ca||a.nbFact||a.mission||a.famille)K.get(id).antListe={src:a.src.join(", "),ca:a.ca,nbFact:a.nbFact,mission:a.mission,famille:a.famille}});
  ML_DROP+=raw.length;bump();return raw.length}
function upgrade365(){if(!ML_DROP)return false;const n=ML_DROP;ML_DROP=0;S.settings.mailingRetire={le:now(),n};
  setTimeout(()=>toast("Mailing retiré : "+pl(n,"ligne de liste supprimée","lignes de listes supprimées")+". Le CA connu, la dernière mission et la famille restent sur les fiches ; les mails envoyés restent dans l'historique."),1400);return true}

/* ---------- Plans du PAC ---------- */
const PAXES=[["secteur","Par secteur d'activité"],["theme","Par plan d'action"],["famille","Par famille de clients"],["autre","Autre"]];
function ensurePlans(){
  if(!S.plans.length){S.plans.push({id:uid(),nom:"PAC "+(S.settings.pacPeriode||new Date().getFullYear()),axe:"theme",titre:S.settings.pacTitre||PAC_TITRE_DEF,periode:S.settings.pacPeriode||String(new Date().getFullYear()),ordre:1,creeLe:now()})}
  const ids=new Set(S.plans.map(p=>p.id));S.pac.forEach(l=>{if(!ids.has(l.planId))l.planId=S.plans[0].id});
  if(!ids.has(S.settings.planCourant))S.settings.planCourant=S.plans[0].id}
function curPlan(){ensurePlans();return S.plans.find(p=>p.id===S.settings.planCourant)||S.plans[0]}

/* ---------- Migration V2 → V3 ---------- */
function migrateV2(r){
  S.settings=Object.assign({objectif:8},r.settings||{});
  S.comptes=[];S.contacts=[];S.actions=[];S.cibles=[];S.plans=[];bump();
  (r.cibles||[]).forEach(x=>{S.cibles.push(absorbCible(Object.assign({},x,{id:x.id||uid()})));bump()});
  S.pac=(r.pac||[]).map(pnorm);ensurePlans();
  S.cibles.forEach(autoStage);bump();upgrade31();
}
/* Réparation légère au chargement : tout lien cassé est recréé */
function repairLinks(){
  S.cibles=S.cibles.map(c=>kOf(c.compteId)?c:absorbCible(c));bump();
  const kids=new Set(S.comptes.map(k=>k.id));
  S.contacts.forEach(ct=>{if(!kids.has(ct.compteId)){const k=ensureCompte("Contacts sans compte");ct.compteId=k.id}});
  S.actions.forEach(a=>{if(a.compteId&&!kids.has(a.compteId)){const k=ensureCompte("Actions sans compte");a.compteId=a.compteId&&kids.has(a.compteId)?a.compteId:k.id}});
  S.devis.forEach(d=>{if(!kids.has(d.compteId)){const k=ensureCompte("Devis sans compte");d.compteId=k.id}});
  S.cibles.forEach(c=>{const k=kOf(c.compteId);if(k&&c.compte!==k.nom)c.compte=k.nom});bump();grpRepair()}

/* ---------- Persistance (navigateur) ---------- */
function setSync(mode,txt){S.mode=mode;const a=$("#sync"),b=$("#syncTxt");if(a)a.dataset.s=mode;if(b)b.textContent=txt}
const snapshot=()=>({schema:SCHEMA,cibles:S.cibles,comptes:S.comptes,contacts:S.contacts,actions:S.actions,plans:S.plans,pac:S.pac,devis:S.devis,reunions:S.reunions,liens:S.liens,swot:S.swot,settings:S.settings});
let saveWarned=false;
function lsSave(){bump();
  if(STORE==="idb"){idbQueue();return true}
  const txt=JSON.stringify(snapshot());
  try{localStorage.setItem(LS_KEY,txt);if(S.mode==="warn"&&!saveWarned)setSync("local","Enregistré sur ce poste");return true}
  catch(e){
    /* Espace plein : la copie de l'ancienne version (déjà dans votre sauvegarde) est libérée en premier */
    try{if(localStorage.getItem(BK_KEY)){localStorage.removeItem(BK_KEY);localStorage.setItem(LS_KEY,txt);S.settings.copieV2Liberee=true;return true}}catch(_){}
    saveWarned=true;setSync("warn","Non enregistré");toast("Enregistrement impossible : l'espace du navigateur est plein. Faites une sauvegarde complète (Exporter).");return false}}
function commit(){lsSave();render()}
function put(coll,o){o.majLe=now();const L=S[coll],i=L.findIndex(x=>x.id===o.id);if(i>=0)L[i]=o;else L.push(o);bump();return o}
function drop(coll,id){S[coll]=S[coll].filter(x=>x.id!==id);bump()}
async function saveCible(c){const k=kOf(c.compteId)||ensureCompte(c.compte);c.compteId=k.id;c.compte=k.nom;put("cibles",c);commit();return true}
async function deleteCible(id){drop("cibles",id);S.actions.forEach(a=>{if(a.cibleId===id)a.cibleId=""});commit();return true}
async function saveSettings(){lsSave()}
async function savePac(p){if(!p.planId)p.planId=curPlan().id;put("pac",p);commit();return true}
async function deletePac(id){drop("pac",id);commit();return true}
async function bulkApply(saves,dels){const del=new Set(dels);S.cibles=S.cibles.filter(x=>!del.has(x.id));
  saves.forEach(c=>{const k=kOf(c.compteId)||ensureCompte(c.compte);c.compteId=k.id;c.compte=k.nom;c.majLe=now();const i=S.cibles.findIndex(x=>x.id===c.id);if(i>=0)S.cibles[i]=c;else S.cibles.push(c)});
  bump();commit();return true}
function dbErr(){toast("Enregistrement impossible pour le moment.");return false}
function applyRO(){}

function lsLoad(){
  let raw=null;try{raw=localStorage.getItem(LS_KEY)}catch(e){return {blocked:true}}
  if(!raw){ensurePlans();return {fresh:true}}
  let r;try{r=JSON.parse(raw)}catch(e){return {corrupt:true}}
  if(r&&r.storage==="idb"){ensurePlans();return {lost:true}}
  if(r&&r.schema===SCHEMA){
    S.cibles=(r.cibles||[]).map(norm);S.comptes=(r.comptes||[]).map(knorm);S.contacts=(r.contacts||[]).map(ctnorm);S.actions=(r.actions||[]).map(anorm);
    S.plans=Array.isArray(r.plans)?r.plans:[];S.pac=(r.pac||[]).map(pnorm);mlRetire(r.mailing);S.devis=(r.devis||[]).map(dvnorm);S.reunions=(r.reunions||[]).map(rsnorm);S.liens=(r.liens||[]).map(lnorm);S.swot=(r.swot||[]).map(swnorm);S.settings=Object.assign({objectif:8},r.settings||{});
    bump();ensurePlans();repairLinks();if(upgrade31()|upgrade364()|upgrade365())lsSave();return {}}
  /* Données de la V2 : copie de sécurité conservée telle quelle, puis conversion */
  let copie=false;try{if(!localStorage.getItem(BK_KEY))localStorage.setItem(BK_KEY,raw);copie=true}catch(e){}
  migrateV2(r||{});
  S.settings.migrationV3={le:now(),cibles:S.cibles.length,comptes:S.comptes.length,contacts:S.contacts.length,actions:S.actions.length,pac:S.pac.length,copie,vu:false};
  const ok=lsSave();return {migrated:true,ok}}

async function init(){
  const st=await loadState();
  let ok=true;try{localStorage.setItem("pac-idf-test","1");localStorage.removeItem("pac-idf-test")}catch(e){ok=false}
  const b=$("#banner");
  if((!ok||st.blocked)&&STORE!=="idb"){setSync("warn","Non enregistré");b.hidden=false;b.className="notice warn";
    b.innerHTML="<b>Enregistrement bloqué.</b> Ce navigateur n'autorise pas l'enregistrement dans ce cadre : les saisies seront perdues à la fermeture. <a href=\""+location.href.split("#")[0]+"\" target=\"_blank\" rel=\"noopener\">Ouvrir l'application dans un onglet</a>."}
  else if(st.lost){setSync("warn","Données introuvables");b.hidden=false;b.className="notice warn";b.innerHTML="<b>Vos données ne sont plus dans ce navigateur</b> (base du navigateur vidée). Restaurez votre dernière sauvegarde complète : Exporter / sauvegarder, puis Restaurer."}
  else if(st.corrupt){setSync("warn","Données illisibles");b.hidden=false;b.className="notice warn";b.innerHTML="<b>Les données enregistrées sont illisibles.</b> Rien n'a été modifié. Restaurez votre dernière sauvegarde (Exporter / sauvegarder)."}
  else if(st.migrated&&!st.ok){b.hidden=false;b.className="notice warn";b.innerHTML="<b>Conversion non enregistrée</b> : l'espace du navigateur est plein. Vos données d'origine sont intactes. Faites une sauvegarde complète puis libérez de l'espace."}
  else setSync("local",IN_FRAME?"Enregistré sur ce poste · Notion":"Enregistré sur ce poste");
  routeFromHash();render();
  maybePacSeed();lkInit();
}
