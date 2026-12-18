/* Wiki Ashfall — couche de données : normalisation, entités, permaliens, index croisés et recherche.
   Aucun accès au DOM : ce fichier se charge aussi sous Node pour les tests (globalThis.WK). */
(function (root) {
  "use strict";
  var WK = root.WK || (root.WK = {});

  /* ── Langue de l'interface ───────────────────────────────────────────────
     Les textes du wiki sont dans js/i18n/wiki.<langue>.js (WK.I18N[langue]) ; WK.setLangue() choisit la langue,
     WK.t(clé, valeurs) rend un texte (« {n} » et autres marques remplacées ; pluriels selon Intl.PluralRules). */
  var I18N = WK.I18N || (WK.I18N = {});
  var D = null, PLUR = null, COLL = null, FMT = {};
  WK.lang = "fr"; WK.locale = "fr-FR";
  function t(k, o) {
    var v = D && D.t[k];
    if (v == null && I18N.fr) v = I18N.fr.t[k];
    if (v == null) return k;
    if (typeof v === "object") {
      var n = o && typeof o.n === "number" ? o.n : 0, c = "other";
      try { c = (PLUR || (PLUR = new Intl.PluralRules(WK.locale))).select(n); } catch (e) { c = n === 1 ? "one" : "other"; }
      v = v[c] != null ? v[c] : v.other;
    }
    if (o) v = v.replace(/\{(\w+)\}/g, function (m, x) { return o[x] == null ? m : typeof o[x] === "number" ? nb(o[x]) : o[x]; });
    return v;
  }
  WK.t = t;
  /* Comparaison alphabétique dans la langue courante */
  WK.cmp = function (a, b) {
    if (!COLL) { try { COLL = new Intl.Collator(WK.locale, { numeric: true }); } catch (e) { COLL = { compare: function (x, y) { return x < y ? -1 : x > y ? 1 : 0; } }; } }
    return COLL.compare(String(a), String(b));
  };

  /* ── Utilitaires ─────────────────────────────────────────────────────────── */
  // minuscules sans accents (é → e, й → и) ; le coréen et le cyrillique restent des lettres (\p{L})
  function norm(s) {
    return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/[’`´]/g, "'").replace(/œ/g, "oe").replace(/æ/g, "ae");
  }
  // les permaliens sont tirés des noms français : seuls a-z et 0-9 y figurent
  function slugify(s) {
    return norm(s).replace(/'/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "x";
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function nb(n, dec) {
    if (n == null || n === "") return "";
    if (typeof n === "boolean") return t(n ? "oui" : "non");
    if (typeof n !== "number" || !isFinite(n)) return String(n);
    var p = Math.pow(10, dec == null ? 2 : dec), r = Math.round(n * p) / p;
    var dd = dec == null ? 2 : dec, f = FMT[dd] || (FMT[dd] = new Intl.NumberFormat(WK.locale, { maximumFractionDigits: dd }));
    var s = f.format(Math.abs(r));
    return (r < 0 ? "−" : "") + s;
  }
  WK.norm = norm; WK.slugify = slugify; WK.esc = esc; WK.nb = nb;
  WK.mots = function (n) { return n.split(/[^\p{L}\p{N}]+/u).filter(Boolean); };

  /* ── Sections : slug français (permaliens identiques dans toutes les langues), source, groupe ── */
  var GROUPES = [{ id: "perso" }, { id: "objets" }, { id: "monde" }, { id: "savoir" }, { id: "autres" }];
  var SECTIONS = [
    { k: "classes", src: "classes", g: "perso" },
    { k: "ascendances", src: "ascensions", g: "perso" },
    { k: "arbres", src: "trees", g: "perso" },
    { k: "talents", src: "talents", g: "perso" },
    { k: "competences", src: "skills", g: "perso" },
    { k: "supports", src: "supports", g: "perso" },
    { k: "armes", src: "builder", g: "objets" },
    { k: "boucliers", src: "builder", g: "objets" },
    { k: "armures", src: "builder", g: "objets" },
    { k: "legendaires", src: "legendary", g: "objets" },
    { k: "effets", src: "effects", g: "objets" },
    { k: "affixes", src: "builder", g: "objets" },
    { k: "corruptions", src: "builder", g: "objets" },
    { k: "materiaux", src: "materials", g: "objets" },
    { k: "forge", src: "crafting", g: "objets" },
    { k: "cartes", src: "maps", g: "monde" },
    { k: "zones", src: "levels", g: "monde" },
    { k: "monstres", src: "monsters", g: "monde" },
    { k: "elites", src: "elites", g: "monde" },
    { k: "difficultes", src: "tiers", g: "monde" },
    { k: "atlas", src: "atlas", g: "monde" },
    { k: "guide", src: "guide", g: "savoir" },
    { k: "codex", src: "codex", g: "savoir" },
    { k: "statistiques", src: "stats", g: "savoir" },
    { k: "decors", src: "props", g: "autres" }
  ];
  WK.GROUPES = GROUPES; WK.SECTIONS = SECTIONS;

  /* Libellés fixes (complètent ceux des données) : remplis par setLangue depuis WK.I18N[langue].L */
  var L = WK.L = {};
  // forme des valeurs de support : « + » nombre ajouté, « = » part en %, « s » secondes, sinon pourcentage signé
  var SUP_FMT = {
    projCount: "+", pierce: "+", chain: "+", totemCount: "+", summonCount: "+", moreUses: "+", igniteStacks: "+", split: "+",
    extraCharges: "+", manaOnHit: "+", dotSpread: "+", wither: "+", shadow: "+", refract: "+", beamStacks: "+",
    ward: "=", splitPct: "=", minionBlast: "=", minionDecay: "=", minionGuard: "=", spreadPct: "=", beamMove: "=",
    reapSec: "s", beamSustain: "s",
    flatLight: "+", flatCold: "+", flatFire: "+", flatPhys: "+", flatErosion: "+"
  };
  // légendaires exclusifs : source et boss associé (le nom vient du dictionnaire)
  var EXCLUSIF = { blackStar: "star_devourer", kernel: "kernel_panic", anomaly: null };

  WK.setLangue = function (code) {
    var d = I18N[code] || I18N.fr;
    if (!d) throw new Error("wiki : dictionnaire absent (" + code + ")");
    D = d; WK.lang = I18N[code] ? code : "fr"; WK.locale = d.locale || code;
    FMT = {}; PLUR = null; COLL = null;
    Object.keys(L).forEach(function (k) { delete L[k]; });
    Object.keys(d.L).forEach(function (k) { L[k] = Object.assign({}, d.L[k]); });
    L.supFmt = SUP_FMT;
    L.exclusif = {};
    Object.keys(EXCLUSIF).forEach(function (x) { L.exclusif[x] = { nom: (d.L.exclusif || {})[x] || x, boss: EXCLUSIF[x] }; });
    GROUPES.forEach(function (g) { var v = d.groupes[g.id] || [g.id, ""]; g.nom = v[0]; g.desc = v[1]; });
    SECTIONS.forEach(function (s) { var v = d.sections[s.k] || [s.k, s.k]; s.nom = v[0]; s.sing = v[1]; });
    return WK.lang;
  };
  if (I18N.fr) WK.setLangue("fr");

  /* ── Construction de la base ───────────────────────────────────────────── */
  /* C : catalogue de la langue, B : données du créateur de build de la langue,
     Bfr : noms français du créateur (facultatif) : ils ne servent qu'aux permaliens des affixes et corruptions, tirés
     des noms français pour rester les mêmes dans toutes les langues. Par défaut B.fr (joint par outils/wiki/preparer.mjs
     aux données des autres langues), sinon B lui-même (français). */
  WK.construire = function (C, B, Bfr) {
    Bfr = Bfr || B.fr || B;
    var Ls = (B.labels && B.labels.types) || {};
    Object.keys(Ls).forEach(function (k) { if (Ls[k] && Ls[k] !== k) L.types[k] = Ls[k]; });
    var DB = {
      version: C.version || B.version, C: C, B: B, sec: {}, groupes: GROUPES, sections: SECTIONS,
      statLabels: Object.assign({}, B.labels && B.labels.stats, C.stats),
      tags: Object.assign({}, L.tagsPlus, B.labels && B.labels.tags, C.tags),
      slots: Object.assign({}, C.emplacements, L.slotsPlus),
      kinds: Object.assign({}, B.labels && B.labels.kinds, C.genres),
      rules: B.rules || {}, mapLabels: (B.atlas && B.atlas.mapLabels) || {}, branches: (B.atlas && B.atlas.branches) || {},
      legTiers: (B.labels && B.labels.legTiers) || []
    };
    SECTIONS.forEach(function (s) { DB.sec[s.k] = { k: s.k, nom: s.nom, sing: s.sing, g: s.g, list: [], bySlug: {}, byId: {} }; });

    function add(k, e) {
      var S = DB.sec[k];
      e.k = k;
      var base = e.slug || slugify(e.nom), slug = base, i = 2;
      while (S.bySlug[slug]) slug = base + "-" + (i++);
      e.slug = slug;
      e.liensSortants = null;
      S.list.push(e); S.bySlug[slug] = e;
      if (e.id != null && S.byId[e.id] == null) S.byId[e.id] = e;
      return e;
    }
    function fromCat(k, c, extra) {
      var e = { slug: c.slug, id: c.id, nom: c.nom, desc: c.desc || "", ico: c.icone || null, ico2: c.icone2 || null, d: c.data, c: c };
      if (extra) Object.assign(e, extra);
      return add(k, e);
    }
    var cat = {};
    C.entrees.forEach(function (c) { (cat[c.s] = cat[c.s] || []).push(c); });
    var srcMap = {}; SECTIONS.forEach(function (s) { if (s.src !== "builder") srcMap[s.src] = s.k; });

    var bSkill = {}, bSup = {}, bTree = {}, bLeg = {};
    (B.skills || []).forEach(function (s) { bSkill[s.id] = s; });
    (B.supports || []).forEach(function (s) { bSup[s.id] = s; });
    ((B.talents && B.talents.trees) || []).forEach(function (t) { bTree[t.id] = t; });
    ((B.items && B.items.legendaries) || []).forEach(function (l) { bLeg[norm(l.name)] = l; });

    // Entités issues du catalogue (sections de jeu « simples »)
    Object.keys(srcMap).forEach(function (src) {
      var k = srcMap[src];
      (cat[src] || []).forEach(function (c) {
        var e = fromCat(k, c);
        if (src === "skills") { e.b = bSkill[c.id] || null; if (!e.ico && e.b) e.ico = e.b.icon; }
        if (src === "supports") { e.b = bSup[c.id] || null; }
        if (src === "trees") { e.b = bTree[c.id] || null; }
        if (src === "legendary") { e.b = bLeg[norm(c.nom)] || null; }
        if (src === "stats") { e.nom = String(c.data || c.id).replace(/\{v\}/g, "#"); e.cle = c.id; }
        if (src === "props") { e.nom = c.nom; }
        if (src === "guide" && c.data && c.data.icon) e.glyphe = c.data.icon;
      });
    });

    // Objets : bases complètes du créateur de build (plus à jour que le catalogue)
    var I = B.items || {};
    // les bases du catalogue sont retrouvées par leur permalien, tiré du nom français (it.id)
    var catItemSlug = {};
    ["weapons", "shields", "armor"].forEach(function (s) { (cat[s] || []).forEach(function (c) { catItemSlug[c.slug] = c; }); });
    function itemEnt(k, it, slot) {
      var fr = slugify(it.id || it.name), c = catItemSlug[fr];
      var ic2 = slot === "weapon" ? "media/wiki/icon/" + (it.kind === "sword" || it.kind === "sceptre" ? it.kind : "weapon") + "-item.svg" : "media/wiki/icon/" + (slot === "offhand" ? "shield" : slot) + "-item.svg";
      return add(k, { slug: fr, id: it.name, nom: it.name, desc: "", ico: it.icon || (c && c.icone) || null, ico2: (c && c.icone2) || ic2, d: it, slot: slot });
    }
    (I.weapons || []).slice().sort(function (a, b) {
      return (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0) || a.req - b.req;
    }).forEach(function (w) { itemEnt("armes", w, "weapon"); });
    (I.shields || []).slice().sort(function (a, b) { return a.req - b.req; }).forEach(function (w) { itemEnt("boucliers", w, "offhand"); });
    ["helm", "chest", "gloves", "boots", "belt", "amulet", "ring"].forEach(function (slot) {
      ((I.armor || {})[slot] || []).slice().sort(function (a, b) { return a.req - b.req; }).forEach(function (w) { itemEnt("armures", w, slot); });
    });

    // Affixes : regroupés par (nom, statistique, préfixe/suffixe) sur tous les emplacements
    var pools = I.pools || {}, poolsFr = (Bfr.items && Bfr.items.pools) || {};
    var groupes = {}, ordreG = [];
    Object.keys(pools).forEach(function (slot) {
      pools[slot].forEach(function (a, i) {
        var af = (poolsFr[slot] || [])[i] || a;
        var key = a.name + "|" + a.stat + "|" + (a.isP ? "P" : "S");
        if (!groupes[key]) { groupes[key] = { name: a.name, nomFr: af.name, stat: a.stat, isP: !!a.isP, cat: a.cat || "normal", rolls: [] }; ordreG.push(key); }
        groupes[key].rolls.push({ slot: slot, tiers: a.tiers, w: a.w == null ? 100 : a.w, cat: a.cat || "normal" });
      });
    });
    // suffixe lisible tiré du libellé français de la statistique (« puissant-force », « puissant-degats »)
    var statFr = (Bfr.labels && Bfr.labels.stats) || {};
    function statSlug(k) {
      var l = statFr[k]; if (!l) return slugify(k);
      var m = slugify(l.replace(/\{v\}/g, " ").replace(/['’+%]/g, " ")).split("-").filter(function (w) { return !/^(de|d|du|des|la|le|les|l|a|au|aux|par|en|un|une|et|s)$/.test(w); }).slice(0, 3).join("-");
      return (m || slugify(k)) + (/%/.test(l) ? "-pct" : "");
    }
    var nomCompte = {};
    ordreG.forEach(function (key) { var n = slugify(groupes[key].nomFr); nomCompte[n] = (nomCompte[n] || 0) + 1; });
    ordreG.forEach(function (key) {
      var g = groupes[key], s = slugify(g.nomFr);
      if (nomCompte[s] > 1) s += "-" + statSlug(g.stat);
      if (DB.sec.affixes.bySlug[s]) s += g.isP ? "-prefixe" : "-suffixe";
      var slot0 = g.rolls[0].slot;
      var e = add("affixes", { slug: s, id: key, nom: g.name, desc: "", ico: null, ico2: null, d: g, slot: slot0 });
      var sk = slot0 === "weapon_minion" ? "weapon" : slot0, si = (I.slotIcons || {})[sk];
      e.ico2 = "media/wiki/icon/" + sk + "-item.svg";
      // seules certaines vignettes d'emplacement existent en PNG ; sinon l'icône vectorielle
      e.ico = si && ["helm", "chest", "gloves", "boots", "belt"].indexOf(sk) >= 0 ? "media/" + si : e.ico2;
    });

    // corruptions et glitchs : permalien tiré du nom français ; nom traduit repris du catalogue quand il y figure
    var catCorr = {}, IF = Bfr.items || {};
    (cat.corruption || []).forEach(function (c) { catCorr[c.slug] = c; });
    (I.corruption || []).forEach(function (c, i) {
      var fr = slugify(((IF.corruption || [])[i] || c).name), cc = catCorr[fr];
      add("corruptions", { slug: fr, id: "c:" + c.stat + ":" + i, nom: cc && cc.nom ? cc.nom : c.name, desc: "", d: c, genre: "corruption" });
    });
    (I.glitch || []).forEach(function (c, i) {
      add("corruptions", { slug: slugify(((IF.glitch || [])[i] || c).name), id: "g:" + c.stat, nom: c.name, desc: "", d: c, genre: "glitch" });
    });

    /* ── Index croisés ── */
    var S = DB.sec;
    function get(k, id) { return id == null ? null : S[k].byId[id] || null; }
    DB.get = get;
    DB.slugGet = function (k, slug) { return S[k] ? S[k].bySlug[slug] || null : null; };
    function push(o, k, v) { (o[k] = o[k] || []).push(v); }

    // parents
    S.ascendances.list.forEach(function (e) { e.parent = get("classes", e.c.parentId); });
    S.talents.list.forEach(function (e) {
      e.parent = get("arbres", e.c.parentId);
      e.kind = e.d.kind || (e.d.col == null ? "core" : "small");
    });
    S.arbres.list.forEach(function (t) {
      (t.d.cores || []).forEach(function (co) { co.choices.forEach(function (ch) { var te = get("talents", ch.id); if (te) { te.core = co; } }); });
    });

    // classes : départ, passif-compétence
    S.competences.list.forEach(function (e) { e.classesDepart = []; e.zones = []; e.ascendances = []; e.supports = []; });
    S.supports.list.forEach(function (e) { e.zones = []; e.comp = []; e.compTotem = []; });
    S.classes.list.forEach(function (cl) {
      ((cl.d.start && cl.d.start.skills) || []).forEach(function (id) { var s = get("competences", id); if (s) s.classesDepart.push(cl); });
    });
    S.ascendances.list.forEach(function (a) { var s = get("competences", a.d.skill); if (s) s.ascendances.push(a); });

    // compatibilités support ↔ compétence (précalculées par le créateur de build)
    S.supports.list.forEach(function (sp) {
      var b = sp.b; if (!b) return;
      (b.compat || []).forEach(function (id) { var s = get("competences", id); if (s) { sp.comp.push(s); s.supports.push(sp); } });
      (b.compatTotem || []).forEach(function (id) { var s = get("competences", id); if (s) sp.compTotem.push(s); });
    });

    // actes, zones, monstres
    S.monstres.list.forEach(function (m) { m.apparitions = []; m.bossDe = []; m.espace = null; });
    S.zones.list.forEach(function (z) { z.z = null; z.acte = null; z.dispositionDe = []; });
    S.cartes.list.forEach(function (acte) {
      acte.zonesL = [];
      (acte.d.levels || []).forEach(function (l, i) {
        var z = get("zones", l.id);
        // zone absente du catalogue : permalien tiré de son identifiant (comme les autres zones), identique dans toutes les langues
        if (!z) { z = add("zones", { slug: slugify(l.id), id: l.id, nom: l.name, desc: l.desc || "", d: {}, z: null, acte: null, dispositionDe: [] }); }
        z.z = l; z.acte = acte; z.ordre = i; if (!z.desc && l.desc) z.desc = l.desc;
        if (z.nom === z.id && l.name) z.nom = l.name;
        acte.zonesL.push(z);
        var tot = 0; Object.keys(l.pool || {}).forEach(function (k) { tot += l.pool[k]; });
        Object.keys(l.pool || {}).forEach(function (k) {
          var m = get("monstres", k); if (m) m.apparitions.push({ zone: z, poids: l.pool[k], pct: tot ? l.pool[k] / tot * 100 : 0 });
        });
        var boss = get("monstres", l.boss); if (boss) boss.bossDe.push(z);
        if (l.reward) {
          var rs = get("competences", l.reward.skill); if (rs) rs.zones.push(z);
          var rp = get("supports", l.reward.support); if (rp) rp.zones.push(z);
        }
        if (l.layout && l.layout !== l.id) { var lay = get("zones", l.layout); if (lay) lay.dispositionDe.push(z); }
      });
    });
    S.zones.list.forEach(function (z) { if (!z.z) { z.nom = t("planNom", { nom: z.nom }); z.plan = true; } });
    // présence en campagne (données du wiki) : un plan a ses utilisations (catalogue, zone.uses) ; un niveau d'acte reprend
    // les plans qui le construisent (campagne, Terres errantes, chantier) et en tire son statut
    S.zones.list.forEach(function (z) { z.traces = []; });
    S.zones.list.forEach(function (p) {
      ((p.c && p.c.zone && p.c.zone.uses) || []).forEach(function (u) { var lv = S.zones.byId[u.level]; if (lv && lv.z) lv.traces.push({ kind: u.kind, plan: p }); });
    });
    S.zones.list.forEach(function (z) {
      if (z.z) {
        var k = z.traces.map(function (x) { return x.kind; });
        z.zst = k.indexOf("campaign") >= 0 ? "campaign" : k.indexOf("endgame") >= 0 ? "endgame" : k.length ? "wip" : null;
      } else z.zst = z.c && z.c.zone ? z.c.zone.status : null;
    });
    // exploration spatiale
    var fam = (B.space && B.space.families) || {};
    Object.keys(fam).forEach(function (fk) {
      var f = fam[fk];
      (f.units || []).forEach(function (u) { var m = get("monstres", u[0]); if (m) m.espace = { famille: f.name, poids: u[1], boss: false }; });
      var bm = get("monstres", f.boss); if (bm) bm.espace = { famille: f.name, boss: true };
    });
    S.monstres.list.forEach(function (m) { m.sources = {}; });
    Object.keys(L.exclusif).forEach(function (x) { var bm = get("monstres", L.exclusif[x].boss); if (bm) bm.exclusif = x; });

    // objets : bases ↔ légendaires
    var baseParNom = {};
    ["armes", "boucliers", "armures"].forEach(function (k) { S[k].list.forEach(function (e) { e.legendaires = []; baseParNom[norm(e.nom)] = e; }); });
    S.legendaires.list.forEach(function (l) {
      var d = l.d || {};
      l.baseEnt = baseParNom[norm(d.base)] || null;
      if (l.baseEnt) l.baseEnt.legendaires.push(l);
      l.effets = [];
    });

    // effets légendaires : nom lisible et usages
    S.effets.list.forEach(function (ef) { ef.legendaires = []; ef.talents = []; ef.cle = ef.id; });
    S.legendaires.list.forEach(function (l) {
      ((l.d && l.d.flags) || []).forEach(function (f) { var ef = get("effets", f); if (ef) { ef.legendaires.push(l); l.effets.push(ef); } });
    });
    S.talents.list.forEach(function (t) {
      t.effets = [];
      ((t.d && t.d.flags) || []).forEach(function (f) { var ef = get("effets", f); if (ef) { ef.talents.push(t); t.effets.push(ef); } });
    });
    S.effets.list.forEach(function (ef) {
      var n = ef.talents[0] ? ef.talents[0].nom : ef.legendaires[0] ? ef.legendaires[0].nom : null;
      if (n) ef.nom = n;
      else ef.nom = ef.id.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, function (c) { return c.toUpperCase(); });
      if (typeof ef.d === "string") ef.desc = ef.d;
    });

    // matériaux ↔ forge
    S.materiaux.list.forEach(function (m) { m.recettes = []; });
    S.forge.list.forEach(function (r) {
      Object.keys((r.d && r.d.mats) || {}).forEach(function (mid) { var m = get("materiaux", mid); if (m) m.recettes.push(r); });
    });

    // atlas : voisins dans les deux sens
    S.atlas.list.forEach(function (a) { a.voisins = []; });
    S.atlas.list.forEach(function (a) {
      ((a.d && a.d.links) || []).forEach(function (id) {
        var b = get("atlas", id); if (!b) return;
        if (a.voisins.indexOf(b) < 0) a.voisins.push(b);
        if (b.voisins.indexOf(a) < 0) b.voisins.push(a);
      });
    });

    // usages des statistiques
    S.statistiques.list.forEach(function (s) { s.usages = []; });
    var CTX = {};
    ["prefixe", "suffixe", "implicite", "propriete", "ctxTalent", "ctxAscendance", "bonusClasse", "glitch", "corruption", "ctxAtlas"].forEach(function (k) { CTX[k] = t(k); });
    function useStat(key, e, txt) { var s = get("statistiques", key); if (s) s.usages.push({ e: e, txt: txt }); }
    S.affixes.list.forEach(function (a) { useStat(a.d.stat, a, (a.d.isP ? CTX.prefixe : CTX.suffixe) + " · " + a.d.rolls.map(function (r) { return DB.slots[r.slot] || r.slot; }).join(", ")); });
    S.legendaires.list.forEach(function (l) {
      var d = l.d || {};
      Object.keys(d.implicit || {}).forEach(function (k) { useStat(k, l, CTX.implicite); });
      (d.aStats || []).forEach(function (s) { useStat(s.stat, l, CTX.propriete); });
    });
    S.armes.list.forEach(function (w) { if (w.d.implStat) useStat(w.d.implStat, w, CTX.implicite); });
    S.boucliers.list.concat(S.armures.list).forEach(function (w) { Object.keys(w.d.implicit || {}).forEach(function (k) { useStat(k, w, CTX.implicite); }); });
    S.talents.list.forEach(function (t) { Object.keys((t.d && t.d.stats) || {}).forEach(function (k) { useStat(k, t, CTX.ctxTalent); }); });
    S.ascendances.list.forEach(function (a) { Object.keys((a.d && a.d.stats) || {}).forEach(function (k) { useStat(k, a, CTX.ctxAscendance); }); });
    S.classes.list.forEach(function (c) { Object.keys((c.d && c.d.base) || {}).forEach(function (k) { useStat(k, c, CTX.bonusClasse); }); });
    S.corruptions.list.forEach(function (c) { useStat(c.d.stat, c, c.genre === "glitch" ? CTX.glitch : CTX.corruption); });
    S.atlas.list.forEach(function (a) { Object.keys((a.d && a.d.stats) || {}).forEach(function (k) { useStat(k, a, CTX.ctxAtlas); }); });

    // ordre par défaut de chaque section (sert au précédent / suivant)
    SECTIONS.forEach(function (s) { S[s.k].list.forEach(function (e, i) { e.rang = i; }); });

    DB.total = 0; SECTIONS.forEach(function (s) { DB.total += S[s.k].list.length; });
    // rubriques vides (retirées du wiki : guide, codex, statistiques, décors…) : ni dans le menu ni dans l'accueil
    DB.visibles = function (g) { return SECTIONS.filter(function (s) { return (!g || s.g === g) && S[s.k].list.length; }); };
    DB.groupes = GROUPES.filter(function (g) { return DB.visibles(g.id).length; });
    construireRecherche(DB);
    return DB;
  };

  /* ── Textes de statistiques ───────────────────────────────────────────── */
  WK.statTxt = function (DB, key, min, max) {
    var lab = DB.statLabels[key], ml = DB.mapLabels[key];
    if (!lab && ml) { lab = ml.t; if (typeof min === "number") min *= ml.k; if (typeof max === "number") max *= ml.k; }
    var neg = typeof min === "number" && min < 0;
    var v = (max == null || max === min) ? nb(min) : (neg ? t("intervalle", { a: nb(min), b: nb(max) }) : nb(min) + "–" + nb(max));
    if (!lab) return t("kv", { k: key, v: v });
    if (neg) lab = lab.replace("+{v}", "{v}");
    return lab.replace("{v}", v);
  };
  WK.typeTxt = function (DB, t) { return L.types[t] || t; };
  WK.tagTxt = function (DB, t) { return DB.tags[t] || t; };

  /* Niveau d'objet minimal effectif d'un palier (comme le jeu : palier plafonné par niveau) */
  WK.tierMinIlvl = function (DB, tiers, gi) {
    var n = tiers.length - gi, lv = tiers[gi][0];
    (DB.rules.tierCapLv || []).forEach(function (c) { if (n < c[1]) lv = Math.max(lv, c[0]); });
    return lv;
  };
  /* Poids relatif d'un affixe dans le pool d'un emplacement (même type et même catégorie) */
  WK.chanceAffixe = function (DB, slot, a) {
    var pool = (DB.B.items.pools || {})[slot] || [], tot = 0;
    pool.forEach(function (x) { if (!!x.isP === !!a.isP && (x.cat || "normal") === (a.cat || "normal")) tot += (x.w == null ? 100 : x.w); });
    return tot ? (a.w == null ? 100 : a.w) / tot * 100 : 0;
  };

  /* ── Recherche ───────────────────────────────────────────────────────── */
  function construireRecherche(DB) {
    var idx = [];
    SECTIONS.forEach(function (s, si) {
      DB.sec[s.k].list.forEach(function (e) {
        var d = e.d || {}, alias = [], extra = [s.nom, s.sing];
        if (d.aliases) alias = d.aliases.slice();
        if (e.k === "statistiques") alias.push(e.cle);
        if (e.k === "competences" || e.k === "supports") ((d.tags || [])).forEach(function (t) { extra.push(DB.tags[t] || t); });
        if (e.k === "competences") extra.push(L.types[d.type] || "");
        if (e.k === "legendaires" || e.k === "armures") extra.push(DB.slots[(d.slot || e.slot)] || "");
        if (e.k === "armes") extra.push(DB.kinds[d.kind] || "");
        if (d.category) extra.push(d.category);
        if (e.parent) extra.push(e.parent.nom);
        var n = norm(e.nom);
        idx.push({
          e: e, si: si, n: n, mots: WK.mots(n),
          a: alias.map(norm), id: norm(e.id) + " " + e.slug,
          x: norm(extra.join(" ")), dsc: norm(String(e.desc || (typeof e.d === "string" ? e.d : "")).slice(0, 400)),
          poids: e.k === "decors" ? -260 : e.k === "statistiques" ? -60 : e.k === "zones" && !e.z ? -40 : 0
        });
      });
    });
    DB.idxRecherche = idx;
  }
  WK.chercher = function (DB, q, max) {
    var nq = norm(q).trim(); if (!nq) return [];
    var toks = nq.split(/\s+/).filter(Boolean), res = [];
    DB.idxRecherche.forEach(function (r) {
      var sc = 0;
      if (r.n === nq) sc = 1000;
      else if (r.n.indexOf(nq) === 0) sc = 900;
      else if (toks.every(function (t) { return r.mots.some(function (m) { return m.indexOf(t) === 0; }); })) sc = 700;
      else if (r.n.indexOf(nq) >= 0) sc = 550;
      else if (r.a.some(function (a) { return a === nq || a.indexOf(nq) === 0; })) sc = 480;
      else if (r.a.some(function (a) { return a.indexOf(nq) >= 0; })) sc = 420;
      else if (r.id.indexOf(nq) >= 0) sc = 380;
      else {
        var hay = r.n + " " + r.a.join(" ") + " " + r.x;
        if (toks.every(function (t) { return hay.indexOf(t) >= 0; })) sc = 300;
        else if (toks.every(function (t) { return (hay + " " + r.dsc).indexOf(t) >= 0; })) sc = 180;
      }
      if (!sc) return;
      sc += r.poids - Math.min(r.n.length, 60) * 0.5;
      res.push({ r: r, sc: sc });
    });
    res.sort(function (a, b) { return b.sc - a.sc || a.r.si - b.r.si || a.r.e.rang - b.r.e.rang; });
    return res.slice(0, max || 50).map(function (x) { return x.r.e; });
  };
})(typeof window !== "undefined" ? window : globalThis);
