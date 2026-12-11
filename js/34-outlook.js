/* Registre · CSC — Envoi vers Outlook : les nouveaux rendez-vous, actions, réunions et relances de devis
   réunis dans un seul fichier .ics à importer dans Outlook. Registre retient ce qui est déjà parti
   (S.settings.olSent) : chaque envoi n'ajoute que le nouveau et signale ce qui a changé.
   Les relances de devis à venir apparaissent aussi dans le calendrier de Registre.
   Chargé avant 18-demarrage.js (toujours en dernier) : partage les déclarations des fichiers précédents. */
"use strict";

const OL_GRP=[["rdv","Rendez-vous et visios"],["appel","Appels"],["rappel","Rappels, tâches et mails"],["reunion","Réunions"],["relance","Relances de devis"]];
const OL_GL=Object.fromEntries(OL_GRP.map(([g,l])=>[g,g==="relance"?"Relance":g==="reunion"?"Réunion":g==="rdv"?"RDV":g==="appel"?"Appel":"Rappel"]));
const OL_OF={visite:"rdv",visio:"rdv",evenement:"rdv",appel:"appel",mail:"rappel",tache:"rappel",note:"rappel",autre:"rappel"};
const OL_DUR={visite:60,visio:60,evenement:60,appel:30,mail:15,tache:15,note:15,autre:30};
const I_OL=SV+'<rect x="2.5" y="3.5" width="11" height="10" rx="1.5"/><path d="M2.5 6.5h11M5.5 2v3M10.5 2v3M8 8v3.6M6.4 10 8 11.6 9.6 10"/></svg>';
const olOn=g=>!(S.settings.olOff||[]).includes(g);
const olSent=()=>{if(!S.settings.olSent||typeof S.settings.olSent!=="object")S.settings.olSent={};return S.settings.olSent};
const olHM=h=>{const m=/^(\d{1,2})[:h](\d{2})$/.exec(String(h||"").trim());return m&&+m[1]<24&&+m[2]<60?m[1].padStart(2,"0")+":"+m[2]:""};
const olSig=i=>[i.date,i.heure,i.titre,i.lieu].join("|");
const olName=()=>"Registre_Outlook_"+todayISO()+".ics";

/* ---------- Relances de devis dans le calendrier de Registre ---------- */
function dvRelByDay(){const m=new Map();S.devis.forEach(d=>{const due=dvRelDue(d);if(!due)return;if(!m.has(due))m.set(due,[]);m.get(due).push(d)});return m}
function dvRelEv(d,withK){const k=kOf(d.compteId),due=dvRelDue(d),late=due<todayISO();
  return '<button type="button" class="ev k-dvrel'+(late?' late':'')+'" data-dvrel="'+esc(d.id)+'" title="'+esc("Relancer le devis"+(d.numero?" n° "+d.numero:"")+(k?" · "+k.nom:"")+" · "+eur(dvSum(d).tot)+" HT")+'">'+
    '<span class="o">'+(withK?'Relance devis'+(d.numero?' n° '+esc(d.numero):''):'Relance'+(k?' · '+esc(k.nom):' devis'))+'</span>'+(withK&&k?'<span class="k">'+esc(k.nom)+'</span>':'')+'</button>'}

