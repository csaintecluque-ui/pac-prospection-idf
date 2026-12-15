/* Registre · CSC — Liste des comptes, fiche compte, cibles et campagnes
   Fichier 4/18 : les fichiers se chargent dans l'ordre et partagent leurs déclarations. */
"use strict";

/* ================= V3 · Comptes et fiche compte ================= */
const KV=[["prosp","En prospection",k=>cibOf(k.id).length>0],["Client existant","Clients existants",k=>k.type==="Client existant"],["Prospect","Prospects",k=>k.type==="Prospect"],["Prescripteur","Prescripteurs",k=>prIs(k)],
  ["retard","Action en retard",k=>{const n=nextOf(k.id);return !!(n&&n.date&&n.date<todayISO())}],["sans","Sans prochaine action",k=>!nextOf(k.id)&&cibOf(k.id).some(isActive)],["perdus","Clients perdus",k=>!!k.histo&&(k.histo.st==="perdu"||k.histo.st==="relance")],["devis","Devis en attente",k=>!!k.histo&&k.histo.dv.n>0],["contrat","Contrat cadre",k=>!!k.contrat],["groupes","Groupes et sites",k=>!!grpOf(k)||isGrp(k)],["tous","Tous",()=>true]];
function kBase(){const U=UI.kv,words=nh(U.q).split(" ").filter(Boolean);
  return S.comptes.filter(k=>{if(U.sec&&secteurOf(k)!==U.sec)return false;if(U.fam&&famOf(k)!==U.fam)return false;if(U.dp&&k.dept!==U.dp)return false;if(U.ag&&k.agence!==U.ag)return false;if(U.ty&&k.type!==U.ty)return false;if(U.ca){const P=U.v==="Prescripteur",c=prCA(k,P?U.cm:"");if(P?!(c.sg>0):!(c.fact>0||c.sg>0))return false}
    if(words.length){const hay=nh([k.nom,grpName(k),k.ville,k.notes,k.typologie,k.segment,k.agence,k.apporteur,...ctOf(k.id).map(c=>c.nom+" "+c.mail)].join(" "));if(!words.every(w=>hay.includes(w)))return false}
    return true})}
function renderComptes(){
  const el=$("#view-comptes"),U=UI.kv,B=kBase(),v=KV.find(x=>x[0]===U.v)||KV[0],L=B.filter(v[2]);
  /* Groupes : dès qu'un site est dans la vue, son groupe l'est aussi (même sans correspondre au filtre) et ses sites se rangent dessous */
  const inL=new Set(L.map(k=>k.id)),LT=L.slice();L.forEach(k=>{const g=grpOf(k);if(g&&!inL.has(g.id)&&!LT.includes(g))LT.push(g)});
  const nxt=new Map(),lst=new Map();LT.forEach(k=>{nxt.set(k.id,nextOf(k.id));lst.set(k.id,lastOf(k.id))});
  /* Ligne d'un groupe : prochaine action et dernière activité de l'ensemble groupe + sites (tri et affichage) */
  LT.forEach(k=>{if(!isGrp(k))return;sitesOf(k.id).forEach(s=>{const n=nextOf(s.id),l=lastOf(s.id),cn=nxt.get(k.id),cl=lst.get(k.id);
    if(n&&(!cn||aSort(n,cn)<0))nxt.set(k.id,Object.assign({},n,{_site:s.nom}));if(l&&(!cl||l.date>cl.date))lst.set(k.id,Object.assign({},l,{_site:s.nom}))})});
  const so=U.sort;
  LT.sort((a,b)=>{if(so==="name")return a.nom.localeCompare(b.nom,"fr");
    if(so==="last"){const x=lst.get(a.id),y=lst.get(b.id);return ((y&&y.date)||"").localeCompare((x&&x.date)||"")||a.nom.localeCompare(b.nom,"fr")}
    if(so==="ca"){const yp=String(new Date().getFullYear()-1),sc=k=>k.histo?hCA(k)+hCA(k,yp):caOf(k.id);return sc(b)-sc(a)||a.nom.localeCompare(b.nom,"fr")}
    if(so==="sg"){if(!LT.sgM)LT.sgM=new Map(LT.map(x=>[x.id,prCA(x,U.cm).sg]));return (LT.sgM.get(b.id)||0)-(LT.sgM.get(a.id)||0)||a.nom.localeCompare(b.nom,"fr")}
    if(so==="devis")return ((b.histo&&b.histo.dv.m)||0)-((a.histo&&a.histo.dv.m)||0)||a.nom.localeCompare(b.nom,"fr");
    const x=nxt.get(a.id),y=nxt.get(b.id);return ((x&&x.date)||(x?"9998":"9999")).localeCompare((y&&y.date)||(y?"9998":"9999"))||a.nom.localeCompare(b.nom,"fr")});
  const uniq=f=>[...new Set(S.comptes.map(f).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"fr"));
  let h=pageH("Suivi de prospection","Comptes",pl(S.comptes.length,"compte")+" · "+pl(S.contacts.length,"contact")+" · "+pl(S.comptes.filter(k=>cibOf(k.id).length).length,"compte")+" en prospection",
    '<button class="btn ghost" type="button" data-act="kimport">Importer</button><button class="btn ghost" type="button" data-act="kenr" title="Extraire les comptes à compléter, puis réintégrer les compléments">Compléter les infos</button><button class="btn ghost" type="button" data-msopen="kv" title="Toutes les adresses e-mail des contacts des comptes affichés, à filtrer par typologie, puis à copier">Copier des adresses</button><button class="btn ghost" type="button" data-act="kqual" title="Comptes en double malgré les variantes d\'écriture, SIRET à vérifier">Qualité des comptes</button><button class="btn ghost" type="button" data-act="export">Exporter / Excel</button><button class="btn primary" type="button" data-knew="1">'+I_PLUS+'Nouveau compte</button>');
  h+='<div class="chips">'+KV.map(([k,l,fn])=>'<button type="button" class="chip" data-kv="'+esc(k)+'" aria-pressed="'+(U.v===k)+'">'+esc(l)+'<span class="n num">'+B.filter(fn).length+'</span></button>').join("")+'</div>';
  h+='<div class="filters" style="grid-template-columns:minmax(0,2fr) repeat('+(U.v==="Prescripteur"?8:7)+',minmax(0,1fr))"><div class="field-s"><label for="kQ">Rechercher</label><input type="search" id="kQ" value="'+esc(U.q)+'" placeholder="Compte, ville, contact, e-mail, notes…"></div>'+
    '<div class="field-s"><label for="kSec">Secteur</label><select id="kSec" data-kf="sec"><option value="">Tous</option>'+uniq(secteurOf).map(s=>'<option'+(U.sec===s?' selected':'')+'>'+esc(s)+'</option>').join("")+'</select></div>'+
    '<div class="field-s"><label for="kFam">Famille</label><select id="kFam" data-kf="fam"><option value="">Toutes</option>'+FAMILLES.map(([c,n])=>'<option value="'+c+'"'+(U.fam===c?' selected':'')+'>'+esc(n)+'</option>').join("")+'</select></div>'+
    '<div class="field-s"><label for="kDp">Département</label><select id="kDp" data-kf="dp"><option value="">Tous</option>'+DEPTS.filter(([d])=>d===U.dp||S.comptes.some(k=>k.dept===d)).map(([d,n])=>'<option value="'+d+'"'+(U.dp===d?' selected':'')+'>'+esc(d+" · "+n)+'</option>').join("")+'</select></div>'+
    '<div class="field-s"><label for="kAg">Agence</label><select id="kAg" data-kf="ag"><option value="">Toutes</option>'+uniq(k=>k.agence).map(s=>'<option'+(U.ag===s?' selected':'')+'>'+esc(s)+'</option>').join("")+'</select></div>'+
    '<div class="field-s"><label for="kTy">Type de compte</label><select id="kTy" data-kf="ty"><option value="">Tous</option>'+TYPES.map(t=>'<option'+(U.ty===t?' selected':'')+'>'+esc(t)+'</option>').join("")+'</select></div>'+
    '<div class="field-s"><label for="kCa">Chiffre d\'affaires</label><select id="kCa" data-kf="ca"><option value="">Tous</option><option value="1"'+(U.ca==="1"?' selected':'')+'>'+(U.v==="Prescripteur"?'Avec CA signé':'Avec CA seulement')+'</option></select></div>'+(U.v==="Prescripteur"?'<div class="field-s"><label for="kCm" title="Ne compter que les devis signés par ce commercial">Commercial</label><select id="kCm" data-kf="cm"><option value="">Tous</option>'+[...new Set(S.devis.filter(d=>d.statut==="accepte"&&d.apporteur).map(d=>d.apporteur))].sort((a,b)=>a.localeCompare(b,"fr")).map(n=>'<option'+(U.cm===n?' selected':'')+'>'+esc(n)+'</option>').join("")+'</select></div>':'')+
    '<div class="field-s"><label for="kSort">Trier par</label><select id="kSort" data-kf="sort"><option value="next"'+(so==="next"?' selected':'')+'>Prochaine action</option><option value="last"'+(so==="last"?' selected':'')+'>Dernière activité</option><option value="name"'+(so==="name"?' selected':'')+'>Nom</option><option value="ca"'+(so==="ca"?' selected':'')+'>CA facturé</option><option value="sg"'+(so==="sg"?' selected':'')+'>CA signé</option><option value="devis"'+(so==="devis"?' selected':'')+'>Devis en attente</option></select></div></div>';
  if(!L.length){h+=grpSugBar(U.v)+'<div class="list-wrap"><div class="empty"><h3>Aucun compte dans cette vue</h3><p>Changez de vue ou retirez un filtre.</p></div></div>';el.innerHTML=h;return}
  /* Groupes : les sites d'un groupe présent dans la liste se rangent sous lui (flèche pour les déplier) */
  const T=LT.filter(k=>!grpOf(k)),nHid=L.filter(k=>grpOf(k)).length,hasQ=!!String(U.q||"").trim();
  /* Ouvert : déplié à la main, ou automatiquement pendant une recherche qui trouve un de ses sites (sauf si replié à la main) */
  const kxOpen=k=>KXO.has(k.id)||(hasQ&&!KXC.has(k.id)&&sitesOf(k.id).some(s=>inL.has(s.id)));
  const isP=U.v==="Prescripteur",t=todayISO(),shown=T.slice(0,U.lim),gShown=shown.filter(isGrp),allOpen=gShown.length&&gShown.every(kxOpen);
  h+=grpSugBar(U.v);
  if(gShown.length)h+='<div class="kx-bar"><span class="sub">'+pl(gShown.length,"groupe")+' dans la liste · leurs sites se rangent sous la ligne du groupe</span><button type="button" class="more" data-kxall="1">'+(allOpen?'Tout replier':'Déplier tous les groupes')+'</button></div>';
  h+=(typeof kselBar==="function"?kselBar():"");
  h+='<div class="list-wrap"><table class="tbl"><thead><tr><th class="ksel-td"><label class="ksel" title="Tout cocher dans la liste"><input type="checkbox" data-kselall="1" aria-label="Cocher tous les comptes affichés"></label></th><th>Compte</th><th>Secteur</th><th>Contacts</th><th>Campagnes</th><th>Dernière activité</th><th>Prochaine action</th>'+(isP?'<th class="r" title="Devis acceptés (devis, bons de commande et factures importés) sur ce compte et sur les clients qu\'il a recommandés. Filtre « Commercial » : ne garde que les devis de Cyril ou d\'Abdelkader.">CA signé</th>':'<th class="r">CA facturé</th>')+'</tr></thead><tbody>'+
   shown.map(k0=>{const row=(k,sub)=>{const cts=ctOf(k.id),p=principal(k.id),cs=cibOf(k.id),n=nxt.has(k.id)?nxt.get(k.id):nextOf(k.id),la=lst.has(k.id)?lst.get(k.id):lastOf(k.id),ca=caOf(k.id);
    const SS=sub?[]:sitesOf(k.id),ns=SS.length,nIn=SS.filter(s=>inL.has(s.id)).length,op=ns&&kxOpen(k);
    return '<tr data-kid="'+esc(k.id)+'" tabindex="0"'+(sub?' class="k-site'+(inL.has(k.id)?'':' k-out')+'"'+(inL.has(k.id)?'':' title="Hors de cette vue"'):ns?' class="k-grp'+(op?' open':'')+'"':'')+'><td class="ksel-td"><label class="ksel"><input type="checkbox" data-ksel="'+esc(k.id)+'"'+(typeof KSEL!=="undefined"&&KSEL.has(k.id)?' checked':'')+' aria-label="Sélectionner '+esc(k.nom)+'"></label></td><td><div class="co">'+(ns?'<button type="button" class="kx" data-kx="'+esc(k.id)+'" aria-expanded="'+!!op+'" title="'+(op?'Replier':'Afficher')+' les '+ns+' sites" aria-label="'+(op?'Replier':'Afficher')+' les sites de '+esc(k.nom)+'">'+CHEV+'</button>':sub?'<span class="kx-l" aria-hidden="true"></span>':'')+'<b>'+esc(k.nom)+'</b>'+(ns?'<button type="button" class="kx-n" data-kx="'+esc(k.id)+'">'+pl(ns,"site")+(nIn&&nIn<ns?' · '+nIn+' dans cette vue':'')+'</button>':'')+'</div><div class="sub">'+tyTag(k.type)+grpListTag(k)+(k.contrat?'<span class="ty">Contrat cadre</span>':'')+(k.histo&&(k.histo.st==="perdu"||k.histo.st==="relance")?'<span class="ty" style="background:var(--bad-soft);color:var(--bad)">Perdu</span>':'')+(k.histo&&k.histo.dv.n?'<span class="ty" style="background:var(--warn-soft);color:var(--warn)">'+pl(k.histo.dv.n,"devis","devis")+'</span>':'')+(k.dept?'<span class="ty">'+esc(k.dept)+'</span>':'')+esc([k.ville,k.agence].filter(Boolean).join(" · "))+'</div></td>'+
     '<td class="sub" style="max-width:200px">'+esc(secteurOf(k)||"—")+'</td>'+
     '<td>'+(p?'<div style="font-size:13px">'+esc(p.nom||p.mail)+'</div>':'<span class="sub">—</span>')+(cts.length>1?'<div class="sub">+ '+(cts.length-1)+' autre'+(cts.length>2?'s':'')+'</div>':'')+'</td>'+
     '<td><div class="stp">'+(cs.length?cs.map(c=>'<span class="pill st-'+c.etape+'" title="'+esc(c.campagne)+'">'+esc(SL[c.etape])+'</span>').join(""):'<span class="sub">—</span>')+'</div></td>'+
     '<td>'+(la?'<div class="nx"><span class="d">'+fdate(la.date)+'</span><span class="l">'+esc(la.label)+(la._site?'<span class="kx-s">'+esc(la._site)+'</span>':'')+'</span></div>':'<span class="sub">—</span>')+'</td>'+
     '<td>'+(n?'<div class="nx"><span class="d'+(n.date&&n.date<t?' late':'')+'">'+esc(n.date?fdate(n.date):"Sans date")+'</span><span class="l">'+esc(n.objet||ALBL[n.type])+(n._site?'<span class="kx-s">'+esc(n._site)+'</span>':'')+'</span></div>':'<span class="sub">—</span>')+'</td>'+
     
     (isP?prCell(k,U.cm):'<td class="r num">'+(k.histo?eur(hCA(k))+'<div class="sub">'+k.histo.y0+' : '+eur(hCA(k,k.histo.y0))+'</div>':ca?eur(ca)+'<div class="sub">'+esc(k.antListe&&k.antListe.src||"liste clients")+'</div>':'<span class="sub">—</span>')+'</td>')+'</tr>'};
    return row(k0)+(isGrp(k0)&&kxOpen(k0)?sitesOf(k0.id).slice().sort((a,b)=>(inL.has(b.id)-inL.has(a.id))||byNom(a,b)).map(s=>row(s,true)).join(""):"")}).join("")+'</tbody></table></div>'+
   '<div class="pager">'+(T.length>shown.length?'<button class="btn" type="button" data-act="kmore">Afficher '+Math.min(150,T.length-shown.length)+' de plus</button>':'')+'<span class="sub">'+shown.length+' sur '+pl(T.length,"ligne")+(nHid?' · '+pl(nHid,"site")+' rangé'+(nHid>1?'s':'')+' sous '+(gShown.length>1?'leur groupe':'son groupe'):'')+'</span></div>';
  el.innerHTML=h;
}

