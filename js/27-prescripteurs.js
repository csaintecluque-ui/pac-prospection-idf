/* Registre · CSC — Prescripteurs : compte « recommandé par », devis « prescrit par », CA apporté direct et indirect.
   Direct : devis notés « prescrit par » ce compte, ou devis des comptes qu'il a recommandés.
   Indirect : ce qu'ont apporté à leur tour les comptes qu'il a recommandés, sur toute la chaîne.
   La chaîne est parcourue sans risque de boucle : un compte déjà vu n'est jamais recompté (A recommande B qui recommande A).
   Fichier 27 : chargé avant le démarrage, partage les déclarations des fichiers précédents. */
"use strict";

/* Qui a apporté ce devis : le prescripteur noté sur le devis, sinon celui qui a recommandé le compte */
function dvPresc(d){if(!d)return "";
  if(d.prescId&&d.prescId!==d.compteId&&kOf(d.prescId))return d.prescId;
  const k=kOf(d.compteId);return k&&k.prescId&&k.prescId!==k.id&&kOf(k.prescId)?k.prescId:""}
/* Index recalculé à chaque modification : comptes recommandés par chacun, devis apportés par chacun (hors devis à envoyer) */
let PRX=null,PRV=-1;
function prIX(){if(PRX&&PRV===S.ver)return PRX;
  const rec=new Map(),dv=new Map(),add=(m,k,v)=>{let l=m.get(k);if(!l)m.set(k,l=[]);l.push(v)};
  S.comptes.forEach(k=>{if(k.prescId&&k.prescId!==k.id&&kOf(k.prescId))add(rec,k.prescId,k)});
  S.devis.forEach(d=>{if(d.statut==="brouillon")return;const p=dvPresc(d);if(p)add(dv,p,d)});
  PRX={rec,dv};PRV=S.ver;return PRX}
const prRec=id=>prIX().rec.get(id)||[];
const prDv=id=>prIX().dv.get(id)||[];
/* Arbre des recommandations, parcouru en profondeur : niveau 1 = apportés directement, niveau 2 = apportés par ceux-ci… */
function prTree(id){const seen=new Set([id]),out=[];
  const walk=(p,lvl)=>{if(lvl>30)return;prRec(p).slice().sort((a,b)=>a.nom.localeCompare(b.nom,"fr")).forEach(k=>{if(seen.has(k.id))return;seen.add(k.id);out.push({k,lvl,via:p});walk(k.id,lvl+1)})};
  walk(id,1);return out}
/* Chiffres d'un lot de devis. y : année (acceptés et perdus à la date de réponse, envoyés à la date du devis) ; en attente : à ce jour */
function prSum(D,y){const r={n:0,acc:0,accM:0,att:0,attM:0,lost:0,lostM:0};
  D.forEach(d=>{const m=dvSum(d).tot;
    if(d.statut==="accepte"){if(!y||dAcc(d).slice(0,4)===y){r.acc++;r.accM+=m}}
    else if(dvAtt(d)){r.att++;r.attM+=m}
    else if(dvLost(d)){if(!y||dLost(d).slice(0,4)===y){r.lost++;r.lostM+=m}}
    if(!y||(d.date||"").slice(0,4)===y)r.n++});
  return r}
function prStats(id,y){const T=prTree(id),dir=prDv(id),seen=new Set(dir.map(d=>d.id)),ind=[];
  T.forEach(t=>prDv(t.k.id).forEach(d=>{if(!seen.has(d.id)){seen.add(d.id);ind.push(d)}}));
  return {T,n1:T.filter(t=>t.lvl===1).length,n2:T.filter(t=>t.lvl>1).length,dir:prSum(dir,y),ind:prSum(ind,y),dirL:dir,indL:ind}}
/* Prescripteurs : comptes de type Prescripteur, et tout compte qui a recommandé un compte ou apporté un devis */
function prList(){const X=prIX(),ids=new Set([...X.rec.keys(),...X.dv.keys()]);S.comptes.forEach(k=>{if(prIs(k))ids.add(k.id)});return [...ids].map(kOf).filter(Boolean)}
const prTx=s=>s.acc+s.lost?Math.round(s.acc/(s.acc+s.lost)*100)+" %":"—";

/* Liste de choix : les prescripteurs d'abord, puis les autres comptes */
function prDL(){const L=S.comptes.slice().sort((a,b)=>((prIs(b)?1:0)-(prIs(a)?1:0))||a.nom.localeCompare(b.nom,"fr"));
  return '<datalist id="prList">'+L.map(k=>'<option value="'+esc(k.nom)+'"'+(prIs(k)?' label="Prescripteur"':'')+'>').join("")+'</datalist>'}
