/* Registre · CSC — Qualité des comptes : SIRET contrôlés, comptes en double malgré les variantes d'écriture.
   SIRET : 14 chiffres, clé de Luhn sur le SIREN (9 premiers chiffres) et sur le SIRET ; exception La Poste
   (SIREN 356000000 : la somme des chiffres du SIRET doit être un multiple de 5).
   Doublons : noms comparés une fois retirés accents, ponctuation, formes juridiques (SAS, S.A.S., SARL…) et mots vides,
   « Ville de » / « Mairie de » / « Commune de » ramenés à un même mot ; même SIRET ou même SIREN signalés aussi.
   Fichier 29 : chargé avant le démarrage, partage les déclarations des fichiers précédents. */
"use strict";

/* ---------- SIRET ---------- */
const luhnOk=s=>{let t=0;for(let i=0;i<s.length;i++){let d=+s[s.length-1-i];if(i%2===1){d*=2;if(d>9)d-=9}t+=d}return t%10===0};
function siretCheck(v){const s=String(v==null?"":v).replace(/[\s.\-]/g,"");if(!s)return {ok:true,vide:true};
  if(!/^\d+$/.test(s))return {ok:false,why:"il ne doit contenir que des chiffres"};
  if(s.length===9)return {ok:false,why:luhnOk(s)?"9 chiffres : c'est un SIREN, il manque les 5 chiffres de l'établissement":"9 chiffres, et la clé de contrôle du SIREN est fausse"};
  if(s.length!==14)return {ok:false,why:"un SIRET compte 14 chiffres ("+s.length+" saisis)"};
  if(s.slice(0,9)==="356000000")return [...s].reduce((a,c)=>a+(+c),0)%5===0?{ok:true,laposte:true}:{ok:false,why:"SIRET de La Poste : la somme des chiffres doit être un multiple de 5"};
  if(!luhnOk(s.slice(0,9)))return {ok:false,why:"le SIREN (9 premiers chiffres) a une clé de contrôle fausse : faute de frappe probable"};
  if(!luhnOk(s))return {ok:false,why:"la clé de contrôle du SIRET est fausse : faute de frappe probable"};
  return {ok:true}}
const sirHint=v=>{const c=siretCheck(v);return c.vide?"14 chiffres, contrôlés à la saisie":c.ok?'<span class="ok-t">'+I_CHECK+'SIRET valide'+(c.laposte?" (règle propre à La Poste)":"")+'</span>':'<span class="bad-t">SIRET à vérifier : '+esc(c.why)+'</span>'};
const sirBadge=v=>{const c=siretCheck(v);return c.vide||c.ok?"":' <span class="pill sir-bad" title="'+esc(c.why)+'">à vérifier</span>'};
document.addEventListener("input",e=>{if(e.target&&e.target.id==="km-siret"){const h=$("#kmSirH");if(h)h.innerHTML=sirHint(e.target.value)}});

/* ---------- Noms comparables ---------- */
const KD_LEG=new Set("sa sas sasu sarl eurl sci snc scs sca scp sccv gie scop scic sem spl selarl selas selafa eirl ei sc".split(" "));
const KD_STOP=new Set("de du des la le les l d et au aux en sur the of".split(" "));
const KD_NOISE=new Set("societe ets etablissement etablissements cie compagnie groupe group".split(" "));
/* Mots trop courants pour rapprocher deux comptes à eux seuls */
const KD_GEN=new Set("commune cc ca ept oph ch chu sci habitat immobilier immobiliere logement logements gestion services service france paris idf ile residence residences hotel".split(" "));
const KD_EQ=[["communaute de communes","cc"],["communaute d agglomeration","ca"],["etablissement public territorial","ept"],["office public de l habitat","oph"],["centre hospitalier universitaire","chu"],["centre hospitalier","ch"],["ville de","commune"],["mairie de","commune"],["commune de","commune"]];
function kdKey(name){let s=" "+nh(name)+" ";KD_EQ.forEach(([a,b])=>{s=s.split(" "+a+" ").join(" "+b+" ")});
  const T=s.trim().split(" ").filter(Boolean),U=[];
  /* lettres isolées consécutives : « s a s » (S.A.S.) devient « sas » */
  for(let i=0;i<T.length;i++){if(T[i].length===1&&/[a-z]/.test(T[i])){let j=i,w="";while(j<T.length&&T[j].length===1&&/[a-z]/.test(T[j])){w+=T[j];j++}if(w.length>1){U.push(w);i=j-1;continue}}U.push(T[i])}
  return U.map((t,i)=>t==="st"?"saint":t==="ste"&&i>0?"sainte":t==="mairie"||t==="ville"?"commune":t).filter((t,i)=>!KD_LEG.has(t)&&!KD_STOP.has(t)&&!KD_NOISE.has(t)&&!(t==="ste"&&i===0))}
