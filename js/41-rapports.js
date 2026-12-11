/* Registre · CSC — V4 · Rapports, tableaux de bord et prévisions (façon Salesforce)
   - Rapport : un objet (opportunités, comptes, activités, membres de campagne, contacts), des filtres,
     un regroupement (date par mois, trimestre ou année), une mesure (nombre ou somme) et un graphique.
   - Tableau de bord : des composants, chacun affichant un rapport (barres, ligne, métrique ou tableau).
   - Prévisions : objectif, gagné, pipeline et pipeline pondéré, par mois et par trimestre.
   Rapports et tableaux de bord sont enregistrés dans les réglages (donc dans les sauvegardes).
   Chargé après 40-crm.js et avant 18-demarrage.js. */
"use strict";

/* ---------- Objets et champs des rapports ---------- */
const kOfX=id=>kOf(id)||{};
const famX=k=>(k&&k.id&&FNOM[famOf(k)])||"Non renseignée";
const AST={afaire:"À faire",fait:"Fait",annule:"Annulé"};
const RO={
  opps:{l:"Opportunités (devis)",unit:["opportunité","opportunités"],rows:()=>S.devis,open:d=>"opp|"+d.id,name:d=>{const k=kOf(d.compteId);return (k?k.nom+" · ":"")+opName(d)},
    f:{compte:{l:"Compte",t:"txt",v:d=>kOfX(d.compteId).nom||"—"},etape:{l:"Étape",t:"enum",v:d=>OPL[opStage(d)],ord:d=>OPS.findIndex(x=>x[0]===opStage(d))},
      piece:{l:"Pièce",t:"enum",v:d=>dvCmd(d)?"Commande sans devis":"Devis"},montant:{l:"Montant HT",t:"num",v:d=>dvSum(d).tot},realise:{l:"Montant réalisé",t:"num",v:d=>dvSum(d).real},
      date:{l:"Date du devis",t:"date",v:d=>d.date||""},rep:{l:"Date de réponse (gain ou perte)",t:"date",v:d=>d.statut==="accepte"?dAcc(d):dvLost(d)?dLost(d):""},
      famille:{l:"Famille de clients",t:"enum",v:d=>famX(kOf(d.compteId))},typecpt:{l:"Type de compte",t:"enum",v:d=>kOfX(d.compteId).type||"—"},
      typo:{l:"Typologie",t:"enum",v:d=>kOfX(d.compteId).typologie||"Non renseignée"},dept:{l:"Département",t:"enum",v:d=>dLabel(kOfX(d.compteId).dept)||"Non renseigné"},
      agence:{l:"Agence",t:"enum",v:d=>kOfX(d.compteId).agence||"Non renseignée"},prest:{l:"Prestation principale",t:"enum",v:d=>{const l=d.lignes.slice().sort((a,b)=>lTot(b)-lTot(a))[0];return l?(typeof dvShort==="function"?dvShort(l.presta):l.presta)||"—":"—"}}}},
  comptes:{l:"Comptes",unit:["compte","comptes"],rows:()=>S.comptes,open:k=>"compte|"+k.id,name:k=>k.nom,
    f:{nom:{l:"Nom du compte",t:"txt",v:k=>k.nom},type:{l:"Type",t:"enum",v:k=>k.type||"—"},famille:{l:"Famille de clients",t:"enum",v:famX},segment:{l:"Segment",t:"enum",v:k=>k.segment||"Non renseigné"},
      typo:{l:"Typologie",t:"enum",v:k=>k.typologie||"Non renseignée"},dept:{l:"Département",t:"enum",v:k=>dLabel(k.dept)||"Non renseigné"},agence:{l:"Agence",t:"enum",v:k=>k.agence||"Non renseignée"},
      apporteur:{l:"Apporteur",t:"enum",v:k=>k.apporteur||"Non renseigné"},ca:{l:"CA connu ou facturé",t:"num",v:k=>k.histo?hCA(k):caOf(k.id)},
      ncts:{l:"Nombre de contacts",t:"num",v:k=>ctOf(k.id).length},cree:{l:"Créé le",t:"date",v:k=>String(k.creeLe||"").slice(0,10)},
      last:{l:"Dernier contact",t:"date",v:k=>{const l=lastOf(k.id);return l?l.date:""}}}},
  activites:{l:"Activités",unit:["activité","activités"],rows:()=>S.actions.filter(a=>a.origine!=="mailing"),open:a=>"",name:a=>a.objet||ALBL[a.type]||"Action",
    f:{type:{l:"Type d'activité",t:"enum",v:a=>ALBL[a.type]||a.type||"—"},statut:{l:"Statut",t:"enum",v:a=>AST[a.statut]||a.statut},date:{l:"Date",t:"date",v:a=>a.date||""},
      compte:{l:"Compte",t:"txt",v:a=>kOfX(a.compteId).nom||"Interne"},typecpt:{l:"Type de compte",t:"enum",v:a=>a.compteId?kOfX(a.compteId).type||"—":"Interne"},
      famille:{l:"Famille de clients",t:"enum",v:a=>a.compteId?famX(kOf(a.compteId)):"Interne"},cr:{l:"Avec compte rendu",t:"enum",v:a=>isCR(a)?"Oui":"Non"}}},
  membres:{l:"Membres de campagne",unit:["membre","membres"],rows:()=>S.cibles,open:c=>"",name:c=>kOfX(c.compteId).nom||c.compte||"Membre",
    f:{campagne:{l:"Campagne",t:"enum",v:c=>c.campagne?campLbl(c.campagne):"Sans campagne"},etape:{l:"Statut",t:"enum",v:c=>SL[c.etape]||c.etape,ord:c=>SIDX[c.etape]},
      priorite:{l:"Priorité",t:"enum",v:c=>c.priorite||"—"},compte:{l:"Compte",t:"txt",v:c=>kOfX(c.compteId).nom||c.compte||"—"},typecpt:{l:"Type de compte",t:"enum",v:c=>kOfX(c.compteId).type||"—"},
      dept:{l:"Département",t:"enum",v:c=>dLabel(c.dept)||"Non renseigné"},agence:{l:"Agence",t:"enum",v:c=>c.agence||"Non renseignée"},apporteur:{l:"Apporteur",t:"enum",v:c=>c.apporteur||"Non renseigné"},
      potentiel:{l:"Potentiel annuel",t:"num",v:c=>Number(c.potentiel)||0},oppm:{l:"Montant d'opportunité",t:"num",v:c=>c.opp&&c.opp.creee?Number(c.opp.montant)||0:0}}},
  contacts:{l:"Contacts",unit:["contact","contacts"],rows:()=>S.contacts,open:c=>"contact|"+c.id,name:c=>c.nom||c.mail||"Contact",
    f:{compte:{l:"Compte",t:"txt",v:c=>kOfX(c.compteId).nom||"—"},fonction:{l:"Fonction",t:"enum",v:c=>c.fonction||"Non renseignée"},principal:{l:"Contact principal",t:"enum",v:c=>c.principal?"Oui":"Non"},
      mail:{l:"E-mail",t:"enum",v:c=>c.mail?"Avec e-mail":"Sans e-mail"},typecpt:{l:"Type de compte",t:"enum",v:c=>kOfX(c.compteId).type||"—"},cree:{l:"Créé le",t:"date",v:c=>String(c.creeLe||"").slice(0,10)}}}};
const PER=[["an","Cette année"],["an1","L'année dernière"],["trim","Ce trimestre"],["mois","Ce mois-ci"],["mois1","Le mois dernier"],["12m","Les 12 derniers mois"],["30j","Les 30 derniers jours"],["avenir","À partir d'aujourd'hui"]];
function perRange(p){const t=todayISO(),y=+t.slice(0,4),m=+t.slice(5,7),q=Math.floor((m-1)/3);
  const md=(yy,mm)=>yy+"-"+pad(mm),last=(yy,mm)=>{const d=new Date(yy,mm,0);return yy+"-"+pad(mm)+"-"+pad(d.getDate())};
  if(p==="an")return [y+"-01-01",y+"-12-31"];if(p==="an1")return [(y-1)+"-01-01",(y-1)+"-12-31"];
  if(p==="trim")return [md(y,q*3+1)+"-01",last(y,q*3+3)];if(p==="mois")return [md(y,m)+"-01",last(y,m)];
  if(p==="mois1"){const yy=m===1?y-1:y,mm=m===1?12:m-1;return [md(yy,mm)+"-01",last(yy,mm)]}
  if(p==="12m")return [addD(t,-365),t];if(p==="30j")return [addD(t,-30),t];if(p==="avenir")return [t,"9999-12-31"];return ["0000","9999"]}
