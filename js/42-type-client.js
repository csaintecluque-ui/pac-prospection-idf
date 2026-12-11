/* ================= Type de client (V4.2.3) =================
   Le type de client (typologie) range le compte dans sa famille F1 à F6 : c'est elle qui le fait ressortir dans
   les rapports, tableaux de bord et prévisions. Les comptes créés par les devis n'en avaient pas : on le choisit
   en validant le devis, et on rattrape les comptes existants en lot. */

const TC_SKIP=new Set(["Devis sans compte","Actions sans compte","Contacts sans compte"]);
const TC_CANON={};FAMILLES.forEach(([,,L])=>L.forEach(t=>{TC_CANON[nh(t)]=t}));
/* Suggestion d'après le nom du client : mots-clés, du plus précis au plus large (le premier trouvé l'emporte) */
const TC_RX=[
  ["Copropriété",/\b(sdc|syndicat des copro\w*|copro\w*|syndic|syndics|foncia|citya|oralia|loiselet|nexity lamy|square habitat|immo de france|asl|aful)\b/],
  ["Bailleur social",/\b(bailleurs?|oph|opac|opdhlm|hlm|esh|habitat|habitations|logements?|logis|i3f|3f|seqens|icf|batigere|vilogia|valophis|efidis|osica|domaxis|toit et joie|aximo|sablieres|polylogis|logirep|adoma|coallia|antin residences|moulin vert|foyers de seine et marne|1001 vies|in li|erigere|residences sociales)\b/],
  ["Collectivité territoriale",/\b(collectivites?|mairie|hotel de ville|ville d|ville de|commune|departement|departemental|conseil regional|region|agglo\w*|communaute de communes|communaute d agglomeration|metropole|ept|syndicat intercommunal|sivom|sivu|sedif|siaap|syctom|sipperec|sigeif|ccas|cias|sdis)\b/],
  ["État & établissement public",/\b(delegation (inter)?regionale|direction (inter)?regionale|ministere|prefecture|etat|epf\w*|etablissement public|caf|cpam|cnav|urssaf|france travail|pole emploi|dirif|drieat|dreal|ddt|douanes?|gendarmerie|tribunal|justice|agence des espaces verts|idf nature|ademe|onf|vnf|cerema)\b/],
  ["Promoteur / Aménageur",/\b(promotion|promoteurs?|amenag\w*|epa|epamarne|epamsa|epadesa|epaurif|kaufman|cogedim|bouygues immobilier|vinci immobilier|eiffage immobilier|sogeprom|emerige|linkcity|altarea|sefri|ogic|quartus|marignan|bnp paribas immobilier|grand paris amenagement|sadev|sequano|citallios|spl|sem)\b/],
  ["Investisseur / Foncière",/\b(investisseurs?|foncieres?|sci|scpi|opci|reit|invest\w*|patrimoine|patrimonial\w*|asset|real estate|gecina|icade|covivio|unibail|klepierre|carmila|mercialys|primonial|perial|corum|paref|aew|tishman|hines|ivanhoe|sfl|holding|gestion immobiliere)\b/],
  ["Banque & assurance",/\b(banques?|bank|bnp|societe generale|credit|caisse d epargne|caisse des depots|lcl|axa|allianz|generali|mutuelle|maif|macif|matmut|groupama|assurances?|assureurs?|mma|ag2r|malakoff|covea|cnp)\b/],
  ["Santé & médico-social",/\b(hopital|hopitaux|hospitalier\w*|chu|chi|chr|clinique|polyclinique|ehpad|ehpa|ap hp|aphp|ght|medical|medicale|medico\w*|sante|centre de soins|maison de retraite|korian|orpea|emeis|ramsay|elsan|ugecam|croix rouge)\b/],
  ["Enseignement & recherche",/\b(ecoles?|college|lycee|universite|university|crous|institut|cnrs|inserm|inrae|campus|academie|rectorat|sorbonne|polytechnique|cfa|greta|afpa|enseignement|recherche)\b/],
  ["Associatif & cultuel",/\b(associations?|asso|fondation|paroisse|diocese|eglise|mosquee|synagogue|congregation|secours|emmaus|apf|apei|adapei|unapei|associatif|cultuel)\b/],
  ["Hôtellerie, restauration & loisirs",/\b(hotels?|hotel\w*|hostel|restaurants?|restauration|brasserie|camping|resort|ibis|novotel|mercure|accor|kyriad|campanile|best western|cinemas?|golf|piscine|loisirs|club med|center parcs|traiteur)\b/],
  ["Transport & mobilité",/\b(sncf|ratp|transdev|keolis|aeroports?|adp|transports?|logistique|parkings?|indigo|saemes|effia|autoroutes?|sanef|cofiroute|idfm|ile de france mobilites|gare|fret|geodis|chronopost|la poste|mobilite)\b/],
  ["Énergie, eau & télécom",/\b(iliad|free|bouygues telecom|edf|engie|enedis|grdf|grtgaz|rte|veolia|suez|saur|eau|eaux|energies?|energetique|telecoms?|orange|sfr|totalenergies|total|dalkia|idex|cpcu|coriance|tdf|cofely)\b/],
  ["Commerce & distribution",/\b(carrefour|auchan|leclerc|intermarche|monoprix|franprix|casino|lidl|aldi|ikea|leroy merlin|castorama|boulanger|darty|fnac|decathlon|centre commercial|galerie commerciale|magasins?|commerces?|distribution|retail|galeries lafayette|printemps|bhv|picard|metro|super u|systeme u)\b/],
  ["Entreprise BTP & services techniques",/\b(btp|entreprises? de travaux|constructions?|batiments?|travaux|renovation|couverture|etancheite|etancheurs?|demolition|desamiantage|plomberie|electricite|peinture|maconnerie|charpente|menuiserie|genie civil|terrassement|eiffage|spie|vinci|bouygues|ramery|chauffage|cvc|climatisation|ascenseurs?|otis|schindler|kone|multitechnique|maintenance|nettoyage|proprete|onet)\b/],
  ["Industrie",/\b(industrie\w*|industriel\w*|usines?|manufacture|chimie|chimique|pharma\w*|laboratoires?|metallurgie|sanofi|servier|safran|thales|airbus|renault|stellantis|dassault|arkema|air liquide|l oreal|danone|nestle|saint gobain|lafarge|holcim)\b/],
  ["Prescripteur",/\b(prescripteurs?|architectes?|architecture|bet|bureau d etudes|ingenierie|maitrise d oeuvre|moe|amo|economiste|geometres?|agence immobiliere|immobilier|immobiliere|notaires?|notarial\w*|expertises?|experts?|century 21|orpi|laforet|guy hoquet|stephane plaza|diagnostiqueurs?)\b/]];