/* ---------- Fiche compte ---------- */
const HF=[["","Tout"],["cr","Comptes rendus"],["rdv","RDV et visites"],["appel","Appels"],["mail","Mails"],["note","Notes"],["autre","Autres"]];
const hGroup=x=>x.mailing?"mail":isRdv(x.type)?"rdv":x.type==="appel"?"appel":x.type==="mail"?"mail":x.type==="note"?"note":"autre";
function renderCompte(){
  const el=$("#view-compte"),k=kOf(S.kid);
  if(!k){el.innerHTML=pageH('<button type="button" data-nav="comptes">Comptes</button>',"Compte introuvable","Ce compte a peut-être été fusionné ou supprimé.","");return}
  const t=todayISO(),cts=ctOf(k.id).slice().sort((a,b)=>(b.principal-a.principal)||String(a.nom).localeCompare(String(b.nom),"fr")),cs=cibOf(k.id),A=actOf(k.id);
  const open=A.filter(isOpen).sort(aSort),n=open[0],la=lastOf(k.id),ca=caOf(k.id);
  const hist=A.filter(a=>a.statut!=="afaire").map(a=>Object.assign({},a));
  grpHist(k,hist);hist.sort(aSortDesc);
  const hf=UI.histF,hm=(x,f)=>f==="cr"?!!x.cr:hGroup(x)===f,H=hist.filter(x=>!hf||hm(x,hf));
  let h='<div class="page-h"><div class="grow"><span class="crumb"><button type="button" data-nav="comptes">Comptes</button>›<span>Fiche compte</span></span></div></div>';
  h+='<div class="acc-h"><div class="acc-top"><div class="grow"><h2>'+esc(k.nom)+'</h2><div class="acc-tags">'+tyTag(k.type)+grpTags(k)+(secteurOf(k)?'<span class="tag bu">'+esc(secteurOf(k))+'</span>':'')+(k.dept?'<span class="ty">'+esc(dLabel(k.dept))+'</span>':'')+(k.ville?'<span class="sub">'+esc(k.ville)+'</span>':'')+(k.contrat?'<span class="tag bu">Contrat cadre</span>':'')+(FNOM[famOf(k)]?'<span class="sub">· '+esc(FNOM[famOf(k)])+'</span>':'')+(k.agence?'<span class="sub">· agence '+esc(k.agence)+'</span>':'')+'</div></div>'+
    '<div class="bar"><button class="btn" type="button" data-prep="'+esc(k.id)+'" title="Fiche imprimable : informations, contacts, devis, échanges, prospection">Préparer le RDV</button><button class="btn" type="button" data-swk="'+esc(k.id)+'" title="'+(S.swot.some(x=>x.portee==="compte"&&x.compteId===k.id)?"Ouvrir l\'analyse SWOT de ce compte":"Créer l\'analyse SWOT de ce compte : forces, faiblesses, opportunités, menaces")+'">'+I_SW+'SWOT</button>'+trNearBtn(k)+'<button class="btn" type="button" data-kedit="'+esc(k.id)+'">Modifier</button><button class="btn" type="button" data-ctnew="'+esc(k.id)+'">'+I_PLUS+'Contact</button><button class="btn" type="button" data-cibnew="'+esc(k.id)+'">'+I_PLUS+'Campagne</button>'+grpHeadBtn(k)+'<button class="btn primary" type="button" data-anew="visite" data-k="'+esc(k.id)+'">'+I_PLUS+'RDV</button></div></div>'+
    '<div class="acc-stats"><div><b class="'+(n&&n.date&&n.date<t?'late':'')+'">'+(n?esc(n.date?fdate(n.date):"Sans date"):"—")+'</b><span>'+(n?esc(n.objet||ALBL[n.type]):"Aucune action prévue")+'</span></div>'+
     '<div><b>'+(la?fdate(la.date):"—")+'</b><span>'+(la?"Dernier contact · "+esc(la.label):"Jamais contacté")+'</span></div>'+
     '<div><b>'+A.filter(a=>a.statut==="fait"&&a.type!=="note").length+'</b><span>actions réalisées · '+A.filter(a=>a.type==="visite"&&a.statut==="fait").length+' visite(s)</span></div>'+
     '<div><b>'+cs.length+'</b><span>'+(cs.length?esc(cs.map(c=>SL[c.etape]).join(", ")):"campagne")+'</span></div>'+
     (k.histo?'<div><b>'+eur(hCA(k))+'</b><span>CA facturé '+k.histo.y1+' · '+k.histo.y0+' : '+eur(hCA(k,k.histo.y0))+'</span></div>':'<div><b>'+(ca?eur(ca):"—")+'</b><span>CA connu'+(k.antListe&&k.antListe.src?' · '+esc(k.antListe.src):'')+'</span></div>')+'</div></div>';
  /* Colonne 1 : informations et contacts */
  const kv=(l,v)=>v?'<dt>'+l+'</dt><dd>'+v+'</dd>':'';
  const c1='<div class="panel"><div class="ph"><h2>Informations</h2><button type="button" class="more" data-kedit="'+esc(k.id)+'">Modifier</button></div><dl class="kvl">'+
     kv("Type",esc(k.type))+grpKv(k)+kv("Famille",esc(FNOM[famOf(k)]||"")+(famOf(k)&&!k.famille?' <span class="sub">(déduite)</span>':''))+kv("Segment",esc(k.segment))+kv("Typologie",esc(k.typologie)+(k.sousTypo&&k.sousTypo!==k.typologie?' · '+esc(k.sousTypo):''))+kv("Département",esc(dLabel(k.dept)))+kv("SIRET",esc(k.siret)+sirBadge(k.siret))+kv("Adresse",esc([k.adresse,[k.cp,k.ville].filter(Boolean).join(" ")].filter(Boolean).join(", ")))+
     kv("Téléphone",k.tel?'<a class="dl num" href="tel:'+esc(k.tel.replace(/[^\d+]/g,""))+'">'+esc(k.tel)+'</a>':"")+kv("Site web",k.web?'<a class="dl" href="'+esc(/^https?:/.test(k.web)?k.web:"https://"+k.web)+'" target="_blank" rel="noopener">'+esc(k.web)+'</a>':"")+
     kv("Agence",esc(k.agence))+kv("Apporteur",esc(k.apporteur))+prKv(k)+'</dl>'+(k.notes?'<p class="dnotes" style="border-top:1px solid var(--line);padding-top:10px">'+esc(k.notes)+'</p>':'<p class="hint">Aucune note. Ajoutez l\'organisation, le patrimoine, les contrats en place…</p>')+grpHint(k)+'</div>'+grpPanel(k)+
   '<div class="panel"><div class="ph"><h2>Contacts</h2><span class="sub num">'+cts.length+'</span><button type="button" class="more" data-ctnew="'+esc(k.id)+'">+ Ajouter</button></div>'+
    (cts.length?'<div class="cards">'+cts.map(c=>'<div class="ccard"><div class="nm">'+(c.principal?'<span class="star" title="Contact principal">★</span>':'')+esc(c.nom||"Sans nom")+'</div>'+(c.fonction?'<div class="sub">'+esc(c.fonction)+'</div>':'')+
      (c.tel?'<a class="dl num" href="tel:'+esc(c.tel.replace(/[^\d+]/g,""))+'">'+I_TEL+esc(c.tel)+'</a>':'')+(c.mail?'<a class="dl" href="mailto:'+esc(c.mail)+'" target="_blank" rel="noopener">'+I_MAIL+esc(c.mail)+'</a>':'')+(c.notes?'<div class="sub" style="white-space:pre-line">'+esc(c.notes)+'</div>':'')+
      '<button class="btn ghost ed" type="button" data-ctedit="'+esc(c.id)+'">Modifier</button></div>').join("")+'</div>':'<p class="hint">Aucun contact. Ajoutez vos interlocuteurs : ils seront proposés dans chaque action.</p>')+'</div>'+lkBlock("compte",k.id,"panel");
  /* Colonne 2 : à venir et historique */
  const c2='<div class="panel"><div class="ph"><h2>À venir</h2><span class="sub num">'+open.length+'</span></div>'+qBtns(k.id,cs.length===1?cs[0].id:"")+
     (open.length?'<div class="todo">'+open.map(a=>tItem(a,{noCompte:true,full:true})).join("")+'</div>':'<p class="hint">Aucune action prévue : planifiez un RDV, un appel ou un rappel.</p>')+'</div>'+
   '<div class="panel"><div class="ph"><h2>Antécédents de facturation</h2>'+(k.histo?'<span class="sub">import du '+fdate(k.histo.imp)+' · '+pl(k.histo.nb,"pièce")+'</span>':'')+'</div>'+histoHead(k)+'<div id="histoList"></div></div>'+
   '<div class="panel"><div class="ph"><h2>Historique</h2><span class="sub num">'+hist.length+'</span>'+grpHistBtn(k)+(H.some(x=>x.details||x.cr)?'<button type="button" class="more" data-act="tlall">'+(H.every(x=>!(x.details||x.cr||x.suite)||TLO.has((x.mailing?"m":"a")+x.id))?'Tout replier':'Tout déplier')+'</button>':'')+'</div>'+
    (hist.length?'<div class="chips echips">'+HF.filter(([f])=>!f||hist.some(x=>hm(x,f))).map(([f,l])=>'<button type="button" class="chip" data-hf="'+f+'" aria-pressed="'+(hf===f)+'">'+l+'<span class="n num">'+(f?hist.filter(x=>hm(x,f)).length:hist.length)+'</span></button>').join("")+'</div>':'')+
    (H.length?'<div class="tl">'+H.map(x=>tlItem(x,cs)).join("")+'</div>':'<p class="hint">'+(hist.length?'Rien pour ce filtre.':'Aucun échange enregistré. Les appels, RDV et mails faits apparaissent ici, avec les mails envoyés depuis le mailing.')+'</p>')+'</div>'+rsAccPanel(k);
  /* Colonne 3 : prospection, opportunités, antécédents des listes clients */
  const c3=prPanel(k)+dvAccPanel(k)+'<div class="panel"><div class="ph"><h2>Prospection</h2><button type="button" class="more" data-cibnew="'+esc(k.id)+'">+ Campagne</button></div>'+
    (cs.length?'<div class="cards">'+cs.map(c=>'<div class="cibc" data-cib="'+esc(c.id)+'"><div class="ctop"><span class="prio prio-'+esc(c.priorite)+'">'+esc(c.priorite)+'</span><span class="grow">'+esc(campShort(c))+'</span><span class="pill st-'+c.etape+'">'+esc(SL[c.etape])+'</span></div>'+
      '<div class="tags">'+c.prestations.map(p=>'<span class="tag" title="'+esc(PLABEL[p]||p)+'">'+esc(p)+'</span>').join("")+c.bu.map(b=>'<span class="tag bu">'+esc(b)+'</span>').join("")+'</div>'+
      '<div class="sub">'+esc([c.potentiel?"Potentiel "+eur(c.potentiel)+" / an":"",c.apporteur?"via "+c.apporteur:"",c.source].filter(Boolean).join(" · "))+'</div>'+
      (c.opp.creee?'<div class="kv">Opportunité : <b>'+esc(c.opp.statut)+(c.opp.montant?' · '+eur(c.opp.montant):'')+(c.opp.devis?' · '+esc(c.opp.devis):'')+'</b></div>':'')+(c.notes?'<div class="sub" style="white-space:pre-line;max-height:5.6em;overflow:hidden">'+esc(fmtNotes(c.notes))+'</div>':'')+'</div>').join("")+'</div>':'<p class="hint">Ce compte n\'est dans aucune campagne de prospection.</p>')+'</div>'+
   (k.antListe&&(k.antListe.mission||k.antListe.ca||k.antListe.nbFact)?'<div class="panel"><div class="ph"><h2>Antécédents</h2><span class="sub">'+esc(k.antListe.src||"Liste clients")+'</span></div>'+'<div class="sub" style="padding:2px 2px 6px">'+esc([k.antListe.mission?"Dernière mission : "+k.antListe.mission:"",k.antListe.ca?"CA "+eur(k.antListe.ca):"",k.antListe.nbFact?pl(k.antListe.nbFact,"facture"):""].filter(Boolean).join(" · "))+'</div></div>':'');
  h+='<div class="acc-grid"><div class="c1">'+c1+'</div><div class="c2">'+c2+'</div><div class="c3">'+c3+'</div></div>';
  el.innerHTML=h;if(k.histo)loadHisto(k.id);
}