const OPN={eq:"est",ne:"n'est pas",ct:"contient",ge:"au moins",le:"au plus",per:"période"};
const opsFor=t=>t==="num"?["ge","le"]:t==="date"?["per"]:t==="txt"?["ct","eq","ne"]:["eq","ne"];
function rpRows(r){const O=RO[r.obj];if(!O)return [];return O.rows().filter(x=>(r.flt||[]).every(f=>{const F=O.f[f.f];if(!F)return true;const v=F.v(x);
  if(f.op==="per"){if(!v)return false;const [a,b]=perRange(f.v);return v>=a&&v<=b}
  if(f.op==="ge")return (Number(v)||0)>=(Number(f.v)||0);if(f.op==="le")return (Number(v)||0)<=(Number(f.v)||0);
  if(f.op==="ct")return nh(v).includes(nh(f.v));if(f.op==="ne")return String(v)!==String(f.v);return String(v)===String(f.v)}))}
const MOIS_C=["janv.","févr.","mars","avr.","mai","juin","juil.","août","sept.","oct.","nov.","déc."];
function dKey(v,u){if(!v)return ["","Sans date"];const y=v.slice(0,4),m=+v.slice(5,7);
  if(u==="an")return [y,y];if(u==="trim"){const q=Math.floor((m-1)/3)+1;return [y+"-T"+q,"T"+q+" "+y]}return [v.slice(0,7),MOIS_C[m-1]+" "+y]}
function rpRun(r){const O=RO[r.obj],rows=rpRows(r),F=r.grp?O.f[r.grp]:null,M=r.mes&&r.mes!=="n"?O.f[r.mes]:null,val=x=>M?Number(M.v(x))||0:1;
  const tot={n:rows.length,s:M?rows.reduce((a,x)=>a+val(x),0):rows.length};
  if(!F)return {rows,tot,G:[],date:false,O,M};
  const G=new Map();rows.forEach(x=>{const raw=F.v(x);let k,l;if(F.t==="date")[k,l]=dKey(raw,r.gu||"mois");else{k=String(raw==null||raw===""?"—":raw);l=k}
    const g=G.get(k)||{k,l,n:0,s:0,o:F.ord?F.ord(x):null};g.n++;g.s+=val(x);G.set(k,g)});
  let L=[...G.values()];
  if(F.t==="date"){L.sort((a,b)=>a.k.localeCompare(b.k));if(L[0]&&L[0].k===""){L.push(L.shift())}}
  else if(F.ord)L.sort((a,b)=>(a.o==null?99:a.o)-(b.o==null?99:b.o));
  else L.sort((a,b)=>b.s-a.s||a.l.localeCompare(b.l,"fr"));
  if(r.top&&F.t!=="date"&&L.length>r.top){const o=L.slice(r.top);L=L.slice(0,r.top);L.push({k:"~",l:"Autres ("+o.length+")",n:o.reduce((a,x)=>a+x.n,0),s:o.reduce((a,x)=>a+x.s,0)})}
  return {rows,tot,G:L,date:F.t==="date",O,M}}
const rpFmt=(r,v)=>r.mes&&r.mes!=="n"?lxK(v):(Math.round(v)||0).toLocaleString("fr-FR");
const rpFmtFull=(r,v)=>r.mes&&r.mes!=="n"?eur(v):(Math.round(v)||0).toLocaleString("fr-FR");
const rpMesL=r=>{const O=RO[r.obj];return r.mes&&r.mes!=="n"&&O.f[r.mes]?"Somme · "+O.f[r.mes].l.toLowerCase():"Nombre de "+O.unit[1]};

/* ---------- Graphiques d'un rapport ---------- */
/* Synthèse des opportunités : émis, gagnés, perdus, en attente, en nombre et en montant, et taux de transformation des devis */
function rpSynth(rows){const tot=d=>dvSum(d).tot,G=f=>{const L=rows.filter(f);return {n:L.length,m:L.reduce((a,d)=>a+tot(d),0)}};
  const em=G(d=>d.statut!=="brouillon"),won=G(d=>d.statut==="accepte"),wonD=G(d=>d.statut==="accepte"&&!dvCmd(d)),cmd=G(d=>d.statut==="accepte"&&dvCmd(d)),lost=G(dvLost),lostR=G(d=>!dvLive(d)),lostX=G(dvExp),att=G(dvAtt),bro=G(d=>d.statut==="brouillon");
  const pc=(a,b)=>b?Math.round(a/b*100)+" %":"–",dn=wonD.n+lost.n,dm=wonD.m+lost.m,nn=won.n+lost.n,nm=won.m+lost.m,gn=nn+att.n,gm=nm+att.m;
  const tile=(l,v,t,x)=>'<div><span>'+l+'</span><b>'+v+'</b><span>'+t+'</span>'+(x?'<span class="rp-ds">'+x+'</span>':'')+'</div>';
  const row=(l,x,cls)=>'<tr'+(cls?' class="'+cls+'"':'')+'><td>'+l+'</td><td class="r num">'+x.n+'</td><td class="r num">'+pc(x.n,em.n)+'</td><td class="r num">'+esc(eur(x.m))+'</td><td class="r num">'+pc(x.m,em.m)+'</td></tr>';
  return '<div class="rp-syn"><div class="rp-tx rp-tx4">'+
    tile("Taux net en nombre",pc(won.n,nn),won.n+" gagnés sur "+nn+" décidés",cmd.n?"devis seuls : "+pc(wonD.n,dn):"")+
    tile("Taux net en montant",pc(won.m,nm),esc(eur(won.m))+" sur "+esc(eur(nm)),cmd.n?"devis seuls : "+pc(wonD.m,dm):"")+
    tile("Taux global en nombre",pc(won.n,gn),won.n+" gagnés sur "+gn+", en attente compris")+
    tile("Taux global en montant",pc(won.m,gm),esc(eur(won.m))+" sur "+esc(eur(gm))+", en attente compris")+'</div>'+
    '<table class="rp-t"><thead><tr><th></th><th class="r">Nombre</th><th class="r">% du nombre</th><th class="r">Montant HT</th><th class="r">% du montant</th></tr></thead><tbody>'+
    row("<b>Total émis</b>",em,"tot")+row('<i class="sw sw-won"></i>Gagnés',won)+(cmd.n?row('<span class="rp-ind">dont devis</span>',wonD,"sub2")+row('<span class="rp-ind">dont commandes sans devis</span>',cmd,"sub2"):"")+
    row('<i class="sw sw-lost"></i>Perdus',lost)+(lostX.n?row('<span class="rp-ind">dont refusés</span>',lostR,"sub2")+row('<span class="rp-ind">dont '+esc(dvPJTxt())+'</span>',lostX,"sub2"):"")+
    row('<i class="sw sw-att"></i>En attente'+(dvPJ()?' (moins de '+dvPJ()+' jours)':''),att)+(bro.n?row('À envoyer (non compté dans le total émis)',bro,"sub2"):"")+'</tbody></table>'+
    '<p class="sub">Taux net : gagnés ÷ (gagnés + perdus). Taux global : gagnés ÷ (gagnés + perdus + en attente).'+(cmd.n?' Une commande sans devis ne peut pas être perdue : le taux net des devis seuls est indiqué à part.':'')+'</p>'+dvPJCtl()+'</div>'}
