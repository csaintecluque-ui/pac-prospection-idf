/* Registre · CSC — Export pour Power BI : un classeur Excel en tableaux reliés par leurs identifiants
   (comptes, devis, lignes de devis, actions, cibles, plan d'action, apports des prescripteurs, objectifs).
   Toujours le même fichier : Power BI le relit à chaque actualisation. Sur Chrome ou Edge en pleine page,
   Registre se souvient du fichier choisi et le réécrit en un clic (accès gardé dans ce navigateur, base « app »).
   Rien de personnel : ni contacts, ni notes, ni détail des échanges.
   Chargé avant 18-demarrage.js (toujours en dernier) : partage les déclarations des fichiers précédents. */
"use strict";

const PBI_NOM="Registre_PowerBI.xlsx",PBI_KEY="pbi:fichier";
const PBI_MIME="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const pbiOK=()=>!IN_FRAME&&typeof window.showSaveFilePicker==="function";
/* Onglet ouvert depuis le cadre Notion : les données viennent du lien, rien n'est enregistré dans cet onglet */
let PBI_HO=false;
const pbiSave=()=>{if(!PBI_HO)lsSave()};
const pbiOui=b=>b?"Oui":"Non";
const pbiNum=v=>{if(v===""||v==null)return null;const n=nb0(v);return isFinite(n)?n:null};
const pbiStat={afaire:"À faire",fait:"Fait",annule:"Annulé"};
/* Catégorie (famille de prestations) d'une ligne de devis, d'après le catalogue des plaquettes */
const pbiCat=p=>{const g=DV_CAT.find(c=>c[1].includes(p));return g?g[0]:"Autre prestation"};
/* Date de décision d'un devis : réponse (ou date du devis) pour les acceptés, refusés et sans suite */
const pbiDec=d=>d.statut==="accepte"||d.statut==="refuse"||d.statut==="sansuite"?(d.dateRep||d.date||""):"";