/* ================= V3 · Cibles & campagnes (suivi de prospection) ================= */
const fmtNotes=t=>String(t||"").replace(/\s+·\s+(?=[A-ZÀ-Ý][^·:\n]{0,40}:)/g,"\n");
const startOfWeek=()=>mondayOf(todayISO());
const VIEWS=[
  {k:"actives",l:"Cibles actives",f:c=>isActive(c)},
  {k:"prioA",l:"Priorité A sans RDV",f:c=>c.priorite==="A"&&(c.etape==="a_qualifier"||c.etape==="cible")},
  {k:"relance",l:"Action en retard",f:c=>{const n=nextFor(c);return isActive(c)&&!!n&&!!n.date&&n.date<=todayISO()}},
  {k:"sans",l:"Sans prochaine action",f:c=>isActive(c)&&!nextFor(c)},
  {k:"visites",l:"RDV à venir (7 j)",f:c=>visitsOf(c).some(a=>a.statut==="afaire"&&a.date>=todayISO()&&a.date<=addDaysISO(7))},
  {k:"closes",l:"Clôturées",f:c=>!isActive(c)},
  {k:"toutes",l:"Toutes",f:()=>true}];
function filtered(){
  const v=VIEWS.find(x=>x.k===S.view)||VIEWS[0];
  const q=$("#q").value.trim().toLowerCase(),bu=$("#fBu").value,ag=$("#fAg").value,pr=$("#fPr").value;
  return S.cibles.filter(v.f).filter(c=>{
    if(bu&&!c.bu.includes(bu))return false;
    if(ag&&c.agence!==ag)return false;
    if(pr&&c.priorite!==pr)return false;
    const ty=$("#fTy").value;if(ty&&typeOf(c)!==ty)return false;
    const ca=$("#fCa").value;if(ca==="__"?!!c.campagne:(ca&&c.campagne!==ca))return false;
    const dp=$("#fDp").value;if(dp==="__"?!!c.dept:(dp&&c.dept!==dp))return false;
    if(q){const p=principal(c.compteId);const h=[c.compte,p&&p.nom,c.apporteur,c.campagne,c.agence,c.notes,secteurOf(kOf(c.compteId))].join(" ").toLowerCase();if(!h.includes(q))return false}
    return true;
  }).sort((a,b)=>{const k=$("#fSort").value;const na=nextFor(a),nb=nextFor(b);
    const byP=(a.priorite||"Z").localeCompare(b.priorite||"Z"),byN=((na&&na.date)||(na?"9998":"9999")).localeCompare((nb&&nb.date)||(nb?"9998":"9999")),byC=a.compte.localeCompare(b.compte,"fr");
    if(k==="dept")return (a.dept||"99").localeCompare(b.dept||"99")||byP||byC;
    if(k==="camp")return (a.campagne||"~").localeCompare(b.campagne||"~","fr")||(a.dept||"99").localeCompare(b.dept||"99")||byP||byC;
    if(k==="next")return byN||byP||byC;
    if(k==="name")return byC;
    if(k==="pot")return (Number(b.potentiel)||0)-(Number(a.potentiel)||0)||byP||byC;
    return byP||byN||byC});
}
function fillSelect(sel,opts,label){const cur=sel.value;sel.innerHTML='<option value="">'+label+'</option>'+opts.map(o=>'<option'+(o===cur?' selected':'')+'>'+esc(o)+'</option>').join("")}
const campShort=c=>(c.campagne?c.campagne.replace(/^PAC IDF – /,""):"Sans campagne");
function renderCampStrip(){const camps=campList(),cur=$("#fCa").value;
  const order=["a_qualifier","cible","rdv","visite","opportunite","gagne","sans_suite"],col={a_qualifier:"var(--grey)",cible:"var(--info)",rdv:"var(--warn)",visite:"var(--accent)",opportunite:"var(--opp-open)",gagne:"var(--ok)",sans_suite:"var(--bad)"};
  $("#camps").innerHTML=camps.length>1?camps.map(cp=>{const C=S.cibles.filter(c=>c.campagne===cp),n=C.length,v=C.reduce((s,c)=>s+visitsDone(c),0),o=C.filter(c=>c.opp.creee).length;
    return '<button type="button" class="camp" data-camp="'+esc(cp)+'" title="'+esc(cp)+'" aria-pressed="'+(cur===cp)+'"><b>'+esc(cp.replace(/^PAC IDF – /,""))+'</b><span class="cs"><span>'+pl(n,"cible")+'</span><span>'+pl(v,"visite")+'</span><span>'+pl(o,"opp.","opp.")+'</span></span><span class="bar5">'+order.map(k=>{const m=C.filter(c=>c.etape===k).length;return m?'<i style="width:'+(m/n*100)+'%;background:'+col[k]+'" title="'+esc(SL[k])+' : '+m+'"></i>':''}).join("")+'</span></button>'}).join(""):"";
  $("#camps").hidden=camps.length<2}