function rpChart(r,res,cid,g){g=g||r.graph||"barres";const L=res.G;
  if(g==="synthese")return r.obj==="opps"?rpSynth(res.rows):rpTable(r,res,10);
  if(g==="metrique"){let x="";if(r.obj==="opps"&&!(r.flt||[]).some(f=>f.f==="piece")&&res.rows.some(dvCmd)){const c=res.rows.filter(dvCmd),M=r.mes&&r.mes!=="n"?RO.opps.f[r.mes]:null,v=L=>M?L.reduce((a,d)=>a+(Number(M.v(d))||0),0):L.length;
      x='<span class="rp-split">dont devis '+esc(rpFmtFull(r,v(res.rows.filter(d=>!dvCmd(d)))))+' · commandes sans devis '+esc(rpFmtFull(r,v(c)))+'</span>'}
    return '<div class="rp-met"><b>'+esc(rpFmtFull(r,res.tot.s))+'</b><span>'+esc(rpMesL(r))+' · '+esc(pl(res.tot.n,RO[r.obj].unit[0],RO[r.obj].unit[1]))+'</span>'+x+'</div>'}
  if(g==="tableau"||!L.length)return rpTable(r,res,10);
  const lbl=L.map(x=>x.l),vals=L.map(x=>x.s);
  if(res.date&&(g==="ligne"||g==="barres")){const W=640,H=220,Lm=56,Rm=16,T=12,B=28,pw=W-Lm-Rm,ph=H-T-B,hi=Math.max(...vals,1)*1.05,stp=lxNice(hi/4),nt=Math.max(1,Math.ceil(hi/stp)),max=stp*nt,n=L.length,X=i=>Lm+pw*(i+.5)/n,Y=v=>T+ph-(v/max)*ph,bw=Math.min(24,pw/n*.6);
    let s='<svg class="lx-svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(r.nom)+'">';
    for(let k=0;k<=nt;k++){const yy=Y(stp*k);s+='<line class="'+(k?'gl':'ax')+'" x1="'+Lm+'" x2="'+(W-Rm)+'" y1="'+yy+'" y2="'+yy+'"/><text x="'+(Lm-8)+'" y="'+(yy+4)+'" text-anchor="end">'+esc(rpFmt(r,stp*k))+'</text>'}
    const every=Math.ceil(n/12);L.forEach((x,i)=>{if(i%every===0)s+='<text x="'+X(i)+'" y="'+(H-9)+'" text-anchor="middle">'+esc(x.l.replace(/ 20(\d\d)$/," $1"))+'</text>'});
    if(g==="ligne"){s+='<path class="a1" d="'+L.map((x,i)=>(i?"L":"M")+X(i).toFixed(1)+" "+Y(x.s).toFixed(1)).join(" ")+' L'+X(n-1).toFixed(1)+' '+Y(0)+' L'+X(0).toFixed(1)+' '+Y(0)+' Z"/><path class="s1" d="'+L.map((x,i)=>(i?"L":"M")+X(i).toFixed(1)+" "+Y(x.s).toFixed(1)).join(" ")+'"/>';
      s+='<circle class="d1" cx="'+X(n-1)+'" cy="'+Y(L[n-1].s)+'" r="4"/><text class="lx-val" x="'+(X(n-1))+'" y="'+(Y(L[n-1].s)-10)+'" text-anchor="end">'+esc(rpFmt(r,L[n-1].s))+'</text>';
      s+='<line class="xh" x1="0" x2="0" y1="'+T+'" y2="'+(T+ph)+'"/>'}
    else L.forEach((x,i)=>{const h=Math.max(0,ph-(Y(x.s)-T)),y0=T+ph;if(h<=0)return;const rr=Math.min(4,h);s+='<path class="bar" pointer-events="none" d="M'+(X(i)-bw/2)+' '+y0+'v-'+(h-rr)+'a'+rr+' '+rr+' 0 0 1 '+rr+'-'+rr+'h'+(bw-2*rr)+'a'+rr+' '+rr+' 0 0 1 '+rr+' '+rr+'v'+(h-rr)+'z"/>'});
    L.forEach((x,i)=>{s+='<rect class="'+(g==="ligne"?"hit":"bhit")+'" data-lxc="'+cid+'" data-lxi="'+i+'" x="'+(Lm+pw*i/n)+'" y="'+T+'" width="'+(pw/n)+'" height="'+ph+'"/>'});
    LXD[cid]={kind:g==="ligne"?"line":"bar",xs:L.map((_,i)=>X(i)),lbl,rows:i=>[["var(--lx-s1)",rpMesL(r),rpFmtFull(r,L[i].s)]].concat(r.mes&&r.mes!=="n"?[["var(--lx-s1)",RO[r.obj].unit[1],String(L[i].n)]]:[])};
    return s+'</svg>'}
  /* Barres horizontales pour les catégories */
  const W=560,rh=30,T=2,LW=170,RW=70,show=L.slice(0,15),H=T+show.length*rh,max=Math.max(...show.map(x=>x.s),1),bw=W-LW-RW;
  let s='<svg class="lx-svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(r.nom)+'">';
  show.forEach((x,i)=>{const yy=T+i*rh,w=Math.max(6,bw*x.s/max),cy=yy+rh/2,bh=14,nm=x.l.length>26?x.l.slice(0,25)+"…":x.l;
    s+='<g><rect class="bhit" data-lxc="'+cid+'" data-lxi="'+i+'" x="0" y="'+yy+'" width="'+W+'" height="'+rh+'"/><path class="bar" pointer-events="none" d="M'+LW+' '+(cy-bh/2)+'h'+(w-4)+'a4 4 0 0 1 4 4v'+(bh-8)+'a4 4 0 0 1-4 4h-'+(w-4)+'z"/>'+
      '<text x="'+(LW-8)+'" y="'+(cy+4)+'" text-anchor="end" pointer-events="none">'+esc(nm)+'</text><text class="lx-val" x="'+(LW+w+6)+'" y="'+(cy+4)+'" pointer-events="none">'+esc(rpFmt(r,x.s))+'</text></g>'});
  LXD[cid]={kind:"bar",lbl:show.map(x=>x.l),rows:i=>[["var(--lx-s1)",rpMesL(r),rpFmtFull(r,show[i].s)]].concat(r.mes&&r.mes!=="n"?[["var(--lx-s1)",RO[r.obj].unit[1],String(show[i].n)]]:[])};
  return s+'</svg>'+(L.length>15?'<p class="sub">15 premiers regroupements affichés sur '+L.length+'.</p>':'')}
function rpTable(r,res,lim){const O=RO[r.obj],F=r.grp?O.f[r.grp]:null,M=r.mes&&r.mes!=="n";
  if(!F)return '<p class="sub">'+esc(pl(res.tot.n,O.unit[0],O.unit[1]))+(M?' · '+esc(eur(res.tot.s)):'')+'</p>';
  const L=lim?res.G.slice(0,lim):res.G;
  return '<table class="rp-t"><thead><tr><th>'+esc(F.l)+(F.t==="date"?' ('+({mois:"mois",trim:"trimestre",an:"année"}[r.gu||"mois"])+')':'')+'</th><th class="r">'+esc(O.unit[1].charAt(0).toUpperCase()+O.unit[1].slice(1))+'</th>'+(M?'<th class="r">'+esc(O.f[r.mes].l)+'</th>':'')+'<th class="r">Part</th></tr></thead><tbody>'+
    L.map(x=>'<tr><td>'+esc(x.l)+'</td><td class="r num">'+x.n+'</td>'+(M?'<td class="r num">'+esc(eur(x.s))+'</td>':'')+'<td class="r num">'+(res.tot.s?Math.round(x.s/res.tot.s*100):0)+' %</td></tr>').join("")+
    '</tbody><tfoot><tr><td>Total'+(lim&&res.G.length>lim?' (sur '+res.G.length+' regroupements)':'')+'</td><td class="r num">'+res.tot.n+'</td>'+(M?'<td class="r num">'+esc(eur(res.tot.s))+'</td>':'')+'<td class="r num">100 %</td></tr></tfoot></table>'}