/* ---------- Tableaux ---------- */
function pbiTables(){
  const T={};
  const grpNom=k=>{const g=grpOf(k);if(g)return g.nom;return IX().grp.has(k.id)?k.nom:""};
  T.Comptes={cols:["ID compte","Compte","Type","Famille","Segment","Typologie","Groupe","Département","Nom du département","Code postal","Ville","Latitude","Longitude","ID prescripteur","Contrat-cadre","Agence","Origine","Créé le"],
    rows:S.comptes.map(k=>{const g=geoOk(k);return [k.id,k.nom,k.type,FNOM[famOf(k)]||"",k.segment,k.typologie,grpNom(k),k.dept,DNAME[k.dept]||"",k.cp,k.ville,
      g?Number(k.geo.lat):null,g?Number(k.geo.lon):null,k.prescId&&k.prescId!==k.id&&kOf(k.prescId)?k.prescId:"",pbiOui(k.contrat),k.agence,k.origine,toDate(String(k.creeLe||"").slice(0,10))]})};
  const lignes=[],apports=[];
  T.Devis={cols:["ID devis","N° devis","ID compte","Date devis","Date de réponse","Date de décision","Statut","Objet","Montant HT","Prestations HT","Prélèvements HT","Prélèvements estimatifs HT","Prélèvements définitifs HT",
      "Réalisé HT","Reste à réaliser HT","Lignes","Lignes réalisées","Coût labo","Marge après analyses","Avoir HT","ID prescripteur","Prescrit","Relance prévue le","Relances","Catégorie principale"],
    rows:S.devis.filter(d=>kOf(d.compteId)).map(d=>{const s=dvSum(d),m=dvMarge(d),p=dvPresc(d);
      let best=null;d.lignes.forEach(l=>{if(!best||lTot(l)>lTot(best))best=l});
      d.lignes.forEach(l=>lignes.push([l.id,d.id,l.presta||"Prestation",pbiCat(l.presta),nb0(l.prix),lHasP(l)?nb0(l.nb):0,lHasP(l)?nb0(l.pu):0,lPrel(l),lTot(l),
        lHasP(l)?(l.def?"Définitif":"Estimatif"):"Sans prélèvement",pbiOui(l.faite),toDate(l.faiteLe)]));
      return [d.id,d.numero,d.compteId,toDate(d.date),toDate(d.dateRep),toDate(pbiDec(d)),DVL[d.statut],d.objet,s.tot,s.presta,s.prel,s.est,s.def,s.real,s.reste,s.n,s.nf,
        m.has&&!m.miss?m.cost:null,m.has&&!m.miss?m.marge:(m.has?null:s.tot),d.avoir?nb0(d.avoir.m):null,p,pbiOui(!!p),toDate(dvRelDue(d)),(d.relances||[]).length,best?pbiCat(best.presta):""]})};
  T.Lignes={cols:["ID ligne","ID devis","Prestation","Catégorie","Prix prestation HT","Prélèvements","Prix unitaire prélèvement","Montant prélèvements HT","Total ligne HT","Nature des prélèvements","Réalisée","Réalisée le"],rows:lignes};
  /* Apports : chaque devis compté une fois par prescripteur, au niveau le plus proche (1 = direct, 2 et plus = par les comptes recommandés) */
  prList().forEach(p=>{const seen=new Set();
    prDv(p.id).forEach(d=>{seen.add(d.id);apports.push([p.id,d.id,1,"Direct",""])});
    prTree(p.id).forEach(t=>prDv(t.k.id).forEach(d=>{if(seen.has(d.id))return;seen.add(d.id);apports.push([p.id,d.id,t.lvl+1,"Indirect",t.k.nom])}))});
  T.Apports={cols:["ID prescripteur","ID devis","Niveau","Lien","Par le compte"],rows:apports.filter(r=>S.devis.some(d=>d.id===r[1]&&kOf(d.compteId)))};
  T.Actions={cols:["ID action","ID compte","Type","Date","Statut","Rendez-vous"],
    rows:S.actions.filter(a=>kOf(a.compteId)&&a.type!=="note").map(a=>[a.id,a.compteId,ALBL[a.type]||a.type,toDate(a.date),pbiStat[a.statut]||a.statut,pbiOui(isRdv(a.type))])};
  T.Cibles={cols:["ID cible","ID compte","Campagne","Source","BU d'origine","Diagnostics visés","Potentiel annuel","Priorité","Étape","Ordre de l'étape","Opportunité","Montant de l'opportunité","Statut de l'opportunité","Motif sans suite","Département","Agence","Visites réalisées","Dernier contact"],
    rows:S.cibles.filter(c=>kOf(c.compteId)).map(c=>[c.id,c.compteId,c.campagne,c.source,c.bu.join(", "),c.prestations.map(p=>PLABEL[p]||p).join(", "),pbiNum(c.potentiel),c.priorite,SL[c.etape],SIDX[c.etape]+1,
      pbiOui(c.opp.creee),c.opp.creee?pbiNum(c.opp.montant):null,c.opp.creee?c.opp.statut:"",c.etape==="sans_suite"?c.motif:"",c.dept,c.agence,visitsDone(c),toDate(lastContact(c))])};
  T.PAC={cols:["ID ligne","Plan","Axe du plan","Période","Priorité","Élément","Objectif","Indicateurs clés","Qui","Quand","Décision","Campagnes","Secteurs","Cibles",
      "Visites visées","Visites obtenues","Opportunités visées","Opportunités obtenues","Devis visés","Devis obtenus","CA visé","CA obtenu"],
    rows:S.pac.map(p=>{const pl=S.plans.find(x=>x.id===p.planId)||{},st=pacStats(p);
      return [p.id,pl.nom||"",(PAXES.find(x=>x[0]===pl.axe)||["",""])[1],pl.periode||"",p.prio?"P"+p.prio:"",p.element,p.objectif,p.kpi,p.qui,p.quand,p.decision,(p.campagnes||[]).join(", "),(p.secteurs||[]).join(", "),st.n,
        pbiNum(p.obj.visites),st.visites,pbiNum(p.obj.opps),st.opps,pbiNum(p.obj.devis),st.devis,pbiNum(p.obj.ca),st.ca]})};
  const ob=S.settings.dvObj||{},ans=new Set(Object.keys(ob).filter(y=>/^\d{4}$/.test(y)));ans.add(String(new Date().getFullYear()));
  T.Objectifs={cols:["Année","Objectif de CA","Objectif de visites par mois"],rows:[...ans].sort().map(y=>[Number(y),pbiNum(ob[y]),Number(S.settings.objectif)||null])};
  T.Export={cols:["Exporté le","Version de Registre","Comptes","Comptes géolocalisés","Devis"],rows:[[new Date(),VERSION,S.comptes.length,S.comptes.filter(geoOk).length,T.Devis.rows.length]]};
  return T}