const kdBig=s=>{const m=new Map();for(let i=0;i<s.length-1;i++){const b=s.slice(i,i+2);m.set(b,(m.get(b)||0)+1)}return m};
function kdDice(a,b){if(a===b)return 1;if(a.length<2||b.length<2)return 0;const A=kdBig(a),B=kdBig(b);let n=0;A.forEach((c,k)=>{n+=Math.min(c,B.get(k)||0)});return 2*n/(a.length+b.length-2)}
function kdPrep(k){const t=kdKey(k.nom),core=t.filter(x=>!KD_GEN.has(x));return {k,t,c:t.join(""),cc:(core.length?core:t).join(""),cs:(core.length?core:t).slice().sort().join(""),sir:String(k.siret||"").replace(/[\s.\-]/g,"")}}
/* Similarité de 0 à 1 : mots communs, lettres communes (dans l'ordre ou non), nom contenu dans l'autre */
function kdScore(A,B){if(!A.c||!B.c)return 0;if(A.c===B.c)return 1;
  const sa=new Set(A.t),sb=new Set(B.t),inter=[...sa].filter(x=>sb.has(x)),uni=new Set([...sa,...sb]).size,jac=uni?inter.length/uni:0;
  /* Noms qui ne diffèrent que par une lettre ou un numéro (bâtiment A / B, lot 1 / 2, Habitat 77 / 78) : deux comptes distincts */
  const diff=[...sa].filter(x=>!sb.has(x)).concat([...sb].filter(x=>!sa.has(x)));if(diff.length&&diff.every(x=>x.length<=2||/^\d+$/.test(x)))return 0;
  const small=sa.size<=sb.size?sa:sb,cont=inter.length===small.size&&[...small].some(x=>x.length>=4&&!KD_GEN.has(x))?.82:0;
  return Math.max(jac,kdDice(A.cc,B.cc),kdDice(A.cs,B.cs),cont)}
function kdEval(a,b){const ka=a.k,kb=b.k;
  if(ka.groupeId&&ka.groupeId===kb.groupeId)return null;if(ka.groupeId===kb.id||kb.groupeId===ka.id)return null;
  const va=a.sir.length===14&&siretCheck(a.sir).ok,vb=b.sir.length===14&&siretCheck(b.sir).ok;
  if(va&&vb&&a.sir===b.sir)return {s:1,why:"même SIRET"};
  const s=kdScore(a,b),siren=va&&vb&&a.sir.slice(0,9)===b.sir.slice(0,9);
  if(siren)return {s:Math.max(s,.9),why:"même entreprise (SIREN "+a.sir.slice(0,9)+"), établissements différents : à fusionner, ou à regrouper en groupe multi-sites",siren:true};
  if(va&&vb&&s<1)return null;           /* deux SIRET valides d'entreprises différentes : noms proches mais pas un doublon */
  if(s<.8)return null;
  return {s,why:s===1?"même nom, une fois retirés formes juridiques, accents et ponctuation":"noms très proches"}}