/* ---------- Ce qui part dans Outlook : à faire, à partir d'aujourd'hui ---------- */
function olItems(){const t=todayISO(),L=[];
  S.actions.forEach(a=>{if(!isOpen(a)||!a.date||a.date<t||a.origine==="mailing")return;const g=OL_OF[a.type]||"rappel";if(!olOn(g))return;
    const k=kOf(a.compteId),ct=ctById(a.contactId),obj=a.objet||ALBL[a.type]||"Action";
    L.push({key:"a:"+a.id,g,date:a.date,heure:olHM(a.heure),dur:OL_DUR[a.type]||30,
      titre:obj+(k&&!obj.includes(k.nom)?" · "+k.nom:""),
      lieu:a.lieu||(a.type==="visite"&&k?[k.adresse,[k.cp,k.ville].filter(Boolean).join(" ")].filter(Boolean).join(", "):""),
      desc:[ALBL[a.type]||"",k?"Compte : "+k.nom:"",ct?"Contact : "+[ct.nom,ct.fonction,ct.tel,ct.mail].filter(Boolean).join(" · "):"",a.accompagnant?"Avec : "+a.accompagnant:"",a.details||""].filter(Boolean).join("\n")})});
  if(olOn("reunion"))S.reunions.forEach(r=>{if(!isOpen(r)||isOl(r)||!r.date||r.date<t)return;
    L.push({key:"r:"+r.id,g:"reunion",date:r.date,heure:olHM(r.heure),dur:60,titre:rsTitle(r),lieu:r.agence||"",
      desc:[RTL[r.type]||"Réunion",r.participants?"Participants : "+r.participants:"",r.points||""].filter(Boolean).join("\n")})});
  if(olOn("relance"))S.devis.forEach(d=>{const due=dvRelDue(d);if(!due||due<t)return;const k=kOf(d.compteId),n=(d.relances||[]).length,ct=ctById(d.contactId);
    L.push({key:"d:"+d.id+":"+n,g:"relance",date:due,heure:"",dur:0,titre:"Relancer le devis"+(d.numero?" n° "+d.numero:"")+(k?" · "+k.nom:""),lieu:"",
      desc:[(n?"Relance n° "+(n+1):"Première relance")+(d.date?" · devis du "+fdate(d.date):""),"Montant : "+eur(dvSum(d).tot)+" HT",d.objet?"Objet : "+d.objet:"",
        ct?"Contact : "+[ct.nom,ct.tel,ct.mail].filter(Boolean).join(" · "):"","Le mail de relance est prêt dans Registre (Devis à relancer)."].filter(Boolean).join("\n")})});
  return L.sort((a,b)=>a.date.localeCompare(b.date)||(a.heure||"99").localeCompare(b.heure||"99")||a.titre.localeCompare(b.titre))}
/* Envoyé puis annulé ou clos dans Registre : un fichier .ics ne sait pas retirer un rendez-vous d'Outlook */
function olCancelled(key){const [c,id,n]=key.split(":");
  if(c==="a"){const a=S.actions.find(x=>x.id===id);return !a||a.statut==="annule"}
  if(c==="r"){const r=S.reunions.find(x=>x.id===id);return !r||r.statut==="annule"}
  if(c==="d"){const d=S.devis.find(x=>x.id===id);if(!d)return true;if((d.relances||[]).length>+n)return false;return d.statut!=="attente"}
  return false}
function olPlan(){const cur=olItems(),M=olSent(),t=todayISO(),keys=new Set(cur.map(i=>i.key)),nu=[],mod=[];
  cur.forEach(i=>{const s=M[i.key];if(!s)nu.push(i);else if(s.s!==olSig(i))mod.push(i)});
  const gone=Object.entries(M).filter(([k,s])=>!keys.has(k)&&(s.d||"")>=t&&olCancelled(k)).map(([k,s])=>({key:k,date:s.d,heure:s.h||"",titre:s.t||""})).sort((a,b)=>a.date.localeCompare(b.date));
  return {cur,nu,mod,gone}}
const olPendingN=()=>{try{const P=olPlan();return P.nu.length+P.mod.length}catch(e){return 0}};

/* ---------- Fichier iCalendar (.ics), lu par Outlook classique, le nouvel Outlook et Outlook sur le web ---------- */
const icsEsc=s=>String(s==null?"":s).replace(/\\/g,"\\\\").replace(/;/g,"\\;").replace(/,/g,"\\,").replace(/\r?\n/g,"\\n");
const icsUTC=dt=>dt.toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,"");
const icsDay=iso=>iso.replace(/-/g,"");
function icsFold(line){const enc=new TextEncoder();let out="",cur="",len=0;
  for(const ch of line){const b=enc.encode(ch).length;if(len+b>75){out+=cur+"\r\n ";cur="";len=1}cur+=ch;len+=b}
  return out+cur}