function tcGuess(name){const s=" "+nh(name)+" ";if(!s.trim())return "";for(const [t,rx] of TC_RX)if(rx.test(s))return t;return ""}
/* Typologie saisie librement (« Foncière », « Bailleur », « Tertiaire »…) : famille reconnue par mots-clés */
const TC_TF=new Map();
function tcTypoFam(typo){const key=nh(typo);if(!key)return "";if(TC_TF.has(key))return TC_TF.get(key);
  let f=FAM_BY_TYPO[key]||SEG2FAM[typo]||"";
  if(!f&&/\b(tertiaire|bureaux)\b/.test(key))f="F4";
  if(!f){const g=tcGuess(typo);if(g)f=FAM_BY_TYPO[nh(g)]||""}
  TC_TF.set(key,f);return f}
function tcOpts(cur,o){o=o||{};
  return '<option value="">'+esc(o.empty||"— Choisir —")+'</option>'+FAMILLES.map(([c,n,L])=>'<optgroup label="'+esc(c+" · "+n)+'">'+L.map(t=>'<option value="'+esc(t)+'"'+(t===cur?' selected':'')+'>'+esc(t)+'</option>').join("")+'</optgroup>').join("")+
    (o.later?'<option value="_later"'+(cur==="_later"?' selected':'')+'>À classer plus tard</option>':'')}
/* Renseigne le type de client : la famille suit la typologie (une famille imposée différente est retirée) */
function tcApply(k,t){if(!k||!t||!TC_CANON[nh(t)])return false;k.typologie=TC_CANON[nh(t)];const f=FAM_BY_TYPO[nh(t)];if(k.famille&&k.famille!==f)k.famille="";put("comptes",k);return true}

/* ---------- Comptes de devis sans type de client ---------- */
let TCC=null;
function tcDvK(){if(TCC&&TCC.v===S.ver&&TCC.n===S.devis.length)return TCC.L;const m=new Map();
  S.devis.forEach(d=>{const k=kOf(d.compteId);if(!k||TC_SKIP.has(k.nom)||famOf(k))return;const x=m.get(k.id)||{k,n:0,m:0};x.n++;x.m+=dvSum(d).tot;m.set(k.id,x)});
  const L=[...m.values()].sort((a,b)=>b.m-a.m||byNom(a.k,b.k));TCC={v:S.ver,n:S.devis.length,L};return L}