function renderCibles(){
  $("#views").innerHTML=VIEWS.map(v=>'<button type="button" class="chip" aria-pressed="'+(S.view===v.k)+'" data-view="'+v.k+'">'+esc(v.l)+'<span class="n num">'+S.cibles.filter(v.f).length+'</span></button>').join("");
  fillSelect($("#fBu"),BUS,"Toutes");
  {const sel=$("#fDp"),cur=sel.value;const used=[...new Set(S.cibles.map(c=>c.dept).filter(Boolean))].sort();
   sel.innerHTML='<option value="">Tous</option>'+used.map(d=>'<option value="'+esc(d)+'"'+(d===cur?' selected':'')+'>'+esc(dLabel(d))+' ('+S.cibles.filter(c=>c.dept===d).length+')</option>').join("")+(S.cibles.some(c=>!c.dept)?'<option value="__"'+(cur==="__"?' selected':'')+'>Non renseigné</option>':'');}
  {const sel=$("#fCa"),cur=sel.value;const used=campList();
   sel.innerHTML='<option value="">Toutes</option>'+used.map(x=>'<option value="'+esc(x)+'"'+(x===cur?' selected':'')+'>'+esc(x.replace(/^PAC IDF – /,""))+' ('+S.cibles.filter(c=>c.campagne===x).length+')</option>').join("")+(S.cibles.some(c=>!c.campagne)?'<option value="__"'+(cur==="__"?' selected':'')+'>Sans campagne</option>':'');}
  fillSelect($("#fAg"),[...new Set(S.cibles.map(c=>c.agence).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"fr")),"Toutes");
  const act=S.cibles.filter(isActive);
  $("#cibSub").textContent=pl(S.cibles.length,"cible")+" dans "+pl(new Set(S.cibles.map(c=>c.campagne).filter(Boolean)).size,"campagne")+" · "+act.length+" active"+(act.length>1?"s":"")+" · "+act.filter(c=>!nextFor(c)).length+" sans prochaine action";
  renderCampStrip();
  const ex=S.cibles.filter(c=>c.exemple).length,n=$("#exNote");
  if(ex){n.hidden=false;n.innerHTML='<b>'+ex+' fiche'+(ex>1?'s':'')+' d\'exemple</b> pour découvrir l\'outil. <button class="btn ghost" type="button" id="btnDelEx">Supprimer les exemples</button>'}else n.hidden=true;
  renderDupNote();
  renderList();
}
function renderList(){
  const w=$("#listWrap");
  if(!S.cibles.length){
    w.innerHTML='<div class="empty"><h3>Aucune cible pour l\'instant</h3><p>Une cible, c\'est un compte que vous travaillez dans une campagne de prospection : étape, priorité, diagnostics visés, potentiel, opportunité.</p><button class="btn primary" type="button" data-act="new">Créer une cible</button></div>';PICK.clear();pickSync();return}
  const rows=filtered();
  if(!rows.length){w.innerHTML='<div class="empty"><h3>Aucune cible dans cette vue</h3><p>Changez de vue ou retirez un filtre.</p></div>';PICK.clear();pickSync();return}
  const t=todayISO();
  const allOpen=rows.every(c=>S.open.has(c.id));
  {const vis=new Set(rows.map(c=>c.id));[...PICK].forEach(id=>{if(!vis.has(id))PICK.delete(id)})}
  w.innerHTML='<table><thead><tr><th class="pick"><label class="pickl"><input type="checkbox" data-pickall="1" aria-label="Tout sélectionner"></label></th><th class="tg"><button type="button" class="tgb" data-togall="1" aria-expanded="'+allOpen+'" title="'+(allOpen?'Tout replier':'Tout déplier')+'" aria-label="'+(allOpen?'Tout replier':'Tout déplier')+'">'+CHEV+'</button></th><th>Client</th><th>BU d\'origine</th><th>Diagnostics visés</th><th>Prio.</th><th>Étape</th><th>Prochaine action</th><th>Dernier contact</th><th class="r">Potentiel / an</th><th class="r">Visites</th></tr></thead><tbody>'+
  rows.map(c=>{
    const n=nextFor(c),late=n&&n.date&&n.date<t&&isActive(c),k=kOf(c.compteId),p=principal(c.compteId),la=lastOf(c.compteId);
    const nv=visitsDone(c);
    const op=S.open.has(c.id),has=!!(c.notes||p||actOf(c.compteId).length);
    const pk=PICK.has(c.id),cls=[op?"open":"",pk?"picked":""].filter(Boolean).join(" ");
    return '<tr data-id="'+esc(c.id)+'" tabindex="0"'+(cls?' class="'+cls+'"':'')+'><td class="pick"><label class="pickl"><input type="checkbox" data-pick="'+esc(c.id)+'" aria-label="Sélectionner '+esc(c.compte||"Sans nom")+'"'+(pk?' checked':'')+'></label></td><td class="tg"><button type="button" class="tgb'+(has?' has':'')+'" data-tog="'+esc(c.id)+'" aria-expanded="'+op+'" aria-label="'+(op?'Replier':'Déplier')+' : contact et notes" title="'+(has?'Contact, notes et actions':'Rien de renseigné')+'">'+CHEV+'</button></td><td><div class="co"><button type="button" class="lk" data-kopen="'+esc(c.compteId)+'" title="Ouvrir la fiche compte">'+esc(c.compte||"Sans nom")+'</button>'+(c.exemple?'<span class="ex">Exemple</span>':'')+lkClip("cible",c.id)+'</div><div class="sub">'+(k?tyTag(k.type)+' ':'')+(c.dept?'<span class="ty">'+esc(c.dept)+'</span> ':'')+esc([p&&p.nom,c.agence].filter(Boolean).join(" · "))+'</div></td>'+
    '<td><div class="tags">'+c.bu.map(b=>'<span class="tag bu">'+esc(b)+'</span>').join("")+'</div>'+(c.apporteur?'<div class="sub">via '+esc(c.apporteur)+'</div>':'')+'</td>'+
    '<td><div class="tags">'+c.prestations.map(p=>'<span class="tag" title="'+esc(PLABEL[p]||p)+'">'+esc(p)+'</span>').join("")+'</div></td>'+
    '<td><span class="prio prio-'+esc(c.priorite)+'">'+esc(c.priorite)+'</span></td>'+
    '<td><span class="pill st-'+c.etape+'">'+esc(SL[c.etape])+'</span></td>'+
    '<td>'+(n?'<div class="nx"><span class="d'+(late?' late':'')+'">'+esc(n.date?fdate(n.date):"Sans date")+'</span><span class="l">'+esc(n.objet||ALBL[n.type])+'</span></div>':'<span class="sub">—</span>')+'</td>'+
    '<td>'+(la?'<div class="nx"><span class="d">'+fdate(la.date)+'</span><span class="l">'+esc(la.label)+'</span></div>':'<span class="sub">—</span>')+'</td>'+
    '<td class="r num">'+(c.potentiel?eur(c.potentiel):'<span class="sub">—</span>')+'</td>'+
    '<td class="r num">'+nv+'</td></tr>'+(op?detRow(c):'')}).join("")+'</tbody></table>';
  pickSync();
}
function detRow(c){
  const kv=(l,v)=>v?'<div class="kv">'+l+' : <b>'+esc(v)+'</b></div>':'';
  const sibs=siblings(c),p=principal(c.compteId),cts=ctOf(c.compteId),k=kOf(c.compteId);
  const contactSib=sibs.length?'<div class="kv" style="margin-top:6px">Aussi dans :</div><div class="sib">'+sibs.map(x=>'<button type="button" data-open="'+esc(x.id)+'" title="'+esc(x.campagne||"Sans campagne")+'">'+esc(campShort(x))+'</button>').join("")+'</div>':'';
  const contact='<div class="dcol"><span class="lbl">Contact'+(cts.length>1?'s ('+cts.length+')':'')+'</span>'+
    (p?'<div class="co">'+esc(p.nom||p.mail)+'</div>'+(p.fonction?'<div class="sub">'+esc(p.fonction)+'</div>':'')+
      (p.tel?'<a class="dl num" href="tel:'+esc(p.tel.replace(/[^\d+]/g,""))+'">'+I_TEL+esc(p.tel)+'</a>':'')+(p.mail?'<a class="dl" href="mailto:'+esc(p.mail)+'" target="_blank" rel="noopener">'+I_MAIL+esc(p.mail)+'</a>':''):'<div class="sub">Aucun contact renseigné</div>')+
    '<div style="height:4px"></div>'+kv("Agence",c.agence)+kv("Apporteur",c.apporteur)+kv("Accompagnant",c.accompagnant)+kv("Secteur",secteurOf(k))+kv("Département",dLabel(c.dept))+contactSib+'</div>';
  const notes='<div class="dcol"><span class="lbl">Notes</span>'+(c.notes?'<p class="dnotes">'+esc(fmtNotes(c.notes))+'</p>':'<p class="sub" style="margin:0">Aucune note.</p>')+
    (c.etape==="sans_suite"&&c.motif?'<div class="kv">Motif sans suite : <b>'+esc(c.motif)+'</b></div>':'')+'</div>';
  const A=actOf(c.compteId).slice().sort((x,y)=>(isOpen(y)-isOpen(x))||(isOpen(x)?aSort(x,y):aSortDesc(x,y))),cut=t=>t.length>200?t.slice(0,200)+"…":t;
  const suivi='<div class="dcol"><span class="lbl">Actions du compte'+(A.length?' ('+A.length+')':'')+'</span>'+
    (A.length?A.slice(0,3).map(x=>'<div class="dv"><span class="num">'+(x.date?fdate(x.date):"Sans date")+'</span> · <b>'+esc(ESHORT[x.type]||x.type)+'</b> · '+esc(stLbl(x))+(x.resultat?' · '+esc(x.resultat):'')+(x.objet?'<p><b>'+esc(x.objet)+'</b></p>':'')+(x.details?'<p>'+esc(cut(x.details))+'</p>':'')+'</div>').join("")+(A.length>3?'<div class="sub">+ '+pl(A.length-3,"autre action","autres actions")+' dans la fiche compte</div>':''):'<p class="sub" style="margin:0">Aucune action.</p>')+
    (c.opp.creee?'<div class="kv" style="margin-top:4px">Opportunité Athena : <b>'+esc(c.opp.statut)+(c.opp.montant?' · '+eur(c.opp.montant):'')+(c.opp.devis?' · '+esc(c.opp.devis):'')+'</b></div>':'')+
    '<div class="dact"><button class="btn" type="button" data-open="'+esc(c.id)+'">Modifier la cible</button><button class="btn" type="button" data-kopen="'+esc(c.compteId)+'">Fiche compte</button><button class="btn ghost" type="button" data-anew="appel" data-k="'+esc(c.compteId)+'" data-c="'+esc(c.id)+'">'+I_EV.appel+'Appel</button><button class="btn ghost" type="button" data-anew="visite" data-k="'+esc(c.compteId)+'" data-c="'+esc(c.id)+'">'+I_EV.visite+'RDV</button><button class="btn ghost" type="button" data-copy="'+esc(c.id)+'">Copier vers une autre campagne</button></div></div>';
  return '<tr class="det" data-det="'+esc(c.id)+'"><td colspan="11"><div class="det-in">'+contact+notes+suivi+'</div></td></tr>';
}
function toggleRow(id,force){
  const tr=document.querySelector('#listWrap tr[data-id="'+CSS.escape(id)+'"]');if(!tr)return;
  const op=force==null?!S.open.has(id):force;if(op===S.open.has(id))return;
  const c=S.cibles.find(x=>x.id===id);if(!c)return;
  const b=tr.querySelector("[data-tog]");
  if(op){S.open.add(id);tr.classList.add("open");tr.insertAdjacentHTML("afterend",detRow(c))}
  else{S.open.delete(id);tr.classList.remove("open");const d=tr.nextElementSibling;if(d&&d.matches("tr.det"))d.remove()}
  if(b){b.setAttribute("aria-expanded",String(op));b.setAttribute("aria-label",(op?"Replier":"Déplier")+" : contact et notes")}
  const all=document.querySelector("#listWrap [data-togall]");if(all){const ao=[...document.querySelectorAll("#listWrap tr[data-id]")].every(r=>S.open.has(r.dataset.id));all.setAttribute("aria-expanded",String(ao));const l=ao?"Tout replier":"Tout déplier";all.title=l;all.setAttribute("aria-label",l)}
}
function siblings(c){return S.cibles.filter(x=>x.id!==c.id&&x.compteId===c.compteId).sort((a,b)=>(a.campagne||"").localeCompare(b.campagne||"","fr"))}