const kdPairKey=(x,y)=>x<y?x+"|"+y:y+"|"+x;
function kdPairs(){const P=S.comptes.map(kdPrep),idx=new Map(),add=(key,i)=>{let l=idx.get(key);if(!l)idx.set(key,l=[]);l.push(i)};
  P.forEach((p,i)=>{new Set(p.t.filter(x=>x.length>=3&&!KD_GEN.has(x))).forEach(x=>add("t:"+x,i));if(p.cc.length>=4)add("p:"+p.cc.slice(0,4),i);if(p.sir.length>=9)add("s:"+p.sir.slice(0,9),i)});
  const ign=new Set(S.settings.kDupIgn||[]),seen=new Set(),out=[];
  idx.forEach((L,key)=>{if(L.length<2||(L.length>250&&!key.startsWith("s:")))return;
    for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=P[L[i]],b=P[L[j]],pk=kdPairKey(a.k.id,b.k.id);if(seen.has(pk))continue;seen.add(pk);if(ign.has(pk))continue;
      const r=kdEval(a,b);if(r)out.push(Object.assign(r,{a:a.k,b:b.k,pk,same:!!(a.k.dept&&a.k.dept===b.k.dept)}))}});
  return out.sort((x,y)=>(y.s+(y.same?.03:0))-(x.s+(x.same?.03:0))||x.a.nom.localeCompare(y.a.nom,"fr"))}
/* À la création ou modification d'un compte : SIRET faux, compte très proche déjà enregistré */
function kQualWarn(k,isNew){const W=[],c=siretCheck(k.siret);
  if(!c.ok)W.push("<b>SIRET à vérifier</b> : "+esc(c.why)+".");
  if(isNew){const me=kdPrep(k),near=S.comptes.filter(x=>x.id!==k.id).map(x=>{const r=kdEval(me,kdPrep(x));return r&&r.s>=.85?{x,r}:null}).filter(Boolean).sort((a,b)=>b.r.s-a.r.s).slice(0,3);
    if(near.length)W.push("<b>Compte"+(near.length>1?"s":"")+" très proche"+(near.length>1?"s":"")+" déjà enregistré"+(near.length>1?"s":"")+"</b> : "+near.map(n=>'<button type="button" class="lk" data-kopen="'+esc(n.x.id)+'">'+esc(n.x.nom)+'</button>'+(n.x.ville?" ("+esc(n.x.ville)+")":"")+' · '+Math.round(n.r.s*100)+' %').join(", ")+".")}
  return W.join("<br>")}

/* ---------- Fenêtre « Qualité des comptes » ---------- */
let KQ=null;
function kqOpen(tab){const P=kdPairs(),bad=S.comptes.filter(k=>!siretCheck(k.siret).ok).sort((a,b)=>a.nom.localeCompare(b.nom,"fr"));
  KQ={tab:tab||(P.length||!bad.length?"dup":"sir"),P,bad,lim:40,armed:""};kqDraw()}
function kqCard(k,other){const n=[pl(ctOf(k.id).length,"contact"),pl(dvOf(k.id).length,"devis","devis"),pl(cibOf(k.id).length,"cible"),pl(actOf(k.id).length,"action")].join(" · ");
  const arm=KQ.armed===k.id+"|"+other.id;
  return '<div class="kq-k"><div><button type="button" class="lk" data-kopen="'+esc(k.id)+'"><b>'+esc(k.nom)+'</b></button> '+tyTag(k.type)+'</div>'+
   '<div class="sub">'+esc([k.dept?dLabel(k.dept):"",k.ville,k.siret?"SIRET "+k.siret:""].filter(Boolean).join(" · ")||"Ni département, ni ville, ni SIRET")+sirBadge(k.siret)+'</div><div class="sub">'+n+'</div>'+
   '<button type="button" class="btn'+(arm?' armed':'')+'" data-kqkeep="'+esc(k.id)+'" data-kqdrop="'+esc(other.id)+'" title="Contacts, actions, cibles, devis et mailing de l\'autre compte rejoignent celui-ci, puis l\'autre est supprimé">'+(arm?'Confirmer : garder celui-ci':'Garder celui-ci')+'</button></div>'}
