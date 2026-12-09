/* Registre · CSC — Module 33 (V3.58) : détail des devis dans la fiche compte, pricing médian sur devis structurés
   et assistant tarif dans la fenêtre devis.
   Chargé après 10-devis.js et 30-alertes-marge.js, avant 18-demarrage.js (il remplace dvAccPanel et enrichit dvDraw).
   Format de sauvegarde inchangé : seul le réglage facultatif S.settings.prLaboCoef s'ajoute (1,25 s'il est absent).
   Les préférences d'affichage (fenêtre, isolement public / privé) restent dans ce navigateur, hors sauvegarde. */
(() => {
  "use strict";

  const PR_MIN_ACC = 3;                    // devis acceptés nécessaires pour une médiane jugée fiable
  const PR_UI_KEY = "pac-idf-pricing";     // préférences d'affichage, hors données
  const LVL = [1, 2, 3, 4, 5];
  const FILTRES = [["acceptes", "Acceptés"], ["realises", "Réalisés"], ["tous", "Tous"]];
  const MOIS = [[24, "24 mois"], [36, "36 mois"], [0, "Tout"]];
  const REVAL = [0, 3, 5];

  const PUB_TYPOS = (() => {
    try {
      const f = typeof FAMILLES !== "undefined" && Array.isArray(FAMILLES) ? FAMILLES.find(x => x && x[0] === "F2") : null;
      const list = f && Array.isArray(f[2]) ? f[2] : [];
      if (!list.length) console.warn("[33] Typologies F2 introuvables : Public détecté via famOf uniquement");
      return new Set(list.map(x => nh(x)));
    } catch (e) {
      console.warn("[33] PUB_TYPOS:", e);
      return new Set();
    }
  })();

  /* Préférences d'affichage : le filtre revient toujours sur « Acceptés », la fenêtre et l'isolement sont mémorisés */
  const PRUI = Object.assign({ filtre: "acceptes", grp: false, reval: 0, mois: 24, isoPub: true }, prLoadUI());
  function prLoadUI() {
    try {
      const o = JSON.parse(localStorage.getItem(PR_UI_KEY) || "null");
      if (!o || typeof o !== "object") return {};
      const r = {};
      if (MOIS.some(m => m[0] === o.mois)) r.mois = o.mois;
      if (typeof o.isoPub === "boolean") r.isoPub = o.isoPub;
      return r;
    } catch (e) { return {}; }
  }
  function prSaveUI() {
    try { localStorage.setItem(PR_UI_KEY, JSON.stringify({ mois: PRUI.mois, isoPub: PRUI.isoPub })); } catch (e) { /* navigation privée */ }
  }

  const r2 = v => Math.round(v * 100) / 100;
  const r0 = v => Math.round(v);
  const sortN = arr => arr.filter(x => isFinite(x) && x > 0).sort((x, y) => x - y);
  const prMedian = arr => {
    const a = sortN(arr);
    if (!a.length) return null;
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  };
  const prQuantile = (a, p) => {
    const pos = (a.length - 1) * p, lo = Math.floor(pos), hi = Math.ceil(pos);
    return a[lo] + (a[hi] - a[lo]) * (pos - lo);
  };

  const prLaboCoef = () => {
    const v = Number(S && S.settings && S.settings.prLaboCoef);
    return isFinite(v) && v >= 1 ? v : 1.25;
  };

  const prIsPublic = k => !!k && (famOf(k) === "F2" || PUB_TYPOS.has(nh(k.typologie || "")));

  function prGroupIds(k) {
    if (!k) return [];
    const head = grpOf(k) || (isGrp(k) ? k : null);
    return head ? [head.id, ...sitesOf(head.id).map(s => s.id)] : [k.id];
  }

  /* Index des lignes acceptées / refusées par prestation, reconstruit seulement quand les données changent */
  let PRX = null, PRXV = -1, PRXN = -1;
  function prIndex() {
    if (PRX && PRXV === S.ver && PRXN === S.devis.length) return PRX;
    const byP = new Map(), info = new Map();
    const kinfo = id => {
      if (info.has(id)) return info.get(id);
      const k = kOf(id);
      const o = k ? { fam: famOf(k), typo: nh(k.typologie), pub: prIsPublic(k) } : null;
      info.set(id, o);
      return o;
    };
    S.devis.forEach(d => {
      if (d.statut !== "accepte" && d.statut !== "refuse") return;
      (d.lignes || []).forEach(l => {
        const key = nh(l.presta);
        if (!key) return;
        let arr = byP.get(key);
        if (!arr) byP.set(key, arr = []);
        arr.push({ d, l, ki: kinfo(d.compteId) });
      });
    });
    PRX = { byP }; PRXV = S.ver; PRXN = S.devis.length;
    return PRX;
  }

  const LBL = { 1: "Ce compte", 2: "Ce groupe", 3: "Même typologie & famille", 4: "Même famille", 5: "Base globale" };
  const STRUCT = { P: "forfait + prélèvements", F: "forfait seul" };

  /* Moteur de pricing médian en cascade (N1 Compte → N2 Groupe → N3 Typo & famille → N4 Famille → N5 Global),
     calculé séparément pour les deux structures de prix (P : forfait + prélèvements, F : forfait seul).
     opts.pOn : true / false pour imposer la structure de la ligne en cours ; absent = la mieux documentée.
     opts.exclude : id d'un devis à écarter (celui qu'on est en train de modifier). */
  function prComputeFor(kid, presta, opts = {}) {
    const target = nh(presta);
    if (!target) return null;
    const k = kOf(kid);
    const revalPct = Number(opts.reval != null ? opts.reval : PRUI.reval) || 0;
    const mois = opts.mois != null ? opts.mois : PRUI.mois;
    const isoPub = opts.isoPub != null ? opts.isoPub : PRUI.isoPub;
    const cutoff = mois > 0 ? addD(todayISO(), -Math.round(mois * 30.44)) : "";

    const gIds = new Set(prGroupIds(k));
    const fam = k ? famOf(k) : "";
    const typo = k ? nh(k.typologie) : "";
    const pubTarget = prIsPublic(k);

    const mkB = () => ({ n: 0, acc: [], ref: [], pu: [], perPrel: [], lastDate: "" });
    const mkS = () => [null, mkB(), mkB(), mkB(), mkB(), mkB()];
    const B = { P: mkS(), F: mkS() };
    const undated = new Set();

    (prIndex().byP.get(target) || []).forEach(({ d, l, ki }) => {
      if (opts.exclude && d.id === opts.exclude) return;
      let lvl;
      if (d.compteId === kid) lvl = 1;
      else if (gIds.size > 1 && gIds.has(d.compteId)) lvl = 2;
      else {
        if (isoPub && ki && ki.pub !== pubTarget) return;
        const sameFam = !!(fam && ki && ki.fam === fam);
        const sameTypo = !!(typo && ki && ki.typo === typo);
        lvl = sameFam && sameTypo ? 3 : sameFam ? 4 : 5;
      }
      if (cutoff) {
        if (!d.date) { undated.add(d.id); return; }
        if (d.date < cutoff) return;
      }
      const prix = nb0(l.prix), pu = l.pOn ? nb0(l.pu) : 0, nb = l.pOn ? nb0(l.nb) : 0;
      const b = B[pu > 0 ? "P" : "F"][lvl];
      if (d.statut === "accepte") {
        if (prix <= 0 && pu <= 0) return;
        b.n++;
        if (prix > 0) b.acc.push(prix);
        if (pu > 0) b.pu.push(pu);
        if (prix > 0 && nb > 0) b.perPrel.push(prix / nb);
        if (d.date && d.date > b.lastDate) b.lastDate = d.date;
      } else if (prix > 0) {
        b.ref.push(prix);
      }
    });

    const pick = s => {
      const L = B[s];
      const lvl = LVL.find(i => L[i].n >= PR_MIN_ACC) || LVL.find(i => L[i].n > 0);
      return lvl ? { s, lvl, b: L[lvl], L } : null;
    };
    const better = (a, b) => {
      if (!a) return b;
      if (!b) return a;
      const fa = a.b.n >= PR_MIN_ACC, fb = b.b.n >= PR_MIN_ACC;
      if (fa !== fb) return fa ? a : b;
      if (a.lvl !== b.lvl) return a.lvl < b.lvl ? a : b;
      return a.b.n >= b.b.n ? a : b;
    };

    const want = opts.pOn === true ? "P" : opts.pOn === false ? "F" : null;
    let main, alt, autreStructure = false;
    if (want) {
      main = pick(want);
      alt = pick(want === "P" ? "F" : "P");
      if (!main && alt) { main = alt; alt = null; autreStructure = true; }
    } else {
      const p = pick("P"), f = pick("F");
      main = better(p, f);
      alt = main === p ? f : p;
    }
    if (!main) return null;

    const coef = 1 + revalPct / 100;
    const b = main.b;
    const acc = sortN(b.acc);
    const iq = acc.length >= 4;
    const lo = acc.length ? (iq ? prQuantile(acc, 0.25) : acc[0]) : null;
    const hi = acc.length ? (iq ? prQuantile(acc, 0.75) : acc[acc.length - 1]) : null;
    const highSpread = acc.length >= 2 && acc[acc.length - 1] / acc[0] >= 2.5;
    const medBase = prMedian(b.acc), medPuBase = prMedian(b.pu), medPerPrel = prMedian(b.perPrel), medRef = prMedian(b.ref);
    const L1 = main.L[1];
    const n1Hint = main.lvl > 1 && L1.n > 0
      ? { n: L1.n, mediane: L1.acc.length ? r0(prMedian(L1.acc) * coef) : null, lastDate: L1.lastDate }
      : null;

    const labo = typeof mgCout === "function" ? mgCout(presta) : null;
    const puConseille = medPuBase != null ? r2(medPuBase * coef) : null;
    const laboWarn = labo != null && labo > 0 && puConseille != null && puConseille < labo * prLaboCoef();

    let altInfo = null;
    if (alt) {
      const am = prMedian(alt.b.acc), ap = prMedian(alt.b.pu);
      altInfo = { struct: alt.s, niveau: alt.lvl, nAcc: alt.b.n, mediane: am != null ? r0(am * coef) : null, puMediane: ap != null ? r2(ap * coef) : null };
    }

    return {
      presta, struct: main.s, pOn: main.s === "P", autreStructure,
      niveau: main.lvl, source: LBL[main.lvl] + (main.lvl === 5 && isoPub ? (pubTarget ? " (public)" : " (privé)") : ""),
      fiable: b.n >= PR_MIN_ACC, revalPct, nAcc: b.n, nRef: b.ref.length, undated: undated.size,
      lo: lo != null ? r0(lo * coef) : null, hi: hi != null ? r0(hi * coef) : null, iq, highSpread,
      mediane: medBase != null ? r0(medBase * coef) : null, puMediane: puConseille,
      forfaitParPrel: medPerPrel != null ? r2(medPerPrel * coef) : null,
      refMediane: medRef != null ? r0(medRef * coef) : null,
      labo, laboWarn, n1Hint, lastDate: b.lastDate, alt: altInfo
    };
  }

  function prAccountGrid(k, includeGrp) {
    const ids = new Set(includeGrp ? prGroupIds(k) : [k.id]);
    const prestas = new Map();
    S.devis.forEach(d => {
      if (!ids.has(d.compteId)) return;
      (d.lignes || []).forEach(l => {
        const key = nh(l.presta);
        if (key && !prestas.has(key)) prestas.set(key, l.presta);
      });
    });
    return [...prestas.values()].map(p => prComputeFor(k.id, p)).filter(Boolean)
      .sort((a, b) => (b.fiable - a.fiable) || a.niveau - b.niveau || b.nAcc - a.nAcc);
  }

  const btnSeg = (attr, list, cur, fmt) => list.map(([v, l]) =>
    '<button type="button" data-' + attr + '="' + v + '" aria-pressed="' + (cur === v) + '">' + (fmt ? fmt(l) : l) + '</button>').join("");

  /* ---------- Fiche compte : devis détaillés ligne par ligne ---------- */
  function prDevisPanel(k, gIds, hasGrp) {
    const grpHas = hasGrp && S.devis.some(d => d.compteId !== k.id && gIds.includes(d.compteId));
    const scopeIds = new Set(PRUI.grp && hasGrp ? gIds : [k.id]);
    const all = S.devis.filter(d => scopeIds.has(d.compteId)).sort(dvSortD);
    const head = n => '<div class="panel"><div class="ph"><h2>Devis</h2><span class="sub num">' + n + '</span><button type="button" class="more" data-dvnew="1" data-dvk="' + esc(k.id) + '">+ Devis</button></div>';
    const grpToggle = grpHas ? '<label class="toggle pr-grp"><input type="checkbox" data-prgrp="1"' + (PRUI.grp ? ' checked' : '') + '> Groupe (' + gIds.length + ' sites)</label>' : '';

    if (!all.length) {
      return head("0") + (grpToggle ? '<div class="bar pr-bar">' + grpToggle + '</div>' : '') + '<p class="hint">Aucun devis suivi pour ce compte' + (grpHas ? ' (cochez « Groupe » pour voir ceux des autres sites)' : '') + '.</p></div>';
    }

    const filtered = all.filter(d => {
      if (PRUI.filtre === "realises") return d.statut === "accepte" && (d.lignes || []).some(l => l.faite);
      if (PRUI.filtre === "acceptes") return d.statut === "accepte";
      return true;
    });
    const K = dvKpis(all);
    let h = head(filtered.length + ' / ' + all.length);
    h += '<div class="bar pr-bar"><div class="chips">' +
      FILTRES.map(([v, l]) => '<button type="button" class="chip" data-prf="' + v + '" aria-pressed="' + (PRUI.filtre === v) + '">' + l + '</button>').join("") +
      '</div>' + grpToggle + '</div>';
    h += '<p class="sub pr-kpi">' + [K.acc ? pl(K.acc, "accepté") + " · " + eur(K.accM) : "", K.real ? eur(K.real) + " réalisé" : "", K.att ? K.att + " en attente (" + eur(K.attM) + ")" : ""].filter(Boolean).join(" · ") + '</p>';

    if (!filtered.length) {
      const autre = PRUI.filtre === "tous" ? "" : ' <button type="button" class="lk" data-prf="tous">Voir les ' + all.length + ' devis</button>';
      return h + '<p class="hint">Aucun devis dans ce filtre.' + autre + '</p></div>';
    }

    h += '<div class="cards">' + filtered.map(d => {
      const s = dvSum(d), dk = d.compteId !== k.id ? kOf(d.compteId) : null;
      const rows = (d.lignes || []).map(l => {
        const det = ['Forfait ' + eur2(l.prix)];
        if (lHasP(l)) det.push('<span class="' + (l.def ? 'def' : 'est') + '" title="Prélèvements ' + (l.def ? 'définitifs' : 'estimatifs') + '">' + nb0(l.nb) + ' prél. × ' + eur2(l.pu) + '</span>');
        if (l.faiteLe) det.push('faite le ' + fdate(l.faiteLe));
        return '<li class="pr-l' + (l.faite ? ' done' : '') + '"><div class="pr-ln"><span>' + (l.faite ? '<span class="ok-t" title="Réalisée">✓</span> ' : '') + esc(dvShort(l.presta)) + '</span><b class="num">' + eur2(lTot(l)) + '</b></div>' +
          '<div class="sub">' + det.join(' · ') + '</div></li>';
      }).join("");
      return '<div class="dv-card pr-card"><div class="ctop"><button type="button" class="lk strong num" data-dvid="' + esc(d.id) + '">' +
        (d.date ? fdate(d.date) : "—") + (d.numero ? ' · N° ' + esc(d.numero) : '') + '</button>' +
        (dk ? '<span class="tag">' + esc(dk.nom) + '</span>' : '') + '<span class="grow"></span>' + dvPill(d) + '</div>' +
        (d.objet ? '<div class="sub">' + esc(d.objet) + '</div>' : '') +
        (rows ? '<ul class="pr-ls">' + rows + '</ul>' : '') +
        '<div class="bar pr-foot"><span class="sub">' + s.nf + ' / ' + s.n + ' réalisée(s)</span><b class="num' + dvTotCls(s) + '">Total : ' + eur2(s.tot) + ' HT</b></div></div>';
    }).join("") + '</div>';
    return h + '</div>';
  }

  /* ---------- Fiche compte : grille de pricing ---------- */
  function prPricingPanel(k) {
    const grid = prAccountGrid(k, PRUI.grp);
    const maxUndated = grid.reduce((m, g) => Math.max(m, g.undated), 0);
    const pub = prIsPublic(k);
    let h = '<div class="panel"><div class="ph"><h2>Pricing médian</h2><span class="sub num">' + grid.length + '</span></div>' +
      '<div class="bar pr-segs"><div class="seg" title="Période prise en compte">' + btnSeg("prmois", MOIS, PRUI.mois) + '</div>' +
      '<div class="seg" title="Revalorisation appliquée aux prix proposés">' + btnSeg("prrev", REVAL.map(r => [r, "+" + r + " %"]), PRUI.reval) + '</div></div>' +
      '<div class="bar pr-tools"><label class="toggle" title="Au-delà du compte et de son groupe (niveaux N3 à N5), ne retenir que les comptes du même secteur">' +
      '<input type="checkbox" data-prpub="1"' + (PRUI.isoPub ? ' checked' : '') + '> Comparer aux seuls ' + (pub ? 'marchés publics' : 'clients privés') + '</label>' +
      '<label class="pr-labo" title="Alerte quand le PU conseillé passe sous le coût d\'analyse multiplié par ce coefficient">Seuil labo × <input type="number" min="1" max="5" step="0.05" data-prlabo="1" value="' + esc(prLaboCoef()) + '" class="num"></label></div>';

    if (maxUndated > 0) h += '<p class="hint">' + pl(maxUndated, "devis sans date ignoré", "devis sans date ignorés") + ' sur ' + PRUI.mois + ' mois (choisissez « Tout » pour les inclure).</p>';

    if (!grid.length) {
      return h + '<p class="hint">Aucune de ces prestations n\'a de devis accepté sur la période. La médiane reste proposée prestation par prestation dans la fenêtre devis.</p></div>';
    }
    h += '<div class="pr-list">' + grid.map(g => {
      const warns = [];
      if (!g.fiable) warns.push('<span class="warn-t">Indicatif (' + pl(g.nAcc, "devis", "devis") + ')</span>');
      if (g.highSpread) warns.push('<span class="warn-t">Périmètre variable</span>');
      if (g.n1Hint && g.n1Hint.mediane != null) warns.push('Ce compte : ' + eur(g.n1Hint.mediane) + ' (' + g.n1Hint.n + ')');
      if (g.refMediane != null) warns.push('Refusés ~' + eur(g.refMediane) + ' (' + g.nRef + ')');
      const alt = g.alt && g.alt.mediane != null
        ? '<div class="sub">Aussi en ' + STRUCT[g.alt.struct] + ' : ' + eur(g.alt.mediane) + (g.alt.puMediane != null ? ' + ' + eur2(g.alt.puMediane) + '/prél.' : '') + ' (' + pl(g.alt.nAcc, "devis", "devis") + ', N' + g.alt.niveau + ')</div>'
        : '';
      const range = g.lo != null && g.lo !== g.hi ? (g.iq ? 'moitié centrale ' : 'fourchette ') + eur(g.lo) + ' – ' + eur(g.hi) : '';
      const pu = g.puMediane != null
        ? '<span class="pr-pu">+ ' + eur2(g.puMediane) + '/prél.' + (g.laboWarn ? ' <span class="bad-t" title="Sous le seuil labo × ' + prLaboCoef() + ' (coût ' + eur2(g.labo) + ')">⚠</span>' : '') + '</span>'
        : '';
      return '<div class="pr-row"><div class="pr-ln"><b>' + esc(dvShort(g.presta)) + '</b><span class="pr-px num"><b>' + (g.mediane != null ? eur(g.mediane) : '—') + '</b>' + pu + '</span></div>' +
        '<div class="sub">' + [STRUCT[g.struct], range, g.forfaitParPrel != null ? '~' + eur2(g.forfaitParPrel) + ' de forfait/prél.' : ''].filter(Boolean).join(' · ') + '</div>' +
        (warns.length ? '<div class="sub">' + warns.join(' · ') + '</div>' : '') + alt +
        '<div class="pr-act"><span class="tag" title="' + esc(g.source) + '">N' + g.niveau + ' · ' + esc(g.source) + ' · ' + g.nAcc + ' acc.</span>' +
        '<button type="button" class="btn ghost pr-add" data-prchif="' + esc(g.presta) + '" data-prk="' + esc(k.id) + '" data-prp="' + (g.mediane != null ? g.mediane : "") + '" data-prpu="' + (g.puMediane != null ? g.puMediane : "") + '" data-prpon="' + (g.pOn ? 1 : 0) + '">+ Devis</button></div></div>';
    }).join("") + '</div>';
    if (k.histo && k.histo.nb) h += '<p class="hint">Contexte CA facturé (antécédents importés) : <b>' + pl(k.histo.nb, "pièce") + '</b> · ' + esc(k.histo.y1) + ' : ' + eur(hCA(k, k.histo.y1)) + ' · ' + esc(k.histo.y0) + ' : ' + eur(hCA(k, k.histo.y0)) + '.</p>';
    return h + '</div>';
  }

  const _origAccPanel = typeof window.dvAccPanel === "function" ? window.dvAccPanel : null;
  window.dvAccPanel = function (k) {
    try {
      const gIds = prGroupIds(k), hasGrp = gIds.length > 1;
      const devis = prDevisPanel(k, gIds, hasGrp);
      const scopeIds = new Set(PRUI.grp && hasGrp ? gIds : [k.id]);
      const hasAny = S.devis.some(d => scopeIds.has(d.compteId));
      return devis + (hasAny ? prPricingPanel(k) : "");
    } catch (e) {
      console.warn("[33] fiche compte :", e);
      return _origAccPanel ? _origAccPanel(k) : "";
    }
  };

  /* ---------- Assistant tarif dans la fenêtre devis ---------- */
  function prInjectDevisHints() {
    if (MODAL !== "devis" || !DV || !DV.compteId) return;
    document.querySelectorAll("#dvForm .dv-l").forEach(row => {
      const idx = parseInt(row.dataset.li, 10), l = DV.lignes[idx];
      let box = row.querySelector(".pr-hint");
      const rec = l && l.presta ? prComputeFor(DV.compteId, l.presta, { pOn: !!l.pOn, exclude: DV.id }) : null;
      if (!rec) { if (box) box.remove(); return; }
      if (!box) {
        box = document.createElement("div");
        box.className = "pr-hint sub";
        row.appendChild(box);
      }
      const flags = [];
      if (rec.revalPct > 0) flags.push('<b>+' + rec.revalPct + ' % inclus</b>');
      if (rec.autreStructure) flags.push('<span class="warn-t">vendue d\'habitude en ' + STRUCT[rec.struct] + '</span>');
      if (!rec.fiable) flags.push('<span class="warn-t">indicatif (' + pl(rec.nAcc, "devis", "devis") + ')</span>');
      if (rec.highSpread) flags.push('<span class="warn-t">dispersion ' + eur(rec.lo) + '–' + eur(rec.hi) + '</span>');
      if (rec.laboWarn) flags.push('<span class="bad-t">PU sous le seuil labo</span>');
      if (rec.refMediane != null) flags.push('refusés ~' + eur(rec.refMediane));
      if (rec.undated > 0) flags.push(pl(rec.undated, "devis sans date ignoré", "devis sans date ignorés"));
      const usePu = l.pOn && rec.puMediane != null;
      const can = rec.mediane != null || usePu;

      box.innerHTML = '<span><b>Médiane ' + (PRUI.mois ? PRUI.mois + ' mois' : 'toute la base') + '</b> (' + esc(rec.source) + ', ' + pl(rec.nAcc, "devis accepté", "devis acceptés") + ') : ' +
        (rec.mediane != null ? '<b class="num">' + eur(rec.mediane) + ' HT</b>' : 'pas de forfait') +
        (rec.puMediane != null ? ' · <b class="num">' + eur2(rec.puMediane) + '/prél.</b>' : '') +
        (flags.length ? ' · ' + flags.join(' · ') : '') + '</span>' +
        (can ? '<button type="button" class="btn primary" data-prapply="' + idx + '" data-prp="' + (rec.mediane != null ? rec.mediane : "") + '" data-prpu="' + (usePu ? rec.puMediane : "") + '">Appliquer</button>' : '');
    });
  }
  const safeHints = () => { try { prInjectDevisHints(); } catch (e) { console.warn("[33] assistant devis :", e); } };

  if (typeof window.dvDraw === "function") {
    const _origDvDraw = window.dvDraw;
    window.dvDraw = function (...args) {
      const res = _origDvDraw.apply(this, args);
      safeHints();
      return res;
    };
  } else {
    console.warn("[33] dvDraw introuvable : assistant devis désactivé");
  }

  /* ---------- Événements ---------- */
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.prf) { PRUI.filtre = d.prf; renderCompte(); return; }
    if (d.prrev != null) { PRUI.reval = parseInt(d.prrev, 10) || 0; renderCompte(); return; }
    if (d.prmois != null) { PRUI.mois = parseInt(d.prmois, 10) || 0; prSaveUI(); renderCompte(); return; }
    if (d.prchif && d.prk) {
      const ligne = Object.assign(dvLblank(d.prchif), { prix: d.prp || "", pu: d.prpu || "" });
      if (d.prpon != null) ligne.pOn = d.prpon === "1";
      if (!ligne.pOn) ligne.pu = "";
      openDevis(null, { compteId: d.prk, lignes: [ligne] });
      return;
    }
    if (d.prapply != null && MODAL === "devis" && DV) {
      dvRead();
      const l = DV.lignes[parseInt(d.prapply, 10)];
      if (!l) return;
      const hasVal = nb0(l.prix) > 0 || (l.pOn && nb0(l.pu) > 0);
      const same = (!d.prp || nb0(l.prix) === Number(d.prp)) && (!d.prpu || !l.pOn || nb0(l.pu) === Number(d.prpu));
      if (hasVal && !same && !b.classList.contains("armed")) {
        b.classList.add("armed");
        b.textContent = "Écraser ?";
        return;
      }
      if (d.prp) l.prix = d.prp;
      if (d.prpu && l.pOn) l.pu = d.prpu;
      dvDraw();
      toast("Tarif médian appliqué");
    }
  });

  document.addEventListener("change", e => {
    const t = e.target;
    if (!t || !t.dataset) return;
    if (t.dataset.prgrp) { PRUI.grp = !!t.checked; renderCompte(); return; }
    if (t.dataset.prpub) { PRUI.isoPub = !!t.checked; prSaveUI(); renderCompte(); return; }
    if (t.dataset.prlabo) {
      const v = parseFloat(String(t.value).replace(",", "."));
      if (!S.settings) S.settings = {};
      S.settings.prLaboCoef = r2(Math.max(1, Math.min(5, isFinite(v) ? v : 1.25)));
      if (typeof saveSettings === "function") saveSettings();
      renderCompte();
      return;
    }
    if (t.closest && t.closest("#dvForm .dv-l")) { dvRead(); safeHints(); }
  });
})();