/* Champ « Recommandé par » de la fenêtre compte */
function prField(k){return '<div class="f"><label class="lbl" for="km-presc">Recommandé par</label><input type="text" id="km-presc" list="prList" value="'+esc((kOf(k.prescId)||{}).nom||"")+'" placeholder="Prescripteur ou client qui vous a fait connaître ce compte" autocomplete="off">'+prDL()+'</div>'}
/* Contrôle à l'enregistrement d'un compte : renvoie un message d'erreur, ou "" (k.prescId est alors à jour) */
function prResolve(k,txt){txt=String(txt||"").trim();if(!txt){k.prescId="";return ""}
  const f=findCompte(txt);if(!f)return "<b>« "+esc(txt)+" » n'est pas un compte existant</b> : choisissez le prescripteur dans la liste, ou créez d'abord son compte.";
  if(f.id===k.id)return "<b>Un compte ne peut pas se recommander lui-même</b> : videz le champ « Recommandé par ».";
  k.prescId=f.id;return ""}
/* Champ « Prescrit par » de la fenêtre devis */
function prDvField(d){const k=kOf(d.compteId),inh=k&&k.prescId&&kOf(k.prescId);
  return '<div class="f s2"><label class="lbl" for="dv-presc">Prescrit par</label><input type="text" id="dv-presc" list="prList" value="'+esc((kOf(d.prescId)||{}).nom||"")+'" placeholder="'+esc(inh?"Par défaut : "+inh.nom+" (a recommandé ce compte)":"Prescripteur à l'origine de ce devis, s'il y en a un")+'" autocomplete="off">'+prDL()+'</div>'}
function prDvRead(d){const i=$("#dv-presc");if(!i)return;const v=i.value.trim(),f=v?findCompte(v):null;d.prescId=f?f.id:"";d._prescTxt=v}
function prDvCheck(d){if(d._prescTxt&&!d.prescId)return "Prescripteur « "+d._prescTxt+" » introuvable : choisissez un compte existant dans la liste.";
  if(d.prescId&&d.prescId===d.compteId)return "Le prescripteur ne peut pas être le client du devis.";return ""}

/* Fiche compte : ligne « Recommandé par » et panneau des recommandations */
function prKv(k){const p=kOf(k.prescId);return p&&p.id!==k.id?'<dt>Recommandé par</dt><dd><button type="button" class="lk" data-kopen="'+esc(p.id)+'">'+esc(p.nom)+'</button></dd>':''}
function prPanel(k){const X=prIX(),has=X.rec.has(k.id)||X.dv.has(k.id);
  if(!has&&!prIs(k))return "";
  const y=String(new Date().getFullYear()),st=prStats(k.id,""),sy=prStats(k.id,y);
  let h='<div class="panel pr-p"><div class="ph"><h2>Recommandations</h2><span class="sub num">'+st.T.length+'</span><button type="button" class="more" data-prnew="'+esc(k.id)+'" title="Créer un compte recommandé par '+esc(k.nom)+'">+ Compte apporté</button></div>';
  if(!has)return h+'<p class="hint">Aucun compte ni devis apporté pour l\'instant. Quand ce prescripteur vous recommande un client, renseignez « Recommandé par » sur la fiche du client (ou « Prescrit par » sur le devis), ou créez le compte d\'ici.</p></div>';
  const tile=(l,v,s)=>'<div><span class="lbl">'+l+'</span><b class="num">'+v+'</b><span class="sub">'+s+'</span></div>';
  h+='<div class="pr-k">'+tile("Signé · apporté",eur(st.dir.accM),y+" : "+eur(sy.dir.accM)+" · "+pl(st.dir.acc,"devis","devis"))+
    tile("Signé · par ses recommandés",eur(st.ind.accM),y+" : "+eur(sy.ind.accM)+" · "+pl(st.ind.acc,"devis","devis"))+
    tile("En attente",eur(st.dir.attM+st.ind.attM),pl(st.dir.att+st.ind.att,"devis","devis"))+
    tile("Comptes apportés",st.n1,st.n2?"+ "+st.n2+" par ses recommandés":"directement")+'</div>';
  if(st.T.length){const own=kk=>{const s=prSum(dvOf(kk.id).filter(d=>d.statut!=="brouillon"),"");return s};
    h+='<div class="pr-t">'+st.T.map(t=>{const s=own(t.k);return '<div class="pr-r lv'+Math.min(t.lvl,4)+'"'+(t.lvl>1?' title="Recommandé par '+esc((kOf(t.via)||{}).nom||"")+'"':'')+'><span class="grow">'+(t.lvl>1?'<span class="pr-v" aria-hidden="true">↳</span>':'')+'<button type="button" class="lk" data-kopen="'+esc(t.k.id)+'">'+esc(t.k.nom)+'</button> '+tyTag(t.k.type)+'</span>'+
      '<span class="sub pr-m">'+(s.accM?'<b class="num">'+eur(s.accM)+'</b> signé':'')+(s.attM?(s.accM?' · ':'')+'<span class="num">'+eur(s.attM)+'</span> en attente':'')+(!s.accM&&!s.attM?'aucun devis':'')+'</span></div>'}).join("")+'</div>'}
  /* Devis prescrits pour des clients qui ne viennent pas de ce prescripteur */
  const inT=new Set(st.T.map(t=>t.k.id)),xd=st.dirL.filter(d=>!inT.has(d.compteId)).sort(dvSortD);
  if(xd.length)h+='<div class="pr-x"><span class="lbl">Devis prescrits sur d\'autres comptes</span>'+xd.slice(0,12).map(d=>{const kk=kOf(d.compteId);return '<button type="button" class="pr-d" data-dvid="'+esc(d.id)+'"><span class="pr-dl"><b>'+esc(kk?kk.nom:"Compte ?")+'</b><span class="sub">'+(d.date?fdate(d.date):"—")+(d.objet?' · '+esc(d.objet.slice(0,50)):'')+'</span></span><span class="pr-dr"><b class="num">'+eur(dvSum(d).tot)+'</b>'+dvPill(d)+'</span></button>'}).join("")+(xd.length>12?'<span class="sub">+ '+pl(xd.length-12,"autre devis","autres devis")+'</span>':'')+'</div>';
  return h+'</div>'}

