/* Registre · CSC — V3.66 · Affichage façon Lightning
   - Coque : la barre latérale devient une barre globale (logo, recherche, action rapide, utilitaires)
     et une barre d'onglets horizontale. Les éléments existants sont déplacés, pas recréés : leurs actions restent les mêmes.
   - Tableau de bord : nouveaux composants (performance des devis, assistant, événements du jour, devis clés,
     devis gagnés par famille) et disposition par défaut proche d'une page d'accueil Lightning.
   Chargé avant 18-demarrage.js (toujours en dernier) : partage les déclarations des fichiers précédents. */
"use strict";

const LX_WAF='<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="3" cy="3" r="1.5"/><circle cx="8" cy="3" r="1.5"/><circle cx="13" cy="3" r="1.5"/><circle cx="3" cy="8" r="1.5"/><circle cx="8" cy="8" r="1.5"/><circle cx="13" cy="8" r="1.5"/><circle cx="3" cy="13" r="1.5"/><circle cx="8" cy="13" r="1.5"/><circle cx="13" cy="13" r="1.5"/></svg>';
const LX_SHORT={tdb:"Tableau de bord",cibles:"Cibles",devis:"Devis",agenda:"Agenda",tournees:"Tournées",swot:"SWOT",pac:"PAC",bilan:"Bilan",analyse:"Analyse"};

/* ---------- Coque ---------- */
(()=>{const side=document.querySelector(".shell>.side");if(!side||side.classList.contains("lx"))return;
  const brand=side.querySelector(".brand"),gs=$("#gsBtn"),nav=$("#nav"),qk=$("#qk"),sf=side.querySelector(".side-f");
  const g=document.createElement("div");g.className="lx-g";
  const s=document.createElement("div");s.className="lx-s";if(gs){s.appendChild(gs);const l=gs.querySelector(".l");if(l)l.textContent="Rechercher dans Registre…"}
  const u=document.createElement("div");u.className="lx-u";
  u.innerHTML='<div class="lx-add"><button type="button" class="lx-ib" id="lxAdd" aria-haspopup="true" aria-expanded="false" aria-controls="lxPop" title="Action rapide">'+I_PLUS+'</button>'+
    '<div class="lx-pop" id="lxPop" role="menu" hidden><div class="lx-pt">Action rapide</div></div></div>';
  if(qk)u.querySelector("#lxPop").appendChild(qk);
  if(sf)[...sf.children].forEach(c=>{if(c.matches(".btn")&&!c.title)c.title=c.textContent.trim();u.appendChild(c)});
  if(brand)g.appendChild(brand);g.appendChild(s);g.appendChild(u);
  const n=document.createElement("div");n.className="lx-n";
  n.innerHTML='<button type="button" class="lx-app" data-nav="tdb" title="Tableau de bord">'+LX_WAF+'<b>Registre</b></button>';
  if(nav)n.appendChild(nav);
  side.prepend(n);side.prepend(g);side.classList.add("lx");side.setAttribute("aria-label","Barre de navigation")})();

/* Onglets : libellés courts (le titre complet reste au survol) */
{const base=renderNav;renderNav=function(){base();document.querySelectorAll("#nav button[data-nav]").forEach(b=>{const t=LX_SHORT[b.dataset.nav],l=b.querySelector(".l");if(t&&l)l.textContent=t})};}

/* Action rapide : ouvrir, fermer (clic à côté, Échap, ou après une action) */
function lxPop(open){const p=$("#lxPop"),b=$("#lxAdd");if(!p||!b)return;open=open==null?p.hidden:open;p.hidden=!open;b.setAttribute("aria-expanded",String(open));
  if(open)renderQk()}
document.addEventListener("click",e=>{const t=e.target;if(!t.closest)return;
  if(t.closest("#lxAdd")){lxPop();return}
  const p=$("#lxPop");if(!p||p.hidden)return;
  if(t.closest("#lxPop button"))setTimeout(()=>lxPop(false),0);else if(!t.closest("#lxPop"))lxPop(false)},true);
document.addEventListener("keydown",e=>{if(e.key==="Escape"){const p=$("#lxPop");if(p&&!p.hidden){lxPop(false);const b=$("#lxAdd");if(b)b.focus()}}});