/* ---------- Rapports standard et enregistrés ---------- */
const RP_STD=[
  {id:"std-synth-devis",nom:"Synthèse des devis de l'année",obj:"opps",flt:[{f:"date",op:"per",v:"an"},{f:"piece",op:"eq",v:"Devis"}],grp:"",mes:"montant",graph:"synthese"},
  {id:"std-synth-tout",nom:"Synthèse de l'année, devis et commandes sans devis",obj:"opps",flt:[{f:"date",op:"per",v:"an"}],grp:"",mes:"montant",graph:"synthese"},
  {id:"std-gagne-mois",nom:"Gagné par mois, devis et commandes",obj:"opps",flt:[{f:"etape",op:"eq",v:"Gagné"},{f:"rep",op:"per",v:"an"}],grp:"rep",gu:"mois",mes:"montant",graph:"barres"},
  {id:"std-pipeline",nom:"Pipeline ouvert par étape",obj:"opps",flt:[{f:"etape",op:"ne",v:"Gagné"},{f:"etape",op:"ne",v:"Perdu"}],grp:"etape",mes:"montant",graph:"barres"},
  {id:"std-devis-mois",nom:"Devis gagnés par mois",obj:"opps",flt:[{f:"etape",op:"eq",v:"Gagné"},{f:"piece",op:"eq",v:"Devis"},{f:"rep",op:"per",v:"an"}],grp:"rep",gu:"mois",mes:"montant",graph:"barres"},
  {id:"std-famille",nom:"Devis gagnés par famille (année)",obj:"opps",flt:[{f:"etape",op:"eq",v:"Gagné"},{f:"piece",op:"eq",v:"Devis"},{f:"rep",op:"per",v:"an"}],grp:"famille",mes:"montant",graph:"barres"},
  {id:"std-top-comptes",nom:"Meilleurs comptes en devis gagnés (12 mois)",obj:"opps",flt:[{f:"etape",op:"eq",v:"Gagné"},{f:"piece",op:"eq",v:"Devis"},{f:"rep",op:"per",v:"12m"}],grp:"compte",mes:"montant",graph:"barres",top:10},
  {id:"std-cmd-comptes",nom:"Commandes sans devis par compte (12 mois)",obj:"opps",flt:[{f:"piece",op:"eq",v:"Commande sans devis"},{f:"rep",op:"per",v:"12m"}],grp:"compte",mes:"montant",graph:"barres",top:10},
  {id:"std-perdu",nom:"Opportunités perdues par famille (année)",obj:"opps",flt:[{f:"etape",op:"eq",v:"Perdu"},{f:"rep",op:"per",v:"an"}],grp:"famille",mes:"montant",graph:"barres"},
  {id:"std-emis-mois",nom:"Devis émis par mois (12 mois)",obj:"opps",flt:[{f:"date",op:"per",v:"12m"}],grp:"date",gu:"mois",mes:"montant",graph:"ligne"},
  {id:"std-act-type",nom:"Activités réalisées ce mois par type",obj:"activites",flt:[{f:"statut",op:"eq",v:"Fait"},{f:"date",op:"per",v:"mois"}],grp:"type",mes:"n",graph:"barres"},
  {id:"std-act-mois",nom:"Activités réalisées par mois (12 mois)",obj:"activites",flt:[{f:"statut",op:"eq",v:"Fait"},{f:"date",op:"per",v:"12m"}],grp:"date",gu:"mois",mes:"n",graph:"ligne"},
  {id:"std-membres",nom:"Membres de campagne par statut",obj:"membres",flt:[],grp:"etape",mes:"n",graph:"barres"},
  {id:"std-camp",nom:"Membres actifs par campagne",obj:"membres",flt:[{f:"etape",op:"ne",v:"Gagné"},{f:"etape",op:"ne",v:"Sans suite"}],grp:"campagne",mes:"n",graph:"barres"},
  {id:"std-comptes-type",nom:"Comptes par type",obj:"comptes",flt:[],grp:"type",mes:"n",graph:"barres"},
  {id:"std-gagne-total",nom:"Gagné cette année",obj:"opps",flt:[{f:"etape",op:"eq",v:"Gagné"},{f:"rep",op:"per",v:"an"}],grp:"",mes:"montant",graph:"metrique"},
  {id:"std-perdu-total",nom:"Perdu cette année",obj:"opps",flt:[{f:"etape",op:"eq",v:"Perdu"},{f:"rep",op:"per",v:"an"}],grp:"",mes:"montant",graph:"metrique"},
  {id:"std-ouvert-total",nom:"Pipeline ouvert",obj:"opps",flt:[{f:"etape",op:"ne",v:"Gagné"},{f:"etape",op:"ne",v:"Perdu"}],grp:"",mes:"montant",graph:"metrique"},
  {id:"std-act-total",nom:"Activités réalisées ce mois",obj:"activites",flt:[{f:"statut",op:"eq",v:"Fait"},{f:"date",op:"per",v:"mois"}],grp:"",mes:"n",graph:"metrique"}];
const RP_BUILTIN=[["@analyse","Analyse des devis","analyse","Objectif, N / N-1, prévisionnel, répartitions"],["@bilan","Bilan d'activité","bilan","Ce qui a été fait et ce qui est prévu, à copier ou imprimer"],["@cr","Comptes rendus","cr","Recherche plein texte et impression"]];
function rpAll(){if(!Array.isArray(S.settings.rapports))S.settings.rapports=[];const mine=S.settings.rapports,ids=new Set(mine.map(r=>r.id));
  return RP_STD.filter(r=>!ids.has(r.id)).map(r=>Object.assign({std:true},r)).concat(mine)}
const rpGet=id=>rpAll().find(r=>r.id===id)||null;
function rpSave(r){const L=S.settings.rapports||(S.settings.rapports=[]),c=clone(r);delete c._draft;c.maj=now();const i=L.findIndex(x=>x.id===c.id);if(i>=0)L[i]=c;else L.push(c);lsSave()}

/* ---------- Liste des rapports ---------- */
LVDEF.rapports={sec:"rapports",title:"Rapports",unit:["rapport","rapports"],empty:"Aucun rapport",
  rows:()=>RP_BUILTIN.map(([id,nom,v,s])=>({id,nom,obj:"",builtin:v,s})).concat(rpAll()),
  views:[["tous","Tous les rapports",()=>true],["std","Rapports standard",r=>!!r.std||!!r.builtin],["mes","Mes rapports",r=>!r.std&&!r.builtin]],
  sort:{k:"nom",dir:1},hay:r=>[r.nom,r.obj?RO[r.obj].l:"",r.s].join(" "),
  rowAttr:r=>'data-crmopen="'+(r.builtin?r.builtin+"|":"rapport|"+esc(r.id))+'"',
  cols:[{k:"nom",l:"Nom du rapport",v:r=>r.nom,h:r=>'<button type="button" class="lk strong" data-crmopen="'+(r.builtin?r.builtin+"|":"rapport|"+esc(r.id))+'">'+esc(r.nom)+'</button>'+(r.s?'<div class="sub">'+esc(r.s)+'</div>':'')},
    {k:"obj",l:"Objet",v:r=>r.builtin?"Rapport intégré":RO[r.obj].l},
    {k:"grp",l:"Regroupé par",v:r=>r.builtin?"":r.grp?RO[r.obj].f[r.grp].l:"—"},
    {k:"graph",l:"Affichage",v:r=>r.builtin?"Page":({barres:"Barres",ligne:"Ligne",metrique:"Métrique",tableau:"Tableau",synthese:"Synthèse"})[r.graph||"barres"]},
    {k:"type",l:"Type",v:r=>r.builtin?"Intégré":r.std?"Standard":"Personnel"},
    {k:"maj",l:"Modifié le",v:r=>r.maj||"",h:r=>r.maj?esc(fdate(String(r.maj).slice(0,10))):'<span class="sub">—</span>'}],
  tools:()=>'<button class="btn primary" type="button" data-rpnew="1">'+I_PLUS+'Nouveau rapport</button>'};
XVIEW.rapports=()=>lvRender("rapports");