/* ---------- Sélection multiple (cases à cocher) : classer sans suite, retirer de la campagne, supprimer ---------- */
/* La sélection ne porte que sur les lignes affichées : changer de vue ou de filtre retire les cibles masquées */
const PICK=new Set();let PICKLAST="",PICKARM="",PICKUNDO=null;
const I_X='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg>';
const pickVis=()=>[...document.querySelectorAll("#listWrap input[data-pick]")].map(x=>x.dataset.pick);
const pickRows=()=>{const v=new Set(pickVis());return S.cibles.filter(c=>PICK.has(c.id)&&v.has(c.id))};
function pickClick(e){const i=e.target;if(!i.matches||!i.matches("input[data-pick],input[data-pickall]"))return;
  const vis=pickVis();
  if(i.dataset.pickall){vis.forEach(id=>i.checked?PICK.add(id):PICK.delete(id));PICKLAST=""}
  else{const id=i.dataset.pick,on=i.checked;
    /* Maj+clic : toute la plage depuis la dernière case cochée */
    if(e.shiftKey&&PICKLAST&&PICKLAST!==id&&vis.includes(PICKLAST)){const a=vis.indexOf(PICKLAST),b=vis.indexOf(id);vis.slice(Math.min(a,b),Math.max(a,b)+1).forEach(x=>on?PICK.add(x):PICK.delete(x))}
    else on?PICK.add(id):PICK.delete(id);
    PICKLAST=id}
  PICKARM="";PICKUNDO=null;pickSync()}
function pickSync(){
  document.querySelectorAll("#listWrap input[data-pick]").forEach(x=>{const on=PICK.has(x.dataset.pick);x.checked=on;const tr=x.closest("tr");if(tr)tr.classList.toggle("picked",on)});
  const all=document.querySelector("#listWrap input[data-pickall]");
  if(all){const vis=pickVis(),n=vis.filter(id=>PICK.has(id)).length,full=!!n&&n===vis.length,l=full?"Tout désélectionner":"Tout sélectionner ("+vis.length+")";
    all.checked=full;all.indeterminate=n>0&&!full;all.setAttribute("aria-label",l);all.parentNode.title=l+" · Maj+clic sur une case : sélectionne toute la plage"}
  pickBar()}
function pickBar(){const b=$("#pickBar");if(!b)return;
  const C=pickRows();
  if(!C.length&&PICKARM)PICKARM="";
  if(!C.length&&!PICKUNDO){b.hidden=true;b.innerHTML="";return}
  b.hidden=false;
  if(!C.length){b.innerHTML='<span class="pb-n grow">'+esc(PICKUNDO.txt)+'</span><button class="btn" type="button" data-pk="undo">Annuler</button><button class="btn ghost pb-x" type="button" data-pk="close" title="Fermer" aria-label="Fermer">'+I_X+'</button>';return}
  const n=C.length,na=C.filter(isActive).length,nc=C.filter(c=>c.campagne).length,o=C.filter(c=>c.opp.creee).length,v=C.filter(c=>visitsDone(c)>0).length;
  const risk=[o?pl(o,"avec opportunité","avec opportunité"):"",v?pl(v,"visitée","visitées"):""].filter(Boolean).join(" et ");
  const head='<span class="pb-n grow"><b>'+pl(n,"cible sélectionnée","cibles sélectionnées")+'</b>'+(risk?'<span class="pb-s">dont '+risk+'</span>':'')+'</span>';
  if(PICKARM==="ss"){b.innerHTML=head+'<label class="pb-m"><span>Motif sans suite</span><select id="pkMotif">'+opts(MOTIFS.slice(),"","Choisir un motif")+'</select></label>'+
    '<button class="btn" type="button" data-pk="back">Retour</button><button class="btn primary" type="button" data-pk="ssgo">Classer '+pl(na,"cible","cibles")+' sans suite</button>';return}
  b.innerHTML=head+
    '<button class="btn" type="button" data-pk="ss"'+(na?'':' disabled')+' title="'+(na?'Étape « Sans suite » avec un motif : la cible quitte les cibles actives, son historique reste':'Aucune cible active dans la sélection')+'">Classer sans suite</button>'+
    '<button class="btn" type="button" data-pk="camp"'+(nc?'':' disabled')+' title="'+(nc?'Les cibles restent, en « Sans campagne »':'Aucune campagne sur ces cibles')+'">Retirer de la campagne</button>'+
    '<button class="btn danger'+(PICKARM==="del"?' armed':'')+'" type="button" data-pk="del" title="Supprime les cibles ; les comptes, contacts et actions sont conservés">'+(PICKARM==="del"?'Confirmer la suppression':'Supprimer')+'</button>'+
    '<button class="btn ghost pb-x" type="button" data-pk="none" title="Tout désélectionner (Échap)" aria-label="Tout désélectionner">'+I_X+'</button>'}
async function pickAct(k){
  if(k==="undo"){await pickUndo();return}
  if(k==="close"){PICKUNDO=null;pickBar();return}
  if(k==="none"){PICK.clear();PICKARM="";PICKLAST="";pickSync();return}
  if(k==="back"){PICKARM="";pickBar();return}
  if(!S.writable){toast("Modification impossible ici : ouvrez Registre en pleine page.");return}
  const C=pickRows();if(!C.length)return;
  if(k==="del"&&PICKARM!=="del"){PICKARM="del";pickBar();const b=document.querySelector('#pickBar [data-pk="del"]');if(b)b.focus({preventScroll:true});return}
  if(k==="ss"){PICKARM="ss";pickBar();const s=$("#pkMotif");if(s)s.focus({preventScroll:true});return}
  const u={kind:k,cibles:[],acts:[],after:{}};let T,txt;
  if(k==="del"){T=C;const ids=new Set(T.map(c=>c.id));u.cibles=T.map(clone);
    S.actions.forEach(a=>{if(ids.has(a.cibleId)){u.acts.push([a.id,a.cibleId]);a.cibleId=""}});
    if(!(await bulkApply([],[...ids])))return;ids.forEach(id=>S.open.delete(id));
    txt=pl(T.length,"cible supprimée","cibles supprimées")+" · comptes, contacts et actions conservés."}
  else{let patch;
    if(k==="ssgo"){const m=($("#pkMotif")||{}).value;if(!m){toast("Choisissez un motif sans suite.");const s=$("#pkMotif");if(s)s.focus({preventScroll:true});return}
      T=C.filter(isActive);patch={etape:"sans_suite",motif:m};txt=pl(T.length,"cible classée","cibles classées")+" sans suite ("+m+")."}
    else if(k==="camp"){T=C.filter(c=>c.campagne);patch={campagne:""};txt=pl(T.length,"cible retirée","cibles retirées")+" de la campagne : "+(T.length>1?"elles restent":"elle reste")+" en « Sans campagne »."}
    else return;
    if(!T.length)return;
    u.cibles=T.map(clone);const saves=T.map(c=>Object.assign(clone(c),patch));
    if(!(await bulkApply(saves,[])))return;saves.forEach(c=>{u.after[c.id]=c.majLe})}
  u.txt=txt;PICK.clear();PICKARM="";PICKLAST="";PICKUNDO=u;renderCibles()}