/* ---------- Infobulles des graphiques (texte inséré avec textContent) ---------- */
const LXD={};   /* données des graphiques affichés, par identifiant */
let LXT=null;
function lxTip(x,y,head,rows){if(!LXT){LXT=document.createElement("div");LXT.className="lx-tip";LXT.setAttribute("role","status");document.body.appendChild(LXT)}
  LXT.replaceChildren();const h=document.createElement("div");h.className="h";h.textContent=head;LXT.appendChild(h);
  rows.forEach(([k,lbl,val])=>{const r=document.createElement("div");r.className="r";const i=document.createElement("i");if(k==="dash")i.className="dash";else i.style.setProperty("--lxk",k);
    const sp=document.createElement("span");sp.textContent=lbl;const b=document.createElement("b");b.textContent=val;r.append(i,sp,b);LXT.appendChild(r)});
  LXT.hidden=false;const w=LXT.offsetWidth,hh=LXT.offsetHeight;LXT.style.left=Math.min(window.innerWidth-w-8,x+14)+"px";LXT.style.top=Math.max(8,y-hh-12)+"px"}
function lxTipOff(){if(LXT)LXT.hidden=true;document.querySelectorAll(".lx-svg .xh.on").forEach(l=>l.classList.remove("on"))}
document.addEventListener("pointermove",e=>{const t=e.target.closest&&e.target.closest("[data-lxc]");if(!t){if(LXT&&!LXT.hidden)lxTipOff();return}
  const D=LXD[t.dataset.lxc],i=+t.dataset.lxi;if(!D)return;
  if(D.kind==="line"){const sv=t.ownerSVGElement,xh=sv&&sv.querySelector(".xh");if(xh){xh.setAttribute("x1",D.xs[i]);xh.setAttribute("x2",D.xs[i]);xh.classList.add("on")}
    lxTip(e.clientX,e.clientY,D.lbl[i],D.rows(i))}
  else lxTip(e.clientX,e.clientY,D.lbl[i],D.rows(i))});
document.addEventListener("pointerleave",lxTipOff);
document.addEventListener("scroll",lxTipOff,true);