/* Plan d'action : sur une ligne « Prescripteurs », chiffres de la prescription pour l'année du plan */
const PR_PAC_RE=/prescri|architect|maitr\w* d oeuvre|\bmoe\b|\bbet\b/;
function prPacKpis(p){if(!PR_PAC_RE.test(nh(p.element)))return "";
  const pln=S.plans.find(x=>x.id===p.planId)||{},m=String(pln.periode||pln.nom||"").match(/\b(20\d\d)\b/),y=m?m[1]:String(new Date().getFullYear());
  const D=S.devis.filter(d=>d.statut!=="brouillon"&&dvPresc(d)),s=prSum(D,y),act=new Set(D.filter(d=>(d.date||"").slice(0,4)===y||dAcc(d).slice(0,4)===y).map(dvPresc)).size;
  const nk=S.comptes.filter(k=>k.prescId&&kOf(k.prescId)&&String(k.creeLe||"").slice(0,4)===y).length;
  const solo=!p.campagnes.length&&!(p.secteurs||[]).length,ob=solo?Number(p.obj&&p.obj.ca)||0:0;
  const L=[["Prescripteurs actifs",act],["Comptes apportés",nk],["Devis prescrits",s.n],["CA signé apporté",eur(s.accM)+(ob?' / '+eur(ob):'')],["En attente",eur(s.attM)]];
  return '<div class="pks pr-pks"><div class="pk"><span><b>Prescription '+y+'</b></span><b></b></div>'+L.map(([l,v])=>'<div class="pk"><span>'+l+'</span><b>'+v+'</b></div>').join("")+
    (ob?'<div class="pbar"><i'+(s.accM>=ob?' class="ok"':'')+' style="width:'+Math.min(100,Math.round(s.accM/ob*100))+'%"></i></div>':'')+'</div>'}