/* ---------- Classeur ---------- */
async function buildPbiXlsx(){await loadExcel();const wb=new ExcelJS.Workbook(),T=pbiTables();wb.creator="Registre";wb.created=new Date();
  const DATE=/^(Date|Créé le|Dernier contact|Réalisée le|Relance prévue le|Exporté le)/,EURC=/HT$|^Coût|^Marge|^Potentiel|^Montant|^Objectif de CA|^CA /;
  Object.entries(T).forEach(([nom,t])=>{const ws=wb.addWorksheet(nom,{properties:{tabColor:{argb:"FF1F3A5F"}}});
    ws.addTable({name:"t"+nom,ref:"A1",headerRow:true,style:{theme:"TableStyleLight9",showRowStripes:true},columns:t.cols.map(c=>({name:c,filterButton:true})),rows:t.rows.length?t.rows:[t.cols.map(()=>null)]});
    t.cols.forEach((c,i)=>{const col=ws.getColumn(i+1);col.width=Math.min(40,Math.max(10,c.length+4));if(DATE.test(c))col.numFmt=c==="Exporté le"?"dd/mm/yyyy hh:mm":"dd/mm/yyyy";else if(EURC.test(c))col.numFmt='#,##0 "€"'});
    ws.views=[{state:"frozen",ySplit:1}]});
  const buf=await wb.xlsx.writeBuffer();return {blob:new Blob([buf],{type:PBI_MIME}),T}}

/* ---------- Enregistrement : même fichier à chaque fois ---------- */
async function pbiHandle(){try{return await appGet(PBI_KEY)||null}catch(e){return null}}
async function pbiExport(changer){
  let h=null;
  if(pbiOK()){
    /* Le fichier est choisi (ou son accès redemandé) avant la préparation : le navigateur l'exige juste après le clic */
    if(!changer){h=await pbiHandle();
      if(h){try{let p=await h.queryPermission({mode:"readwrite"});if(p!=="granted")p=await h.requestPermission({mode:"readwrite"});if(p!=="granted")h=null}catch(e){h=null}}}
    if(!h){try{h=await window.showSaveFilePicker({suggestedName:PBI_NOM,id:"registre-powerbi",startIn:"documents",types:[{description:"Classeur Excel",accept:{[PBI_MIME]:[".xlsx"]}}]})}
      catch(e){if(e&&e.name==="AbortError")return;h=null}}
  }
  toast("Préparation du fichier Power BI…");
  let R;try{R=await buildPbiXlsx()}catch(e){console.error(e);toast("Export impossible : vérifiez la connexion internet, puis réessayez.");return}
  const resume=pl(R.T.Comptes.rows.length,"compte")+", "+pl(R.T.Devis.rows.length,"devis","devis")+", "+pl(R.T.Actions.rows.length,"action");
  if(h){try{const w=await h.createWritable();await w.write(R.blob);await w.close();await appPut(PBI_KEY,h).catch(()=>{});
      S.settings.pbiFichier={nom:h.name,le:now()};pbiSave();toast("Fichier Power BI mis à jour : "+h.name+" ("+resume+")");pbiRefresh();return}
    catch(e){console.error(e);toast("Écriture impossible dans "+h.name+" : le fichier est peut-être ouvert. Le fichier est téléchargé à la place.")}}
  saveBlob(R.blob,PBI_NOM);S.settings.pbiFichier={nom:PBI_NOM,le:now(),telecharge:true};pbiSave();toast("Fichier Power BI téléchargé ("+resume+")");pbiRefresh()}
async function pbiOublier(){try{await appDel(PBI_KEY)}catch(e){}delete S.settings.pbiFichier;pbiSave();pbiRefresh();toast("Registre demandera l'emplacement au prochain export.")}