function tcNoticeHTML(){const L=tcDvK();if(!L.length)return "";const m=L.reduce((a,x)=>a+x.m,0),n=L.reduce((a,x)=>a+x.n,0);
  return '<div class="notice warn tc-n"><span class="grow"><b>'+pl(L.length,"compte de devis sans type de client","comptes de devis sans type de client")+'</b> · '+pl(n,"devis","devis")+', '+esc(eur(m))+' HT. Ils ressortent en « Famille non renseignée » dans les rapports, tableaux de bord et prévisions.</span><button class="btn" type="button" data-tcopen="devis">Renseigner le type de client</button></div>'}

/* ---------- Fenêtre : type de client d'une liste de comptes ---------- */
let TC=null;
function tcSub(k){const D=S.devis.filter(d=>d.compteId===k.id),m=D.reduce((a,d)=>a+dvSum(d).tot,0),f=famOf(k);
  return [D.length?pl(D.length,"devis","devis")+" · "+eur(m)+" HT":"",k.ville,/devis/.test(k.origine||"")?"créé par un devis":"",
    k.typologie&&!TC_CANON[nh(k.typologie)]?"typologie actuelle : « "+k.typologie+" »":"",f?"famille : "+FNOM[f]+(k.famille?"":" (déduite)"):""].filter(Boolean).join(" · ")}
function tcOpen(arg){let ids=[],title="Type de client",sub="";
  if(arg==="devis"){ids=tcDvK().map(x=>x.k.id);sub=pl(ids.length,"compte de devis","comptes de devis")+" sans type de client, du plus gros montant au plus petit"}
  else if(arg==="all"){ids=S.comptes.filter(k=>!famOf(k)&&!TC_SKIP.has(k.nom)).sort(byNom).map(k=>k.id);sub=pl(ids.length,"compte")+" sans type de client"}
  else if(arg==="qn"){const Q=S.settings.dvxLast||{};ids=[...new Set((Q.comptes||[]).map(n=>findCompte(n)).filter(k=>k&&!famOf(k)).map(k=>k.id))];sub=pl(ids.length,"compte créé","comptes créés")+" par le dernier import, sans type de client"}
  else if(typeof arg==="string"&&arg.slice(0,2)==="k:"){ids=kOf(arg.slice(2))?[arg.slice(2)]:[];sub=ids.length?esc(kOf(ids[0]).nom):""}
  else{ids=[...new Set(arg||[])].filter(id=>kOf(id));sub=Array.isArray(arg)&&arg._sub?arg._sub:pl(ids.length,"compte sélectionné","comptes sélectionnés")}
  if(!ids.length){toast("Tous ces comptes ont déjà un type de client.");return}
  const init=new Map(),val=new Map(),sug=new Map();
  ids.forEach(id=>{const k=kOf(id),cur=TC_CANON[nh(k.typologie)]||"";init.set(id,cur);let v=cur;
    if(!v&&!famOf(k)){const g=tcGuess(k.nom);if(g){v=g;sug.set(id,g)}}val.set(id,v)});
  TC={ids,init,val,sug,sel:Array.isArray(arg)&&!arg._keep};if(MODAL)closeModal();
  const many=ids.length>1;
  showModal(mHead(title,sub)+
   '<div class="db"><p class="hint" style="margin:0 0 10px">Le type de client range le compte dans sa famille de clients (F1 à F6) : c\'est ce qui le fait ressortir dans les rapports, les tableaux de bord et les prévisions.'+(sug.size?' Les types <b>suggérés</b> sont déduits du nom : vérifiez-les avant d\'enregistrer.':'')+'</p>'+
    (many?'<div class="tc-top">'+(ids.length>8?'<input type="search" id="tc-q" placeholder="Filtrer les comptes…" aria-label="Filtrer les comptes">':'')+
      '<label class="tc-all">Tout mettre en <select id="tc-all">'+tcOpts("",{empty:"—"})+'</select></label>'+(sug.size?'<button class="more" type="button" data-act="tcnosug">Retirer les suggestions</button>':'')+'</div>':'')+
    '<div class="tc-list" id="tcL">'+ids.map(tcRow).join("")+'</div></div>'+
   '<div class="df"><span class="sub" id="tcN"></span><span class="grow"></span><button class="btn" type="button" data-act="mclose">Annuler</button><button class="btn primary" type="button" id="tcOk" data-act="tcok">Enregistrer</button></div>',"tc");
  if(many)modalBig();tcCount()}