function olICS(list){const M=olSent(),stamp=icsUTC(new Date());
  const L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//CSC//Registre//FR","CALSCALE:GREGORIAN","METHOD:PUBLISH","X-WR-CALNAME:Registre"];
  list.forEach(i=>{const s=M[i.key];
    L.push("BEGIN:VEVENT","UID:registre-"+i.key.replace(/:/g,"-")+"@csc","DTSTAMP:"+stamp,"SEQUENCE:"+(s?(s.n||0)+1:0),"SUMMARY:"+icsEsc(i.titre));
    if(i.heure){const [Y,Mo,D]=i.date.split("-").map(Number),[h,m]=i.heure.split(":").map(Number),st=new Date(Y,Mo-1,D,h,m),en=new Date(st.getTime()+(i.dur||30)*6e4);
      L.push("DTSTART:"+icsUTC(st),"DTEND:"+icsUTC(en),"TRANSP:OPAQUE")}
    else L.push("DTSTART;VALUE=DATE:"+icsDay(i.date),"DTEND;VALUE=DATE:"+icsDay(addD(i.date,1)),"TRANSP:TRANSPARENT","X-MICROSOFT-CDO-BUSYSTATUS:FREE","X-MICROSOFT-CDO-ALLDAYEVENT:TRUE");
    if(i.lieu)L.push("LOCATION:"+icsEsc(i.lieu));
    if(i.desc)L.push("DESCRIPTION:"+icsEsc(i.desc));
    L.push("CATEGORIES:Registre");
    if(i.heure)L.push("BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:"+icsEsc(i.titre),"TRIGGER:-PT15M","END:VALARM");
    L.push("END:VEVENT")});
  L.push("END:VCALENDAR");return L.map(icsFold).join("\r\n")+"\r\n"}

/* ---------- Fenêtre « Envoyer vers Outlook » ---------- */
let OL=null;
const olPick=P=>P.nu.concat(P.mod).filter(i=>!OL.off.has(i.key));
function olOpen(){if(MODAL)closeModal();
  const M=olSent(),lim=addD(todayISO(),-90);Object.keys(M).forEach(k=>{if((M[k].d||"")<lim)delete M[k]});
  OL={off:new Set(),undo:null,help:false};olDraw()}
function olRow(i,cls){const chk=cls!=="gone";
  return '<'+(chk?'label':'div')+' class="ol-r'+(cls?' ol-'+cls:'')+'">'+(chk?'<input type="checkbox" data-olk="'+esc(i.key)+'"'+(OL.off.has(i.key)?'':' checked')+'>':'')+
    '<span class="ol-d num">'+esc(fday(i.date))+(i.heure?' · '+esc(i.heure.replace(":","h")):'')+'</span><span class="grow">'+esc(i.titre)+'</span>'+(i.g?'<span class="sub">'+esc(OL_GL[i.g]||"")+'</span>':'')+'</'+(chk?'label':'div')+'>'}