/* ---------- Page d'un rapport : configuration à gauche, résultat à droite ---------- */
let RP=null,RPE=false;
function rpOpen(id){const r=rpGet(id);RP=r?clone(r):null;RPE=false}
function renderRapport(){const el=$("#view-rapport");if(!RP||RP.id!==S.arg.rapport)rpOpen(S.arg.rapport);
  if(!RP){el.innerHTML=pageH('<button type="button" data-nav="rapports">Rapports</button>',"Rapport introuvable","Il a peut-être été supprimé.","");return}
  const r=RP,O=RO[r.obj],res=rpRun(r),edit=RPE||!!r._draft;
  const acts=(edit?'':'<button class="btn" type="button" data-rpact="edit">Modifier</button>')+'<button class="btn" type="button" data-rpact="dup">Dupliquer</button>'+
    '<button class="btn" type="button" data-rpact="dash">Ajouter au tableau de bord</button>'+(r.std||r._draft?'':'<button class="btn" type="button" data-rpact="del">Supprimer</button>')+
    (edit?'<button class="btn primary" type="button" data-rpact="save">Enregistrer</button>':'');
  let h='<div class="page-h rec-crumb"><span class="crumb"><button type="button" data-nav="rapports">Rapports</button>›<span>'+esc(r.nom)+'</span></span></div>';
  h+=recHead("rapport","Rapport · "+O.l+(r.std?" · standard":""),esc(r.nom),esc((r.flt||[]).map(f=>O.f[f.f]?O.f[f.f].l+" "+OPN[f.op]+" "+(f.op==="per"?(PER.find(p=>p[0]===f.v)||["",f.v])[1].toLowerCase():f.v):"").filter(Boolean).join(" · ")||"Aucun filtre"),acts,
    [["Total",esc(rpFmtFull(r,res.tot.s))],[O.unit[1].charAt(0).toUpperCase()+O.unit[1].slice(1),String(res.tot.n)],["Regroupé par",r.grp?esc(O.f[r.grp].l):"—"],["Mesure",esc(rpMesL(r))]]);
  const cfg=edit?rpCfgHTML(r):'';
  const body=card(r.graph==="metrique"?"Métrique":"Graphique",null,'',rpChart(r,res,"rp-"+r.id))+(r.grp?card("Résumé",res.G.length,'',rpTable(r,res,0)):'')+
    card("Lignes du rapport",res.rows.length,'',rpRowsHTML(r,res.rows));
  h+='<div class="rp-g'+(edit?' edit':'')+'">'+(edit?'<aside class="panel rp-cfg">'+cfg+'</aside>':'')+'<div class="rp-body">'+body+'</div></div>';
  el.innerHTML=h}
XVIEW.rapport=renderRapport;
function rpRowsHTML(r,rows){const O=RO[r.obj],keys=Object.keys(O.f).slice(0,6),L=rows.slice(0,100);if(!L.length)return '<p class="hint">Aucune ligne ne correspond aux filtres.</p>';
  return '<div class="list-wrap"><table class="tbl rp-rows"><thead><tr>'+keys.map(k=>'<th'+(O.f[k].t==="num"?' class="r"':'')+'>'+esc(O.f[k].l)+'</th>').join("")+'</tr></thead><tbody>'+
    L.map(x=>{const op=O.open(x);return '<tr'+(op?' data-crmopen="'+esc(op)+'"':'')+'>'+keys.map(k=>{const F=O.f[k],v=F.v(x);return '<td'+(F.t==="num"?' class="r num"':'')+'>'+esc(F.t==="num"?eur(v):F.t==="date"?fdate(v):String(v==null?"":v))+'</td>'}).join("")+'</tr>'}).join("")+'</tbody></table></div>'+
    (rows.length>L.length?'<p class="sub">100 premières lignes affichées sur '+rows.length+'.</p>':'')}
function rpVals(r,f){const O=RO[r.obj],F=O.f[f];return [...new Set(O.rows().map(x=>String(F.v(x)==null?"":F.v(x))))].filter(Boolean).sort((a,b)=>a.localeCompare(b,"fr")).slice(0,300)}
function rpCfgHTML(r){const O=RO[r.obj],fo=Object.entries(O.f),opt=(v,l,cur)=>'<option value="'+esc(v)+'"'+(String(cur)===String(v)?' selected':'')+'>'+esc(l)+'</option>';
  const nums=fo.filter(([,F])=>F.t==="num");
  return '<div class="rp-s"><label class="lbl" for="rpNom">Nom du rapport</label><input type="text" id="rpNom" data-rpf="nom" value="'+esc(r.nom)+'"></div>'+
    '<div class="rp-s"><label class="lbl" for="rpObj">Objet</label><select id="rpObj" data-rpf="obj">'+Object.entries(RO).map(([k,o])=>opt(k,o.l,r.obj)).join("")+'</select></div>'+
    '<div class="rp-s"><span class="lbl">Filtres</span>'+(r.flt||[]).map((f,i)=>{const F=O.f[f.f]||fo[0][1],ops=opsFor(F.t);
      const val=F.t==="date"?'<select data-rpfl="'+i+'" data-k="v">'+PER.map(([k,l])=>opt(k,l,f.v)).join("")+'</select>':F.t==="enum"?'<select data-rpfl="'+i+'" data-k="v">'+rpVals(r,f.f).map(v=>opt(v,v,f.v)).join("")+'</select>':
        '<input type="'+(F.t==="num"?"number":"text")+'" data-rpfl="'+i+'" data-k="v" value="'+esc(f.v)+'">';
      return '<div class="rp-fl"><select data-rpfl="'+i+'" data-k="f">'+fo.map(([k,x])=>opt(k,x.l,f.f)).join("")+'</select><select data-rpfl="'+i+'" data-k="op">'+ops.map(o=>opt(o,OPN[o],f.op)).join("")+'</select>'+val+
        '<button type="button" class="lx-ib" data-rpfx="'+i+'" title="Retirer ce filtre" aria-label="Retirer ce filtre">×</button></div>'}).join("")+'<button type="button" class="more" data-rpact="fadd">+ Ajouter un filtre</button></div>'+
    '<div class="rp-s"><label class="lbl" for="rpGrp">Regrouper par</label><select id="rpGrp" data-rpf="grp">'+opt("","Aucun regroupement",r.grp)+fo.filter(([,F])=>F.t!=="num").map(([k,F])=>opt(k,F.l,r.grp)).join("")+'</select>'+
      (r.grp&&O.f[r.grp]&&O.f[r.grp].t==="date"?'<select data-rpf="gu" aria-label="Unité de date">'+[["mois","Par mois"],["trim","Par trimestre"],["an","Par année"]].map(([k,l])=>opt(k,l,r.gu||"mois")).join("")+'</select>':'')+'</div>'+
    '<div class="rp-s"><label class="lbl" for="rpMes">Mesure</label><select id="rpMes" data-rpf="mes">'+opt("n","Nombre de "+O.unit[1],r.mes)+nums.map(([k,F])=>opt(k,"Somme · "+F.l,r.mes)).join("")+'</select></div>'+
    '<div class="rp-s"><span class="lbl">Affichage</span><div class="seg" role="group">'+[["barres","Barres"],["ligne","Ligne"],["metrique","Métrique"],["tableau","Tableau"]].concat(r.obj==="opps"?[["synthese","Synthèse"]]:[]).map(([k,l])=>'<button type="button" data-rpg="'+k+'" aria-pressed="'+((r.graph||"barres")===k)+'">'+l+'</button>').join("")+'</div></div>'+
    (r.grp&&O.f[r.grp]&&O.f[r.grp].t!=="date"?'<div class="rp-s"><label class="lbl" for="rpTop">Regroupements affichés</label><select id="rpTop" data-rpf="top">'+[[0,"Tous"],[5,"Les 5 premiers"],[10,"Les 10 premiers"],[20,"Les 20 premiers"]].map(([k,l])=>opt(k,l,r.top||0)).join("")+'</select></div>':'')+
    '<div class="rp-s rp-btns">'+(r._draft?'':'<button class="btn" type="button" data-rpact="cancel">Annuler</button>')+'<button class="btn primary" type="button" data-rpact="save">Enregistrer</button></div>'}