/* Annuler : ne remet que les cibles qui n'ont pas été modifiées (ou recréées) depuis */
async function pickUndo(){const u=PICKUNDO;if(!u)return;PICKUNDO=null;
  const saves=[];let skip=0;
  u.cibles.forEach(c=>{const cur=S.cibles.find(x=>x.id===c.id);
    if(u.kind==="del"?!!cur:(!cur||cur.majLe!==u.after[c.id])){skip++;return}
    saves.push(clone(c))});
  if(u.kind==="del"){const back=new Set(saves.map(c=>c.id));u.acts.forEach(([aid,cid])=>{if(!back.has(cid))return;const a=S.actions.find(x=>x.id===aid);if(a&&!a.cibleId)a.cibleId=cid})}
  if(saves.length&&!(await bulkApply(saves,[]))){toast("Annulation impossible pour le moment.");return}
  renderCibles();toast(saves.length?"Opération annulée"+(skip?" ("+pl(skip,"cible modifiée","cibles modifiées")+" depuis, laissée"+(skip>1?"s":"")+" telle"+(skip>1?"s":"")+")":""):"Rien à annuler : les cibles ont été modifiées depuis.")}
document.addEventListener("keydown",e=>{if(e.key!=="Escape"||S.tab!=="cibles"||!$("#drawer").hidden||!$("#modal").hidden)return;
  if(PICKARM&&pickRows().length){PICKARM="";pickBar();return}
  if(PICK.size){PICK.clear();PICKLAST="";pickSync()}});
/* Maj+clic sur une case : pas de sélection de texte entre les deux clics */
document.addEventListener("mousedown",e=>{if(e.shiftKey&&e.target.closest&&e.target.closest("#listWrap .pickl"))e.preventDefault()});

/* ---------- Fiche cible (panneau latéral) ---------- */
let D=null,isNew=false,delArmed=false;
function openDrawer(id,preset){
  const src=id?S.cibles.find(c=>c.id===id):null;
  isNew=!src;D=src?clone(src):Object.assign(blank(),{id:uid(),creeLe:now()},preset||{});
  const k=kOf(D.compteId);if(k){D.compte=k.nom;if(isNew&&!D.dept)D.dept=k.dept}
  D._k={type:k?k.type:"Prospect",segment:k?k.segment:""};D._ct={nom:"",fonction:"",tel:"",mail:""};
  delArmed=false;$("#drawer").classList.add("wide");drawDrawer();$("#scrim").hidden=false;$("#drawer").hidden=false;
  const db=document.querySelector("#drawer .db");if(db)db.scrollTop=0;
  setTimeout(()=>{const f=$("#d-compte");if(f&&isNew&&!D.compteId)f.focus({preventScroll:true})},30);
}
function closeDrawer(){$("#scrim").hidden=true;$("#drawer").hidden=true;$("#drawer").classList.remove("wide");D=null;P=null;CP=null;PIMP=null;DUP=null;IMP=null;CG=null;CI=null}
function opts(list,cur,empty){if(cur&&!list.includes(cur))list=list.concat([cur]);return (empty!=null?'<option value="">'+esc(empty)+'</option>':'')+list.map(o=>'<option'+(o===cur?' selected':'')+'>'+esc(o)+'</option>').join("")}
function checks(name,list,sel,lab){return '<div class="checks">'+list.map(it=>{const v=Array.isArray(it)?it[0]:it,l=Array.isArray(it)?it[0]+" · "+it[1]:it;return '<label><input type="checkbox" data-arr="'+name+'" value="'+esc(v)+'"'+(sel.includes(v)?' checked':'')+'>'+esc(lab?lab(it):l)+'</label>'}).join("")+'</div>'}
function drawDrawer(){
  const c=D,k=kOf(c.compteId);
  const db0=document.querySelector("#drawer .db"),prevTop=$("#drawer").hidden||!db0?0:db0.scrollTop;
  const agences=[...new Set(S.cibles.map(x=>x.agence).filter(Boolean))];
  const camps=[...new Set([CAMPAGNE_DEF,...S.cibles.map(x=>x.campagne).filter(Boolean)])];
  const cts=k?ctOf(k.id):[],A=k?actOf(k.id):[],open=A.filter(isOpen).sort(aSort),done=A.filter(a=>!isOpen(a)).sort(aSortDesc);
  $("#drawer").innerHTML=
  '<div class="dh"><div class="grow"><span class="lbl">'+(isNew?"Nouvelle cible":"Cible · "+esc(campShort(c)))+'</span><h2 id="dTitle">'+esc(c.compte||"Compte à renseigner")+'</h2></div>'+(k?'<button class="btn" type="button" data-kopen="'+esc(k.id)+'">Fiche compte</button>':'')+'<button class="btn ghost" type="button" data-act="close" aria-label="Fermer">Fermer</button></div>'+
  '<div class="db"><form id="dForm" class="fgrid" onsubmit="return false">'+
  '<div class="fcol">'+
   '<fieldset><legend>Compte</legend>'+
    (k?'<div class="ccard" style="padding-right:12px"><div class="nm" style="padding-right:0">'+esc(k.nom)+'</div><div class="sub">'+esc([k.ville,k.agence?"agence "+k.agence:""].filter(Boolean).join(" · ")||"Compte existant")+'</div></div>'
      :'<div class="f"><label class="lbl" for="d-compte">Compte <span class="req">*</span></label><input type="text" id="d-compte" data-k="compte" list="kList" value="'+esc(c.compte)+'" placeholder="Nom exact du compte dans Athena" autocomplete="off">'+comptesDL()+'<p class="hint">Choisissez un compte existant, ou tapez un nouveau nom : le compte sera créé.</p></div>')+
    '<div class="f"><span class="lbl">Type de compte</span><div class="seg" role="group" aria-label="Type de compte">'+TYPES.map(ty=>'<button type="button" data-type="'+esc(ty)+'" aria-pressed="'+(c._k.type===ty)+'">'+esc(ty)+'</button>').join("")+'</div></div>'+
    '<div class="row"><div class="f"><label class="lbl" for="d-segment">Segment</label><select id="d-segment">'+opts(SEGMENTS,c._k.segment,"—")+'</select></div><div class="f"><label class="lbl" for="d-dept">Département (campagne)</label><select id="d-dept" data-k="dept"><option value="">—</option>'+DEPTS.map(([d,n])=>'<option value="'+d+'"'+(c.dept===d?' selected':'')+'>'+esc(d+" · "+n)+'</option>').join("")+'</select></div></div>'+
    (k?'<div class="f"><span class="lbl">Contacts du compte</span>'+(cts.length?'<div class="mini">'+cts.map(x=>'<div class="mi"><div class="grow"><b style="font-weight:500">'+(x.principal?'★ ':'')+esc(x.nom||x.mail)+'</b><div class="sub">'+esc([x.fonction,x.tel,x.mail].filter(Boolean).join(" · "))+'</div></div><button class="btn ghost" type="button" data-ctedit="'+esc(x.id)+'">Modifier</button></div>').join("")+'</div>':'<p class="hint">Aucun contact.</p>')+'<button class="btn" type="button" data-ctnew="'+esc(k.id)+'" style="align-self:flex-start">'+I_PLUS+'Contact</button></div>'
      :'<div class="row"><div class="f"><label class="lbl" for="dc-nom">Contact (facultatif)</label><input type="text" id="dc-nom" value="'+esc(c._ct.nom)+'"></div><div class="f"><label class="lbl" for="dc-fon">Fonction</label><input type="text" id="dc-fon" value="'+esc(c._ct.fonction)+'"></div></div><div class="row"><div class="f"><label class="lbl" for="dc-tel">Téléphone</label><input type="tel" id="dc-tel" value="'+esc(c._ct.tel)+'"></div><div class="f"><label class="lbl" for="dc-mail">E-mail</label><input type="email" id="dc-mail" value="'+esc(c._ct.mail)+'"></div></div>')+
   '</fieldset>'+
   '<fieldset><legend>Origine</legend>'+
    '<div class="f"><span class="lbl">BU d\'origine</span>'+checks("bu",BUS,c.bu)+'</div>'+
    '<div class="row"><div class="f"><label class="lbl" for="d-apporteur">Apporteur interne</label><input type="text" id="d-apporteur" data-k="apporteur" value="'+esc(c.apporteur)+'" placeholder="Collègue de l\'autre BU"></div><div class="f"><label class="lbl" for="d-source">Source</label><select id="d-source" data-k="source">'+opts(SOURCES,c.source)+'</select></div></div>'+
    '<div class="row"><div class="f"><label class="lbl" for="d-campagne">Campagne</label><input type="text" id="d-campagne" data-k="campagne" list="cpList" value="'+esc(c.campagne)+'"><datalist id="cpList">'+camps.map(a=>'<option value="'+esc(a)+'">').join("")+'</datalist></div><div class="f"><label class="lbl" for="d-agence">Agence de rattachement</label><input type="text" id="d-agence" data-k="agence" list="agList" value="'+esc(c.agence)+'"><datalist id="agList">'+agences.map(a=>'<option value="'+esc(a)+'">').join("")+'</datalist></div></div>'+
   '</fieldset>'+
   '<fieldset><legend>Potentiel</legend>'+
    '<div class="f"><span class="lbl">Diagnostics visés</span>'+checks("prestations",PRESTA,c.prestations,it=>it[0]+" · "+it[1])+'</div>'+
    '<div class="row"><div class="f"><label class="lbl" for="d-potentiel">Potentiel annuel estimé (€)</label><input type="number" min="0" step="500" id="d-potentiel" class="num" data-k="potentiel" value="'+esc(c.potentiel)+'"></div>'+
    '<div class="f"><span class="lbl">Priorité</span><div class="seg" role="group" aria-label="Priorité">'+["A","B","C"].map(p=>'<button type="button" data-prio="'+p+'" aria-pressed="'+(c.priorite===p)+'">'+p+'</button>').join("")+'</div></div></div>'+
    '<p class="hint">A : potentiel fort et apporteur identifié · B : à travailler · C : opportuniste.</p>'+
   '</fieldset>'+
   '<fieldset><legend>Opportunité Athena</legend>'+
    '<label class="toggle"><input type="checkbox" id="o-creee"'+(c.opp.creee?' checked':'')+'> Une opportunité a été créée dans Athena</label>'+
    '<div id="oFields"'+(c.opp.creee?'':' hidden')+' style="display:flex;flex-direction:column;gap:10px">'+
     '<div class="row"><div class="f"><label class="lbl" for="o-montant">Montant estimé (€)</label><input type="number" min="0" step="100" id="o-montant" class="num" value="'+esc(c.opp.montant)+'"></div><div class="f"><label class="lbl" for="o-statut">Statut</label><select id="o-statut">'+opts(OSTAT,c.opp.statut)+'</select></div></div>'+
     '<div class="row"><div class="f"><label class="lbl" for="o-devis">N° de devis Athena</label><input type="text" id="o-devis" value="'+esc(c.opp.devis)+'"></div><div class="f"><label class="lbl" for="o-date">Date de création</label><input type="date" id="o-date" value="'+esc(c.opp.date)+'"></div></div>'+
    '</div>'+
   '</fieldset>'+
  '</div>'+
  '<div class="fcol">'+
   '<fieldset><legend>Suivi de la cible</legend>'+
    '<div class="f"><span class="lbl">Étape</span><div class="steps">'+STAGES.map(s=>'<button type="button" data-stage="'+s.k+'" class="'+(SIDX[s.k]<SIDX[c.etape]&&c.etape!=="sans_suite"&&s.k!=="sans_suite"?"done":"")+'" aria-pressed="'+(c.etape===s.k)+'">'+esc(s.l)+'</button>').join("")+'</div><p class="hint">L\'étape avance seule quand un RDV est planifié ou réalisé sur le compte, et quand vous créez une opportunité.</p></div>'+
    (c.etape==="sans_suite"?'<div class="f"><label class="lbl" for="d-motif">Motif sans suite <span class="req">*</span></label><select id="d-motif" data-k="motif">'+opts(MOTIFS,c.motif,"Choisir un motif")+'</select></div>':'')+
    '<div class="f"><label class="lbl" for="d-acc">Accompagnant visite</label><input type="text" id="d-acc" data-k="accompagnant" value="'+esc(c.accompagnant)+'" placeholder="Chef d\'agence ou commercial de la BU"></div>'+
    '<div class="f"><label class="lbl" for="d-notes">Notes de prospection</label><textarea id="d-notes" data-k="notes" rows="5">'+esc(c.notes)+'</textarea></div>'+
   '</fieldset>'+lkBlock("cible",c.id,"field")+
   '<section class="ech" aria-label="Actions du compte"><div class="ech-h"><span class="leg">Actions du compte</span></div>'+
    qBtns(k?k.id:"",c.id)+
    (open.length?'<div class="todo"><div class="todo-g acc">À venir<span class="n">'+open.length+'</span></div>'+open.map(a=>tItem(a,{noCompte:true,full:true})).join("")+'</div>':'<p class="hint">Aucune action prévue sur ce compte.</p>')+
    (done.length?'<div class="todo"><div class="todo-g">Historique<span class="n">'+done.length+'</span></div>'+done.slice(0,15).map(a=>tItem(a,{noCompte:true,full:true})).join("")+(done.length>15?'<button type="button" class="more" data-kopen="'+esc(k.id)+'" style="padding:6px 2px;text-align:left">Tout l\'historique dans la fiche compte</button>':'')+'</div>':'')+
    '<p class="hint">Les actions sont portées par le compte : elles se retrouvent dans l\'agenda, le tableau de bord et chaque campagne du compte.</p>'+
   '</section>'+
  '</div>'+
  '</form></div>'+
  '<div class="df">'+(isNew?'':'<button class="btn danger" type="button" data-act="del" id="dDel">Supprimer la cible</button><button class="btn ghost" type="button" data-copy="'+esc(c.id)+'">Copier vers…</button>')+'<span class="grow"></span><button class="btn" type="button" data-act="close">Fermer</button><button class="btn primary" type="button" data-act="save">Enregistrer</button></div>';
  const db1=document.querySelector("#drawer .db");if(db1&&prevTop)db1.scrollTop=prevTop;
}
function readForm(){
  const c=D;if(!c||!$("#dForm"))return;
  document.querySelectorAll("#dForm [data-k]").forEach(i=>{c[i.dataset.k]=i.value.trim?i.value.trim():i.value});
  c.potentiel=c.potentiel===""?"":Number(c.potentiel);
  c.bu=[...document.querySelectorAll('#dForm input[data-arr="bu"]:checked')].map(i=>i.value);
  c.prestations=[...document.querySelectorAll('#dForm input[data-arr="prestations"]:checked')].map(i=>i.value);
  const sg=$("#d-segment");if(sg)c._k.segment=sg.value;
  if($("#dc-nom"))c._ct={nom:vOf("dc-nom"),fonction:vOf("dc-fon"),tel:vOf("dc-tel"),mail:vOf("dc-mail")};
  const oc=$("#o-creee");if(oc){c.opp.creee=oc.checked;c.opp.montant=$("#o-montant").value===""?"":Number($("#o-montant").value);c.opp.statut=$("#o-statut").value;c.opp.devis=$("#o-devis").value.trim();c.opp.date=$("#o-date").value}
}
async function doSave(keepOpen){
  readForm();
  if(D.campagne)D.campagne=campCanon(D.campagne);
  let k=kOf(D.compteId);
  if(!k){if(!D.compte){toast("Renseignez le nom du compte.");const f=$("#d-compte");if(f)f.focus({preventScroll:true});return false}
    k=findCompte(D.compte)||ensureCompte(D.compte,{origine:"cible",dept:D.dept||""})}
  k.type=D._k.type||k.type;k.segment=D._k.segment;if(!k.dept&&D.dept)k.dept=D.dept;k.majLe=now();
  if(D._ct&&(D._ct.nom||D._ct.mail||D._ct.tel))ensureContact(k.id,D._ct);
  D.compteId=k.id;D.compte=k.nom;
  if(D.opp.creee&&!D.opp.date)D.opp.date=todayISO();
  bump();autoStage(D);
  if(D.etape==="sans_suite"&&!D.motif){drawDrawer();toast("Choisissez un motif sans suite.");return false}
  const c=clone(D);delete c._k;delete c._ct;delete c.exemple;
  const wasNew=isNew;put("cibles",c);lsSave();
  if(keepOpen){isNew=false;D=Object.assign(clone(c),{_k:{type:k.type,segment:k.segment},_ct:{nom:"",fonction:"",tel:"",mail:""}});render();drawDrawer();return true}
  closeDrawer();render();toast(wasNew?"Cible créée":"Cible enregistrée");return true;
}
/* Doublons : fusion de deux cibles du même compte dans le même département */
function mergeGroup(g){
  const m=clone(g[0]),rest=g.slice(1);
  ["agence","apporteur","accompagnant","source","campagne","motif"].forEach(k=>{if(!m[k]){const o=rest.find(x=>x[k]);if(o)m[k]=o[k]}});
  g.forEach(x=>{if(x.priorite&&(!m.priorite||x.priorite<m.priorite))m.priorite=x.priorite;if((Number(x.potentiel)||0)>(Number(m.potentiel)||0))m.potentiel=x.potentiel});
  m.bu=[...new Set(g.flatMap(x=>x.bu))];
  m.prestations=PRESTA.map(p=>p[0]).filter(p=>g.some(x=>x.prestations.includes(p))).concat([...new Set(g.flatMap(x=>x.prestations))].filter(p=>!PLABEL[p]));
  let notes=[];g.forEach(x=>{const t=String(x.notes||"").trim();if(!t||notes.some(n=>n.includes(t)))return;notes=notes.filter(n=>!t.includes(n));notes.push(t)});
  m.notes=notes.join("\n");m.leadIds=[...new Set(g.flatMap(x=>x.leadIds||[]))];
  if(!(m.opp&&m.opp.creee)){const o=rest.find(x=>x.opp&&x.opp.creee);if(o)m.opp=clone(o.opp)}
  const ord=["a_qualifier","cible","rdv","visite","opportunite","gagne"];g.forEach(x=>{if(ord.indexOf(x.etape)>ord.indexOf(m.etape))m.etape=x.etape});
  const cr=g.map(x=>x.creeLe).filter(Boolean).sort()[0];if(cr)m.creeLe=cr;
  const r=norm(m);autoStage(r);return r}