/* Analyse des devis : tableau des prescripteurs pour l'année affichée */
function prAnalyse(y){const L=prList();if(!L.length)return "";
  const R=L.map(k=>{const st=prStats(k.id,y);return {k,st,tot:st.dir.accM+st.ind.accM}});
  const act=R.filter(r=>r.st.dir.n||r.st.dir.acc||r.st.dir.att||r.st.ind.acc||r.st.ind.att||r.st.T.length).sort((a,b)=>b.tot-a.tot||(b.st.dir.attM+b.st.ind.attM)-(a.st.dir.attM+a.st.ind.attM)||a.k.nom.localeCompare(b.k.nom,"fr"));
  const idle=R.length-act.length,D=S.devis.filter(d=>d.statut!=="brouillon"&&dvPresc(d)),s=prSum(D,y);
  const accY=S.devis.reduce((a,d)=>d.statut==="accepte"&&dAcc(d).slice(0,4)===y?a+dvSum(d).tot:a,0);
  let h='<div class="panel pr-an"><div class="ph"><h2>Prescripteurs '+y+'</h2><span class="sub">'+pl(act.length,"prescripteur actif","prescripteurs actifs")+(idle?' · '+pl(idle,"prescripteur","prescripteurs")+' sans affaire apportée':'')+'</span></div>'+
    '<p class="hint" style="margin:-4px 0 0">Signé apporté '+y+' : <b>'+eur(s.accM)+'</b>'+(accY?' · '+Math.round(s.accM/accY*100)+' % des devis acceptés de l\'année':'')+' · en attente aujourd\'hui : '+eur(s.attM)+'. « Par ses recommandés » : ce qu\'ont apporté à leur tour les comptes qu\'il vous a recommandés. Cliquez une ligne pour ouvrir le prescripteur.</p>';
  if(!act.length)return h+'<p class="hint">Aucun devis ni compte apporté pour l\'instant : renseignez « Recommandé par » sur les fiches compte, ou « Prescrit par » sur les devis.</p></div>';
  h+='<div class="list-wrap" style="border:0"><table class="tbl an-t pr-tb"><thead><tr><th>Prescripteur</th><th class="r">Comptes apportés</th><th class="r">Devis '+y+'</th><th class="r">Signé '+y+'</th><th class="r">Par ses recommandés</th><th class="r">En attente</th><th class="r">Transfo</th></tr></thead><tbody>'+
    act.slice(0,60).map(r=>{const st=r.st;return '<tr data-kid="'+esc(r.k.id)+'" tabindex="0"><td><b>'+esc(r.k.nom)+'</b> '+tyTag(r.k.type)+'</td><td class="r num">'+st.n1+(st.n2?' <span class="sub">+ '+st.n2+'</span>':'')+'</td><td class="r num">'+(st.dir.n||"—")+'</td>'+
      '<td class="r num"><b>'+(st.dir.accM?eur(st.dir.accM):"—")+'</b></td><td class="r num">'+(st.ind.accM?eur(st.ind.accM):"—")+'</td><td class="r num">'+(st.dir.attM+st.ind.attM?eur(st.dir.attM+st.ind.attM):"—")+'</td><td class="r num">'+prTx(st.dir)+'</td></tr>'}).join("")+
    '</tbody></table></div>'+(act.length>60?'<p class="hint">+ '+pl(act.length-60,"autre prescripteur","autres prescripteurs")+'</p>':'');
  return h+'</div>'}

/* V4.2.5 · Prescripteur au sens large : type Prescripteur, typologie Prescripteur, segment « (prescripteur) »,
   ou compte qui a recommandé un compte ou apporté un devis. Sert à la vue Comptes › Prescripteurs, à Analyse et à la liste de choix. */
function prIs(k){if(!k)return false;
  if(k.type==="Prescripteur"||nh(k.typologie)==="prescripteur"||/prescripteur/.test(nh(k.segment)))return true;
  const X=prIX();return X.rec.has(k.id)||X.dv.has(k.id)}
/* CA signé d'un compte pour la vue Prescripteurs : devis acceptés (devis, bons de commande et factures importés) du compte,
   plus ceux des clients qu'il a recommandés, directement ou en chaîne. cm : ne garde que les devis de ce commercial (apporteur du devis).
   Pour une tête de groupe : somme du groupe et de ses sites, chaque devis compté une seule fois. */
function prCA(k,cm){const L=isGrp(k)?[k].concat(sitesOf(k.id)):[k],r={fact:0,own:0,ap:0,n:0},seen=new Set(),
  ok=d=>d.statut==="accepte"&&!seen.has(d.id)&&(!cm||d.apporteur===cm),take=(d,key)=>{seen.add(d.id);r[key]+=dvSum(d).tot;r.n++};
  L.forEach(x=>{r.fact+=x.histo?hCA(x):caOf(x.id);dvOf(x.id).forEach(d=>{if(ok(d))take(d,"own")})});
  L.forEach(x=>{const st=prStats(x.id,"");st.dirL.concat(st.indL).forEach(d=>{if(ok(d))take(d,"ap")})});
  r.sg=r.own+r.ap;return r}
/* Cellule « CA signé » d'une ligne de la liste des comptes (vue Prescripteurs) */
function prCell(k,cm){const c=prCA(k,cm);if(!c.sg)return '<td class="r num"><span class="sub">—</span></td>';
  return '<td class="r num"><b>'+eur(c.sg)+'</b><div class="sub">'+pl(c.n,"devis","devis")+(c.ap?' · dont '+eur(c.ap)+' via ses recommandés':'')+(isGrp(k)?' · ensemble du groupe':'')+'</div></td>'}

/* Comptes : vue « Apportés par un prescripteur » */
if(!KV.some(x=>x[0]==="presc"))KV.push(["presc","Apportés par un prescripteur",k=>!!(k.prescId&&k.prescId!==k.id&&kOf(k.prescId))]);

document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("button[data-prnew]");if(!t)return;e.stopPropagation();
  const p=kOf(t.dataset.prnew);if(!p)return;openCompte(null,{prescId:p.id,type:"Prospect"});toast("Nouveau compte recommandé par « "+p.nom+" »")});