function tcRow(id){const k=kOf(id),v=TC.val.get(id),sg=TC.sug.get(id);
  return '<div class="tc-r'+(v&&v!==TC.init.get(id)?' chg':'')+'" data-tcr="'+esc(id)+'" data-n="'+esc(nh(k.nom))+'"><div class="grow"><b>'+esc(k.nom)+'</b><span class="sub">'+esc(tcSub(k)||"—")+'</span></div>'+
    '<span class="tc-sg"'+(sg&&v===sg?'':' hidden')+'>suggéré</span><select data-tc="'+esc(id)+'" aria-label="Type de client de '+esc(k.nom)+'">'+tcOpts(v,{empty:"— Non renseigné —"})+'</select></div>'}
function tcChanges(){return TC?TC.ids.filter(id=>{const v=TC.val.get(id);return v&&v!==TC.init.get(id)}):[]}
function tcCount(){if(!TC)return;const n=tcChanges().length,left=TC.ids.filter(id=>!TC.val.get(id)&&!famOf(kOf(id))).length,b=$("#tcOk"),s=$("#tcN");
  if(b){b.disabled=!n;b.textContent=n?"Enregistrer ("+n+")":"Enregistrer"}
  if(s)s.textContent=(n?pl(n,"compte à mettre à jour","comptes à mettre à jour"):"Aucun changement")+(left?" · "+left+" encore sans type":"")}
function tcSet(id,v){if(!TC)return;TC.val.set(id,v);const r=document.querySelector('#tcL .tc-r[data-tcr="'+CSS.escape(id)+'"]');if(!r)return;
  const s=r.querySelector("select");if(s&&s.value!==v)s.value=v;r.classList.toggle("chg",!!v&&v!==TC.init.get(id));const g=r.querySelector(".tc-sg");if(g)g.hidden=!(TC.sug.get(id)&&TC.sug.get(id)===v)}
function tcSave(){if(!TC)return;let n=0;
  tcChanges().forEach(id=>{const k=kOf(id);if(k&&tcApply(k,TC.val.get(id)))n++});
  const sel=TC.sel;TC=null;closeModal();if(!n)return;
  if(sel&&typeof KSEL!=="undefined")KSEL.clear();commit();
  toast("Type de client renseigné pour "+pl(n,"compte")+" : "+(n>1?"ils ressortent":"il ressort")+" maintenant dans les stats par famille")}
/* Après un import de plusieurs devis : les comptes créés, à classer tout de suite */
function tcAfter(ids){const L=[...new Set(ids||[])].filter(id=>{const k=kOf(id);return k&&!famOf(k)});if(!L.length)return;
  L._sub=pl(L.length,"compte créé","comptes créés")+" par l'import, sans type de client";L._keep=true;setTimeout(()=>tcOpen(L),80)}

/* ---------- Événements ---------- */
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-tcopen],[data-act='tcok'],[data-act='tcnosug'],[data-kselact='tc']");if(!t)return;const d=t.dataset;
  if(d.tcopen){e.preventDefault();e.stopPropagation();tcOpen(d.tcopen);return}
  if(d.kselact==="tc"){tcOpen([...KSEL]);return}
  if(d.act==="tcok"){tcSave();return}
  if(d.act==="tcnosug"&&TC){TC.sug.forEach((g,id)=>{if(TC.val.get(id)===g)tcSet(id,TC.init.get(id)||"")});tcCount();t.remove()}});
document.addEventListener("change",e=>{const t=e.target;if(!t)return;
  if(t.dataset&&t.dataset.tc!=null&&TC){tcSet(t.dataset.tc,t.value);tcCount();return}
  if(t.id==="tc-all"&&TC){const v=t.value;if(!v)return;document.querySelectorAll("#tcL .tc-r").forEach(r=>{if(!r.hidden)tcSet(r.dataset.tcr,v)});t.value="";tcCount();return}
  /* Fenêtre devis : le choix est gardé si la fenêtre se redessine */
  if(t.id==="dv-tc"&&typeof DV!=="undefined"&&DV){DV._tc=t.value;DV._tcK=(findCompte(vOf("dv-k"))||{}).nom||vOf("dv-k");const h=$("#dvTcH");if(h)h.textContent=TC_HINT;return}
  if(t.id==="dv-k"&&typeof DV!=="undefined"&&DV&&MODAL==="devis"){const b=$("#dvKcInfo");if(!b)return;const typed=t.value.trim();b.innerHTML=dvKcInfo(Object.assign({},DV,{_k:typed}),findCompte(typed));const s=$("#dv-tc");if(s)s.dataset.at=String(Date.now())}});