function rpRe(){const a=document.activeElement,id=a&&a.id,ds=a&&a.dataset?Object.assign({},a.dataset):null;render();
  if(id){const n=document.getElementById(id);if(n)n.focus({preventScroll:true})}else if(ds&&ds.rpfl){const n=document.querySelector('[data-rpfl="'+ds.rpfl+'"][data-k="'+ds.k+'"]');if(n)n.focus({preventScroll:true})}}
document.addEventListener("change",e=>{const t=e.target;if(!RP||S.tab!=="rapport"||!t.dataset)return;
  if(t.dataset.rpf){const k=t.dataset.rpf;let v=t.value;if(k==="top")v=+v||0;
    if(k==="obj"&&v!==RP.obj){RP.obj=v;RP.flt=[];RP.grp="";RP.mes="n";RP.top=0;if(RP.graph==="synthese")RP.graph="barres"}else if(k==="grp"){RP.grp=v;RP.top=0;if(v&&RO[RP.obj].f[v].t==="date"&&!RP.gu)RP.gu="mois"}else if(k!=="nom")RP[k]=v;rpRe();return}
  if(t.dataset.rpfl!=null){const f=RP.flt[+t.dataset.rpfl],k=t.dataset.k;if(!f)return;f[k]=t.value;
    if(k==="f"){const F=RO[RP.obj].f[t.value];f.op=opsFor(F.t)[0];f.v=F.t==="date"?"an":F.t==="enum"?(rpVals(RP,t.value)[0]||""):""}rpRe()}});
document.addEventListener("input",e=>{const t=e.target;if(!RP||S.tab!=="rapport")return;if(t.dataset&&t.dataset.rpf==="nom"){RP.nom=t.value;return}
  if(t.dataset&&t.dataset.rpfl!=null&&t.dataset.k==="v"&&t.tagName==="INPUT"){const f=RP.flt[+t.dataset.rpfl];if(f){f.v=t.value;clearTimeout(rpRe.t);rpRe.t=setTimeout(rpRe,400)}}});
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-rpnew],[data-rpact],[data-rpg],[data-rpfx]");if(!t)return;const d=t.dataset;
  if(d.rpnew!=null){RP={id:"rp-"+uid(),nom:"Nouveau rapport",obj:"opps",flt:[],grp:"etape",mes:"montant",graph:"barres",_draft:true};S.arg.rapport=RP.id;showTab("rapport",RP.id);return}
  if(!RP)return;
  if(d.rpg){RP.graph=d.rpg;rpRe();return}
  if(d.rpfx!=null){RP.flt.splice(+d.rpfx,1);rpRe();return}
  const a=d.rpact;
  if(a==="edit"){RPE=true;render();return}
  if(a==="cancel"){rpOpen(RP.id);render();return}
  if(a==="fadd"){const O=RO[RP.obj],k=Object.keys(O.f).find(x=>O.f[x].t==="enum")||Object.keys(O.f)[0],F=O.f[k];RP.flt.push({f:k,op:opsFor(F.t)[0],v:F.t==="date"?"an":F.t==="enum"?(rpVals(RP,k)[0]||""):""});rpRe();return}
  if(a==="save"){const n=vOf("rpNom");if(n)RP.nom=n;if(RP.std){RP.std=false}rpSave(RP);delete RP._draft;RPE=false;toast("Rapport enregistré : "+RP.nom);render();return}
  if(a==="dup"){const c=clone(RP);c.id="rp-"+uid();c.nom=RP.nom+" (copie)";delete c.std;delete c._draft;rpSave(c);RP=null;showTab("rapport",c.id);RPE=true;render();toast("Rapport dupliqué");return}
  if(a==="del"){if(t.dataset.armed!=="1"){t.dataset.armed="1";t.textContent="Confirmer la suppression";setTimeout(()=>{if(t.isConnected){t.dataset.armed="";t.textContent="Supprimer"}},4000);return}
    S.settings.rapports=(S.settings.rapports||[]).filter(x=>x.id!==RP.id);lsSave();RP=null;toast("Rapport supprimé");showTab("rapports");return}
  if(a==="dash"){if(RP._draft||RPE){const n=vOf("rpNom");if(n)RP.nom=n;rpSave(RP);delete RP._draft}const D=tbAll()[0];if(!D)return;D.comps.push({rid:RP.id,w:RP.graph==="metrique"?4:6,g:RP.graph||"barres"});tbSaveAll();toast("Ajouté au tableau de bord « "+D.nom+" »");return}});

/* ---------- Tableaux de bord ---------- */
const TB_NEW=[{rid:"std-synth-devis",w:6,g:"synthese"},{rid:"std-synth-tout",w:6,g:"synthese"}];
const TB_STD=[{id:"tb-pilotage",nom:"Pilotage commercial",comps:[{rid:"std-gagne-total",w:3,g:"metrique"},{rid:"std-perdu-total",w:3,g:"metrique"},{rid:"std-ouvert-total",w:3,g:"metrique"},{rid:"std-act-total",w:3,g:"metrique"}].concat(TB_NEW,[
  {rid:"std-gagne-mois",w:6,g:"barres"},{rid:"std-pipeline",w:6,g:"barres"},{rid:"std-famille",w:6,g:"barres"},{rid:"std-top-comptes",w:6,g:"barres"},
  {rid:"std-cmd-comptes",w:6,g:"barres"},{rid:"std-devis-mois",w:6,g:"barres"},{rid:"std-act-mois",w:6,g:"ligne"},{rid:"std-act-type",w:6,g:"barres"},{rid:"std-membres",w:6,g:"barres"},{rid:"std-perdu",w:6,g:"barres"}])}];
function tbAll(){if(!Array.isArray(S.settings.tbx)||!S.settings.tbx.length){S.settings.tbx=clone(TB_STD);S.settings.tbxV=2}
  /* V4.1 : le tableau « Pilotage commercial » existant reçoit une seule fois le perdu, les synthèses et les commandes sans devis */
  if(S.settings.tbxV!==2){const D=S.settings.tbx.find(x=>x.id==="tb-pilotage");if(D){const has=id=>D.comps.some(c=>c.rid===id);
      const i=D.comps.findIndex(c=>c.rid==="std-ouvert-total");if(!has("std-perdu-total"))D.comps.splice(Math.max(0,i),0,{rid:"std-perdu-total",w:4,g:"metrique"});
      D.comps.filter(c=>c.g==="metrique"&&["std-gagne-total","std-perdu-total","std-ouvert-total","std-act-total"].includes(c.rid)).forEach(c=>{c.w=3});
      const j=D.comps.reduce((a,c,k)=>c.g==="metrique"?k:a,-1)+1;TB_NEW.slice().reverse().forEach(c=>{if(!has(c.rid))D.comps.splice(j,0,clone(c))});
      if(!has("std-cmd-comptes")){const t=D.comps.findIndex(c=>c.rid==="std-top-comptes");D.comps.splice(t<0?D.comps.length:t+1,0,{rid:"std-cmd-comptes",w:6,g:"barres"})}}
    S.settings.tbxV=2;try{lsSave()}catch(e){}}
  return S.settings.tbx}