/* ---------- Petits outils ---------- */
const lxK=n=>{n=Number(n)||0;const a=Math.abs(n);return a>=1e6?(n/1e6).toLocaleString("fr-FR",{maximumFractionDigits:1})+" M€":a>=1e4?Math.round(n/1e3).toLocaleString("fr-FR")+" k€":eur(n)};
const lxNice=v=>{if(v<=0)return 1;const p=Math.pow(10,Math.floor(Math.log10(v))),f=v/p;return (f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*p};
const LX_MOIS=["janv.","févr.","mars","avr.","mai","juin","juil.","août","sept.","oct.","nov.","déc."];
const LX_IC={visite:I_EV.visite||"",visio:I_EV.visio||"",reunion:'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="6" cy="5.5" r="2"/><path d="M2.5 13c.4-2.2 1.8-3.4 3.5-3.4S9.1 10.8 9.5 13"/><circle cx="11" cy="6.2" r="1.6"/><path d="M10.4 9.7c1.7-.2 2.9.9 3.2 3"/></svg>',
  devis:'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 1.8h6l2.5 2.5v9.9H4z"/><path d="M6.4 8h3.6M6.4 10.4h3.6"/></svg>'};
const lxDt=(head,rows)=>'<details class="lx-dt"><summary>Voir les données</summary><table><thead><tr>'+head.map((h,i)=>'<th'+(i?' class="r"':'')+'>'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+
  rows.map(r=>'<tr>'+r.map((c,i)=>'<td'+(i?' class="r num"':'')+'>'+esc(c)+'</td>').join("")+'</tr>').join("")+'</tbody></table></details>';
const lxCard=(title,link,body)=>'<div class="panel"><div class="ph"><h2>'+esc(title)+'</h2>'+(link||"")+'</div>'+body+'</div>';

/* ---------- Performance des devis : cumul gagné et gagné + en attente, par mois, face à l'objectif ---------- */
function lxPerf(){const y=String(new Date().getFullYear()),t=todayISO(),cm=+t.slice(5,7),obj=Number((S.settings.dvObj||{})[y])||0;
  const M=typeof anMonths==="function"?anMonths(y):Array.from({length:12},()=>({accM:0}));
  const pend=Array(12).fill(0);S.devis.forEach(d=>{if(dvAtt(d)&&(d.date||"").slice(0,4)===y){const m=+d.date.slice(5,7)-1;if(m>=0)pend[m]+=dvSum(d).tot}});
  const won=[],tot=[];let a=0,b=0;for(let i=0;i<cm;i++){a+=M[i].accM||0;b+=pend[i];won.push(a);tot.push(a+b)}
  const wonY=won[won.length-1]||0,pendY=tot[tot.length-1]-wonY,sm=f=>M.reduce((a,x)=>a+(x[f]||0),0),lostN=sm("lost"),lostM=sm("lostM"),aD=sm("accD"),aDM=sm("accDM"),aN=sm("acc"),aM=sm("accM"),attN=S.devis.filter(d=>dvAtt(d)&&(d.date||"").slice(0,4)===y).length,cmdM=sm("accM")-aDM,pc=(a,b)=>b?Math.round(a/b*100)+" %":"–";
  const W=720,H=220,L=58,R=84,T=12,B=26,pw=W-L-R,ph=H-T-B,hi=Math.max(obj,...tot,1)*1.04,stp=lxNice(hi/4),nt=Math.max(1,Math.ceil(hi/stp)),max=stp*nt,X=i=>L+pw*(i+.5)/12,Y=v=>T+ph-(v/max)*ph;
  let s='<svg class="lx-svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Devis '+y+' : '+esc(eur(wonY))+' gagnés, '+esc(eur(pendY))+' en attente'+(obj?', objectif '+esc(eur(obj)):'')+'">';
  for(let k=0;k<=nt;k++){const v=stp*k,yy=Y(v);s+='<line class="'+(k?'gl':'ax')+'" x1="'+L+'" x2="'+(W-R)+'" y1="'+yy+'" y2="'+yy+'"/><text x="'+(L-8)+'" y="'+(yy+4)+'" text-anchor="end">'+esc(lxK(v))+'</text>'}
  LX_MOIS.forEach((m,i)=>{s+='<text x="'+X(i)+'" y="'+(H-8)+'" text-anchor="middle">'+m+'</text>'});
  if(obj)s+='<line class="ref" x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(obj)+'" y2="'+Y(obj)+'"/><text x="'+(W-R+6)+'" y="'+(Y(obj)+4)+'">Objectif</text>';
  const path=a=>a.map((v,i)=>(i?"L":"M")+X(i).toFixed(1)+" "+Y(v).toFixed(1)).join(" ");
  if(won.length){s+='<path class="a1" d="'+path(won)+' L'+X(won.length-1).toFixed(1)+' '+Y(0)+' L'+X(0).toFixed(1)+' '+Y(0)+' Z"/>';
    s+='<path class="s2" d="'+path(tot)+'"/><path class="s1" d="'+path(won)+'"/>';
    const li=won.length-1,yw=Y(won[li]),yt=Y(tot[li]),gap=Math.abs(yt-yw)<14;
    s+='<circle class="d2" cx="'+X(li)+'" cy="'+yt+'" r="4"/><circle class="d1" cx="'+X(li)+'" cy="'+yw+'" r="4"/>';
    s+='<text class="lx-val" x="'+(X(li)+9)+'" y="'+((gap?Math.min(yt,yw)-4:yt)+4)+'">'+esc(lxK(tot[li]))+'</text><text class="lx-val" x="'+(X(li)+9)+'" y="'+((gap?Math.max(yt,yw)+10:yw)+4)+'">'+esc(lxK(won[li]))+'</text>'}
  s+='<line class="xh" x1="0" x2="0" y1="'+T+'" y2="'+(T+ph)+'"/>';
  for(let i=0;i<cm;i++)s+='<rect class="hit" data-lxc="perf" data-lxi="'+i+'" x="'+(L+pw*i/12)+'" y="'+T+'" width="'+(pw/12)+'" height="'+ph+'"/>';
  s+='</svg>';
  LXD.perf={kind:"line",xs:LX_MOIS.map((_,i)=>X(i)),lbl:LX_MOIS.map(m=>m+" "+y),rows:i=>[["var(--lx-s1)","Gagné (cumul)",eur(won[i])],["var(--lx-s2)","Gagné + en attente",eur(tot[i])]].concat(obj?[["dash","Objectif",eur(obj)]]:[])};
  const st='<div class="lx-st"><div><span>Gagné '+y+'</span><b>'+esc(eur(wonY))+'</b>'+(cmdM?'<span>dont '+esc(eur(cmdM))+' de commandes sans devis</span>':'')+'</div><div><span>Perdu '+y+'</span><b>'+esc(eur(lostM))+'</b><span>'+esc(pl(lostN,"devis","devis"))+'</span></div><div><span>En attente</span><b>'+esc(eur(pendY))+'</b></div>'+
    '<div><span>Taux net</span><b>'+pc(aN,aN+lostN)+' <small>en nombre</small> · '+pc(aM,aM+lostM)+' <small>en montant</small></b><span>taux global '+pc(aN,aN+lostN+attN)+' · '+pc(aM,aM+lostM+pendY)+'</span></div>'+
    '<div><span>Objectif</span><b>'+(obj?esc(eur(obj)):'<button type="button" class="more" data-nav="analyse">Fixer un objectif</button>')+'</b></div>'+(obj?'<div><span>Atteint</span><b>'+Math.round(wonY/obj*100)+' %</b></div>':'')+'</div>';
  const lg='<div class="lx-lg"><span><i style="--lxk:var(--lx-s1)"></i>Gagné (cumul)</span><span><i style="--lxk:var(--lx-s2)"></i>Gagné + en attente</span>'+(obj?'<span><i class="dash"></i>Objectif</span>':'')+'</div>';
  const dt=lxDt(["Mois","Gagné (cumul)","Gagné + en attente"],won.map((v,i)=>[LX_MOIS[i]+" "+y,eur(v),eur(tot[i])]));
  return lxCard("Performance des devis · "+y,'<button type="button" class="more" data-nav="analyse">Analyse des devis</button>','<div class="lx-viz">'+st+lg+s+dt+'</div>')}

/* ---------- Assistant : ce qui demande votre attention ---------- */
function lxAssist(){const t=todayISO(),it=[];
  const late=S.actions.concat(S.reunions).filter(a=>isOpen(a)&&a.date&&a.date<t).length;
  if(late)it.push(["crit","!",pl(late,"action en retard","actions en retard"),"À rattraper dans l'agenda",' data-agf="retard"']);
  const rel=typeof dvRelList==="function"?dvRelList():[];
  if(rel.length)it.push(["warn","€",pl(rel.length,"devis à relancer","devis à relancer"),eur(rel.reduce((s,d)=>s+dvSum(d).tot,0))+" en jeu",' data-dvv="relance"']);
  const dorm=S.devis.filter(dvExp);
  if(dorm.length)it.push(["warn","?",pl(dorm.length,"devis "+dvPJTxt(),"devis "+dvPJTxt()),"Comptés perdus dans les chiffres : à relancer une dernière fois, ou à classer",' data-dvv="attente"']);
  const todo=S.devis.filter(d=>typeof dvToDo==="function"&&dvToDo(d));
  if(todo.length)it.push(["info","✓",pl(todo.length,"devis accepté à réaliser","devis acceptés à réaliser"),"Prestations pas encore toutes faites",' data-dvv="arealiser"']);
  const pa=S.cibles.filter(c=>isActive(c)&&c.priorite==="A"&&!nextFor(c)).length;
  if(pa)it.push(["info","A",pl(pa,"cible priorité A sans prochaine action","cibles priorité A sans prochaine action"),"Planifier un RDV ou un appel",' data-nav="cibles"']);
  const lb=S.settings.lastBackup,days=lb?Math.floor((Date.now()-new Date(lb).getTime())/864e5):null;
  if(days==null||days>=7)it.push(["warn","↓",days==null?"Aucune sauvegarde faite":"Dernière sauvegarde il y a "+pl(days,"jour"),"Vos données ne sont que dans ce navigateur",' data-act="export"']);
  const today=S.actions.filter(a=>isOpen(a)&&a.date===t).length;
  if(today)it.push(["ok","•",pl(today,"action prévue aujourd'hui","actions prévues aujourd'hui"),"Voir l'agenda du jour",' data-agf="afaire"']);
  const body=it.length?'<div class="lx-li">'+it.map(([c,g,b,s,a])=>'<button type="button" class="lx-as"'+a+'><span class="ic '+c+'" aria-hidden="true">'+g+'</span><span><b>'+esc(b)+'</b><span>'+esc(s)+'</span></span></button>').join("")+'</div>'
    :'<p class="lx-empty">Rien ne demande votre attention : tout est à jour.</p>';
  return lxCard("Assistant","",body)}

/* ---------- Événements d'aujourd'hui (RDV, visios, réunions) ---------- */
function lxEvents(){const t=todayISO();
  const A=S.actions.filter(a=>a.date===t&&isRdv(a.type)&&a.statut!=="annule"),R=S.reunions.filter(r=>r.date===t&&r.statut!=="annule");
  const L=A.map(a=>({a,h:a.heure||""})).concat(R.map(r=>({r,h:r.heure||""}))).sort((p,q)=>(p.h||"99").localeCompare(q.h||"99"));
  const row=o=>{if(o.a){const a=o.a,k=kOf(a.compteId);return '<button type="button" class="lx-it" data-aid="'+esc(a.id)+'" style="--lxc:#B655DE"><span class="lx-tm">'+(o.h?esc(o.h.replace(":","h")):'<small>Journée</small>')+'</span><span class="t"><b>'+esc(a.objet||ALBL[a.type]||"RDV")+'</b><span>'+esc([k?k.nom:"",a.lieu].filter(Boolean).join(" · "))+'</span></span><span class="v"><small>'+esc(ALBL[a.type]||"")+'</small></span></button>'}
    const r=o.r;return '<button type="button" class="lx-it" data-rid="'+esc(r.id)+'" style="--lxc:#B655DE"><span class="lx-tm">'+(o.h?esc(o.h.replace(":","h")):'<small>Journée</small>')+'</span><span class="t"><b>'+esc(typeof rsTitle==="function"?rsTitle(r):r.titre||"Réunion")+'</b><span>'+esc(r.agence||"")+'</span></span><span class="v"><small>Réunion</small></span></button>'};
  let body=L.length?'<div class="lx-li">'+L.map(row).join("")+'</div>':'';
  if(!L.length){const nx=S.actions.filter(a=>isOpen(a)&&isRdv(a.type)&&a.date>t).concat(S.reunions.filter(r=>isOpen(r)&&r.date>t)).sort(aSort)[0];
    body='<p class="lx-empty">Aucun rendez-vous aujourd\'hui.'+(nx?' Prochain : '+esc(fdate(nx.date))+(nx.heure?' à '+esc(nx.heure.replace(":","h")):'')+' · '+esc(nx.objet||nx.titre||"")+'.':'')+'</p>'}
  return lxCard("Événements d'aujourd'hui",'<button type="button" class="more" data-nav="agenda">Agenda</button>',body)}

/* ---------- Devis clés : les plus gros devis en attente ---------- */
function lxKeyDeals(){const t=todayISO(),L=S.devis.filter(dvAtt).map(d=>({d,m:dvSum(d).tot})).sort((a,b)=>b.m-a.m).slice(0,6);
  const body=L.length?'<div class="lx-li">'+L.map(({d,m})=>{const k=kOf(d.compteId),age=d.date?Math.round((new Date(t)-new Date(d.date))/864e5):null,rel=typeof dvRel==="function"&&dvRel(d);
    return '<button type="button" class="lx-it" data-dvid="'+esc(d.id)+'" style="--lxc:#FF5D2D"><span class="ic">'+LX_IC.devis+'</span><span class="t"><b>'+esc(k?k.nom:"Compte introuvable")+'</b><span>'+esc([d.numero?"N° "+d.numero:"",d.objet].filter(Boolean).join(" · "))+'</span></span>'+
      '<span class="v">'+esc(eur(m))+'<small'+(rel?' class="late"':'')+'>'+(age!=null?'depuis '+esc(pl(age,"jour")):'')+(rel?' · à relancer':'')+'</small></span></button>'}).join("")+'</div>'
    :'<p class="lx-empty">Aucun devis en attente.</p>';
  return lxCard("Devis clés",'<button type="button" class="more" data-dvv="attente">Tous les devis en attente</button>',body)}

/* ---------- Devis gagnés par famille de clients (année en cours) ---------- */
function lxFamCA(){const y=String(new Date().getFullYear()),G=new Map();
  S.devis.forEach(d=>{if(d.statut!=="accepte")return;const a=typeof dAcc==="function"?dAcc(d):(d.dateRep||d.date||"");if(a.slice(0,4)!==y)return;
    const k=kOf(d.compteId),f=(k&&FNOM[famOf(k)])||"Famille non renseignée",g=G.get(f)||{m:0,n:0};g.m+=dvSum(d).tot;g.n++;G.set(f,g)});
  let L=[...G.entries()].map(([f,g])=>({f,m:g.m,n:g.n})).sort((a,b)=>b.m-a.m);
  if(L.length>6){const o=L.slice(5);L=L.slice(0,5).concat([{f:"Autres familles",m:o.reduce((s,x)=>s+x.m,0),n:o.reduce((s,x)=>s+x.n,0)}])}
  if(!L.length)return lxCard("Devis gagnés par famille · "+y,"",'<p class="lx-empty">Aucun devis accepté cette année.</p>');
  const W=420,rh=34,T=4,LW=150,RW=74,H=T+L.length*rh,max=Math.max(...L.map(x=>x.m),1),bw=W-LW-RW;
  let s='<svg class="lx-svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Montant des devis acceptés en '+y+' par famille de clients">';
  L.forEach((x,i)=>{const yy=T+i*rh,w=Math.max(8,bw*x.m/max),cy=yy+rh/2,bh=16,nm=x.f.length>24?x.f.slice(0,23)+"…":x.f;
    s+='<g><rect class="bhit" data-lxc="famca" data-lxi="'+i+'" x="0" y="'+yy+'" width="'+W+'" height="'+rh+'"/>'+
      '<path class="bar" pointer-events="none" d="M'+LW+' '+(cy-bh/2)+'h'+(w-4)+'a4 4 0 0 1 4 4v'+(bh-8)+'a4 4 0 0 1-4 4h-'+(w-4)+'z"/>'+
      '<text x="'+(LW-8)+'" y="'+(cy+4)+'" text-anchor="end" pointer-events="none">'+esc(nm)+'</text><text class="lx-val" x="'+(LW+w+6)+'" y="'+(cy+4)+'" pointer-events="none">'+esc(lxK(x.m))+'</text></g>'});
  s+='</svg>';
  LXD.famca={kind:"bar",lbl:L.map(x=>x.f),rows:i=>[["var(--lx-s1)",pl(L[i].n,"devis accepté","devis acceptés"),eur(L[i].m)]]};
  return lxCard("Devis gagnés par famille · "+y,'<button type="button" class="more" data-nav="analyse">Analyse</button>','<div class="lx-viz">'+s+lxDt(["Famille","Devis","Montant"],L.map(x=>[x.f,String(x.n),eur(x.m)]))+'</div>')}

/* ---------- Branchement dans le tableau de bord personnalisable ---------- */
(()=>{const add=[["perf","Performance des devis",8],["assist","Assistant",4],["events","Événements d'aujourd'hui",4],["keydeals","Devis clés",4],["famca","Devis gagnés par famille",4]];
  add.forEach(([id,l,w])=>{if(!DWT[id]){DW.push([id,l,w]);DWT[id]=l}})})();
/* Disposition d'origine façon page d'accueil Lightning : appliquée une fois en V3.66, puis par « Disposition d'origine » */
const LX_DASH=[["kpis",12,1],["perf",8,1],["assist",4,1],["events",4,1],["todo",4,1],["keydeals",4,1],["suividevis",12,1],["pipe",4,1],["famca",4,1],["recent",4,1],
  ["cal",8,1],["crs",4,1],["prioA",4,0],["notes",4,0],["pac",4,0],["devis",6,0],["perdus",6,0],["visites",4,0]];
const lxDashDef=()=>LX_DASH.filter(([id])=>DWT[id]).map(([id,w,on])=>({id,w,h:0,on:!!on}));
{const base=dashHTML;dashHTML=function(W){
  if(!S.settings.dash366){S.settings.dash=lxDashDef();S.settings.dash366=now();try{lsSave()}catch(e){}}
  const c=dashCfg(),on=id=>c.some(x=>x.id===id&&x.on)||DEDIT;
  if(on("perf"))W.perf=lxPerf();if(on("assist"))W.assist=lxAssist();if(on("events"))W.events=lxEvents();if(on("keydeals"))W.keydeals=lxKeyDeals();if(on("famca"))W.famca=lxFamCA();
  return base(W)};}
/* « Disposition d'origine » remet la disposition Lightning */
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest('[data-act="dreset"]');if(!t)return;
  setTimeout(()=>{S.settings.dash=lxDashDef();lsSave();if(S.tab==="tdb")render()},0)});