/* ---------- Bloc « Power BI » de la fenêtre Exporter ---------- */
function pbiSectionHTML(){const F=S.settings.pbiFichier;
  return '<div style="display:flex;flex-direction:column;gap:8px" id="pbiBox"><span class="lbl">Power BI</span>'+
    (IN_FRAME?'<a class="btn" id="exPbi" href="#" target="_blank" rel="noopener" aria-disabled="true">Préparation du lien…</a><p class="hint">Notion bloque les fichiers : un onglet s\'ouvre et enregistre le fichier Power BI. Il ne garde rien de vos données.</p>':
    '<button class="btn" type="button" id="exPbi">'+(F&&!F.telecharge&&pbiOK()?'Mettre à jour le fichier Power BI':'Exporter pour Power BI (.xlsx)')+'</button>'+
    '<p class="hint">Un classeur en tableaux reliés (comptes, devis et prestations, actions, cibles, plan d\'action, apports des prescripteurs, objectifs), sans contacts ni notes. '+
    (pbiOK()?'Choisissez une fois son emplacement, de préférence un dossier OneDrive ou SharePoint : les exports suivants réécrivent le même fichier et Power BI le relit à chaque actualisation.':'Enregistrez-le toujours au même endroit, sous le même nom : Power BI le relit à chaque actualisation.')+
    (F?' Dernier export : '+esc(F.nom)+', le '+esc(new Date(F.le).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"}))+'.':'')+'</p>'+
    (F&&!F.telecharge&&pbiOK()?'<div class="bar"><button class="btn ghost" type="button" id="exPbiNew">Changer d\'emplacement</button></div>':''))+'</div>'}
function pbiWire(){const b=$("#exPbi");if(!b)return;
  if(IN_FRAME){const st=Object.assign({},S.settings);delete st.mailTypes;
    packData(Object.assign({},snapshot(),{contacts:[],reunions:[],liens:[],mailing:[],settings:st})).then(z=>{const a=$("#exPbi");if(a){a.href=location.href.split("#")[0]+"#pbiz="+z;a.textContent="Exporter pour Power BI (.xlsx)";a.removeAttribute("aria-disabled")}})
      .catch(()=>{const a=$("#exPbi");if(a)a.textContent="Export Power BI indisponible ici"});return}
  b.onclick=()=>pbiExport(false);const c=$("#exPbiNew");if(c)c.onclick=()=>pbiOublier()}
/* Onglet « #pbiz= » : données reçues du cadre Notion, enregistrement du fichier au clic (le navigateur l'exige) */
async function pbiHandoff(raw){PBI_HO=true;document.body.classList.add("bare");
  $("#app").innerHTML='<div class="empty" style="padding:60px 20px"><h3 id="hoT">Fichier Power BI</h3><p id="hoP">Préparation des données…</p><button class="btn primary" type="button" id="hoBtn" hidden>Enregistrer le fichier Power BI</button></div>';
  try{const d=await unpackData(raw);
    S.cibles=(d.cibles||[]).map(norm);S.comptes=(d.comptes||[]).map(knorm);S.contacts=[];S.actions=(d.actions||[]).map(anorm);S.plans=d.plans||[];S.pac=(d.pac||[]).map(pnorm);S.mailing=[];
    S.devis=(d.devis||[]).map(dvnorm);S.swot=[];S.settings=Object.assign({objectif:8},d.settings||{});bump();ensurePlans();
    $("#hoP").textContent=pl(S.comptes.length,"compte")+" et "+pl(S.devis.length,"devis","devis")+" reçus. "+(pbiOK()?"Choisissez l'emplacement du fichier (de préférence un dossier OneDrive ou SharePoint) : les fois suivantes, il est réécrit au même endroit.":"Le fichier va être téléchargé : placez-le toujours au même endroit, sous le même nom.");
    const b=$("#hoBtn");b.hidden=false;b.onclick=async()=>{await pbiExport(false);$("#hoT").textContent="Fichier Power BI enregistré";$("#hoP").textContent="Vous pouvez fermer cet onglet et revenir dans Notion. Rien de vos données n'est gardé ici."}}
  catch(e){$("#hoT").textContent="Export impossible";$("#hoP").textContent="Le lien est incomplet. Revenez dans Notion et cliquez à nouveau sur Exporter pour Power BI."}
  return true}
function pbiRefresh(){const box=$("#pbiBox");if(box){box.outerHTML=pbiSectionHTML();pbiWire()}}