const tbSaveAll=()=>lsSave();
let TBE=false;
function renderTbx(){const el=$("#view-tbx"),L=tbAll(),D=L.find(x=>x.id===S.arg.tbx)||L[0];S.arg.tbx=D.id;
  const acts=(TBE?'<button class="btn" type="button" data-tbact="add">'+I_PLUS+'Composant</button><button class="btn" type="button" data-tbact="del">Supprimer ce tableau</button><button class="btn primary" type="button" data-tbact="done">Terminer</button>':
    '<button class="btn" type="button" data-tbact="new">'+I_PLUS+'Nouveau tableau de bord</button><button class="btn primary" type="button" data-tbact="edit">Modifier</button>');
  let h='<div class="page-h lv-h"><div class="grow"><span class="crumb">Tableaux de bord</span><h2>'+(TBE?'<input type="text" class="tb-nom" data-tbnom="1" value="'+esc(D.nom)+'" aria-label="Nom du tableau de bord">':'<button type="button" class="lv-vs" data-tbsw="1" aria-haspopup="menu">'+esc(D.nom)+CARET+'</button>')+'</h2>'+
    '<p class="sub">'+pl(D.comps.length,"composant")+' · données à jour au '+esc(fdate(todayISO()))+(TBE?' · réglez chaque composant, puis Terminer':'')+'</p></div><div class="bar">'+acts+'</div></div>';
  h+='<div class="tb-g">'+D.comps.map((c,i)=>{const r=rpGet(c.rid);if(!r)return '<div class="panel tb-c" style="grid-column:span '+c.w+'"><p class="hint">Rapport introuvable.</p>'+(TBE?tbCtl(c,i,D):'')+'</div>';
    const res=rpRun(r);return '<div class="panel tb-c" style="grid-column:span '+(window.innerWidth<900?12:c.w)+'"><div class="ph"><h2>'+esc(r.nom)+'</h2><button type="button" class="more" data-crmopen="rapport|'+esc(r.id)+'">Voir le rapport</button></div>'+
      rpChart(r,res,"tb-"+i,c.g)+(TBE?tbCtl(c,i,D):'')+'</div>'}).join("")+(TBE?'<button type="button" class="panel tb-add" data-tbact="add" style="grid-column:span 4">'+I_PLUS+'Ajouter un composant</button>':'')+'</div>';
  if(!D.comps.length&&!TBE)h+='<div class="panel"><div class="empty"><h3>Ce tableau de bord est vide</h3><p>Cliquez sur Modifier pour y ajouter des rapports.</p></div></div>';
  el.innerHTML=h}
const tbCtl=(c,i,D)=>'<div class="tb-ctl"><select data-tbc="'+i+'" data-k="rid" aria-label="Rapport">'+rpAll().map(r=>'<option value="'+esc(r.id)+'"'+(r.id===c.rid?' selected':'')+'>'+esc(r.nom)+'</option>').join("")+'</select>'+
  '<select data-tbc="'+i+'" data-k="g" aria-label="Affichage">'+[["barres","Barres"],["ligne","Ligne"],["metrique","Métrique"],["tableau","Tableau"]].concat((rpGet(c.rid)||{}).obj==="opps"?[["synthese","Synthèse"]]:[]).map(([k,l])=>'<option value="'+k+'"'+(c.g===k?' selected':'')+'>'+l+'</option>').join("")+'</select>'+
  '<select data-tbc="'+i+'" data-k="w" aria-label="Largeur">'+[[4,"Étroit"],[6,"Moyen"],[8,"Large"],[12,"Pleine largeur"]].map(([k,l])=>'<option value="'+k+'"'+(+c.w===k?' selected':'')+'>'+l+'</option>').join("")+'</select>'+
  '<span class="grow"></span><button type="button" class="lx-ib" data-tbmv="'+i+'" data-d="-1" title="Avancer" aria-label="Avancer"'+(i?'':' disabled')+'>←</button><button type="button" class="lx-ib" data-tbmv="'+i+'" data-d="1" title="Reculer" aria-label="Reculer"'+(i<D.comps.length-1?'':' disabled')+'>→</button>'+
  '<button type="button" class="lx-ib" data-tbrm="'+i+'" title="Retirer ce composant" aria-label="Retirer ce composant">×</button></div>';
XVIEW.tbx=renderTbx;
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-tbact],[data-tbsw],[data-tbmv],[data-tbrm]");if(!t||S.tab!=="tbx")return;const d=t.dataset,L=tbAll(),D=L.find(x=>x.id===S.arg.tbx)||L[0];
  if(d.tbsw){crmMenu(t,L.map(x=>({l:x.nom,n:x.comps.length,on:x.id===D.id,go:()=>{S.arg.tbx=x.id;showTab("tbx",x.id)}})));return}
  if(d.tbmv!=null){const i=+d.tbmv,j=i+(+d.d);if(j<0||j>=D.comps.length)return;const x=D.comps[i];D.comps[i]=D.comps[j];D.comps[j]=x;tbSaveAll();render();return}
  if(d.tbrm!=null){D.comps.splice(+d.tbrm,1);tbSaveAll();render();return}
  const a=d.tbact;
  if(a==="edit"){TBE=true;render();return}
  if(a==="done"){const n=document.querySelector("[data-tbnom]");if(n&&n.value.trim())D.nom=n.value.trim();TBE=false;tbSaveAll();render();return}
  if(a==="add"){D.comps.push({rid:rpAll()[0].id,w:6,g:"barres"});tbSaveAll();render();return}
  if(a==="new"){const N={id:"tb-"+uid(),nom:"Nouveau tableau de bord",comps:[]};L.push(N);tbSaveAll();TBE=true;showTab("tbx",N.id);return}
  if(a==="del"){if(L.length<2){toast("Gardez au moins un tableau de bord");return}if(t.dataset.armed!=="1"){t.dataset.armed="1";t.textContent="Confirmer la suppression";return}
    S.settings.tbx=L.filter(x=>x.id!==D.id);TBE=false;tbSaveAll();showTab("tbx",S.settings.tbx[0].id);toast("Tableau de bord supprimé")}});
document.addEventListener("change",e=>{const t=e.target;if(S.tab!=="tbx"||!t.dataset||t.dataset.tbc==null)return;const L=tbAll(),D=L.find(x=>x.id===S.arg.tbx)||L[0],c=D.comps[+t.dataset.tbc];if(!c)return;
  c[t.dataset.k]=t.dataset.k==="w"?+t.value:t.value;if(t.dataset.k==="rid"){const r=rpGet(t.value);if(r)c.g=r.graph||"barres"}tbSaveAll();render()});
document.addEventListener("input",e=>{const t=e.target;if(S.tab==="tbx"&&t.dataset&&t.dataset.tbnom){const L=tbAll(),D=L.find(x=>x.id===S.arg.tbx)||L[0];D.nom=t.value;tbSaveAll()}});

/* ---------- Prévisions ---------- */
function pvData(y){const t=todayISO(),cy=t.slice(0,4),obj=Number((S.settings.dvObj||{})[y])||0;
  /* Taux de transformation en montant sur 12 mois glissants, et délai moyen de réponse */
  /* Taux de transformation des devis (hors commandes sans devis) sur 12 mois glissants, en montant et en nombre */
  const dR=d=>d.statut==="accepte"?dAcc(d):dLost(d),dec=S.devis.filter(d=>(d.statut==="accepte"||dvLost(d))&&!dvCmd(d)&&dR(d)>=addD(t,-365)),win=dec.filter(d=>d.statut==="accepte");const accM=win.reduce((s,d)=>s+opTot(d),0),allM=dec.reduce((s,d)=>s+opTot(d),0);
  const tx=allM?accM/allM:0,txN=dec.length?win.length/dec.length:0;
  const decG=S.devis.filter(d=>(d.statut==="accepte"||dvLost(d))&&dR(d)>=addD(t,-365)),winG=decG.filter(d=>d.statut==="accepte"),mG=L=>L.reduce((s,d)=>s+opTot(d),0),txG=mG(decG)?mG(winG)/mG(decG):0,txGN=decG.length?winG.length/decG.length:0;/* Les devis importés d'Excel ont souvent une date de réponse égale à la date du devis : on ne garde que les vrais délais */
  const dl=dec.filter(d=>d.date&&d.dateRep&&d.dateRep>d.date).map(d=>ageJ(d.date)-ageJ(d.dateRep));const delai=dl.length?Math.max(1,Math.round(dl.reduce((a,b)=>a+b,0)/dl.length)):30;
  const M=Array.from({length:12},(_,i)=>({m:y+"-"+pad(i+1),obj:obj/12,won:0,wonA:0,cmd:0,wonN:0,lost:0,lostN:0,pipe:0,pond:0,n:0}));
  S.devis.forEach(d=>{if(d.statut==="accepte"){const a=dAcc(d);if(a.slice(0,4)===y){const x=M[+a.slice(5,7)-1];x.won+=opTot(d);x.wonA++;if(dvCmd(d))x.cmd+=opTot(d);else x.wonN++}}
    else if(dvLost(d)){const a=dLost(d);if(a.slice(0,4)===y){const x=M[+a.slice(5,7)-1];x.lost+=opTot(d);x.lostN++}}
    else if(dvAtt(d)){let e=d.date?addD(d.date,delai):t;if(e<t)e=t;if(e.slice(0,4)!==y)return;const i=+e.slice(5,7)-1,dorm=d.date&&d.date<addD(t,-90);M[i].pipe+=opTot(d);M[i].n++;if(!dorm)M[i].pond+=opTot(d)*tx}});
  return {M,obj,tx,txN,txG,txGN,delai,cur:y===cy?+t.slice(5,7)-1:(y<cy?12:-1)}}