function olDraw(){const P=olPlan(),pick=olPick(P),n=pick.length,U=OL.undo;
  const sec=(h,L,cls,note)=>L.length?'<div class="ol-s"><h4>'+h+' <span class="sub num">'+L.length+'</span></h4>'+(note?'<p class="hint">'+note+'</p>':'')+L.slice(0,300).map(i=>olRow(i,cls)).join("")+(L.length>300?'<p class="hint">+ '+(L.length-300)+' autres</p>':'')+'</div>':'';
  const go=!n?'<button class="btn primary" type="button" disabled>Rien à envoyer</button>':
    IN_FRAME?'<a class="btn primary" id="olX" href="#" target="_blank" rel="noopener" aria-disabled="true">Préparation du fichier…</a>':
    '<button class="btn primary" type="button" data-act="olgo">'+I_OL+'Télécharger pour Outlook ('+n+')</button>';
  showModal(mHead("Outlook","Envoyer vers Outlook")+
  '<div class="db">'+
    (U?'<div class="ol-ok"><b>'+esc(U.name)+'</b> · '+pl(U.n,"élément envoyé","éléments envoyés")+'. Ouvrez le fichier avec Outlook, puis choisissez « Importer » (détail ci-dessous). <button class="lk" type="button" data-act="olundo">Annuler l\'envoi</button></div>':
      '<p class="hint" style="margin:0">Tout ce qui est à faire à partir d\'aujourd\'hui et n\'est pas encore dans Outlook part dans un seul fichier. Registre retient ce qui a été envoyé : au prochain envoi, seuls les nouveaux éléments partent.</p>')+
    '<div class="chips">'+OL_GRP.map(([g,l])=>'<label class="toggle ol-g"><input type="checkbox" data-olg="'+g+'"'+(olOn(g)?' checked':'')+'> '+esc(l)+'</label>').join("")+'</div>'+
    sec("Nouveaux",P.nu,"")+
    sec("Modifiés depuis l'envoi",P.mod,"mod","Date, heure, objet ou lieu ont changé. Outlook peut remplacer l'ancien rendez-vous ou l'ajouter en double : dans ce cas, supprimez l'ancien.")+
    (!P.nu.length&&!P.mod.length?'<div class="empty" style="padding:22px"><h3>Outlook est à jour</h3><p>Rien de nouveau depuis le dernier envoi'+(P.cur.length?'':' : aucune action, réunion ni relance à venir dans les catégories cochées')+'.</p></div>':'')+
    (P.gone.length?sec("À supprimer dans Outlook",P.gone,"gone","Annulés, supprimés ou clos dans Registre après l'envoi. Un fichier ne peut pas les retirer d'Outlook : supprimez-les à la main.")+'<div><button class="btn ghost" type="button" data-act="olgone">C\'est fait, ne plus les afficher</button></div>':'')+
    '<details class="ol-help"'+(OL.help?' open':'')+'><summary>Ajouter le fichier dans Outlook</summary><ul>'+
      '<li><b>Outlook classique</b> : double-cliquez sur le fichier téléchargé, puis choisissez « Importer » (et non « Ouvrir comme nouveau »). Sinon : Fichier › Ouvrir et exporter › Importer/Exporter › Importer un fichier iCalendar.</li>'+
      '<li><b>Nouvel Outlook ou Outlook sur le web</b> : Calendrier › Ajouter un calendrier › Charger à partir d\'un fichier, choisissez votre calendrier, puis Importer.</li>'+
      '<li>Les rendez-vous ont un rappel 15 minutes avant ; les relances de devis sont des journées entières, marquées « disponible ».</li></ul></details>'+
  '</div>'+
  '<div class="df"><span class="sub" id="olN">'+(n?pl(n,"élément sélectionné","éléments sélectionnés"):'')+'</span><span class="grow"></span><button class="btn" type="button" data-act="mclose">Fermer</button>'+go+'</div>',"olk");
  if(IN_FRAME&&n)olLink()}
/* Notion bloque les téléchargements : un onglet s'ouvre avec le fichier dans son adresse et l'enregistre */
async function olLink(){const P=olPlan(),pick=olPick(P),a=$("#olX");if(!a)return;
  if(!pick.length){a.setAttribute("aria-disabled","true");a.textContent="Rien à envoyer";a.href="#";return}
  try{const u=location.href.split("#")[0]+"#icsz="+await packData({ics:olICS(pick),name:olName(),n:pick.length});const b=$("#olX");if(!b)return;
    b.href=u;b.innerHTML=I_OL+"Télécharger pour Outlook ("+pick.length+")";b.removeAttribute("aria-disabled");b.dataset.keys=pick.map(i=>i.key).join("\n")}
  catch(e){const b=$("#olX");if(b)b.textContent="Envoi indisponible ici"}}