/* ================= Gestion des campagnes : renommer, fusionner, supprimer =================
   Une campagne n'existe que par le champ « Campagne » de ses cibles : la renommer ou la supprimer,
   c'est modifier ces cibles et les lignes du PAC qui y sont reliées. Les comptes, contacts et actions
   ne changent pas. Chaque opération s'annule tant que le panneau reste ouvert. */
const CAMP_PFX=/^PAC IDF – /;
const campLbl=x=>String(x||"").replace(CAMP_PFX,"");
const campKey=x=>nh(campLbl(x));
const campList=()=>[...new Set(S.cibles.map(c=>c.campagne).filter(Boolean))].sort((a,b)=>campLbl(a).localeCompare(campLbl(b),"fr")||a.localeCompare(b,"fr"));
/* Nom saisi ou importé → nom exact d'une campagne existante quand seuls le préfixe « PAC IDF – », la casse, les accents ou la ponctuation diffèrent */
function campCanon(name){const v=String(name||"").trim();if(!v)return "";const L=campList();if(L.includes(v))return v;const k=campKey(v);return (k&&L.find(x=>campKey(x)===k))||v}
let CG=null;
const cgCibles=cp=>S.cibles.filter(c=>c.campagne===cp);
const cgPac=cp=>S.pac.filter(p=>(p.campagnes||[]).includes(cp));
/* Campagne qui reste lors d'une fusion de deux noms jumeaux : celle reliée au PAC, puis celle qui a le plus de cibles */
const cgKeep=g=>g.slice().sort((a,b)=>cgPac(b).length-cgPac(a).length||cgCibles(b).length-cgCibles(a).length)[0];
function campManage(){
  if(!S.writable){toast("Modification impossible ici : ouvrez Registre en pleine page.");return}
  if(!CG)CG={sel:-1,mode:"",undo:null};
  const L=campList(),d=$("#drawer"),nSans=S.cibles.filter(c=>!c.campagne).length;
  if(CG.sel>=L.length){CG.sel=-1;CG.mode=""}
  const groups={};L.forEach(cp=>{const k=campKey(cp);(groups[k]=groups[k]||[]).push(cp)});
  const twins=Object.values(groups).filter(g=>g.length>1);
  const row=(cp,i)=>{const C=cgCibles(cp),v=C.reduce((s,c)=>s+visitsDone(c),0),o=C.filter(c=>c.opp.creee).length,np=cgPac(cp).length,open=CG.sel===i;
    return '<div class="cg-r'+(open?' on':'')+'"><div class="grow"><b>'+esc(campLbl(cp))+'</b>'+
      '<span class="sub">'+[pl(C.length,"cible"),pl(v,"visite"),pl(o,"opp.","opp."),np?"reliée à "+pl(np,"ligne")+" du PAC":""].filter(Boolean).join(" · ")+'</span>'+
      (cp!==campLbl(cp)?'<span class="sub">Nom enregistré : '+esc(cp)+'</span>':'')+'</div>'+
      '<div class="bar"><button class="btn ghost" type="button" data-cgedit="'+i+'"'+(open&&CG.mode==="edit"?' aria-pressed="true"':'')+'>Renommer</button>'+
      '<button class="btn ghost danger" type="button" data-cgdel="'+i+'"'+(open&&CG.mode==="del"?' aria-pressed="true"':'')+'>Supprimer</button></div>'+
      (open&&CG.mode==="edit"?cgEditBox(cp,L):'')+(open&&CG.mode==="del"?cgDelBox(cp):'')+'</div>'};
  d.innerHTML='<div class="dh"><div class="grow"><span class="lbl">Cibles &amp; campagnes</span><h2 id="dTitle">Gérer les campagnes</h2>'+
    '<p class="hint" style="margin-top:4px">Une campagne n\'existe que par ses cibles : la renommer, la fusionner ou la supprimer modifie le champ « Campagne » de ses cibles. Les comptes, les contacts et l\'historique des actions ne sont pas touchés.</p></div>'+
    '<button class="btn ghost" type="button" data-act="close">Fermer</button></div>'+
  '<div class="db">'+
    (CG.undo?'<div class="notice cg-undo"><span class="grow">'+esc(CG.undo.txt)+'</span><button class="btn" type="button" data-act="cgundo">Annuler</button></div>':'')+
    twins.map(g=>{const keep=cgKeep(g),n=g.filter(x=>x!==keep).reduce((s,x)=>s+cgCibles(x).length,0);
      return '<div class="notice warn cg-twin"><span class="grow"><b>« '+esc(campLbl(keep))+' » existe en '+g.length+' exemplaires</b> : les noms ne diffèrent que par un préfixe, la casse ou la ponctuation. La fusion regroupe les '+pl(n,"cible")+' dans la campagne de '+pl(cgCibles(keep).length,"cible")+'.</span>'+
        '<button class="btn primary" type="button" data-cgtwin="'+esc(keep)+'">Fusionner</button></div>'}).join("")+
    (L.length?'<div class="cg-l">'+L.map(row).join("")+'</div>':'<p class="hint">Aucune campagne pour l\'instant : elles viennent de vos cibles.</p>')+
    (nSans?'<p class="hint">'+pl(nSans,"cible")+' sans campagne : filtre Campagne › Sans campagne.</p>':'')+
  '</div>'+
  '<div class="df"><span class="grow"></span><button class="btn" type="button" data-act="close">Fermer</button></div>';
  $("#scrim").hidden=false;d.hidden=false;
  const f=$("#cg-name");if(f&&CG.focus){CG.focus=false;f.focus({preventScroll:true});f.select()}
}
function cgEditBox(cp,L){
  return '<div class="cg-ed"><div class="f"><label class="lbl" for="cg-name">Nouveau nom</label><input type="text" id="cg-name" list="cgList" value="'+esc(cp)+'" autocomplete="off">'+
    '<datalist id="cgList">'+L.filter(x=>x!==cp).map(x=>'<option value="'+esc(x)+'">').join("")+'</datalist></div>'+
    '<p class="hint" id="cgHint">'+cgHintTxt(cp,cp)+'</p>'+
    '<div class="bar"><span class="grow"></span><button class="btn" type="button" data-act="cgcancel">Annuler</button><button class="btn primary" type="button" data-act="cgrename">Renommer</button></div></div>'}