document.addEventListener("input",e=>{const t=e.target;if(!t||t.id!=="tc-q")return;const w=nh(t.value).split(" ").filter(Boolean);
  document.querySelectorAll("#tcL .tc-r").forEach(r=>{r.hidden=!w.every(x=>r.dataset.n.includes(x))})});

/* ---------- Champ « Type de client » de la fenêtre devis ---------- */
const TC_HINT="Il range le compte dans sa famille de clients, pour que ses devis ressortent dans les stats.";
function tcFieldHTML(d,k){const nm=k?k.nom:String(d._k||"").trim(),g=tcGuess(nm),mine=d._tcK===nm&&d._tc!=null,cur=mine?d._tc:g;
  return '<div class="dv-tc"><label class="lbl" for="dv-tc">Type de client '+(k?'du compte':'du nouveau compte')+' <span class="req">*</span></label><select id="dv-tc">'+tcOpts(cur,{later:true})+'</select>'+
    '<p class="hint" id="dvTcH">'+(!mine&&cur&&cur===g?'<b>Suggéré d\'après le nom</b> : vérifiez. ':'')+esc(TC_HINT)+'</p></div>'}

/* ---------- Branchements ---------- */
/* Comptes : vue « Sans type de client » et action de la barre de sélection */
if(!KV.some(x=>x[0]==="sanstype")){const i=KV.findIndex(x=>x[0]==="tous");KV.splice(i<0?KV.length:i,0,["sanstype","Sans type de client",k=>!famOf(k)&&!TC_SKIP.has(k.nom)])}
{const _b=kselBar;kselBar=function(){const h=_b();return h?h.replace('<span class="grow"></span>','<button class="btn ghost" type="button" data-kselact="tc">Type de client…</button><span class="grow"></span>'):h}}
{const _r=renderComptes;renderComptes=function(){_r.apply(this,arguments);if(UI.kv.v!=="sanstype")return;const v=$("#view-comptes"),lw=v&&v.querySelector(".list-wrap");
  const n=S.comptes.filter(k=>!famOf(k)&&!TC_SKIP.has(k.nom)).length;
  if(lw&&n&&!v.querySelector(".tc-n"))lw.insertAdjacentHTML("beforebegin",'<div class="notice warn tc-n"><span class="grow"><b>'+pl(n,"compte sans type de client","comptes sans type de client")+'</b> : ils ressortent en « Famille non renseignée » dans les stats. Cochez-en plusieurs pour leur donner le même type, ou renseignez-les un par un.</span><button class="btn" type="button" data-tcopen="all">Renseigner le type de client</button></div>')}}
/* Opportunités et suivi détaillé des devis : rappel tant que des comptes de devis n'ont pas de type */
{const _lv=lvRender;lvRender=function(id,target){_lv.apply(this,arguments);if(id!=="opps"||target)return;const v=$("#view-opps"),b=v&&v.querySelector(".lv-bar"),h=tcNoticeHTML();if(b&&h)b.insertAdjacentHTML("afterend",h)}}
{const _d=renderDevis;renderDevis=function(){_d.apply(this,arguments);const v=$("#view-devis"),k=v&&v.querySelector(".dv-k"),h=tcNoticeHTML();if(k&&h)k.insertAdjacentHTML("beforebegin",h)}}
/* « Quoi de neuf » après un import Excel : classer les comptes créés */
{const _q=qnOpen;qnOpen=function(){_q.apply(this,arguments);if(MODAL!=="qn")return;const Q=S.settings.dvxLast||{},n=new Set((Q.comptes||[]).map(x=>findCompte(x)).filter(k=>k&&!famOf(k)).map(k=>k.id)).size;
  const df=document.querySelector("#modal .df");if(n&&df)df.insertAdjacentHTML("afterbegin",'<button class="btn" type="button" data-tcopen="qn">Type de client des comptes créés ('+n+')</button>')}}