function olMark(pick,name){const M=olSent();OL.undo={prev:clone(M),n:pick.length,name};
  pick.forEach(i=>{const s=M[i.key];M[i.key]={s:olSig(i),d:i.date,h:i.heure,t:i.titre,n:s?(s.n||0)+1:0,at:todayISO()}});
  OL.off=new Set();OL.help=true;lsSave();render();olDraw()}
function olGo(){const pick=olPick(olPlan());if(!pick.length)return;const name=olName();
  saveBlob(new Blob([olICS(pick)],{type:"text/calendar;charset=utf-8"}),name);olMark(pick,name)}
function olSelN(){const n=olPick(olPlan()).length,s=$("#olN");if(s)s.textContent=n?pl(n,"élément sélectionné","éléments sélectionnés"):"Aucun élément sélectionné";
  if(IN_FRAME){olLink();return}const b=document.querySelector('[data-act="olgo"]');if(b){b.disabled=!n;b.innerHTML=I_OL+"Télécharger pour Outlook ("+n+")"}}
/* Onglet « #icsz= » ouvert depuis Notion : enregistre le fichier, ne garde rien */
async function olHandoff(raw){document.body.classList.add("bare");
  $("#app").innerHTML='<div class="empty" style="padding:60px 20px"><h3 id="hoT">Préparation du fichier Outlook…</h3><p id="hoP"></p><button class="btn primary" type="button" id="hoBtn" hidden>Télécharger à nouveau</button></div>';
  try{const d=await unpackData(raw),blob=new Blob([d.ics],{type:"text/calendar;charset=utf-8"}),go=()=>saveBlob(blob,d.name||olName());go();
    $("#hoT").textContent="Fichier Outlook téléchargé";
    $("#hoP").textContent=pl(d.n||0,"élément")+" à ajouter. Ouvrez le fichier avec Outlook et choisissez « Importer » (nouvel Outlook : Calendrier › Ajouter un calendrier › Charger à partir d'un fichier). Vous pouvez fermer cet onglet et revenir dans Notion : rien n'est gardé ici.";
    const b=$("#hoBtn");b.hidden=false;b.onclick=go}
  catch(e){$("#hoT").textContent="Fichier indisponible";$("#hoP").textContent="Le lien est incomplet. Revenez dans Notion et cliquez à nouveau sur Télécharger pour Outlook."}
  return true}

document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("button,a");if(!t)return;
  if(t.dataset.act==="olopen"){olOpen();return}
  if(MODAL!=="olk"||!OL)return;
  if(t.id==="olX"){if(t.getAttribute("aria-disabled")==="true"){e.preventDefault();return}
    const ks=new Set((t.dataset.keys||"").split("\n")),pick=olPick(olPlan()).filter(i=>ks.has(i.key));setTimeout(()=>olMark(pick,olName()),50);return}
  if(t.dataset.act==="olgo"){olGo();return}
  if(t.dataset.act==="olundo"&&OL.undo){S.settings.olSent=OL.undo.prev;OL.undo=null;OL.help=false;lsSave();render();olDraw();toast("Envoi annulé : ces éléments seront reproposés");return}
  if(t.dataset.act==="olgone"){const M=olSent();olPlan().gone.forEach(g=>{delete M[g.key]});lsSave();olDraw();toast("Liste « À supprimer dans Outlook » vidée")}});
document.addEventListener("change",e=>{const t=e.target;if(MODAL!=="olk"||!OL||!t)return;
  if(t.dataset.olk){if(t.checked)OL.off.delete(t.dataset.olk);else OL.off.add(t.dataset.olk);olSelN();return}
  if(t.dataset.olg){const off=new Set(S.settings.olOff||[]);if(t.checked)off.delete(t.dataset.olg);else off.add(t.dataset.olg);S.settings.olOff=[...off];lsSave();olDraw()}});