/* Le nom saisi désigne-t-il une autre campagne ? Alors renommer = fusionner dans celle-ci */
const cgTarget=(cp,v)=>{v=String(v||"").trim();if(!v)return "";const L=campList(),o=L.find(x=>x!==cp&&(x===v||campKey(x)===campKey(v)));return o||v};
function cgHintTxt(cp,v){const n=cgCibles(cp).length;v=String(v||"").trim();
  if(!v)return "Saisissez le nouveau nom.";
  const t=cgTarget(cp,v);if(t===cp)return "Choisissez un autre nom, ou celui d'une campagne existante pour fusionner les deux.";
  if(campList().includes(t))return "<b>Fusion</b> : ce nom est celui de la campagne « "+esc(campLbl(t))+" » ("+pl(cgCibles(t).length,"cible")+"). Les "+pl(n,"cible")+" la rejoindront.";
  return "Les "+pl(n,"cible")+" prendront ce nom."+(cgPac(cp).length?" Les lignes du PAC reliées suivent.":"")}
function cgHint(){const L=campList(),cp=L[CG&&CG.sel],h=$("#cgHint");if(cp==null||!h)return;h.innerHTML=cgHintTxt(cp,$("#cg-name").value)}
function cgDelBox(cp){const C=cgCibles(cp),o=C.filter(c=>c.opp.creee).length,v=C.filter(c=>visitsDone(c)>0).length;
  return '<div class="cg-ed"><div class="radio">'+
    '<label><input type="radio" name="cgDel" value="keep" checked> Retirer le nom de campagne : les '+pl(C.length,"cible")+' restent, en « Sans campagne »</label>'+
    '<label><input type="radio" name="cgDel" value="drop"> Supprimer les '+pl(C.length,"cible")+' de cette campagne (étape, priorité, opportunité, notes de la cible)'+(o||v?' — dont '+[o?pl(o,"avec opportunité","avec opportunité"):"",v?pl(v,"visitée","visitées"):""].filter(Boolean).join(" et "):'')+'</label>'+
    '</div><p class="hint">Les comptes, contacts et actions sont conservés dans les deux cas'+(cgPac(cp).length?' ; la campagne est retirée des lignes du PAC reliées':'')+'.</p>'+
    '<div class="bar"><span class="grow"></span><button class="btn" type="button" data-act="cgcancel">Annuler</button><button class="btn danger" type="button" data-act="cgdelgo">Supprimer la campagne</button></div></div>'}
function cgOpen(i,mode){if(!CG)CG={sel:-1,mode:"",undo:null};const same=CG.sel===+i&&CG.mode===mode;CG.sel=same?-1:+i;CG.mode=same?"":mode;CG.focus=!same&&mode==="edit";campManage()}
/* Enregistre l'état avant l'opération pour pouvoir l'annuler */
function cgSnap(cp){return {cibles:cgCibles(cp).map(clone),pac:cgPac(cp).map(clone),acts:[]}}
async function cgMove(from,to){
  const u=cgSnap(from),C=cgCibles(from);
  S.pac.forEach(p=>{if((p.campagnes||[]).includes(from)){p.campagnes=[...new Set(p.campagnes.map(x=>x===from?to:x))];p.majLe=now()}});
  const fa=$("#fCa");if(fa&&fa.value===from)fa.value=to;
  if(!(await bulkApply(C.map(c=>Object.assign(clone(c),{campagne:to})),[])))return null;
  return Object.assign(u,{n:C.length})}
async function cgRename(){
  const L=campList(),cp=L[CG.sel];if(cp==null)return;
  const v=$("#cg-name").value;if(!v.trim()){toast("Saisissez le nouveau nom.");return}
  const to=cgTarget(cp,v);if(to===cp){toast("Le nom n'a pas changé.");return}
  const fus=L.includes(to),n0=cgCibles(to).length;
  const u=await cgMove(cp,to);if(!u)return;
  u.txt=fus?"« "+campLbl(cp)+" » fusionnée dans « "+campLbl(to)+" » : "+pl(n0+u.n,"cible")+" au total.":"« "+campLbl(cp)+" » renommée en « "+campLbl(to)+" ».";
  CG={sel:-1,mode:"",undo:u};campManage();toast(fus?"Campagnes fusionnées":"Campagne renommée")}
async function cgTwin(keep){
  const g=campList().filter(x=>x!==keep&&campKey(x)===campKey(keep));if(!g.length)return;
  const all={cibles:[],pac:[],acts:[],n:0};
  for(const x of g){const u=await cgMove(x,keep);if(!u)break;all.cibles.push(...u.cibles);u.pac.forEach(p=>{if(!all.pac.some(q=>q.id===p.id))all.pac.push(p)});all.n+=u.n}
  all.txt="Campagnes fusionnées : "+pl(cgCibles(keep).length,"cible")+" dans « "+campLbl(keep)+" ».";
  CG={sel:-1,mode:"",undo:all};campManage();toast("Campagnes fusionnées")}
async function cgDelete(btn){
  const L=campList(),cp=L[CG.sel];if(cp==null)return;
  if(!btn.classList.contains("armed")){btn.classList.add("armed");btn.textContent="Confirmer la suppression";return}
  const drop=((document.querySelector('input[name="cgDel"]:checked')||{}).value)==="drop";
  const u=cgSnap(cp),C=cgCibles(cp);
  S.pac.forEach(p=>{if((p.campagnes||[]).includes(cp)){p.campagnes=p.campagnes.filter(x=>x!==cp);p.majLe=now()}});
  const fa=$("#fCa");if(fa&&fa.value===cp)fa.value="";
  let ok;
  if(drop){const ids=new Set(C.map(c=>c.id));S.actions.forEach(a=>{if(ids.has(a.cibleId)){u.acts.push([a.id,a.cibleId]);a.cibleId=""}});
    ok=await bulkApply([],[...ids]);ids.forEach(id=>S.open.delete(id))}
  else ok=await bulkApply(C.map(c=>Object.assign(clone(c),{campagne:""})),[]);
  if(!ok)return;
  u.txt="« "+campLbl(cp)+" » supprimée : "+(drop?pl(C.length,"cible")+" supprimée"+(C.length>1?"s":""):pl(C.length,"cible")+" passée"+(C.length>1?"s":"")+" en « Sans campagne »")+".";
  CG={sel:-1,mode:"",undo:u};campManage();toast("Campagne supprimée")}
async function cgUndo(){
  const u=CG&&CG.undo;if(!u)return;
  u.pac.forEach(p=>{const i=S.pac.findIndex(x=>x.id===p.id);if(i>=0)S.pac[i]=p});
  u.acts.forEach(([aid,cid])=>{const a=S.actions.find(x=>x.id===aid);if(a)a.cibleId=cid});
  const ok=await bulkApply(u.cibles.map(clone),[]);
  CG.undo=null;CG.sel=-1;CG.mode="";campManage();toast(ok?"Opération annulée":"Annulation impossible pour le moment.")}