let PVY=thisY();
function renderPrev(){const el=$("#view-prev"),y=PVY,P=pvData(y),M=P.M,sum=(L,f)=>L.reduce((s,x)=>s+x[f],0);
  const yrs=[...new Set(S.devis.map(d=>(d.date||"").slice(0,4)).filter(Boolean).concat([thisY(),String(+thisY()+1)]))].sort().reverse();
  const won=sum(M,"won"),pond=sum(M,"pond"),pipe=sum(M,"pipe");
  let h='<div class="page-h lv-h"><div class="grow"><span class="crumb">Prévisions</span><h2><button type="button" class="lv-vs" data-pvy="1" aria-haspopup="menu">Prévisions '+esc(y)+CARET+'</button></h2>'+
    '<p class="sub">Gagné par date de réponse · pipeline réparti à la date de devis + '+pl(P.delai,"jour")+' (délai moyen de réponse) · taux net sur 12 mois : '+Math.round(P.txGN*100)+' % en nombre, '+Math.round(P.txG*100)+' % en montant · devis seuls : '+Math.round(P.txN*100)+' % et '+Math.round(P.tx*100)+' %, taux utilisé pour le pondéré puisque le pipeline ne contient que des devis'+(dvPJ()?' · devis '+esc(dvPJTxt())+' comptés perdus':'')+'</p></div>'+
    '<div class="bar">'+dvPJCtl()+'<label class="pv-obj">Objectif annuel <input type="number" min="0" step="1000" id="pvObj" value="'+(P.obj||"")+'" placeholder="ex. 600000"> €</label><button class="btn" type="button" data-nav="analyse">Analyse des devis</button></div></div>';
  h+='<div class="kpis6 pv-k">'+[["Objectif",P.obj?eur(P.obj):"—",""],["Gagné",eur(won),P.obj?Math.round(won/P.obj*100)+" % de l'objectif":""],["Pipeline ouvert",eur(pipe),pl(sum(M,"n"),"devis en attente","devis en attente")],
    ["Pondéré",eur(pond),"au taux devis de "+Math.round(P.tx*100)+" % en montant"],["Gagné + pondéré",eur(won+pond),P.obj?Math.round((won+pond)/P.obj*100)+" % de l'objectif":""],["Écart à l'objectif",P.obj?eur(Math.max(0,P.obj-won-pond)):"—",P.obj?(won+pond>=P.obj?"objectif atteignable":"reste à trouver"):"fixez un objectif"]]
    .map(([l,v,d])=>'<div class="kpi"><span class="lbl">'+esc(l)+'</span><span class="v">'+esc(v)+'</span><span class="d">'+esc(d)+'</span></div>').join("")+'</div>';
  const row=(lbl,L,cls,open)=>{const o=sum(L,"obj"),w=sum(L,"won"),c=sum(L,"cmd"),wn=sum(L,"wonA"),l=sum(L,"lost"),ln=sum(L,"lostN"),p=sum(L,"pipe"),q=sum(L,"pond"),wd=w-c;
    const tx=wn+ln?Math.round(wn/(wn+ln)*100)+" % · "+(w+l?Math.round(w/(w+l)*100):0)+" %":"—";
    return '<tr class="'+(cls||'')+'"'+(open?' data-pvq="'+open+'"':'')+'><td>'+lbl+'</td><td class="r num">'+(P.obj?esc(eur(o)):"—")+'</td><td class="r num">'+esc(eur(w))+'</td><td class="r num sub">'+(c?esc(eur(c)):"—")+'</td><td class="r num">'+(P.obj?(o?Math.round(w/o*100):0)+" %":"—")+'</td>'+
      '<td class="r num">'+(l?esc(eur(l))+'<span class="sub"> ('+ln+')</span>':"—")+'</td><td class="r num">'+tx+'</td><td class="r num">'+esc(eur(p))+'</td><td class="r num">'+esc(eur(q))+'</td><td class="r num"><b>'+esc(eur(w+q))+'</b></td><td class="r num'+(P.obj&&w+q<o?' late':'')+'">'+(P.obj?esc(eur(o-w-q)):"—")+'</td></tr>'};
  const OPENQ=PVOPEN;
  h+='<div class="list-wrap"><table class="tbl pv-t"><thead><tr><th>Période</th><th class="r">Objectif</th><th class="r">Gagné</th><th class="r">dont commandes sans devis</th><th class="r">Atteinte</th><th class="r">Perdu</th><th class="r" title="Taux net : gagnés ÷ (gagnés + perdus), en nombre puis en montant">Taux net (nb · €)</th><th class="r">Pipeline</th><th class="r">Pondéré</th><th class="r">Gagné + pondéré</th><th class="r">Écart</th></tr></thead><tbody>'+
    [0,1,2,3].map(q=>{const L=M.slice(q*3,q*3+3),op=OPENQ.has(q);return row('<button type="button" class="kx" aria-expanded="'+op+'">'+(op?'▾':'▸')+'</button> T'+(q+1)+' '+esc(y),L,"pv-q",String(q))+(op?L.map((m,i)=>row('<span class="pv-m">'+esc(MOIS_C[q*3+i])+'</span>'+(q*3+i===P.cur?' <span class="pill op-env">en cours</span>':''),[m],"pv-mr")).join(""):"")}).join("")+
    row("<b>Année "+esc(y)+"</b>",M,"pv-y")+'</tbody></table></div>';
  /* Opportunités attendues ce mois-ci */
  const t=todayISO(),E=S.devis.filter(d=>d.statut==="attente"&&d.date&&addD(d.date,P.delai).slice(0,7)<=t.slice(0,7)&&dvAtt(d)).sort((a,b)=>opTot(b)-opTot(a)).slice(0,8);
  h+='<div class="rec-g pv-g"><div class="rec-m">'+lxPerf()+'</div><div class="rec-r">'+card("À conclure ce mois-ci",E.length,'<button type="button" class="more" data-nav="opps">Opportunités</button>',
    E.length?'<div class="rel-l">'+E.map(d=>{const k=kOf(d.compteId);return '<button type="button" class="rel-i" data-crmopen="opp|'+esc(d.id)+'"><b>'+esc(k?k.nom:opName(d))+'</b><span class="sub">'+esc(opName(d))+' · depuis '+esc(pl(ageJ(d.date),"jour"))+'</span><span class="v">'+esc(eur(opTot(d)))+opPill(d)+'</span></button>'}).join("")+'</div>':'<p class="hint">Aucune opportunité attendue ce mois-ci.</p>',"opp")+'</div></div>';
  el.innerHTML=h}
const PVOPEN=new Set([Math.floor((new Date().getMonth())/3)]);
XVIEW.prev=renderPrev;
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-pvq],[data-pvy]");if(!t||S.tab!=="prev")return;
  if(t.dataset.pvy){const yrs=[...new Set(S.devis.map(d=>(d.date||"").slice(0,4)).filter(Boolean).concat([thisY(),String(+thisY()+1)]))].sort().reverse();crmMenu(t,yrs.map(y=>({l:"Prévisions "+y,on:y===PVY,go:()=>{PVY=y;render()}})));return}
  const q=+t.dataset.pvq;PVOPEN.has(q)?PVOPEN.delete(q):PVOPEN.add(q);render()});
document.addEventListener("change",e=>{if(e.target&&e.target.id==="pvObj"){const v=Math.max(0,Math.round(Number(e.target.value)||0));S.settings.dvObj=Object.assign({},S.settings.dvObj||{},{[PVY]:v});lsSave();render();toast("Objectif "+PVY+" : "+eur(v))}});