function kqDraw(){const X=KQ;
  const tabs=[["dup","Doublons probables",X.P.length],["sir","SIRET à vérifier",X.bad.length]];
  let b='<div class="seg" role="group" aria-label="Contrôle">'+tabs.map(([k,l,n])=>'<button type="button" data-kqtab="'+k+'" aria-pressed="'+(X.tab===k)+'">'+l+' · '+n+'</button>').join("")+'</div>';
  if(X.tab==="dup"){
    b+='<p class="hint">Noms comparés sans accents, ponctuation ni formes juridiques (SAS, S.A.S., SARL…) ; « Ville de », « Mairie de » et « Commune de » sont équivalents. Deux SIRET valides d\'entreprises différentes ne sont jamais proposés. Les sites d\'un même groupe multi-sites sont ignorés.</p>';
    b+=X.P.length?X.P.slice(0,X.lim).map(p=>'<div class="kq-p"><div class="kq-s"><b class="num">'+Math.round(p.s*100)+' %</b><span class="sub">'+esc(p.why)+'</span><button type="button" class="btn ghost" data-kqign="'+esc(p.pk)+'" title="Ne plus proposer cette paire">Pas un doublon</button></div>'+kqCard(p.a,p.b)+kqCard(p.b,p.a)+'</div>').join("")+
      (X.P.length>X.lim?'<button class="btn ghost" type="button" data-act="kqmore">Afficher la suite ('+(X.P.length-X.lim)+')</button>':'')
      :'<div class="empty"><h3>Aucun doublon probable</h3><p>'+((S.settings.kDupIgn||[]).length?pl(S.settings.kDupIgn.length,"paire écartée","paires écartées")+' (« Pas un doublon »). <button type="button" class="lk" data-act="kqreset">Les proposer à nouveau</button>':'Rien à fusionner.')+'</p></div>';
  }else{
    b+='<p class="hint">Contrôle de la clé du SIREN et du SIRET (Luhn), règle propre à La Poste comprise. Un SIRET faux vient le plus souvent d\'une faute de frappe : vérifiez-le sur l\'annuaire des entreprises.</p>';
    b+=X.bad.length?'<div class="list-wrap" style="border:0"><table class="tbl kq-t"><thead><tr><th>Compte</th><th>SIRET</th><th>Problème</th><th></th></tr></thead><tbody>'+X.bad.map(k=>'<tr><td><button type="button" class="lk" data-kopen="'+esc(k.id)+'">'+esc(k.nom)+'</button></td><td class="num">'+esc(k.siret)+'</td><td>'+esc(siretCheck(k.siret).why)+'</td><td class="r"><button type="button" class="btn" data-kedit="'+esc(k.id)+'">Corriger</button></td></tr>').join("")+'</tbody></table></div>'
      :'<div class="empty"><h3>Tous les SIRET renseignés sont valides</h3><p>'+pl(S.comptes.filter(k=>k.siret).length,"compte")+' avec SIRET.</p></div>';
  }
  const db=$("#modal .db"),sc=MODAL==="kq"&&db?db.scrollTop:0;
  showModal(mHead("Comptes","Qualité des comptes")+'<div class="db kq">'+b+'</div><div class="df"><span class="grow"></span><button class="btn primary" type="button" data-act="mclose">Fermer</button></div>',"kq");modalBig();
  if(sc){const n=$("#modal .db");if(n)n.scrollTop=sc}}
async function kqKeep(keep,dropId){const a=kOf(dropId),b=kOf(keep);if(!a||!b)return;
  const nm=a.nom;mergeComptes(a.id,b.id);try{await hMove(a.id,b.id)}catch(e){}
  lsSave();KQ.P=KQ.P.filter(p=>p.a.id!==a.id&&p.b.id!==a.id);KQ.bad=KQ.bad.filter(k=>k.id!==a.id);KQ.armed="";kqDraw();render();toast("« "+nm+" » fusionné dans « "+b.nom+" »")}
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("button");if(!t)return;const d=t.dataset;
  if(d.act==="kqual"){kqOpen();return}
  if(d.act==="ksaveforce"){kSave(true);return}
  if(MODAL!=="kq"||!KQ)return;
  if(d.kqtab){KQ.tab=d.kqtab;KQ.armed="";kqDraw();return}
  if(d.act==="kqmore"){KQ.lim+=40;kqDraw();return}
  if(d.kqign){S.settings.kDupIgn=[...new Set((S.settings.kDupIgn||[]).concat(d.kqign))];lsSave();KQ.P=KQ.P.filter(p=>p.pk!==d.kqign);kqDraw();toast("Paire écartée : elle ne sera plus proposée");return}
  if(d.act==="kqreset"){S.settings.kDupIgn=[];lsSave();kqOpen("dup");return}
  if(d.kqkeep){const key=d.kqkeep+"|"+d.kqdrop;if(KQ.armed!==key){KQ.armed=key;kqDraw();return}kqKeep(d.kqkeep,d.kqdrop);return}});
