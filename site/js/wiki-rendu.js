/* Wiki Ashfall — rendu en chaînes HTML (pages d'entités, listes, accueil, infobulles).
   Fonctions pures : aucune dépendance au DOM, testables sous Node. Textes de l'interface : WK.t (js/i18n/wiki.<langue>.js). */
(function (root) {
  "use strict";
  var WK = root.WK || (root.WK = {});
  var esc = WK.esc, nb = WK.nb, norm = WK.norm, L = WK.L, T = WK.t;
  var R = WK.R = {};
  var DB = null;
  R.init = function (db) { DB = db; autoRe = null; };
  /* Préfixe des fichiers du site (« ../ » dans les dossiers de langue) pour les chemins relatifs des données */
  R.racine = "";
  // fiche monstre uniquement : un clic sur le portrait ouvre sa version grande (512 px) dans un nouvel onglet
  function agrandissable(e, html) {
    if (e.k !== "monstres" || !e.ico || e.ico.indexOf("media/wiki/monstres/") !== 0) return html;
    return '<a class="wi-agrandir" href="' + esc(media(e.ico.replace("media/wiki/monstres/", "media/wiki/monstres/grand/"))) + '" target="_blank" rel="noopener" title="' + esc(T("agrandir")) + '">' + html + "</a>";
  }
  function media(p) { return p && !/^(?:[a-z]+:|\/|#)/i.test(p) ? R.racine + p : p; }
  R.media = media;
  function pct(x) { return T("pct", { n: x }); }       // x déjà formaté
  function cmp(a, b) { return WK.cmp(a, b); }

  /* ── Liens et petits éléments ─────────────────────────────────────────── */
  R.collect = null; // tableau qui reçoit les entités liées (calcul des rétroliens)
  /* Adresses des pages : R.base + chemin (« /wiki/competences/boule-de-feu », « /en/wiki/… »), posé par js/wiki.js
     et par outils/wiki/pages.mjs (pages fixes) ; l'accueil du wiki est R.urlAccueil (« /wiki »). Par défaut, des ancres. */
  R.base = "#/"; R.urlAccueil = "#/";
  function chemin(p) { return p ? R.base + p : R.urlAccueil; }
  R.chemin = chemin;
  /* Talents et talents de classe n'ont pas de page à eux : ils sont décrits dans la page de leur arbre (#t-<permalien>)
     ou de leur classe (#a-<permalien>), ce qui garde le site sous la limite de fichiers de Cloudflare (pages fixes). */
  R.ancre = function (e) { return e.k === "talents" ? "t-" + e.slug : e.k === "ascendances" ? "a-" + e.slug : ""; };
  R.pageDe = function (e) { return (e.k === "talents" || e.k === "ascendances") && e.parent ? e.parent : null; };
  function href(e) {
    var p = R.pageDe(e);
    return p ? chemin(p.k + "/" + p.slug) + "#" + R.ancre(e) : chemin(e.k + "/" + e.slug);
  }
  R.href = href;
  function cle(e) { return e.k + "/" + e.slug; }
  function lien(e, o) {
    if (!e) return "";
    o = o || {};
    if (R.collect && o.ref !== false) R.collect.push(e);
    return '<a class="wl' + (o.cls ? " " + o.cls : "") + '" href="' + href(e) + '" data-e="' + cle(e) + '">' +
      (o.ico ? ico(e, "xs") : "") + esc(o.txt != null ? o.txt : e.nom) + "</a>";
  }
  R.lien = lien;
  function ico(e, taille) {
    taille = taille || "s";
    if (e && e.ico) {
      var fb = e.ico2 && e.ico2 !== e.ico ? " onerror=\"this.onerror=null;this.src='" + esc(media(e.ico2)) + "'\"" : "";
      return '<img class="wi wi-' + taille + '" src="' + esc(media(e.ico)) + '" alt="" loading="lazy" decoding="async"' + fb + ">";
    }
    var col = (e && e.d && typeof e.d === "object" && e.d.color) || "", glyphe = e && e.glyphe ? e.glyphe : (e && e.nom ? e.nom.replace(/^[^\p{L}\p{N}]+/u, "").charAt(0) : "?");
    return '<span class="wi wi-' + taille + ' wi-vide"' + (col ? ' style="--c:' + esc(col) + '"' : "") + ">" + esc(glyphe) + "</span>";
  }
  R.ico = ico;
  function secLien(k, params, txt, cls) {
    return '<a class="' + (cls || "chip") + '" href="' + R.url(k, params) + '">' + txt + "</a>";
  }
  R.url = function (k, params) {
    var p = [];
    Object.keys(params || {}).sort().forEach(function (x) { if (params[x] != null && params[x] !== "") p.push(encodeURIComponent(x) + "=" + encodeURIComponent(params[x])); });
    return chemin(k) + (p.length ? "?" + p.join("&") : "");
  };
  function tagChip(t, k) { return secLien(k || "competences", { tag: t }, esc(DB.tags[t] || t), "chip chip-tag"); }
  function elem(t) { return '<span class="elem el-' + esc(t) + '">' + esc(L.types[t] || t) + "</span>"; }
  function stat(key, min, max) {
    var s = DB.sec.statistiques.byId[key], txt = esc(WK.statTxt(DB, key, min, max));
    return s ? '<a class="ln-stat" href="' + href(s) + '" data-e="' + cle(s) + '">' + txt + "</a>" : '<span class="ln-stat">' + txt + "</span>";
  }
  R.stat = stat;
  function stats(o) {
    var ks = Object.keys(o || {});
    if (!ks.length) return "";
    return '<ul class="stats">' + ks.map(function (k) { return "<li>" + stat(k, o[k]) + "</li>"; }).join("") + "</ul>";
  }
  function bloc(titre, html, cls) {
    if (!html) return "";
    return '<section class="wb' + (cls ? " " + cls : "") + '"><h2>' + titre + "</h2>" + html + "</section>";
  }
  function compte(n) { return ' <span class="note">' + n + "</span>"; }
  function ib(rows) {
    var r = rows.filter(function (x) { return x && x[1] !== "" && x[1] != null && x[1] !== false; });
    if (!r.length) return "";
    return '<dl class="ib">' + r.map(function (x) { return "<dt>" + x[0] + "</dt><dd>" + x[1] + "</dd>"; }).join("") + "</dl>";
  }
  function grille(list, o) {
    o = o || {};
    if (!list || !list.length) return "";
    return '<ul class="grille' + (o.cls ? " " + o.cls : "") + '">' + list.map(function (x) {
      var e = x.e || x;
      return '<li>' + lien(e, { ico: true }) + (x.note ? ' <span class="note">' + x.note + "</span>" : "") + "</li>";
    }).join("") + "</ul>";
  }
  function sec(n) { return n == null || n === "" ? "" : T("sec", { n: nb(n) }); }
  function md(txt, soi) {
    var h = esc(txt).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    return autolien(h, soi);
  }
  R.md = md;
  function para(txt, soi) { return txt ? '<p class="desc">' + md(txt, soi) + "</p>" : ""; }
  function vide(t) { return '<p class="vide">' + t + "</p>"; }
  function couleur(c) { return c ? '<span class="pastille" style="background:' + esc(c) + '"></span><code>' + esc(c) + "</code>" : ""; }
  function oui() { return T("oui"); }

  /* Liens automatiques dans les textes (noms propres sensibles à la casse).
     Exclusions par entité (et non par nom) pour valoir dans toutes les langues : noms qui sont aussi des mots courants. */
  var autoRe = null, autoMap = null;
  var NON_AUTO = ["difficultes/0", "supports/retourProj", "supports/channelSpeed", "codex/cadence", "codex/chaleur", "codex/rarete_normale"];
  function prepAuto() {
    autoMap = {};
    var noms = [];
    // catégories du codex à ne pas lier (tags de compétence, statistiques), repérées par des entrées connues
    var catsExclues = ["tag_attaque", "vitesse_deplacement"].map(function (id) { var c = DB.sec.codex.byId[id]; return c && c.d ? c.d.category : null; }).filter(Boolean);
    ["competences", "classes", "monstres", "legendaires", "materiaux", "cartes", "arbres", "supports", "codex", "zones"].forEach(function (k) {
      DB.sec[k].list.forEach(function (e) {
        if (e.plan) return;
        var n = e.nom; if (!n || n.length < 5 || autoMap[n] || NON_AUTO.indexOf(k + "/" + e.id) >= 0) return;
        if (k === "codex" && (catsExclues.indexOf(e.d.category) >= 0 || /^tag_/.test(e.id))) return;
        autoMap[n] = e; noms.push(n);
      });
    });
    noms.sort(function (a, b) { return b.length - a.length; });
    var alt = noms.map(function (n) { return esc(n).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|");
    autoRe = new RegExp("(^|[^\\p{L}\\p{N}>])(" + alt + ")(?![\\p{L}\\p{N}])", "gu");
  }
  function autolien(h, soi) {
    if (!DB) return h;
    if (!autoRe) prepAuto();
    var vus = {};
    // ne touche pas l'intérieur des balises déjà présentes
    return h.split(/(<[^>]+>)/).map(function (part) {
      if (part.charAt(0) === "<") return part;
      return part.replace(autoRe, function (m, pre, nom) {
        var e = autoMap[nom.replace(/&quot;/g, '"').replace(/&amp;/g, "&")];
        if (!e || e === soi || vus[nom]) return m;
        vus[nom] = 1;
        return pre + lien(e, { txt: nom.replace(/&quot;/g, '"').replace(/&amp;/g, "&"), cls: "auto" });
      });
    }).join("");
  }

  /* Tableau simple (en-têtes préfixés « n: » = colonne numérique) */
  function table(head, rows, cls) {
    if (!rows.length) return "";
    return '<div class="tdefil"><table class="wt' + (cls ? " " + cls : "") + '"><thead><tr>' + head.map(function (h) {
      return "<th" + (/^#|^n:/.test(h) ? ' class="num"' : "") + ">" + h.replace(/^n:/, "") + "</th>";
    }).join("") + "</tr></thead><tbody>" + rows.map(function (r) {
      // ligne : tableau de cellules, ou { id, c: cellules } pour une ligne qu'on peut viser par une ancre
      var id = r.id; if (!Array.isArray(r)) r = r.c;
      return "<tr" + (id ? ' id="' + esc(id) + '" class="ancre"' : "") + ">" + r.map(function (c, i) {
        // data-l : intitulé de la colonne, affiché devant la valeur quand le tableau passe en fiches (petits écrans)
        var lab = String(head[i] || "").replace(/^n:/, "").replace(/<[^>]+>/g, "");
        return "<td" + (/^n:/.test(head[i]) ? ' class="num"' : "") + (lab ? ' data-l="' + esc(lab) + '"' : "") + ">" + (c == null ? "" : c) + "</td>";
      }).join("") + "</tr>";
    }).join("") + "</tbody></table></div>";
  }
  R.table = table;
  function n_(k) { return "n:" + T(k); }

  /* ── Schémas SVG ──────────────────────────────────────────────────────── */
  var svgN = 0;
  function noeudSvg(e, x, y, r, cls, label) {
    var id = "cp" + (++svgN);
    if (R.collect) R.collect.push(e);
    var img = e.ico ? '<image href="' + esc(media(e.ico)) + '" x="' + (x - r + 3) + '" y="' + (y - r + 3) + '" width="' + (2 * r - 6) + '" height="' + (2 * r - 6) + '" clip-path="url(#' + id + ')" preserveAspectRatio="xMidYMid slice"' +
      (e.ico2 ? " onerror=\"this.onerror=null;this.setAttribute('href','" + esc(media(e.ico2)) + "')\"" : "") + "/>" : "";
    return '<a href="' + href(e) + '" data-e="' + cle(e) + '" class="sn ' + (cls || "") + '"><clipPath id="' + id + '"><circle cx="' + x + '" cy="' + y + '" r="' + (r - 3) + '"/></clipPath>' +
      '<circle class="sn-f" cx="' + x + '" cy="' + y + '" r="' + r + '"/>' + img +
      (label ? '<text x="' + x + '" y="' + (y + r + 14) + '" text-anchor="middle">' + esc(label.length > 18 ? label.slice(0, 17) + "…" : label) + "</text>" : "") + "</a>";
  }
  R.svgAscendance = function (classe, actif) {
    var nodes = DB.sec.ascendances.list.filter(function (a) { return a.parent === classe; });
    if (!nodes.length) return "";
    var racine = nodes.filter(function (a) { return a.d.x == null; })[0];
    var autres = nodes.filter(function (a) { return a.d.x != null; });
    var maxX = Math.max.apply(null, autres.map(function (a) { return a.d.x; }).concat([0]));
    var maxY = Math.max.apply(null, autres.map(function (a) { return a.d.y; }).concat([0]));
    var CW = 116, CH = 104, P = 56;
    var pos = {};
    autres.forEach(function (a) { pos[a.id] = [P + a.d.x * CW, P + a.d.y * CH]; });
    if (racine) pos[racine.id] = [P + maxX * CW / 2, P];
    var W = P * 2 + maxX * CW, H = P * 2 + maxY * CH + 10;
    var traits = "";
    autres.forEach(function (a) {
      var p = pos[a.id];
      var cibles = (a.d.links || []).length ? a.d.links : (a.d.start && racine ? [racine.id] : []);
      cibles.forEach(function (id) { var q = pos[id]; if (q) traits += '<line x1="' + p[0] + '" y1="' + p[1] + '" x2="' + q[0] + '" y2="' + q[1] + '"/>'; });
    });
    var ns = nodes.map(function (a) {
      var p = pos[a.id];
      return noeudSvg(a, p[0], p[1], a === racine ? 30 : 24, (a === actif ? "actif " : "") + (a === racine ? "racine" : a.d.start ? "depart" : ""), a.nom);
    }).join("");
    return '<div class="schema"><svg viewBox="0 0 ' + W + " " + H + '" style="--cl:' + esc(classe.d.color || "#e8b04a") + ';max-width:' + W + 'px" role="img" aria-label="' + esc(T("ariaAscendance", { nom: classe.nom })) + '"><g class="traits">' + traits + "</g>" + ns + "</svg></div>";
  };
  R.svgArbre = function (arbre, actif) {
    var nodes = DB.sec.talents.list.filter(function (t) { return t.parent === arbre && t.d.col != null; });
    if (!nodes.length) return "";
    var maxC = Math.max.apply(null, nodes.map(function (t) { return t.d.col; }));
    var maxR = Math.max.apply(null, nodes.map(function (t) { return t.d.row; }));
    var CW = 112, CH = 100, PX = 96, PY = 50;
    var pos = {};
    nodes.forEach(function (t) { pos[t.id] = [PX + t.d.col * CW, PY + t.d.row * CH]; });
    var W = PX + 40 + maxC * CW + 30, H = PY * 2 + maxR * CH + 10, s = "";
    var th = arbre.d.thresholds || [];
    for (var r = 0; r <= maxR; r++) s += '<text class="seuil" x="12" y="' + (PY + r * CH + 4) + '">' + (th[r] != null ? esc(T("pts", { n: th[r] })) : "") + "</text>";
    nodes.forEach(function (t) {
      var q = pos[t.d.req], p = pos[t.id];
      if (q) s += '<line class="req" x1="' + q[0] + '" y1="' + q[1] + '" x2="' + p[0] + '" y2="' + p[1] + '"/>';
    });
    s += nodes.map(function (t) {
      var p = pos[t.id], k = t.d.kind;
      return noeudSvg(t, p[0], p[1], k === "legendary" ? 28 : k === "medium" ? 23 : 18, "k-" + k + (t === actif ? " actif" : ""), t.nom);
    }).join("");
    return '<div class="schema"><svg viewBox="0 0 ' + W + " " + H + '" style="--cl:' + esc(arbre.d.color || "#e8b04a") + ';max-width:' + W + 'px" role="img" aria-label="' + esc(arbre.nom) + '">' + s + "</svg></div>";
  };
  R.svgAtlas = function (actif) {
    var nodes = DB.sec.atlas.list;
    var xs = nodes.map(function (a) { return a.d.x; }), ys = nodes.map(function (a) { return a.d.y; });
    var x0 = Math.min.apply(null, xs) - 60, y0 = Math.min.apply(null, ys) - 50, W = Math.max.apply(null, xs) - x0 + 60, H = Math.max.apply(null, ys) - y0 + 70;
    var s = "", vus = {};
    nodes.forEach(function (a) {
      a.voisins.forEach(function (b) {
        var k = a.id < b.id ? a.id + "|" + b.id : b.id + "|" + a.id; if (vus[k]) return; vus[k] = 1;
        s += '<line x1="' + a.d.x + '" y1="' + a.d.y + '" x2="' + b.d.x + '" y2="' + b.d.y + '"/>';
      });
    });
    var ns = nodes.map(function (a) {
      var br = DB.branches[a.d.branch] || {}, r = a.d.type === "start" ? 34 : a.d.type === "notable" ? 26 : 17;
      return '<g style="--br:' + esc(br.color || "#99a6b8") + '">' + noeudSvg(a, a.d.x, a.d.y, r, "t-" + a.d.type + (a === actif ? " actif" : ""), a.d.type !== "normal" ? a.nom : "") + "</g>";
    }).join("");
    return '<div class="schema schema-atlas"><svg viewBox="' + x0 + " " + y0 + " " + W + " " + H + '" role="img" aria-label="' + esc(DB.sec.atlas.nom) + '"><g class="traits">' + s + "</g>" + ns + "</svg></div>";
  };

  /* ── Pool d'affixes d'un emplacement ──────────────────────────────────── */
  function tableTiers(tiers, key) {
    var rows = [];
    for (var gi = tiers.length - 1; gi >= 0; gi--) {
      var t = tiers[gi];
      rows.push(["T" + (tiers.length - gi), nb(WK.tierMinIlvl(DB, tiers, gi)), nb(t[1]) + (t[2] !== t[1] ? " – " + nb(t[2]) : ""), esc(WK.statTxt(DB, key, t[1], t[2]))]);
    }
    return table([T("palier"), n_("nivObjetMin"), n_("valeurs"), T("texte")], rows, "wt-tiers");
  }
  R.tableTiers = tableTiers;
  function affixeDe(slot, a) {
    var key = a.name + "|" + a.stat + "|" + (a.isP ? "P" : "S");
    return DB.sec.affixes.byId[key];
  }
  function blocPool(slot) {
    var pool = (DB.B.items.pools || {})[slot] || [];
    if (!pool.length) return "";
    var h = "";
    [true, false].forEach(function (isP) {
      var arr = pool.filter(function (a) { return !!a.isP === isP; });
      var rows = arr.map(function (a) {
        var ae = affixeDe(slot, a), n = a.tiers.length, top = a.tiers[n - 1];
        return [
          ae ? lien(ae, { ref: false }) : esc(a.name),
          '<span class="cat cat-' + (a.cat || "normal") + '">' + esc(L.cats[a.cat || "normal"]) + "</span>",
          '<details class="dt"><summary>' + stat(a.stat, top[1], top[2]) + ' <span class="note">T1</span></summary>' + tableTiers(a.tiers, a.stat) + "</details>",
          nb(n), nb(a.w == null ? 100 : a.w), pct(nb(WK.chanceAffixe(DB, slot, a), 1))
        ];
      });
      h += "<h3>" + T(isP ? "prefixes" : "suffixes") + compte(arr.length) + "</h3>" +
        table([T("affixe"), T("categorie"), T("meilleurPalier"), n_("paliers"), n_("poids"), n_("chance")], rows, "wt-pool");
    });
    return h + '<p class="note">' + T("notePool") + "</p>";
  }

  /* ── Valeurs d'un support par niveau ─────────────────────────────────── */
  function supVal(k, v, d) {
    var f = L.supFmt[k] || "%", s = nb(Math.abs(v), 1), sg = v < 0 ? "−" : "+";
    if (f === "+") return sg + s;
    if (f === "=") return pct(s);
    if (f === "s") return T("sec", { n: s });
    return pct(sg + s);
  }
  function supLabel(k, d) {
    if (k === "speed") {
      var req = d.req || [];
      return req.indexOf("channel") >= 0 ? T("vitCanal") : req.indexOf("spell") >= 0 && req.indexOf("attack") < 0 ? T("vitIncant") : req.indexOf("attack") >= 0 || req.indexOf("melee") >= 0 ? T("vitAttaque") : T("vitAttIncant");
    }
    return L.sup[k] || k;
  }
  R.tableSupport = function (d) {
    var mod = d.mod || {}, lvl = d.lvl || {}, ks = [];
    Object.keys(mod).concat(Object.keys(lvl)).forEach(function (k) { if (ks.indexOf(k) < 0 && !L.supFlag[k] && typeof (mod[k] == null ? lvl[k] : mod[k]) !== "boolean") ks.push(k); });
    var niv = [1, 5, 10, 15, 20];
    var rows = ks.map(function (k) {
      return [esc(supLabel(k, d))].concat(niv.map(function (n) {
        var v = (mod[k] || 0) + (lvl[k] || 0) * (n - 1) / 19;
        return supVal(k, v, d);
      }));
    });
    var flags = Object.keys(mod).filter(function (k) { return L.supFlag[k] || typeof mod[k] === "boolean"; });
    return (rows.length ? table([T("effet")].concat(niv.map(function (n) { return "n:" + T("nivN", { n: n }); })), rows, "wt-niv") : "") +
      (flags.length ? '<ul class="puces">' + flags.map(function (k) { return "<li>" + esc(L.supFlag[k] || k) + "</li>"; }).join("") + "</ul>" : "");
  };

  /* ── Carte d'objet légendaire ────────────────────────────────────────── */
  R.carteLegendaire = function (l, court) {
    var d = l.d || {}, b = l.b || {}, t = d.tier != null ? d.tier : b.tier;
    var col = (DB.rules.legTierColors || [])[t] || "#ff8a1a";
    var imp = Object.keys(d.implicit || {}).map(function (k) { return "<li>" + stat(k, d.implicit[k]) + "</li>"; }).join("");
    var st = (d.aStats || b.stats || []).map(function (s) { return "<li>" + stat(s.stat, s.val) + "</li>"; }).join("");
    var fl = (l.effets || []).map(function (ef) { return '<li class="eff">' + lien(ef, { txt: typeof ef.d === "string" ? ef.d : ef.nom, cls: "eff-l" }) + "</li>"; }).join("");
    var dmg = d.wMin != null ? '<p class="c-dmg">' + T("carteDegats", { a: nb(d.wMin), b: nb(d.wMax), v: nb(d.aps) }) + "</p>" : "";
    return '<div class="carte-obj' + (court ? " court" : "") + '" style="--t:' + esc(col) + '">' +
      '<div class="c-tete">' + ico(l, "m") + '<div><p class="c-nom">' + esc(l.nom) + '</p><p class="c-base">' + esc(d.base || "") + " · " + esc(DB.slots[d.slot] || d.slot || "") + "</p></div></div>" +
      dmg + (imp ? '<ul class="c-imp">' + imp + "</ul>" : "") + (st ? '<ul class="c-st">' + st + "</ul>" : "") + (fl ? '<ul class="c-fl">' + fl + "</ul>" : "") +
      (!court && d.lore ? '<p class="c-lore">' + esc(T("citation", { t: d.lore })) + "</p>" : "") +
      '<p class="c-req">' + esc(DB.legTiers[t - 1] || ("T" + t)) + " · " + esc(T("nivRequisN", { n: nb(d.req) })) + "</p></div>";
  };

  /* ── Calculs d'objets ────────────────────────────────────────────────── */
  function degatsArme(w, il) { return Math.max(1, Math.floor(w.d + w.s * il)); }
  function implArme(w, il) { return w.implStat ? Math.max(w.implBase, Math.floor(w.implBase + il * w.implScale)) : null; }
  function implicite(e) {
    var d = e.d;
    if (e.k === "armes") return d.implStat ? stat(d.implStat, implArme(d, d.req)) : "";
    return Object.keys(d.implicit || {}).map(function (k) { return stat(k, d.implicit[k]); }).join("<br>");
  }
  R.implicite = implicite;
  function poolKey(e) {
    if (e.k === "armes") return (DB.rules.minionKinds || []).indexOf(e.d.kind) >= 0 ? "weapon_minion" : "weapon";
    return e.slot;
  }
  function deuxMains(kind) { return (DB.rules.twoHanded || []).indexOf(kind) >= 0; }
  function mains(kind) { return T(deuxMains(kind) ? "deuxMains" : "uneMain"); }

  /* ── Pages d'entités par section ─────────────────────────────────────── */
  var P = {};

  P.competences = function (e) {
    var d = e.d || {}, b = e.b || {};
    var cout = d.mana ? T("coutMana", { n: nb(d.mana) }) : d.manaPerSec ? T("coutManaS", { n: nb(d.manaPerSec) }) : d.reserve ? T("coutReserve", { n: nb(d.reserve * (d.reserve <= 1 ? 100 : 1)) }) : d.essence ? T("coutEssence", { n: nb(d.essence) }) : "";
    var ibh = ib([
      [T("element"), elem(d.type) + (d.runeElem ? " · " + esc(L.types[d.runeElem] || d.runeElem) : "")],
      [T("tags"), (d.tags || []).map(function (t) { return tagChip(t); }).join(" ")],
      [T("cout"), cout],
      [T("recharge"), d.cd ? sec(d.cd) : ""],
      [T("tempsAction"), d.time ? sec(d.time) : ""],
      [T("multiplicateur"), d.mult ? "×" + nb(d.mult) : ""],
      [T("portee"), d.range ? nb(d.range) : ""],
      [T("rayon"), d.radius ? nb(d.radius) : ""],
      [T("projectiles"), d.count ? nb(d.count) : ""],
      [T("duree"), d.duration ? sec(d.duration) : ""],
      [T("attributs"), (d.attrs || []).map(function (a) { return esc(L.attrs[a] || a); }).join(", ")],
      [T("armeRequise"), (d.weapons || []).map(function (k) { return secLien("armes", { type: k }, esc(DB.kinds[k] || k)); }).join(" ")],
      [T("deblocage"), e.c && e.c.deblocageDefaut != null ? T("niveauN", { n: nb(e.c.deblocageDefaut) }) : ""]
    ]);
    var h = para(e.desc, e);
    if (b.tip) h += bloc(T("infobulleJeu"), '<div class="tip-jeu">' + b.tip + "</div>");
    var deb = (e.c && e.c.deblocage) || {}, cls = Object.keys(deb);
    if (cls.length) {
      var vals = cls.map(function (c) { return deb[c]; }), uni = vals.every(function (v) { return v === vals[0]; });
      h += bloc(T("deblocageClasse"), uni ? "<p>" + T("deblocageTous", { niv: nb(vals[0]), n: cls.length }) + "</p>" :
        table([T("classe"), n_("niveau")], cls.sort(function (a, b) { return deb[a] - deb[b]; }).map(function (c) {
          var ce = DB.sec.classes.byId[c]; return [ce ? lien(ce, { ico: true }) : esc(c), nb(deb[c])];
        })) + '<p class="plus"><a class="lien-fl" href="' + chemin("deblocages") + '">' + T("deblocagesTitre") + "</a></p>");
    }
    var obt = [];
    e.classesDepart.forEach(function (c) { obt.push("<li>" + T("obtDepart", { classe: lien(c, { ico: true }) }) + "</li>"); });
    e.ascendances.forEach(function (a) { obt.push("<li>" + T("obtAscendance", { asc: lien(a, { ico: true }) }) + (a.parent ? " (" + lien(a.parent) + ")" : "") + "</li>"); });
    e.zones.forEach(function (z) { obt.push("<li>" + T("obtZone", { zone: lien(z) }) + (z.acte ? " — " + lien(z.acte) : "") + (z.z ? ", " + T("niveauMinN", { n: nb(z.z.lvl) }) : "") + "</li>"); });
    h += bloc(T("obtention"), obt.length ? '<ul class="puces">' + obt.join("") + "</ul>" : "");
    h += bloc(T("supportsCompatibles") + compte(e.supports.length),
      e.supports.length ? grille(e.supports.slice().sort(function (a, b) { return cmp(a.nom, b.nom); })) + '<p class="plus">' + secLien("supports", { comp: e.id }, T("comparerSupports"), "lien-fl") + "</p>" : vide(T("aucunSupport")));
    h += techniques(d, ["id", "name", "color", "tags", "type", "desc", "mana", "cd", "time", "mult", "range", "radius", "attrs", "count", "duration", "weapons", "manaPerSec", "reserve", "essence", "runeElem"]);
    return { ib: ibh, corps: h, sous: [elem(d.type)].concat((d.tags || []).slice(0, 4).map(function (t) { return esc(DB.tags[t] || t); })).join(" · ") };
  };

  P.supports = function (e) {
    var d = e.d || {}, b = e.b || {};
    var excl = (d.exclude || []).map(function (t) { return esc(DB.tags[t] || t); }).concat((d.excludeIds || []).map(function (id) { var s = DB.sec.competences.byId[id]; return s ? lien(s) : esc(id); }));
    var ibh = ib([
      [T("tags"), (d.tags || []).map(function (t) { return tagChip(t, "supports"); }).join(" ")],
      [T("appliqueA"), (d.req || []).length ? (d.req || []).map(function (t) { return tagChip(t); }).join(' <span class="note">' + T("ou") + "</span> ") : T("toutesCompetences")],
      [T("condition"), (d.needs || []).length ? T("condDoit", { liste: (d.needs || []).map(function (n) { return esc(L.needs[n] || n); }).join(T("et")) }) : ""],
      [T("incompatible"), excl.join(", ")],
      [T("multCout"), d.cost ? "×" + nb(d.cost) : ""],
      [T("nivHeros"), e.c && e.c.niveauSupport != null ? nb(e.c.niveauSupport) : ""],
      [T("aura"), b.aura ? oui() : ""],
      [T("competencesCompatibles"), nb(e.comp.length)]
    ]);
    var h = para(e.desc, e);
    h += bloc(T("valeursNiveau"), R.tableSupport(d) + '<p class="note">' + T("noteSupport") + "</p>");
    if (b.tip) h += bloc(T("infobulleJeu"), '<details class="dt"><summary>' + T("afficherTip") + '</summary><div class="tip-jeu">' + b.tip + "</div></details>");
    h += bloc(T("obtention"), e.zones.length ? '<ul class="puces">' + e.zones.map(function (z) { return "<li>" + T("obtZone", { zone: lien(z) }) + (z.acte ? " — " + lien(z.acte) : "") + "</li>"; }).join("") + "</ul>" : "");
    h += bloc(T("competencesCompatibles") + compte(e.comp.length),
      e.comp.length ? grille(e.comp.slice().sort(function (a, b) { return cmp(a.nom, b.nom); })) + '<p class="plus">' + secLien("competences", { sup: e.id }, T("voirCompetences"), "lien-fl") + "</p>" : vide(T("aucuneCompetence")));
    if (e.compTotem.length) h += bloc(T("viaTotem"), grille(e.compTotem));
    return { ib: ibh, corps: h, sous: (d.tags || []).map(function (t) { return esc(DB.tags[t] || t); }).join(" · ") };
  };

  P.classes = function (e) {
    var d = e.d || {}, ps = d.passive || {};
    var racine = DB.sec.ascendances.byId[ps.id];
    var ibh = ib([
      [T("role"), esc(d.role || "")],
      [T("formeFem"), esc(d.name_f || "")],
      [T("couleur"), couleur(d.color)],
      [T("compDepart"), ((d.start && d.start.skills) || []).map(function (id) { var s = DB.sec.competences.byId[id]; return s ? lien(s, { ico: true }) : esc(id); }).join("<br>")],
      [T("armesDepart"), ((d.start && d.start.weapon) || []).map(function (k) { return secLien("armes", { type: k }, esc(DB.kinds[k] || k)); }).join(" ")],
      [T("passif"), racine ? lien(racine) + ' <span class="note">' + T("nivAbr", { n: nb(ps.level) }) + "</span>" : esc(ps.name || "")]
    ]);
    var h = para(e.desc, e);
    h += bloc(T("bonusBase"), stats(d.base));
    if (ps.name) h += bloc(T("passifClasse", { nom: esc(ps.name) }), para(ps.desc) + '<p class="note">' + T("debloqueNiv", { n: nb(ps.level) }) + (ps.skill && DB.sec.competences.byId[ps.skill] ? " " + T("competenceX", { lien: lien(DB.sec.competences.byId[ps.skill]) }) : "") + "</p>");
    var asc = DB.sec.ascendances.list.filter(function (a) { return a.parent === e; });
    h += bloc(T("arbreAscendance"), R.svgAscendance(e) + ((DB.rules.ascLevels || []).length ? '<p class="note">' + T("ptsAscendance", { liste: DB.rules.ascLevels.join(", ") }) + "</p>" : ""));
    // chaque nœud est décrit ici en entier (pas de page à lui) : prérequis, compétence accordée, statistiques
    h += bloc(T("noeudsAscendance") + compte(asc.length), table(["", T("noeud"), T("effet"), T("statistiques"), T("prerequis")], asc.map(function (a) {
      var comp = a.d.skill && DB.sec.competences.byId[a.d.skill];
      return { id: R.ancre(a), c: [ico(a, "s"), '<b class="n-nom">' + esc(a.nom) + "</b>" + (a.d.start ? ' <span class="note">' + T("noteDepart") + "</span>" : a.d.level ? ' <span class="note">' + T("passifRacine", { n: nb(a.d.level) }) + "</span>" : ""),
        md(a.d.desc || "", a) + (comp ? '<p class="note">' + T("competenceX", { lien: lien(comp, { ico: true }) }) + "</p>" : ""), stats(a.d.stats),
        (a.d.links || []).map(function (id) { var x = DB.sec.ascendances.byId[id]; return x ? lien(x) : esc(id); }).join(", ")] };
    }), "wt-noeuds"));
    // compétences par niveau de déblocage pour cette classe
    var parNiv = {};
    DB.sec.competences.list.forEach(function (s) { var lv = s.c && s.c.deblocage && s.c.deblocage[e.id]; if (lv != null) (parNiv[lv] = parNiv[lv] || []).push(s); });
    var nivs = Object.keys(parNiv).map(Number).sort(function (a, b) { return a - b; });
    h += bloc(T("compDebloquees"), nivs.length ? table([n_("niveau"), T("competencesCol")], nivs.map(function (n) {
      return [nb(n), parNiv[n].map(function (s) { return lien(s, { ico: true, ref: false }); }).join(" ")];
    }), "wt-niv-comp") : "");
    return { ib: ibh, corps: h, sous: esc(d.role || "") };
  };

  P.ascendances = function (e) {
    var d = e.d || {}, cl = e.parent;
    var suivants = DB.sec.ascendances.list.filter(function (a) { return a.parent === cl && (a.d.links || []).indexOf(e.id) >= 0; });
    var ibh = ib([
      [T("classe"), cl ? lien(cl, { ico: true }) : ""],
      [T("type"), d.level ? T("passifRacine", { n: nb(d.level) }) : d.start ? T("debutBranche") : T("noeud")],
      [T("prerequis"), (d.links || []).map(function (id) { var a = DB.sec.ascendances.byId[id]; return a ? lien(a) : esc(id); }).join(", ")],
      [T("meneA"), suivants.map(function (a) { return lien(a); }).join(", ")],
      [T("competence"), d.skill && DB.sec.competences.byId[d.skill] ? lien(DB.sec.competences.byId[d.skill], { ico: true }) : ""],
      [T("mecanique"), d.mech ? "<code>" + esc(d.mech) + "</code>" : ""]
    ]);
    var h = para(d.desc, e) + bloc(T("statistiques"), stats(d.stats));
    if (cl) h += bloc(T("positionArbre", { nom: esc(cl.nom) }), R.svgAscendance(cl, e));
    return { ib: ibh, corps: h, sous: cl ? esc(cl.nom) : "" };
  };

  P.arbres = function (e) {
    var d = e.d || {};
    var noeuds = DB.sec.talents.list.filter(function (t) { return t.parent === e && t.d.col != null; });
    var ibh = ib([
      [T("abreviation"), esc(d.short || "")],
      [T("noeuds"), nb(noeuds.length)],
      [T("coeurs"), nb((d.cores || []).reduce(function (n, c) { return n + c.choices.length; }, 0))],
      [T("couleur"), couleur(d.color)]
    ]);
    var h = para(e.desc, e);
    h += bloc(T("arbre"), R.svgArbre(e) + '<p class="note">' + T("noteSeuils", { liste: (d.thresholds || []).join(", ") }) + "</p>");
    if ((d.cores || []).length) {
      h += bloc(T("coeurs"), (d.cores || []).map(function (co) {
        return "<h3>" + T("palierN", { n: nb(co.tier) }) + ' <span class="note">' + T("coeurChoix", { n: nb(co.need) }) + "</span></h3>" +
          '<div class="choix">' + co.choices.map(function (ch) {
            var te = DB.sec.talents.byId[ch.id];
            return '<div class="choix-c' + (te ? ' ancre" id="' + esc(R.ancre(te)) : "") + '">' + (te ? ico(te, "xs") + '<b class="n-nom">' + esc(te.nom) + "</b>" : esc(ch.name)) + para(ch.desc) + stats(ch.stats) + "</div>";
          }).join("") + "</div>";
      }).join(""));
    }
    // chaque talent est décrit ici en entier (pas de page à lui) : rangée et points requis, prérequis, effet par rang et au rang max
    var enCoeur = {}; (d.cores || []).forEach(function (co) { co.choices.forEach(function (ch) { enCoeur[ch.id] = 1; }); });
    var autres = DB.sec.talents.list.filter(function (t) { return t.parent === e && t.d.col == null && !enCoeur[t.id]; });
    h += bloc(T("noeuds") + compte(noeuds.length + autres.length), table(["", T("talent"), n_("rangs"), T("effetParRang"), T("rangee"), T("prerequis")], noeuds.concat(autres).map(function (t) {
      var td = t.d, st = td.stats || {}, th = (d.thresholds || [])[td.row], req = td.req ? DB.sec.talents.byId[td.req] : null, tot = {};
      Object.keys(st).forEach(function (k) { tot[k] = st[k] * td.max; });
      var eff = stats(st) + (td.max > 1 && Object.keys(st).length ? '<p class="note">' + T("rangMax", { n: nb(td.max) }) + " : " + Object.keys(tot).map(function (k) { return esc(WK.statTxt(DB, k, tot[k])); }).join(" · ") + "</p>" : "") +
        (td.desc ? md(td.desc, t) : "") + (t.effets.length ? '<p class="note">' + t.effets.map(function (ef) { return lien(ef); }).join(", ") + "</p>" : "");
      return { id: R.ancre(t), c: [ico(t, "s"), '<b class="n-nom">' + esc(t.nom) + '</b><br><span class="note">' + esc(L.kindsTalent[t.kind] || t.kind) + "</span>", nb(td.max), eff,
        td.row != null ? nb(td.row + 1) + (th ? '<br><span class="note">' + esc(T("pts", { n: nb(th) })) + "</span>" : "") : "", req ? lien(req, { ref: false }) : ""] };
    }), "wt-noeuds wt-talents"));
    return { ib: ibh, corps: h, sous: esc(d.short || ""), large: true };
  };

  P.talents = function (e) {
    var d = e.d || {}, ar = e.parent, req = d.req ? DB.sec.talents.byId[d.req] : null;
    var th = ar && ar.d.thresholds ? ar.d.thresholds[d.row] : null;
    var enf = DB.sec.talents.list.filter(function (t) { return t.parent === ar && t.d.req === e.id; });
    var ibh = ib([
      [T("arbre"), ar ? lien(ar, { ico: true }) : ""],
      [T("type"), esc(L.kindsTalent[e.kind] || e.kind)],
      [T("rangs"), d.max ? nb(d.max) : ""],
      [T("rangee"), d.row != null ? nb(d.row + 1) + (th != null ? " (" + T("ptsRequis", { n: nb(th) }) + ")" : "") : ""],
      [T("prerequis"), req ? lien(req) : ""],
      [T("debloque"), enf.map(function (t) { return lien(t); }).join(", ")],
      [T("palierCoeur"), e.core ? nb(e.core.tier) + " (" + T("points", { n: nb(e.core.need) }) + ")" : ""]
    ]);
    var h = para(d.desc || e.desc, e);
    var st = d.stats || {};
    if (Object.keys(st).length) {
      h += bloc(d.max > 1 ? T("statsParRang") : T("statistiques"), stats(st));
      if (d.max > 1) { var tot = {}; Object.keys(st).forEach(function (k) { tot[k] = st[k] * d.max; }); h += bloc(T("rangMax", { n: nb(d.max) }), stats(tot)); }
    }
    if (d.fx && Object.keys(d.fx).length) h += bloc(T("effetsSpeciaux"), '<ul class="puces">' + Object.keys(d.fx).map(function (k) { return "<li>" + T("kv", { k: "<code>" + esc(k) + "</code>", v: nb(d.fx[k]) }) + "</li>"; }).join("") + "</ul>");
    if (e.effets.length) h += bloc(T("effets"), '<ul class="puces">' + e.effets.map(function (ef) { return "<li>" + lien(ef) + " — " + esc(ef.desc) + "</li>"; }).join("") + "</ul>");
    if (ar && d.col != null) h += bloc(T("positionDans", { nom: esc(ar.nom) }), R.svgArbre(ar, e));
    return { ib: ibh, corps: h, sous: ar ? esc(ar.nom) : "" };
  };

  P.atlas = function (e) {
    var d = e.d || {}, br = DB.branches[d.branch] || {};
    var ibh = ib([
      [T("type"), esc(L.atlasType[d.type] || d.type)],
      [T("branche"), br.name ? '<span class="pastille" style="background:' + esc(br.color) + '"></span>' + secLien("atlas", { branche: d.branch }, esc(br.name)) : ""],
      [T("voisins"), nb(e.voisins.length)]
    ]);
    var h = para(d.desc || e.desc, e) + bloc(T("effets"), stats(d.stats));
    h += bloc(T("terresReliees"), grille(e.voisins));
    h += bloc(T("carteArbre"), R.svgAtlas(e));
    return { ib: ibh, corps: h, sous: br.name ? esc(br.name) : "" };
  };

  P.monstres = function (e) {
    var d = e.d || {};
    var ibh = ib([
      [T("rang"), d.boss ? '<span class="boss">' + T("boss") + "</span>" : T("monstre")],
      [T("vie"), nb(d.life)],
      [T("vieCampagne"), d.campaignLife ? "×" + nb(d.campaignLife) : ""],
      [T("degats"), nb(d.dmg)],
      [T("vitesse"), nb(d.speed)],
      [T("porteeAttaque"), nb(d.atkRange)],
      [T("tempsAttaque"), d.atkTime ? sec(d.atkTime) : ""],
      [T("experience"), nb(d.xp)],
      [T("tailleRayon"), nb(d.r)],
      [T("comportement"), esc(L.ia[d.ai] || d.ai || "")],
      [T("projectile"), d.proj ? oui() : ""],
      [T("volant"), d.flying ? oui() : ""],
      [T("couleur"), couleur(d.color)]
    ]);
    var h = para(e.desc, e);
    if (e.bossDe.length) h += bloc(T("bossDe"), table([T("zone"), T("acte"), n_("niveau")], e.bossDe.map(function (z) { return [lien(z), z.acte ? lien(z.acte) : "", z.z ? nb(z.z.lvl) : ""]; })));
    h += bloc(T("apparitions") + compte(e.apparitions.length), e.apparitions.length ? table([T("zone"), T("acte"), n_("niveau"), n_("poids"), n_("partPopulation")], e.apparitions.map(function (a) {
      return [lien(a.zone), a.zone.acte ? lien(a.zone.acte) : "", a.zone.z ? nb(a.zone.z.lvl) : "", nb(a.poids), pct(nb(a.pct, 1))];
    })) : "");
    if (e.espace) h += bloc(T("explorationSpatiale"), "<p>" + T(e.espace.boss ? "bossFamille" : "membreFamille", { famille: "<strong>" + esc(e.espace.famille) + "</strong>" }) + (e.espace.poids ? " (" + T("poidsN", { n: nb(e.espace.poids) }) + ")" : "") + ".</p>");
    if (e.exclusif) {
      var legs = DB.sec.legendaires.list.filter(function (l) { return l.d.exclusive === e.exclusif; });
      h += bloc(T("legExclusifs"), grille(legs));
    }
    var ignore = ["name", "ai", "r", "life", "dmg", "speed", "atkRange", "atkTime", "color", "dark", "xp", "shape", "proj", "flying", "campaignLife", "boss"];
    h += techniques(d, ignore);
    return { ib: ibh, corps: h, sous: d.boss ? T("boss") : esc(L.ia[d.ai] || "") };
  };

  function eliteEffets(d) {
    var out = [];
    function p100(x) { return pct(nb(x * 100)); }
    ["speed", "atk", "life", "size", "dmg"].forEach(function (k) { if (d[k]) out.push(L.elite[k] + " ×" + nb(d[k])); });
    if (d.onDeath === "explode") out.push(T("elExplose"));
    if (d.onDeath === "split") out.push(T("elDivise"));
    if (d.leech) out.push(T("elVol"));
    if (d.onHit === "chill") out.push(T("elRalentit"));
    if (d.dr) out.push(T("elReduit", { v: p100(d.dr) }));
    if (d.barrier) out.push(T("elBarriere", { v: p100(d.barrier) }));
    if (d.manaDrain) out.push(T("elDraine", { v: p100(d.manaDrain) }));
    if (d.blink) out.push(T("elTeleporte", { v: nb(d.blink) }));
    var a = d.aff || {};
    if (a.regen) out.push(T("elRegen", { v: p100(a.regen) }));
    if (a.extraFire) out.push(T("elFeu", { v: p100(a.extraFire) }));
    if (a.extraLight) out.push(T("elFoudre", { v: p100(a.extraLight) }));
    if (a.shockHit) out.push(T("elChoc", { v: p100(a.shockHit) }));
    if (a.dodge) out.push(T("elEsquive", { v: p100(a.dodge) }));
    if (d.rally) out.push(T("elGalvanise", { d: nb(d.rally.dmg), s: nb(d.rally.speed), r: nb(d.rally.r) }));
    if (d.frenzy) out.push(T("elFrenesie", { s: nb(d.frenzy.speed), a: nb(d.frenzy.atk) }));
    return out;
  }
  R.eliteEffets = eliteEffets;
  P.elites = function (e) {
    var fx = eliteEffets(e.d || {});
    return { ib: ib([[T("modificateurs"), nb(fx.length)]]), corps: bloc(T("effets"), '<ul class="puces">' + fx.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>"), sous: T("modElite") };
  };

  P.cartes = function (e) {
    var d = e.d || {}, zs = e.zonesL || [], lv = zs.map(function (z) { return z.z.lvl; });
    var m = d.mult || {};
    var ibh = ib([
      [T("zones"), nb(zs.length)],
      [T("niveaux"), lv.length ? nb(Math.min.apply(null, lv)) + " – " + nb(Math.max.apply(null, lv)) : ""],
      [T("vieMonstres"), m.hp != null ? "×" + nb(m.hp) : ""],
      [T("degatsMonstres"), m.dmg != null ? "×" + nb(m.dmg) : ""],
      [T("vitesseMonstres"), m.speed != null ? "×" + nb(m.speed) : ""]
    ]);
    var h = para(e.desc, e);
    h += bloc(T("zones"), table(["n:#", T("zone"), n_("niveau"), T("boss"), T("recompenses"), T("monstres")], zs.map(function (z, i) {
      var l = z.z, rw = l.reward || {}, b = DB.sec.monstres.byId[l.boss];
      var rs = DB.sec.competences.byId[rw.skill], rp = DB.sec.supports.byId[rw.support];
      return [nb(i + 1), lien(z), nb(l.lvl), b ? lien(b) : esc(l.boss || ""), [rs ? lien(rs, { ico: true }) : "", rp ? lien(rp, { ico: true }) : ""].filter(Boolean).join("<br>"),
        Object.keys(l.pool || {}).map(function (k) { var mm = DB.sec.monstres.byId[k]; return mm ? lien(mm) : esc(k); }).join(", ")];
    }), "wt-zones"));
    return { ib: ibh, corps: h, sous: esc(T("nZones", { n: zs.length })) };
  };

  P.zones = function (e) {
    var l = e.z, d = e.d || {};
    var h = "", ibh;
    if (l) {
      var rw = l.reward || {}, b = DB.sec.monstres.byId[l.boss], w = l.weather || {};
      var lay = l.layout && l.layout !== l.id ? DB.sec.zones.byId[l.layout] : null;
      ibh = ib([
        [T("acte"), e.acte ? lien(e.acte) : ""],
        [T("niveau"), nb(l.lvl)],
        [T("boss"), b ? lien(b) : esc(l.boss || "")],
        [T("recompense"), [DB.sec.competences.byId[rw.skill], DB.sec.supports.byId[rw.support]].filter(Boolean).map(function (x) { return lien(x, { ico: true }); }).join("<br>")],
        [T("groupesMonstres"), nb(l.packs)],
        [T("planCarte"), lay ? lien(lay) : ""],
        [T("meteo"), ["rain", "storm", "night"].filter(function (k) { return w[k]; }).map(function (k) { return esc(L.meteo[k]) + " " + pct(nb(w[k] * 100)); }).join(", ")],
        [T("musique"), l.music ? "<code>" + esc(l.music) + "</code>" : ""],
        [T("zCampagne"), R.statutZone(e)]
      ]);
      h += para(l.desc || e.desc, e);
      if (l.campaign_name) h += bloc(T("enCampagne", { nom: esc(l.campaign_name) }), para(l.campaign_desc));
      var tot = 0, pool = l.pool || {};
      Object.keys(pool).forEach(function (k) { tot += pool[k]; });
      h += bloc(T("population"), table([T("monstre"), n_("vie"), n_("degats"), n_("poids"), n_("part")], Object.keys(pool).sort(function (a, b) { return pool[b] - pool[a]; }).map(function (k) {
        var m = DB.sec.monstres.byId[k];
        return [m ? lien(m) : esc(k), m ? nb(m.d.life) : "", m ? nb(m.d.dmg) : "", nb(pool[k]), '<span class="barre" style="--p:' + (pool[k] / tot * 100).toFixed(1) + '%"></span>' + pct(nb(pool[k] / tot * 100, 1))];
      })));
    } else {
      ibh = ib([[T("theme"), esc(d.theme || "")], [T("constructeur"), d.builder ? "<code>" + esc(d.builder) + "</code>" : ""], [T("zCampagne"), R.statutZone(e)]]);
      h += '<p class="desc">' + T("planDesc") + "</p>";
      // les niveaux qui utilisent le plan sont détaillés plus bas (mode, acte) quand le wiki les donne
      if (!(e.c && e.c.zone && e.c.zone.uses && e.c.zone.uses.length)) h += bloc(T("utilisePar"), grille(e.dispositionDe));
    }
    if (e.dispositionDe.length && l) h += bloc(T("planReutilise"), grille(e.dispositionDe));
    h += R.blocZone(e);
    if (d && typeof d === "object") {
      var feats = Object.keys(d).filter(function (k) { return ["id", "name", "theme", "path", "widths", "packs"].indexOf(k) < 0; });
      if (feats.length) h += bloc(T("elementsPlan"), '<p class="note">' + feats.map(function (k) { return "<code>" + esc(k) + "</code>"; }).join(" ") + "</p>");
    }
    return { ib: ibh, corps: h, sous: l ? esc(T("niveauN", { n: nb(l.lvl) })) + (e.acte ? " · " + esc(e.acte.nom) : "") : T("planCarte") };
  };

  // Tracé d'une zone (données du wiki) : présence en campagne, niveaux qui l'utilisent, vue du Codex
  R.statutZone = function (e) {
    return e.zst ? '<span class="pastille zone-' + esc(e.zst) + '"></span>' + esc(T("zEtat_" + e.zst)) : "";
  };
  R.blocZone = function (e) {
    var zz = e.c && e.c.zone, h = "";
    if (e.z) {
      // niveau d'acte : les plans qui le construisent, et la vue du Codex du plan de campagne
      if (!e.traces.length) return "";
      h += bloc(T("zTraces"), table([T("zMode"), T("planCarte")], e.traces.map(function (x) { return [esc(T("zUsage_" + x.kind)), lien(x.plan)]; })));
      var pv = e.traces.filter(function (x) { return x.kind === "campaign" && x.plan.c && x.plan.c.vue; })[0] || e.traces.filter(function (x) { return x.plan.c && x.plan.c.vue; })[0];
      if (pv) h += bloc(T("zVue"), '<a class="zone-vue" href="' + esc(media(pv.plan.c.vue)) + '" target="_blank" rel="noopener"><img src="' + esc(media(pv.plan.c.vue)) + '" alt="" loading="lazy" decoding="async"></a>');
      return h;
    }
    if (zz) {
      var rows = (zz.uses || []).map(function (u) {
        var lv = DB.sec.zones.byId[u.level], ac = DB.sec.cartes.byId[u.actId];
        return [esc(T("zUsage_" + u.kind)), (lv ? lien(lv) : esc(u.name)) + ' <span class="note">' + esc(u.level) + "</span>", ac ? lien(ac) : esc(u.act)];
      });
      h += bloc(T("zCampagne"), "<p>" + R.statutZone(e) + "</p>" + (rows.length ? "<h3>" + T("zUtilisePar") + "</h3>" + table([T("zMode"), T("zone"), T("acte")], rows) : ""));
    }
    if (e.c && e.c.vue) h += bloc(T("zVue"), '<a class="zone-vue" href="' + esc(media(e.c.vue)) + '" target="_blank" rel="noopener"><img src="' + esc(media(e.c.vue)) + '" alt="" loading="lazy" decoding="async"></a>');
    return h;
  };

  P.difficultes = function (e) {
    var d = e.d || {};
    var ibh = ib([
      [T("nivMonstres"), d.lvlAdd ? "+" + nb(d.lvlAdd) : T("base")],
      [T("rareteObjets"), d.mf ? pct("+" + nb(d.mf)) : "—"],
      [T("quantiteObjets"), d.qty ? pct("+" + nb(d.qty)) : "—"],
      [T("vieMonstres"), "×" + nb(d.hp)],
      [T("degatsMonstres"), "×" + nb(d.dmg)],
      [T("nivFinJeu"), d.egLvl ? nb(d.egLvl) : ""]
    ]);
    var autres = DB.sec.difficultes.list;
    var h = bloc(T("comparaisonPaliers"), table([T("palier"), n_("plusNiveau"), n_("rarete"), n_("quantite"), n_("vie"), n_("degats")], autres.map(function (t) {
      var x = t.d; return [t === e ? "<strong>" + esc(t.nom) + "</strong>" : lien(t, { ref: false }), "+" + nb(x.lvlAdd), pct("+" + nb(x.mf)), pct("+" + nb(x.qty)), "×" + nb(x.hp), "×" + nb(x.dmg)];
    })));
    return { ib: ibh, corps: h, sous: T("palierDifficulte") };
  };

  P.codex = function (e) {
    var d = e.d || {};
    var tagsLies = /^tag_/.test(e.id) ? (d.aliases || []).filter(function (a) { return DB.tags[a]; }) : [];
    var ibh = ib([
      [T("categorie"), d.category ? secLien("codex", { cat: d.category }, esc(d.category)) : ""],
      [T("synonymes"), (d.aliases || []).map(esc).join(", ")]
    ]);
    var h = para(d.text || e.desc, e);
    if (tagsLies.length) {
      var t = tagsLies[0];
      var nS = DB.sec.competences.list.filter(function (s) { return (s.d.tags || []).indexOf(t) >= 0; }).length;
      h += bloc(T("voirAussi"), '<p>' + secLien("competences", { tag: t }, T("nCompTag", { n: nS, tag: esc(DB.tags[t]) }), "lien-fl") + "</p>");
    }
    return { ib: ibh, corps: h, sous: esc(d.category || "") };
  };

  P.guide = function (e) {
    var d = e.d || {}, h = "";
    (d.blocks || []).forEach(function (b) {
      if (b.t === "p") h += '<p class="desc">' + md(b.text, e) + "</p>";
      else if (b.t === "h") h += "<h2 class=\"g-h\">" + esc(b.text) + "</h2>";
      else if (b.t === "list") h += '<ul class="puces">' + b.items.map(function (x) { return "<li>" + md(x, e) + "</li>"; }).join("") + "</ul>";
      else if (b.t === "table") h += table(b.head.map(esc), b.rows.map(function (r) {
        var cible = r.length > b.head.length ? DB.sec.guide.byId[r[r.length - 1]] : null;
        return r.slice(0, b.head.length).map(function (c, i) { return i === 1 && cible ? lien(cible, { txt: c }) : esc(c); });
      }));
      else if (b.t === "links") h += grille(b.items.map(function (id) { return DB.sec.guide.byId[id]; }).filter(Boolean), { cls: "grille-l" });
      else if (b.t === "maps") h += '<div class="g-cartes">' + b.rows.map(function (r) {
        var z = DB.sec.zones.byId[r.id], bo = r.boss && DB.sec.monstres.byId[r.boss.id];
        return '<div class="g-carte"><h3>' + (z ? lien(z, { txt: r.name }) : esc(r.name)) + (r.lvl && !b.noLevel ? ' <span class="note">' + T("nivAbr", { n: nb(r.lvl) }) + "</span>" : "") + "</h3>" +
          (r.text ? '<p class="desc">' + md(r.text, e) + "</p>" : "") +
          (bo ? '<p class="note">' + T("kv", { k: T("boss"), v: lien(bo) }) + "</p>" : "") +
          ((r.monsters || []).length ? '<p class="note">' + T("kv", { k: T("monstres"), v: r.monsters.map(function (m) { var me = DB.sec.monstres.byId[m.id]; return me ? lien(me) : esc(m.name); }).join(", ") }) + "</p>" : "") + "</div>";
      }).join("") + "</div>";
    });
    return { ib: ib([[T("rubrique"), esc(e.c && e.c.parent || "")]]), corps: h, sous: esc(e.c && e.c.parent || ""), large: true };
  };

  P.decors = function (e) {
    var d = e.d || {};
    return {
      ib: ib([[T("theme"), esc(d.theme || "")], [T("hauteur"), d.height != null ? T("metres", { n: nb(d.height) }) : ""], [T("rayon"), d.radius != null ? T("metres", { n: nb(d.radius) }) : ""], [T("echelle"), nb(d.scale)], [T("source"), esc(d.source || "")], [T("lumiere"), d.light ? oui() : ""]]),
      corps: bloc(T("fichier"), "<p><code>" + esc(d.path || "") + "</code></p>") + '<p class="note">' + T("noteDecor") + "</p>", sous: esc(d.theme || "")
    };
  };

  P.materiaux = function (e) {
    var d = e.d || {}, dw = d.dropWeight || {};
    var ibh = ib([[T("rarete"), esc(L.rarete[d.rarity] || d.rarity || "")], [T("couleur"), couleur(d.color)], [T("recettes"), nb(e.recettes.length)]]);
    var h = para(d.desc || e.desc, e);
    var ks = Object.keys(dw);
    if (ks.length) h += bloc(T("poidsButin"), table([T("source"), n_("poids")], ks.map(function (k) { return [esc(L.butin[k] || k), nb(dw[k])]; })));
    h += bloc(T("utiliseForge"), table([T("recette"), n_("quantite"), T("effet")], e.recettes.map(function (r) { return [lien(r), nb(r.d.mats[e.id]), esc(r.d.desc || "")]; })));
    return { ib: ibh, corps: h, sous: esc(L.rarete[d.rarity] || "") };
  };

  P.forge = function (e) {
    var d = e.d || {}, mats = d.mats || {};
    var ibh = ib([[T("rareteMin"), d.minRarity ? esc(L.rarete[d.minRarity] || d.minRarity) : ""]]);
    var h = para(d.desc || e.desc, e) + bloc(T("cout"), table([T("materiau"), n_("quantite")], Object.keys(mats).map(function (m) {
      var me = DB.sec.materiaux.byId[m]; return [me ? lien(me, { ico: true }) : esc(m), nb(mats[m])];
    })));
    return { ib: ibh, corps: h, sous: T("operationForge") };
  };

  P.statistiques = function (e) {
    var ibh = ib([[T("cleInterne"), "<code>" + esc(e.cle) + "</code>"], [T("libelle"), esc(String(e.d))], [T("utilisations"), nb(e.usages.length)]]);
    var groupes = {};
    e.usages.forEach(function (u) { (groupes[u.e.k] = groupes[u.e.k] || []).push(u); });
    var h = "";
    WK.SECTIONS.forEach(function (s) {
      var g = groupes[s.k]; if (!g) return;
      h += bloc(esc(s.nom) + compte(g.length), table([esc(DB.sec[s.k].sing), T("contexte")], g.map(function (u) { return [lien(u.e, { ico: true }), esc(u.txt)]; })));
    });
    return { ib: ibh, corps: h || vide(T("aucuneUtilisation")), sous: "<code>" + esc(e.cle) + "</code>" };
  };

  function pageItem(e) {
    var d = e.d || {}, rows = [];
    if (e.k === "armes") {
      var dm = degatsArme(d, d.req);
      rows = [
        [T("type"), secLien("armes", { type: d.kind }, esc(DB.kinds[d.kind] || d.kind))],
        [T("priseEnMain"), mains(d.kind)],
        [T("nivRequis"), nb(d.req)],
        [T("degatsBase"), nb(dm) + (d.s ? ' <span class="note">(' + T("parNivObjet", { n: "+" + nb(d.s) }) + ")</span>" : "")],
        [T("attaquesSec"), nb(d.aps)],
        [T("dpsBase"), nb(dm * d.aps, 1)],
        [T("implicite"), implicite(e)],
        [T("poolAffixes"), esc(DB.slots[poolKey(e)] || poolKey(e))]
      ];
    } else {
      rows = [
        [T("emplacement"), e.k === "armures" ? secLien("armures", { emplacement: e.slot }, esc(DB.slots[e.slot] || e.slot)) : esc(DB.slots.offhand || "")],
        [T("nivRequis"), nb(d.req)],
        [T("implicite"), implicite(e)]
      ];
    }
    var h = "";
    h += bloc(T("legSurBase"), e.legendaires.length ? '<div class="cartes">' + e.legendaires.map(function (l) { return lien(l, { ico: true }); }).map(function (x) { return '<div class="cartes-l">' + x + "</div>"; }).join("") + "</div>" : "");
    if (!R.leger) h += bloc(T("poolAffixesDe", { slot: esc(DB.slots[poolKey(e)] || poolKey(e)) }), blocPool(poolKey(e)));
    h += '<p class="note">' + T("noteObjet") + "</p>";
    return { ib: ib(rows), corps: h, sous: e.k === "armes" ? esc(DB.kinds[d.kind] || "") : esc(DB.slots[e.slot] || "") };
  }
  P.armes = P.boucliers = P.armures = pageItem;

  P.legendaires = function (e) {
    var d = e.d || {}, ex = L.exclusif[d.exclusive], exB = ex && ex.boss ? DB.sec.monstres.byId[ex.boss] : null;
    var t = d.tier;
    var ibh = ib([
      [T("emplacement"), secLien("legendaires", { emplacement: d.slot }, esc(DB.slots[d.slot] || d.slot))],
      [T("base"), e.baseEnt ? lien(e.baseEnt, { ico: true }) : esc(d.base || "")],
      [T("typeArme"), d.kind ? esc(DB.kinds[d.kind] || d.kind) : ""],
      [T("palier"), secLien("legendaires", { palier: "T" + t }, esc(DB.legTiers[t - 1] || "T" + t), "chip chip-t t" + t)],
      [T("nivRequis"), nb(d.req)],
      [T("sourceExclusive"), ex ? esc(ex.nom) + (exB ? "<br>" + lien(exB) : "") : ""]
    ]);
    var h = '<div class="leg-wrap">' + R.carteLegendaire(e) + "</div>";
    if (e.effets.length) h += bloc(T("effets"), '<ul class="puces">' + e.effets.map(function (ef) {
      var autres = ef.legendaires.filter(function (x) { return x !== e; });
      return "<li>" + lien(ef) + " — " + esc(ef.desc) + (autres.length ? ' <span class="note">' + T("aussiSur", { liste: autres.map(function (x) { return lien(x); }).join(", ") }) + "</span>" : "") + "</li>";
    }).join("") + "</ul>");
    if (!d.exclusive) h += '<p class="note">' + T("noteLegCommun") + "</p>";
    return { ib: ibh, corps: h, sous: esc(DB.slots[d.slot] || "") + " · " + esc(DB.legTiers[t - 1] || "T" + t) };
  };

  P.effets = function (e) {
    var ibh = ib([[T("cleInterne"), "<code>" + esc(e.cle) + "</code>"], [esc(DB.sec.legendaires.nom), nb(e.legendaires.length)], [esc(DB.sec.talents.nom), nb(e.talents.length)]]);
    var h = para(e.desc, e);
    if (e.legendaires.length) h += bloc(esc(DB.sec.legendaires.nom), '<div class="cartes">' + e.legendaires.map(function (l) { return R.carteLegendaire(l, true).replace('<p class="c-nom">' + esc(l.nom) + "</p>", '<p class="c-nom">' + lien(l) + "</p>"); }).join("") + "</div>");
    if (e.talents.length) h += bloc(esc(DB.sec.talents.nom), grille(e.talents.map(function (t) { return { e: t, note: t.parent ? esc(t.parent.nom) : "" }; })));
    return { ib: ibh, corps: h, sous: T("effetSpecial") };
  };

  P.affixes = function (e) {
    var g = e.d, r0 = g.rolls[0];
    var memes = g.rolls.every(function (r) { return JSON.stringify(r.tiers) === JSON.stringify(r0.tiers); });
    var se = DB.sec.statistiques.byId[g.stat];
    var ibh = ib([
      [T("type"), secLien("affixes", { type: g.isP ? "prefixe" : "suffixe" }, T(g.isP ? "prefixe" : "suffixe"))],
      [T("categorie"), '<span class="cat cat-' + g.cat + '">' + esc(L.cats[g.cat]) + "</span>"],
      [T("statistique"), se ? lien(se, { ref: false }) : "<code>" + esc(g.stat) + "</code>"],
      [T("paliers"), nb(r0.tiers.length)],
      [T("valeurMax"), stat(g.stat, r0.tiers[r0.tiers.length - 1][1], r0.tiers[r0.tiers.length - 1][2])]
    ]);
    var h = bloc(T("emplacements") + compte(g.rolls.length), table([T("emplacement"), n_("poids"), n_("chance"), n_("paliers")], g.rolls.map(function (r) {
      var p = r.slot === "weapon" ? secLien("armes", {}, esc(DB.sec.armes.nom), "lien-fl") : r.slot === "weapon_minion" ? secLien("armes", { type: "sceptre" }, esc(DB.slots.weapon_minion || r.slot), "lien-fl") : r.slot === "offhand" ? secLien("boucliers", {}, esc(DB.slots.offhand || r.slot), "lien-fl") : secLien("armures", { emplacement: r.slot }, esc(DB.slots[r.slot] || r.slot), "lien-fl");
      return [p, nb(r.w), pct(nb(WK.chanceAffixe(DB, r.slot, { isP: g.isP, cat: r.cat, w: r.w }), 1)), nb(r.tiers.length)];
    })) + '<p class="note">' + T(g.isP ? "noteChancePrefixe" : "noteChanceSuffixe", { cat: esc(L.cats[g.cat]) }) + "</p>");
    if (memes) h += bloc(T("paliers"), tableTiers(r0.tiers, g.stat));
    else g.rolls.forEach(function (r) { h += bloc(T("paliers") + " — " + esc(DB.slots[r.slot] || r.slot), tableTiers(r.tiers, g.stat)); });
    h += '<p class="note">' + T("noteT1") + "</p>";
    return { ib: ibh, corps: h, sous: T(g.isP ? "prefixe" : "suffixe") + " · " + esc(WK.statTxt(DB, g.stat, "#")) };
  };

  P.corruptions = function (e) {
    var d = e.d || {};
    var txt = d.text ? d.text.replace("{v}", nb(d.min) + "–" + nb(d.max)) : WK.statTxt(DB, d.stat, d.min, d.max);
    var cap = e.genre === "glitch" && DB.rules.glitchCaps ? DB.rules.glitchCaps[d.stat] : null;
    var se = DB.sec.statistiques.byId[d.stat];
    var ibh = ib([[T("type"), e.genre === "glitch" ? T("modGlitch") : T("corruption")], [T("statistique"), se ? lien(se, { ref: false }) : "<code>" + esc(d.stat) + "</code>"], [T("valeurs"), nb(d.min) + " – " + nb(d.max)], [T("plafond"), cap != null ? nb(cap) : ""]]);
    var h = bloc(T("effet"), '<p class="ln-stat">' + esc(txt) + "</p>");
    h += '<p class="note">' + T(e.genre === "glitch" ? "noteGlitch" : "noteCorruption") + "</p>";
    return { ib: ibh, corps: h, sous: e.genre === "glitch" ? T("glitch") : T("corruption") };
  };

  function techniques(d, ignore) {
    var ks = Object.keys(d || {}).filter(function (k) { return ignore.indexOf(k) < 0 && (typeof d[k] === "number" || typeof d[k] === "boolean" || typeof d[k] === "string"); });
    if (!ks.length) return "";
    return '<details class="dt tech"><summary>' + T("paramsTech", { n: ks.length }) + "</summary>" +
      table([T("cle"), n_("valeur")], ks.map(function (k) { return ["<code>" + esc(k) + "</code>", esc(typeof d[k] === "number" ? nb(d[k], 3) : String(d[k]))]; })) + "</details>";
  }

  /* ── Page complète d'une entité ───────────────────────────────────────── */
  R.corpsEntite = function (e) {
    var f = P[e.k];
    return f ? f(e) : { ib: "", corps: para(e.desc, e), sous: "" };
  };
  R.pageEntite = function (e, retro) {
    var S = DB.sec[e.k], p = R.corpsEntite(e);
    var prev = S.list[e.rang - 1], next = S.list[e.rang + 1];
    var fil = ['<a href="' + chemin("") + '">' + T("wiki") + "</a>", '<a href="' + chemin(e.k) + '">' + esc(S.nom) + "</a>"];
    var par = e.parent || e.acte || null;
    if (par) fil.push(lien(par, { ref: false }));
    fil.push('<span aria-current="page">' + esc(e.nom) + "</span>");
    var h = '<article class="wp wp-' + e.k + '">' +
      '<nav class="fil" aria-label="' + esc(T("filAriane")) + '">' + fil.join('<span class="sep">›</span>') + "</nav>" +
      '<header class="wp-tete">' + agrandissable(e, ico(e, "l")) + '<div class="wp-titre"><p class="wp-sec">' + esc(S.sing) + (p.sous ? ' <span class="sep">·</span> ' + p.sous : "") + "</p><h1>" + esc(e.nom) + "</h1></div>" +
      '<div class="wp-act"><button type="button" class="btn-ic" data-copier title="' + esc(T("copierTitre")) + '">' + T("copierLien") + "</button></div></header>" +
      '<div class="wp-grille' + (p.large ? " large" : "") + '"><div class="wp-main">' + p.corps + "</div>" + (p.ib ? '<aside class="wp-ib">' + agrandissable(e, ico(e, "xl")) + p.ib + "</aside>" : "") + "</div>" +
      R.blocRetro(e, retro) +
      '<nav class="wp-nav">' + (prev ? '<a class="pn pn-p" href="' + href(prev) + '" data-e="' + cle(prev) + '"><span>' + T("precedent") + "</span>" + esc(prev.nom) + "</a>" : "<span></span>") +
      '<a class="pn pn-s" href="' + chemin(e.k) + '"><span>' + T("section") + "</span>" + esc(S.nom) + "</a>" +
      (next ? '<a class="pn pn-n" href="' + href(next) + '" data-e="' + cle(next) + '"><span>' + T("suivant") + "</span>" + esc(next.nom) + "</a>" : "<span></span>") + "</nav></article>";
    return h;
  };
  R.blocRetro = function (e, retro) {
    if (!retro) return '<section class="wb retro" data-retro><h2>' + T("retroTitre") + '</h2><p class="note">' + T("retroCalcul") + "</p></section>";
    var src = retro[cle(e)] || [];
    if (!src.length) return '<section class="wb retro"><h2>' + T("retroTitre") + "</h2>" + vide(T("retroVide")) + "</section>";
    var g = {};
    src.forEach(function (x) { (g[x.k] = g[x.k] || []).push(x); });
    var h = "";
    WK.SECTIONS.forEach(function (s) {
      var l = g[s.k]; if (!l) return;
      l.sort(function (a, b) { return a.rang - b.rang; });
      var plus = l.length > 40 ? l.length - 40 : 0;
      h += '<div class="retro-g"><h3>' + esc(s.nom) + compte(l.length) + "</h3>" + '<p class="retro-l">' + l.slice(0, 40).map(function (x) { return lien(x, { ico: true, ref: false }); }).join("") + (plus ? '<span class="note">' + T("etAutres", { n: plus }) + "</span>" : "") + "</p></div>";
    });
    return '<section class="wb retro"><h2>' + T("retroTitre") + ' <span class="note">' + T("retroN", { n: src.length }) + "</span></h2>" + h + "</section>";
  };

  /* Index inverse : rend chaque page en mode léger et relève les liens */
  R.calculerRetro = function () {
    var retro = {};
    R.leger = true;
    WK.SECTIONS.forEach(function (s) {
      DB.sec[s.k].list.forEach(function (e) {
        R.collect = [];
        try { R.corpsEntite(e); } catch (err) { R.collect = null; R.leger = false; throw err; }
        var vus = {};
        R.collect.forEach(function (t) {
          var k = cle(t); if (t === e || vus[k]) return; vus[k] = 1;
          (retro[k] = retro[k] || []).push(e);
        });
      });
    });
    R.collect = null; R.leger = false;
    return retro;
  };

  /* ── Listes de sections (colonnes, facettes) ──────────────────────────── */
  // nom : clé du dictionnaire (traduite au rendu)
  function col(id, nom, v, h, o) { return Object.assign({ id: id, nom: nom ? T(nom) : "", v: v, h: h || function (e) { var x = v(e); return x == null ? "" : typeof x === "number" ? nb(x) : esc(x); } }, o || {}); }
  function cNom(o) { return col("nom", (o && o.nom) || "nom", function (e) { return e.nom; }, function (e) { return lien(e, { ref: false }); }, o && o.h ? { h: o.h } : null); }
  function cIco() { return col("ico", "", null, function (e) { return ico(e, "s"); }, { tri: false, cls: "c-ico" }); }
  function num(id, nom, v, fmt) { return col(id, nom, v, fmt ? function (e) { var x = v(e); return x == null || x === "" ? "" : fmt(x, e); } : null, { num: true }); }
  function court(t, n) { t = String(t || ""); return t.length > (n || 140) ? t.slice(0, (n || 140) - 1) + "…" : t; }
  function statsCourt(o) { return Object.keys(o || {}).map(function (k) { return esc(WK.statTxt(DB, k, o[k])); }).join("<br>"); }
  function fac(id, nom, vals, lab) { return { id: id, nomK: nom, vals: vals, lab: lab }; }
  function secNom(k) { return DB.sec[k].nom; }

  var LISTES = {
    competences: {
      cols: function () {
        return [cIco(), cNom(), col("type", "element", function (e) { return L.types[e.d.type] || e.d.type; }, function (e) { return elem(e.d.type); }),
          col("tags", "tags", function (e) { return (e.d.tags || []).join(","); }, function (e) { return (e.d.tags || []).map(function (t) { return '<span class="mini">' + esc(DB.tags[t] || t) + "</span>"; }).join(" "); }, { tri: false, cls: "c-tags" }),
          num("mana", "mana", function (e) { return e.d.mana != null ? e.d.mana : e.d.manaPerSec; }, function (x, e) { return nb(x) + (e.d.manaPerSec && e.d.mana == null ? "/s" : ""); }),
          num("cd", "recharge", function (e) { return e.d.cd || null; }, function (x) { return sec(x); }),
          num("time", "temps", function (e) { return e.d.time || null; }, function (x) { return sec(x); }),
          num("mult", "multAbr", function (e) { return e.d.mult || null; }, function (x) { return "×" + nb(x); }),
          num("sup", "supportsCol", function (e) { return e.supports.length; }),
          num("niv", "deblocage", function (e) { return e.c && e.c.deblocageDefaut; })];
      },
      facettes: [
        fac("type", "element", function (e) { return [e.d.type]; }, function (v) { return L.types[v] || v; }),
        fac("tag", "tag", function (e) { return e.d.tags || []; }, function (v) { return DB.tags[v] || v; }),
        fac("attr", "attribut", function (e) { return e.d.attrs || []; }, function (v) { return L.attrs[v] || v; })
      ],
      special: { sup: function (e, v) { var s = DB.sec.supports.byId[v]; return s ? s.comp.indexOf(e) >= 0 : true; } },
      specialLab: { sup: function (v) { var s = DB.sec.supports.byId[v]; return s ? T("compatSupport", { lien: lien(s, { ref: false }) }) : ""; } }
    },
    supports: {
      cols: function () {
        return [cIco(), cNom(), col("tags", "tags", function (e) { return (e.d.tags || []).join(","); }, function (e) { return (e.d.tags || []).map(function (t) { return '<span class="mini">' + esc(DB.tags[t] || t) + "</span>"; }).join(" "); }, { tri: false, cls: "c-tags" }),
          col("req", "appliqueA", function (e) { return (e.d.req || []).map(function (t) { return DB.tags[t] || t; }).join(" " + T("ou") + " "); }),
          num("cost", "cout", function (e) { return e.d.cost; }, function (x) { return "×" + nb(x); }),
          num("niv", "niveau", function (e) { return e.c && e.c.niveauSupport; }),
          num("comp", "competencesCol", function (e) { return e.comp.length; })];
      },
      facettes: [
        fac("tag", "tag", function (e) { return e.d.tags || []; }, function (v) { return DB.tags[v] || v; }),
        fac("req", "appliqueA", function (e) { return e.d.req || []; }, function (v) { return DB.tags[v] || v; })
      ],
      special: { comp: function (e, v) { var s = DB.sec.competences.byId[v]; return s ? e.comp.indexOf(s) >= 0 : true; } },
      specialLab: { comp: function (v) { var s = DB.sec.competences.byId[v]; return s ? T("compatCompetence", { lien: lien(s, { ref: false }) }) : ""; } }
    },
    classes: {
      cols: function () {
        return [cIco(), cNom(), col("role", "role", function (e) { return e.d.role; }),
          col("dep", "depart", function (e) { return ((e.d.start || {}).skills || []).join(","); }, function (e) { return ((e.d.start || {}).skills || []).map(function (id) { var s = DB.sec.competences.byId[id]; return s ? lien(s, { ref: false }) : id; }).join(", "); }),
          col("armes", "armesCol", function (e) { return ((e.d.start || {}).weapon || []).map(function (k) { return DB.kinds[k] || k; }).join(", "); }),
          col("pass", "passif", function (e) { return (e.d.passive || {}).name; }),
          col("desc", "description", function (e) { return e.desc; }, null, { cls: "c-desc" })];
      }
    },
    ascendances: {
      cols: function () {
        return [cIco(), cNom(), col("classe", "classe", function (e) { return e.parent ? e.parent.nom : ""; }, function (e) { return e.parent ? lien(e.parent, { ref: false }) : ""; }),
          col("type", "type", function (e) { return e.d.level ? T("racine") : e.d.start ? T("depart") : T("noeud"); }),
          col("stats", "statistiques", function (e) { return Object.keys(e.d.stats || {}).length; }, function (e) { return statsCourt(e.d.stats); }, { tri: false }),
          col("desc", "effet", function (e) { return e.d.desc; }, function (e) { return esc(court(e.d.desc, 160)); }, { cls: "c-desc" })];
      },
      facettes: [fac("classe", "classe", function (e) { return e.parent ? [e.parent.id] : []; }, function (v) { return DB.sec.classes.byId[v] ? DB.sec.classes.byId[v].nom : v; })]
    },
    arbres: {
      cols: function () {
        return [cIco(), cNom(), col("short", "abrAbr", function (e) { return e.d.short; }),
          num("n", "noeuds", function (e) { return (e.d.nodes || []).length; }),
          num("cores", "coeurs", function (e) { return (e.d.cores || []).reduce(function (n, c) { return n + c.choices.length; }, 0); }),
          col("desc", "description", function (e) { return e.desc; }, null, { cls: "c-desc" })];
      }
    },
    talents: {
      cols: function () {
        return [cIco(), cNom(), col("arbre", "arbre", function (e) { return e.parent ? e.parent.nom : ""; }, function (e) { return e.parent ? lien(e.parent, { ref: false }) : ""; }),
          col("kind", "type", function (e) { return L.kindsTalent[e.kind]; }),
          num("max", "rangs", function (e) { return e.d.max; }),
          col("eff", "effet", function (e) { return e.d.desc || ""; }, function (e) { return statsCourt(e.d.stats) + (e.d.desc ? (Object.keys(e.d.stats || {}).length ? "<br>" : "") + esc(court(e.d.desc, 150)) : ""); }, { tri: false, cls: "c-desc" })];
      },
      facettes: [
        fac("arbre", "arbre", function (e) { return e.parent ? [e.parent.id] : []; }, function (v) { return DB.sec.arbres.byId[v] ? DB.sec.arbres.byId[v].nom : v; }),
        fac("type", "type", function (e) { return [e.kind]; }, function (v) { return L.kindsTalent[v] || v; })
      ]
    },
    atlas: {
      avant: function () { return R.svgAtlas(null); },
      cols: function () {
        return [cIco(), cNom(), col("branche", "branche", function (e) { return (DB.branches[e.d.branch] || {}).name || ""; }, function (e) { var b = DB.branches[e.d.branch] || {}; return b.name ? '<span class="pastille" style="background:' + esc(b.color) + '"></span>' + esc(b.name) : ""; }),
          col("type", "type", function (e) { return L.atlasType[e.d.type]; }),
          col("eff", "effet", function (e) { return e.d.desc; }, null, { cls: "c-desc" })];
      },
      facettes: [
        fac("branche", "branche", function (e) { return [e.d.branch]; }, function (v) { return (DB.branches[v] || {}).name || T("centre"); }),
        fac("type", "type", function (e) { return [e.d.type]; }, function (v) { return L.atlasType[v] || v; })
      ]
    },
    monstres: {
      cols: function () {
        return [col("ico", "", null, function (e) { return ico(e, "m"); }, { tri: false, cls: "c-ico c-portrait" }), cNom(),
          num("life", "vie", function (e) { return e.d.life; }), num("dmg", "degats", function (e) { return e.d.dmg; }),
          num("speed", "vitesse", function (e) { return e.d.speed; }), num("range", "portee", function (e) { return e.d.atkRange; }),
          num("xp", "xp", function (e) { return e.d.xp; }),
          col("ai", "comportement", function (e) { return L.ia[e.d.ai] || e.d.ai; }),
          num("zones", "zones", function (e) { return e.apparitions.length + e.bossDe.length; }),
          col("boss", "boss", function (e) { return e.d.boss ? T("boss") : ""; }, function (e) { return e.d.boss ? '<span class="boss">' + T("boss") + "</span>" : ""; })];
      },
      facettes: [
        fac("rang", "rang", function (e) { return [e.d.boss ? "boss" : "normal"]; }, function (v) { return v === "boss" ? T("boss") : T("monstre"); }),
        fac("acte", "acte", function (e) { var a = []; e.apparitions.concat(e.bossDe.map(function (z) { return { zone: z }; })).forEach(function (x) { if (x.zone.acte && a.indexOf(x.zone.acte.id) < 0) a.push(x.zone.acte.id); }); return a; }, function (v) { return DB.sec.cartes.byId[v] ? DB.sec.cartes.byId[v].nom : v; }),
        fac("ia", "comportement", function (e) { return [e.d.ai]; }, function (v) { return L.ia[v] || v; })
      ]
    },
    elites: { cols: function () { return [cNom(), col("eff", "effets", function (e) { return eliteEffets(e.d).join(" · "); }, null, { cls: "c-desc", tri: false })]; } },
    cartes: {
      cols: function () {
        return [cNom(), num("zones", "zones", function (e) { return e.zonesL.length; }),
          num("min", "nivMin", function (e) { return Math.min.apply(null, e.zonesL.map(function (z) { return z.z.lvl; })); }),
          num("max", "nivMax", function (e) { return Math.max.apply(null, e.zonesL.map(function (z) { return z.z.lvl; })); }),
          num("hp", "vieX", function (e) { return (e.d.mult || {}).hp; }), num("dmg2", "degatsX", function (e) { return (e.d.mult || {}).dmg; }),
          col("desc", "description", function (e) { return e.desc; }, null, { cls: "c-desc" })];
      }
    },
    zones: {
      cols: function () {
        return [cNom(), col("acte", "acte", function (e) { return e.acte ? e.acte.nom : ""; }, function (e) { return e.acte ? lien(e.acte, { ref: false }) : ""; }),
          num("lvl", "niveau", function (e) { return e.z ? e.z.lvl : null; }),
          col("boss", "boss", function (e) { var b = e.z && DB.sec.monstres.byId[e.z.boss]; return b ? b.nom : ""; }, function (e) { var b = e.z && DB.sec.monstres.byId[e.z.boss]; return b ? lien(b, { ref: false }) : ""; }),
          col("rw", "recompenses", function (e) { return ""; }, function (e) { var rw = e.z && e.z.reward || {}; return [DB.sec.competences.byId[rw.skill], DB.sec.supports.byId[rw.support]].filter(Boolean).map(function (x) { return lien(x, { ref: false, ico: true }); }).join(" "); }, { tri: false }),
          num("mons", "monstres", function (e) { return e.z ? Object.keys(e.z.pool || {}).length : null; })];
      },
      facettes: [
        fac("acte", "acte", function (e) { return e.acte ? [e.acte.id] : ["plan"]; }, function (v) { return v === "plan" ? T("plansCarte") : DB.sec.cartes.byId[v] ? DB.sec.cartes.byId[v].nom : v; }),
        fac("campagne", "zCampagne", function (e) { return e.zst ? [e.zst] : []; }, function (v) { return T("zEtat_" + v); })
      ],
      tri: function (a, b) { return (a.acte ? 0 : 1) - (b.acte ? 0 : 1) || (a.acte && b.acte ? a.acte.rang - b.acte.rang || a.ordre - b.ordre : a.rang - b.rang); }
    },
    difficultes: {
      cols: function () {
        return [cNom(), num("lvl", "plusNiveau", function (e) { return e.d.lvlAdd; }), num("mf", "raretePct", function (e) { return e.d.mf; }), num("qty", "quantitePct", function (e) { return e.d.qty; }),
          num("hp", "vieX", function (e) { return e.d.hp; }), num("dmg", "degatsX", function (e) { return e.d.dmg; }), num("eg", "finJeu", function (e) { return e.d.egLvl; })];
      }
    },
    codex: {
      cols: function () { return [cNom(), col("cat", "categorie", function (e) { return e.d.category; }), col("txt", "resume", function (e) { return e.d.text; }, function (e) { return esc(court(e.d.text, 170)); }, { cls: "c-desc", tri: false })]; },
      facettes: [fac("cat", "categorie", function (e) { return [e.d.category]; }, function (v) { return v; })]
    },
    guide: {
      cols: function () { return [col("ico", "", null, function (e) { return '<span class="glyphe">' + esc(e.glyphe || "✦") + "</span>"; }, { tri: false, cls: "c-ico" }), cNom(), col("rub", "rubrique", function (e) { return e.c.parent; }), col("desc", "resume", function (e) { return e.desc; }, null, { cls: "c-desc" })]; },
      facettes: [fac("rubrique", "rubrique", function (e) { return [e.c.parent]; }, function (v) { return v; })]
    },
    decors: {
      cols: function () { return [cNom(), col("theme", "theme", function (e) { return e.d.theme; }), num("h", "hauteur", function (e) { return e.d.height; }), num("r", "rayon", function (e) { return e.d.radius; }), col("src", "source", function (e) { return e.d.source; })]; },
      facettes: [fac("theme", "theme", function (e) { return [String(e.d.theme || "").split("/")[0]]; }, function (v) { return v; })]
    },
    materiaux: {
      cols: function () { return [cIco(), cNom(), col("rar", "rarete", function (e) { return L.rarete[e.d.rarity] || e.d.rarity; }), num("rec", "recettes", function (e) { return e.recettes.length; }), col("desc", "description", function (e) { return e.d.desc; }, null, { cls: "c-desc" })]; }
    },
    forge: {
      cols: function () {
        return [cNom(), col("mats", "materiaux", function (e) { return ""; }, function (e) { var m = e.d.mats || {}; return Object.keys(m).map(function (k) { var me = DB.sec.materiaux.byId[k]; return nb(m[k]) + " × " + (me ? lien(me, { ref: false, ico: true }) : esc(k)); }).join("<br>"); }, { tri: false }),
          col("min", "rareteMinAbr", function (e) { return L.rarete[e.d.minRarity] || e.d.minRarity || ""; }), col("desc", "effet", function (e) { return e.d.desc; }, null, { cls: "c-desc" })];
      }
    },
    statistiques: {
      cols: function () { return [cNom({ nom: "libelle" }), col("cle", "cle", function (e) { return e.cle; }, function (e) { return "<code>" + esc(e.cle) + "</code>"; }), num("n", "utilisations", function (e) { return e.usages.length; })]; },
      facettes: [fac("usage", "utiliseePar", function (e) { var a = []; e.usages.forEach(function (u) { if (a.indexOf(u.e.k) < 0) a.push(u.e.k); }); return a.length ? a : ["aucun"]; }, function (v) { return v === "aucun" ? T("aucuneDonnee") : secNom(v); })]
    },
    armes: {
      cols: function () {
        return [cIco(), cNom(), col("type", "type", function (e) { return DB.kinds[e.d.kind] || e.d.kind; }), num("req", "niveau", function (e) { return e.d.req; }),
          num("dmg", "degats", function (e) { return degatsArme(e.d, e.d.req); }), num("aps", "attS", function (e) { return e.d.aps; }),
          num("dps", "dps", function (e) { return Math.round(degatsArme(e.d, e.d.req) * e.d.aps * 10) / 10; }),
          col("impl", "implicite", function (e) { return e.d.implStat || ""; }, function (e) { return implicite(e).replace(/<a [^>]*>|<\/a>/g, ""); })];
      },
      facettes: [
        fac("type", "type", function (e) { return [e.d.kind]; }, function (v) { return DB.kinds[v] || v; }),
        fac("mains", "priseEnMain", function (e) { return [deuxMains(e.d.kind) ? "2" : "1"]; }, function (v) { return T(v === "2" ? "deuxMains" : "uneMain"); })
      ]
    },
    boucliers: { cols: function () { return [cIco(), cNom(), num("req", "niveau", function (e) { return e.d.req; }), col("impl", "implicite", function (e) { return Object.keys(e.d.implicit || {}).join(","); }, function (e) { return statsCourt(e.d.implicit); }), num("leg", "legendairesCol", function (e) { return e.legendaires.length; })]; } },
    armures: {
      cols: function () { return [cIco(), cNom(), col("slot", "emplacement", function (e) { return DB.slots[e.slot]; }), num("req", "niveau", function (e) { return e.d.req; }), col("impl", "implicite", function (e) { return Object.keys(e.d.implicit || {}).join(","); }, function (e) { return statsCourt(e.d.implicit); }), num("leg", "legendairesCol", function (e) { return e.legendaires.length; })]; },
      facettes: [fac("emplacement", "emplacement", function (e) { return [e.slot]; }, function (v) { return DB.slots[v] || v; })]
    },
    legendaires: {
      cols: function () {
        return [cIco(), cNom({ h: function (e) { return lien(e, { ref: false, cls: "leg t" + e.d.tier }); } }), col("slot", "emplacement", function (e) { return DB.slots[e.d.slot] || e.d.slot; }),
          col("base", "base", function (e) { return e.d.base; }, function (e) { return e.baseEnt ? lien(e.baseEnt, { ref: false }) : esc(e.d.base); }),
          num("tier", "palier", function (e) { return e.d.tier; }, function (x) { return '<span class="chip-t t' + x + '">T' + x + "</span>"; }),
          num("req", "niveau", function (e) { return e.d.req; }),
          col("ex", "source", function (e) { return e.d.exclusive ? (L.exclusif[e.d.exclusive] || {}).nom : ""; })];
      },
      facettes: [
        fac("emplacement", "emplacement", function (e) { return [e.d.slot]; }, function (v) { return DB.slots[v] || v; }),
        fac("palier", "palier", function (e) { return ["T" + e.d.tier]; }, function (v) { return DB.legTiers[+v.slice(1) - 1] || v; }),
        fac("source", "source", function (e) { return [e.d.exclusive || "commun"]; }, function (v) { return v === "commun" ? T("butinCommun") : (L.exclusif[v] || {}).nom || v; })
      ]
    },
    effets: { cols: function () { return [cIco(), cNom(), col("desc", "effet", function (e) { return e.desc; }, null, { cls: "c-desc" }), num("leg", "legendairesCol", function (e) { return e.legendaires.length; }), num("tal", "talentsCol", function (e) { return e.talents.length; })]; } },
    affixes: {
      cols: function () {
        return [cIco(), cNom(), col("type", "type", function (e) { return T(e.d.isP ? "prefixe" : "suffixe"); }), col("cat", "categorie", function (e) { return L.cats[e.d.cat]; }, function (e) { return '<span class="cat cat-' + e.d.cat + '">' + esc(L.cats[e.d.cat]) + "</span>"; }),
          col("stat", "statT1", function (e) { return WK.statTxt(DB, e.d.stat, "#"); }, function (e) { var t = e.d.rolls[0].tiers, x = t[t.length - 1]; return esc(WK.statTxt(DB, e.d.stat, x[1], x[2])); }),
          col("slots", "emplacements", function (e) { return e.d.rolls.length; }, function (e) { return e.d.rolls.map(function (r) { return '<span class="mini">' + esc(DB.slots[r.slot] || r.slot) + "</span>"; }).join(" "); }),
          num("w", "poids", function (e) { return e.d.rolls[0].w; }), num("n", "paliers", function (e) { return e.d.rolls[0].tiers.length; })];
      },
      facettes: [
        fac("type", "type", function (e) { return [e.d.isP ? "prefixe" : "suffixe"]; }, function (v) { return T(v === "prefixe" ? "prefixe" : "suffixe"); }),
        fac("cat", "categorie", function (e) { return [e.d.cat]; }, function (v) { return L.cats[v] || v; }),
        fac("emplacement", "emplacement", function (e) { return e.d.rolls.map(function (r) { return r.slot; }); }, function (v) { return DB.slots[v] || v; })
      ]
    },
    corruptions: {
      cols: function () { return [cNom(), col("genre", "type", function (e) { return T(e.genre === "glitch" ? "glitch" : "corruption"); }), col("eff", "effet", function (e) { var d = e.d; return d.text ? d.text.replace("{v}", nb(d.min) + "–" + nb(d.max)) : WK.statTxt(DB, d.stat, d.min, d.max); })]; },
      facettes: [fac("type", "type", function (e) { return [e.genre]; }, function (v) { return T(v === "glitch" ? "glitch" : "corruption"); })]
    }
  };
  R.LISTES = LISTES;

  /* Filtre et tri d'une section selon les paramètres d'URL */
  R.filtrer = function (k, q) {
    var def = LISTES[k] || {}, S = DB.sec[k], list = S.list.slice();
    Object.keys(def.special || {}).forEach(function (p) { if (q[p]) list = list.filter(function (e) { return def.special[p](e, q[p]); }); });
    if (q.q) {
      var t = norm(q.q).trim().split(/\s+/);
      list = list.filter(function (e) { var hay = norm(e.nom + " " + (e.desc || "") + " " + (typeof e.d === "string" ? e.d : "") + " " + (e.parent ? e.parent.nom : "")); return t.every(function (x) { return hay.indexOf(x) >= 0; }); });
    }
    var fac = (def.facettes || []);
    var base = list;
    fac.forEach(function (f) { if (q[f.id]) list = list.filter(function (e) { return (f.vals(e) || []).indexOf(q[f.id]) >= 0; }); });
    // comptes de chaque valeur, calculés sur la liste filtrée par les autres facettes
    var comptes = fac.map(function (f) {
      var l = base;
      fac.forEach(function (g) { if (g !== f && q[g.id]) l = l.filter(function (e) { return (g.vals(e) || []).indexOf(q[g.id]) >= 0; }); });
      var c = {}, ordre = [];
      l.forEach(function (e) { (f.vals(e) || []).forEach(function (v) { if (v == null || v === "") return; if (!c[v]) { c[v] = 0; ordre.push(v); } c[v]++; }); });
      if (q[f.id] && !c[q[f.id]]) { c[q[f.id]] = 0; ordre.push(q[f.id]); }
      return { f: f, c: c, ordre: ordre };
    });
    var cols = def.cols ? def.cols() : [cNom()];
    var tri = q.tri ? q.tri.replace(/^-/, "") : null, desc = q.tri && q.tri.charAt(0) === "-";
    var c = cols.filter(function (x) { return x.id === tri && x.v; })[0];
    if (c) {
      list.sort(function (a, b) {
        var va = c.v(a), vb = c.v(b);
        var na = va == null || va === "", nb2 = vb == null || vb === "";
        if (na || nb2) return na && nb2 ? a.rang - b.rang : na ? 1 : -1;
        var r = typeof va === "number" && typeof vb === "number" ? va - vb : cmp(va, vb);
        return (desc ? -r : r) || a.rang - b.rang;
      });
    } else if (def.tri) list.sort(def.tri);
    return { list: list, cols: cols, comptes: comptes, total: S.list.length };
  };

  R.pageListe = function (k, q) {
    var S = DB.sec[k], def = LISTES[k] || {}, intro = T("intro_" + k);
    var h = '<article class="wl-page wl-' + k + '"><nav class="fil" aria-label="' + esc(T("filAriane")) + '"><a href="' + chemin("") + '">' + T("wiki") + '</a><span class="sep">›</span><span aria-current="page">' + esc(S.nom) + "</span></nav>" +
      '<header class="wl-tete"><h1>' + esc(S.nom) + ' <span class="compte">' + nb(S.list.length) + "</span></h1>" + (intro !== "intro_" + k && intro ? '<p class="desc">' + intro + "</p>" : "") + "</header>" +
      (def.avant ? def.avant() : "") +
      '<div class="wl-outils"><label class="filtre"><span>' + T("filtrer") + '</span><input type="search" id="wl-q" value="' + esc(q.q || "") + '" placeholder="' + esc(T("filtrerPh", { s: T("minuscules") === "1" ? S.nom.toLocaleLowerCase(WK.locale) : S.nom })) + '" autocomplete="off"></label></div>' +
      '<div id="wl-res">' + R.resultatsListe(k, q) + "</div></article>";
    return h;
  };
  R.resultatsListe = function (k, q) {
    var def = LISTES[k] || {}, r = R.filtrer(k, q);
    var h = "";
    var actifs = [];
    Object.keys(def.specialLab || {}).forEach(function (p) { if (q[p]) actifs.push('<span class="chip on">' + def.specialLab[p](q[p]) + ' <a href="' + R.url(k, Object.assign({}, q, (function () { var o = {}; o[p] = null; return o; })())) + '" aria-label="' + esc(T("retirerFiltre")) + '">×</a></span>'); });
    if (r.comptes.length) {
      h += '<div class="facettes">' + r.comptes.map(function (fc) {
        var vals = fc.ordre.slice();
        if (fc.f.id !== "tag") vals.sort(function (a, b) { return cmp(fc.f.lab(a), fc.f.lab(b)); });
        else vals.sort(function (a, b) { return fc.c[b] - fc.c[a]; });
        return '<div class="facette"><span class="f-nom">' + esc(T(fc.f.nomK)) + "</span>" + vals.map(function (v) {
          var on = q[fc.f.id] === v, p = Object.assign({}, q); p[fc.f.id] = on ? null : v;
          return '<a class="chip' + (on ? " on" : "") + (fc.c[v] ? "" : " zero") + '" href="' + R.url(k, p) + '">' + esc(fc.f.lab(v)) + ' <span class="n">' + fc.c[v] + "</span></a>";
        }).join("") + "</div>";
      }).join("") + "</div>";
    }
    var nf = Object.keys(q).filter(function (x) { return x !== "tri" && x !== "tout" && q[x]; }).length;
    h += '<p class="wl-stat">' + (actifs.length ? actifs.join(" ") + " " : "") + T("nResultats", { n: r.list.length }) + (nf ? ' · <a href="' + R.url(k, q.tri ? { tri: q.tri } : {}) + '">' + T("toutEffacer") + "</a>" : "") + "</p>";
    var lim = q.tout ? Infinity : 250, vis = r.list.slice(0, lim);
    var tri = q.tri || "";
    h += '<div class="tdefil"><table class="wt wt-liste"><thead><tr>' + r.cols.map(function (c) {
      if (c.tri === false || !c.v) return '<th class="' + (c.cls || "") + '">' + c.nom + "</th>";
      var cur = tri.replace(/^-/, "") === c.id, d = cur && tri.charAt(0) === "-";
      var p = Object.assign({}, q); p.tri = cur ? (d ? null : "-" + c.id) : (c.num ? "-" + c.id : c.id);
      return '<th class="' + (c.num ? "num " : "") + (c.cls || "") + (cur ? " tri" : "") + '" aria-sort="' + (cur ? (d ? "descending" : "ascending") : "none") + '"><a href="' + R.url(k, p) + '">' + c.nom + (cur ? (d ? " ▼" : " ▲") : "") + "</a></th>";
    }).join("") + "</tr></thead><tbody>" + vis.map(function (e) {
      // bestiaire : toute la ligne mène à la fiche du monstre (le nom reste un vrai lien, pour le clavier)
      return (k === "monstres" ? '<tr class="ligne-lien" data-href="' + esc(href(e)) + '">' : "<tr>") + r.cols.map(function (c) { return '<td class="' + (c.num ? "num " : "") + (c.cls || "") + '" data-l="' + esc(c.nom) + '">' + c.h(e) + "</td>"; }).join("") + "</tr>";
    }).join("") + "</tbody></table></div>";
    if (r.list.length > vis.length) h += '<p class="plus"><a class="btn-ic" href="' + R.url(k, Object.assign({}, q, { tout: "1" })) + '">' + T("afficherLignes", { n: r.list.length }) + "</a></p>";
    if (!r.list.length) h += vide(T("aucunResultatFiltres"));
    return h;
  };

  /* ── Accueil ─────────────────────────────────────────────────────────── */
  // Pages de synthèse (comme le wiki local), rangées juste après leur rubrique dans le menu et sur l'accueil
  R.annexes = function (k) {
    var l = k === "competences" ? [{ k: "deblocages", nom: T("deblocagesTitre"), n: DB.sec.competences.list.filter(function (e) { return e.c && e.c.deblocage; }).length }] :
      k === "supports" ? [{ k: "deblocage-supports", nom: T("debSupportsTitre"), n: DB.sec.supports.list.filter(function (e) { return e.c && e.c.niveauSupport != null; }).length }] :
      k === "zones" ? [{ k: "progression", nom: T("progTitre"), n: null }] : [];
    return l.filter(function (a) { return a.n !== 0; });
  };
  /* Menu des sections (colonne de gauche), avec la rubrique k en surbrillance */
  R.menu = function (k) {
    function a(x, nom, n) { var on = x === k; return '<a href="' + chemin(x) + '" data-k="' + x + '"' + (on ? ' class="on" aria-current="true"' : "") + "><span>" + esc(nom) + "</span><b>" + (n != null ? n : "") + "</b></a>"; }
    return '<a class="side-acc" href="' + chemin("") + '">' + T("accueilWiki") + "</a>" + DB.groupes.map(function (g) {
      return '<div class="side-g' + (g.id === "autres" ? " discret" : "") + '"><p class="side-t">' + esc(g.nom) + "</p>" + DB.visibles(g.id).map(function (s) {
        // pages de synthèse (déblocages, progression) : entrées ordinaires, juste après leur rubrique
        return a(s.k, s.nom, DB.sec[s.k].list.length) + R.annexes(s.k).map(function (x) { return a(x.k, x.nom, x.n); }).join("");
      }).join("") + "</div>";
    }).join("");
  };
  R.accueil = function () {
    var v = esc(DB.version), vn = String(DB.version).split("."), notes = "news/" + esc(vn[0] + "-" + vn[1]) + "-0.html" + (vn[2] && vn[2] !== "0" ? "#v" + esc(vn.join("-")) : "");
    var h = '<article class="accueil">' +
      '<header class="acc-tete"><h1>' + T("titreWiki") + "</h1>" +
      '<p class="desc">' + T("accDesc", { n: DB.total, kbd: "<kbd>/</kbd>" }) + "</p>" +
      '<p class="version"><span class="pastille-v">' + T("donneesVersion", { v: v }) + '</span> <a href="' + notes + '">' + T("notesMaj", { v: v }) + "</a></p></header>";
    h += '<div class="acc-classes">' + DB.sec.classes.list.map(function (c) {
      return '<a class="acc-cl" href="' + href(c) + '" data-e="' + cle(c) + '" style="--c:' + esc(c.d.color || "#e8b04a") + '">' + ico(c, "m") + "<span>" + esc(c.nom) + "</span></a>";
    }).join("") + "</div>";
    h += '<div class="acc-groupes">' + DB.groupes.map(function (g) {
      var ss = DB.visibles(g.id);
      return '<section class="acc-g' + (g.id === "autres" ? " discret" : "") + '"><h2>' + esc(g.nom) + '</h2><p class="note">' + esc(g.desc) + "</p><ul>" + ss.map(function (s) {
        var ex = DB.sec[s.k].list.filter(function (e) { return e.ico; })[0];
        return '<li><a href="' + chemin(s.k) + '">' + (ex ? ico(ex, "xs") : '<span class="wi wi-xs wi-vide">' + esc(s.nom.charAt(0)) + "</span>") + '<span class="t">' + esc(s.nom) + '</span><span class="n">/' + nb(DB.sec[s.k].list.length) + "</span></a></li>" +
          R.annexes(s.k).map(function (a) {
            return '<li><a href="' + chemin(a.k) + '"><span class="wi wi-xs wi-vide">' + esc(a.nom.charAt(0)) + '</span><span class="t">' + esc(a.nom) + "</span>" + (a.n != null ? '<span class="n">/' + nb(a.n) + "</span>" : "") + "</a></li>";
          }).join("");
      }).join("") + "</ul></section>";
    }).join("") + "</div>";
    h += "</article>";
    return h;
  };

  /* ── Déblocages (comme le wiki) : compétences par classe, paliers des supports ── */
  function enTete(titre, intro, n) {
    return '<nav class="fil" aria-label="' + esc(T("filAriane")) + '"><a href="' + chemin("") + '">' + T("wiki") + '</a><span class="sep">›</span><span aria-current="page">' + esc(titre) + "</span></nav>" +
      '<header class="wl-tete"><h1>' + esc(titre) + (n != null ? ' <span class="compte">' + nb(n) + "</span>" : "") + "</h1>" + (intro ? '<p class="desc">' + intro + "</p>" : "") + "</header>";
  }
  R.pageDeblocages = function (q) {
    var classes = DB.sec.classes.list, choix = q.classe && DB.sec.classes.byId[q.classe] ? q.classe : "";
    var cols = choix ? [DB.sec.classes.byId[choix]] : classes;
    var comp = DB.sec.competences.list.filter(function (e) { return e.c && e.c.deblocage && (!choix || e.c.deblocage[choix] != null); });
    var rang = function (e) { var d = e.c.deblocageDefaut; if (choix) return e.c.deblocage[choix]; return d != null ? d : 1000 + Math.min.apply(null, Object.keys(e.c.deblocage).map(function (k) { return e.c.deblocage[k]; })); };
    comp.sort(function (a, b) { return rang(a) - rang(b) || cmp(a.nom, b.nom); });
    var cell = function (e, c) {
      var n = c ? e.c.deblocage[c.id] : e.c.deblocageDefaut, excl = c && n != null && e.c.deblocageDefaut == null;
      return '<td class="num' + (excl ? " deb-excl" : n == null ? " deb-non" : "") + '">' + (n == null ? "—" : nb(n)) + "</td>";
    };
    var h = '<article class="wl-page wl-deblocages">' + enTete(T("deblocagesTitre"), T("deblocagesIntro"), comp.length);
    h += '<div class="facettes"><div class="facette"><span class="f-nom">' + esc(T("classe")) + "</span>" +
      '<a class="chip' + (choix ? "" : " on") + '" href="' + chemin("deblocages") + '">' + esc(T("toutesClasses")) + "</a>" +
      classes.map(function (c) { return '<a class="chip' + (choix === c.id ? " on" : "") + '" href="' + R.url("deblocages", { classe: c.id }) + '">' + esc(c.nom) + "</a>"; }).join("") + "</div></div>";
    h += '<p class="wl-stat"><span class="deb-excl">' + esc(T("debExclusif")) + "</span> · " + esc(T("debIndispo")) + "</p>";
    h += '<div class="tdefil"><table class="wt wt-deblocages"><thead><tr><th class="c-ico"></th><th>' + esc(T("competence")) + "</th>" + (choix ? "" : '<th class="num">' + esc(T("debStandard")) + "</th>") +
      cols.map(function (c) { return '<th class="num">' + (choix ? lien(c, { ico: true, ref: false }) : '<a class="deb-cl" href="' + href(c) + '" title="' + esc(c.nom) + '" aria-label="' + esc(c.nom) + '">' + ico(c, "s") + "</a>") + "</th>"; }).join("") + "</tr></thead><tbody>" +
      comp.map(function (e) { return '<tr><td class="c-ico">' + ico(e, "s") + "</td><td>" + lien(e, { ref: false }) + "</td>" + (choix ? "" : cell(e, null)) + cols.map(function (c) { return cell(e, c); }).join("") + "</tr>"; }).join("") +
      "</tbody></table></div></article>";
    return h;
  };
  R.pageDeblocageSupports = function () {
    var sup = DB.sec.supports.list.filter(function (e) { return e.c && e.c.niveauSupport != null; });
    var nivs = [];
    sup.forEach(function (e) { if (nivs.indexOf(e.c.niveauSupport) < 0) nivs.push(e.c.niveauSupport); });
    nivs.sort(function (a, b) { return a - b; });
    var h = '<article class="wl-page wl-deblocages">' + enTete(T("debSupportsTitre"), T("debSupportsIntro"), sup.length);
    h += table([T("debPalier"), n_("debNombre"), T("supportsCol")], nivs.map(function (n) {
      var l = sup.filter(function (e) { return e.c.niveauSupport === n; }).sort(function (a, b) { return cmp(a.nom, b.nom); });
      return [T("niveauN", { n: nb(n) }), nb(l.length), '<span class="deb-sup">' + l.map(function (e) { return lien(e, { ref: false }); }).join("") + "</span>"];
    }), "wt-deb-sup");
    return h + "</article>";
  };

  /* ── Progression (comme la page Progression du wiki local) : graphiques SVG d'après donnees/progression.json,
     calculé par outils/wiki/progression.mjs (simulation de la campagne puis des paliers Cauchemar, formules du jeu) ── */
  var ACTES_C = { act1: "#7fd44a", act2: "#c0485a", act3: "#5ac8e8", act4: "#e8c46a", act5: "#ff7a5a", terres: "#b48cff" };
  var ROM = ["", "I", "II", "III", "IV", "V", "VI", "VII"];
  function kfmt(v) { return v >= 1e6 ? nb(v / 1e6, 1) + "M" : v >= 1000 ? nb(v / 1000, v >= 10000 ? 0 : 1) + "k" : nb(v, v < 10 ? 1 : 0); }
  function figure(titre, note, svg, leg) {
    return bloc(esc(titre), (note ? '<p class="note">' + esc(note) + "</p>" : "") + (leg || "") + '<div class="graphe">' + svg + "</div>");
  }
  function deuxPoints() { return /^fr/.test(WK.locale) ? " : " : ": "; }
  // courbes : series = [{ nom, c (couleur), tirets, points: [{ x, y, tip, nom (titre de l'infobulle), tick (repère sous l'axe) }] }]
  // o : titre, note, fmt, log (échelle logarithmique), fonds (couleur de fond par point), sansX (pas de repères)
  function courbes(series, o) {
    o = Object.assign({ w: 780, h: 260, pad: 46, fmt: kfmt, log: false }, o);
    var all = [];
    series.forEach(function (s) { s.points.forEach(function (p) { if (isFinite(p.y)) all.push(p.y); }); });
    var n = Math.max.apply(null, series.map(function (s) { return s.points.length; }));
    var minPos = Math.max(1e-6, Math.min.apply(null, all.filter(function (v) { return v > 0; })));
    var maxY = (Math.max.apply(null, all) || 1) * 1.06, iw = o.w - o.pad * 2, ih = o.h - o.pad * 2;
    var x = function (i) { return o.pad + (n === 1 ? iw / 2 : i / (n - 1) * iw); };
    var ly = function (v) { return Math.log10(Math.max(minPos, v)); };
    var y = o.log ? function (v) { return o.pad + ih - (ly(v) - ly(minPos)) / Math.max(1e-6, ly(maxY) - ly(minPos)) * ih; } : function (v) { return o.pad + ih - v / maxY * ih; };
    var grille = [0, 0.25, 0.5, 0.75, 1].map(function (f) {
      var v = o.log ? Math.pow(10, ly(minPos) + (ly(maxY) - ly(minPos)) * f) : maxY * f, yy = y(v);
      return '<line class="g-grille" x1="' + o.pad + '" y1="' + yy.toFixed(1) + '" x2="' + (o.w - o.pad) + '" y2="' + yy.toFixed(1) + '"/><text class="g-txt" x="' + (o.pad - 6) + '" y="' + (yy + 4).toFixed(1) + '" text-anchor="end">' + esc(o.fmt(v)) + "</text>";
    }).join("");
    var src = series[0].points, bw = iw / Math.max(1, n - 1), pas = Math.max(1, Math.round(n / 12));
    var reperes = src.some(function (p) { return p.tick != null; });
    var ticks = o.sansX ? "" : src.map(function (p, i) {
      var lab = reperes ? p.tick : (i % pas === 0 || i === n - 1) ? p.x : null;
      return lab == null ? "" : '<text class="g-txt" x="' + x(i).toFixed(1) + '" y="' + (o.h - o.pad + 16) + '" text-anchor="middle">' + esc(String(lab)) + "</text>";
    }).join("");
    var bande = function (i) { return 'x="' + Math.max(o.pad, x(i) - bw / 2).toFixed(1) + '" y="' + o.pad + '" width="' + Math.min(bw, o.w - o.pad - Math.max(o.pad, x(i) - bw / 2)).toFixed(1) + '" height="' + ih + '"'; };
    var fonds = o.fonds ? src.map(function (p, i) { return "<rect " + bande(i) + ' fill="' + o.fonds[i] + '" fill-opacity="0.08"/>'; }).join("") : "";
    var lignes = series.map(function (s) {
      return '<polyline fill="none" stroke="' + s.c + '" stroke-width="2.2"' + (s.tirets ? ' stroke-dasharray="6 4"' : "") + ' points="' + s.points.map(function (p, i) { return x(i).toFixed(1) + "," + y(p.y).toFixed(1); }).join(" ") + '"/>';
    }).join("");
    var dp = deuxPoints(), survol = src.map(function (p, i) {
      return "<rect " + bande(i) + ' class="g-survol"><title>' + esc((p.nom || String(p.x)) + "\n" + series.map(function (s) { var q = s.points[i]; return s.nom + dp + (q ? (q.tip || o.fmt(q.y)) : "—"); }).join("\n")) + "</title></rect>";
    }).join("");
    var leg = series.length > 1 ? '<p class="g-leg">' + series.map(function (s) { return '<span><span class="pastille' + (s.tirets ? " tirets" : "") + '" style="background:' + s.c + '"></span>' + esc(s.nom) + "</span>"; }).join("") + "</p>" : "";
    return figure(o.titre, o.note, '<svg viewBox="0 0 ' + o.w + " " + o.h + '" role="img" aria-label="' + esc(o.titre) + '">' + fonds + grille + lignes + ticks + survol + "</svg>", leg);
  }
  // barres : items = [{ y, c, tip, tick }]
  function barres(items, o) {
    o = Object.assign({ w: 780, h: 230, pad: 40 }, o);
    var maxY = Math.max.apply(null, items.map(function (i) { return i.y; })) * 1.12 || 1, iw = o.w - o.pad * 2, ih = o.h - o.pad * 2, bw = iw / items.length;
    var corps = items.map(function (it, i) {
      var h = it.y / maxY * ih, g = o.pad + i * bw;
      return '<g><title>' + esc(it.tip) + '</title><rect class="g-survol" x="' + g.toFixed(1) + '" y="' + o.pad + '" width="' + bw.toFixed(1) + '" height="' + ih + '"/>' +
        '<rect x="' + (g + bw * 0.15).toFixed(1) + '" y="' + (o.pad + ih - h).toFixed(1) + '" width="' + (bw * 0.7).toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + it.c + '" rx="' + Math.min(3, bw * 0.2).toFixed(1) + '"/></g>' +
        (it.tick != null ? '<text class="g-txt" x="' + (g + bw / 2).toFixed(1) + '" y="' + (o.h - o.pad + 15) + '" text-anchor="middle">' + esc(it.tick) + "</text>" : "");
    }).join("");
    return figure(o.titre, o.note, '<svg viewBox="0 0 ' + o.w + " " + o.h + '" role="img" aria-label="' + esc(o.titre) + '">' + corps + "</svg>");
  }
  R.pageProgression = function (P) {
    var h = '<article class="wl-page wl-progression">' + enTete(T("progTitre"), T("progIntro"));
    if (!P) return h + '<p class="note">' + esc(T("progChargement")) + "</p></article>";
    var pct = function (v, d) { return T("pct", { n: nb(v, d == null ? 1 : d) }); };
    var palier = function (t) { return t ? T("pCauchemar", { n: ROM[t] || t }) : T("pNormal"); };
    var sim = P.sim, vu = {};
    var zp = sim.map(function (s) {
      var z = DB.sec.zones.byId[s.z], k = s.t ? "t" + s.t : s.a, tick = null;
      // repères : numéro de l'acte à sa première zone de campagne, puis C1… au début de chaque palier Cauchemar
      if (!vu[k]) { vu[k] = 1; tick = s.t ? T("pCourt", { n: s.t }) : (ROM[+String(s.a).replace(/\D/g, "")] || s.a); }
      return { nom: (z ? z.nom : s.z) + " · " + T("nivAbr", { n: s.zl }) + (s.t ? " · " + palier(s.t) : ""), tick: tick };
    });
    var serie = function (nom, c, f, tip) { return { nom: nom, c: c, points: sim.map(function (s, i) { var v = f(s); return { x: i, y: v, nom: zp[i].nom, tick: zp[i].tick, tip: tip ? tip(v, s) : null }; }) }; };
    var fonds = sim.map(function (s) { return ACTES_C[s.a] || "#888"; });
    var out = [];
    // 1. Niveau du héros et des zones
    out.push(courbes([
      serie(T("sNivZones"), "#ff7a3a", function (s) { return s.zl; }, function (v) { return nb(v, 0); }),
      serie(T("sNivHeros"), "#ffd27a", function (s) { return s.f; }, function (v, s) { return nb(s.b, 0) + " → " + nb(Math.floor(v), 0); })
    ], { titre: T("gZones"), note: T("gZonesNote"), fmt: function (v) { return nb(v, 0); }, fonds: fonds }));
    // 2. Niveaux gagnés par zone
    out.push(barres(sim.map(function (s, i) {
      var g = s.f - (i ? sim[i - 1].f : 1);
      return { y: Math.max(0.01, g), c: ACTES_C[s.a] || "#888", tick: zp[i].tick, tip: zp[i].nom + "\n" + T("pGagnes", { n: nb(g, 2), xp: kfmt(s.xp) }) };
    }), { titre: T("gGagnes"), note: T("gGagnesNote") }));
    // 3. XP requise par niveau (log)
    out.push(courbes([{ nom: T("sXp"), c: "#e8b04a", points: P.xp.map(function (v, i) { return { x: i + 1, y: v, nom: T("niveauN", { n: i + 1 }), tip: nb(v, 0) }; }) }],
      { titre: T("gXp"), note: T("gXpNote"), log: true }));
    // 4. PV, dégâts par seconde, vitesse moyens des monstres par zone
    out.push(courbes([serie(T("sPv"), "#ff6a5a", function (s) { return s.pv; }, kfmt)], { titre: T("gPv"), log: true, fonds: fonds }));
    out.push(courbes([serie(T("sDps"), "#ff8a4c", function (s) { return s.dps; }, function (v) { return nb(v, 1); })], { titre: T("gDps"), log: true, fonds: fonds }));
    out.push(courbes([serie(T("sVit"), "#7fd0ff", function (s) { return s.v; }, function (v) { return nb(v, 0); })], { titre: T("gVit"), fonds: fonds, fmt: function (v) { return nb(v, 0); } }));
    // 5. Taille des groupes et chance de groupe d'élite selon le niveau de zone
    var niv = function (f, tip) { return P.niveaux.map(function (l) { return { x: l.n, y: f(l), nom: T("niveauN", { n: l.n }), tip: tip(f(l)) }; }); };
    out.push(courbes([{ nom: T("sGroupes"), c: "#e8b04a", points: niv(function (l) { return l.dens; }, function (v) { return nb(v, 2); }) }],
      { titre: T("gGroupes"), fmt: function (v) { return nb(v, 1); } }));
    out.push(courbes([
      { nom: T("sMagique"), c: "#7fb2ff", points: niv(function (l) { return l.magic; }, function (v) { return pct(v); }) },
      { nom: T("sRare"), c: "#ffe066", points: niv(function (l) { return l.rare; }, function (v) { return pct(v); }) }
    ], { titre: T("gElite"), fmt: function (v) { return pct(v, 0); } }));
    // 6. PV de base des monstres : données brutes et PV resserrés
    var mn = function (id) { var m = DB.sec.monstres.byId[id]; return m ? m.nom : id; };
    out.push(courbes([
      { nom: T("sPvDonnees"), c: "#9c968b", tirets: true, points: P.pv.map(function (m) { return { x: m[0], y: m[1], nom: mn(m[0]), tip: nb(m[1], 0) }; }) },
      { nom: T("sPvEffectifs"), c: "#ff6a5a", points: P.pv.map(function (m) { return { x: m[0], y: m[2], tip: nb(m[2], 1) }; }) }
    ], { titre: T("gPvBase"), note: T("gPvBaseNote"), fmt: function (v) { return nb(v, 0); }, sansX: true }));
    // 7. Paliers de difficulté : butin et monstres
    var pal = function (f) { return P.paliers.map(function (t) { return { x: palier(t.id), y: f(t) }; }); };
    out.push(courbes([
      { nom: T("sQuantite"), c: "#e8b04a", points: pal(function (t) { return t.qty; }) },
      { nom: T("sRarete"), c: "#7fb2ff", points: pal(function (t) { return t.mf; }) },
      { nom: T("sPv100"), c: "#ff6a5a", tirets: true, points: pal(function (t) { return t.hp * 100; }) },
      { nom: T("sDeg100"), c: "#ff8a4c", tirets: true, points: pal(function (t) { return t.dmg * 100; }) }
    ], { titre: T("gPaliers"), fmt: function (v) { return nb(v, 0); } }));
    // 8. Répétitions (Écho Arcanique, Frappe Multiple)
    var sn = function (id, d) { var s = DB.sec.supports.byId[id]; return s ? s.nom : d; };
    out.push(courbes([{ nom: T("sRep"), c: "#c48cff", points: P.rep.map(function (r) { return { x: pct(r[0], 0), y: r[1], tip: T("pRep", { n: nb(r[1], 2) }) }; }) }],
      { titre: T("gRep", { a: sn("echo", "Echo"), b: sn("multiStrike", "Multistrike") }), note: T("gRepNote"), fmt: function (v) { return "×" + nb(v, 1); } }));
    return h + out.join("") + "</article>";
  };

  /* ── Résultats de recherche (page) ───────────────────────────────────── */
  R.pageRecherche = function (q) {
    var res = WK.chercher(DB, q || "", 300);
    return '<article class="wl-page"><nav class="fil" aria-label="' + esc(T("filAriane")) + '"><a href="' + chemin("") + '">' + T("wiki") + '</a><span class="sep">›</span><span>' + T("recherche") + '</span></nav><header class="wl-tete"><h1>' + T("recherche") + ' <span class="compte">' + res.length + "</span></h1>" +
      '<p class="desc">' + T("resultatsPour", { q: esc(q || "") }) + "</p></header>" +
      (res.length ? '<ul class="res-liste">' + res.map(function (e) { return "<li>" + lien(e, { ico: true, ref: false }) + ' <span class="chip-s">' + esc(DB.sec[e.k].sing) + '</span> <span class="note">' + esc(court(resume(e), 120)) + "</span></li>"; }).join("") + "</ul>" : vide(T("aucunResultat"))) + "</article>";
  };
  /* Page introuvable, avec suggestions tirées du dernier segment de l'adresse */
  R.introuvable = function (chemin, mot) {
    var sug = WK.chercher(DB, String(mot || "").replace(/-/g, " "), 8);
    return '<article class="wl-page"><h1>' + T("introuvable") + '</h1><p class="desc">' + T("aucunePage", { chemin: "<code>" + esc(R.chemin(chemin)) + "</code>" }) + "</p>" +
      (sug.length ? "<h2>" + T("vouliezVous") + '</h2><ul class="res-liste">' + sug.map(function (x) { return "<li>" + lien(x, { ico: true }) + ' <span class="chip-s">' + esc(DB.sec[x.k].sing) + "</span></li>"; }).join("") + "</ul>" : "") +
      '<p><a href="' + R.chemin("") + '">' + T("retourAccueil") + "</a></p></article>";
  };
  R.ligneSuggestion = function (e, i) {
    return '<a class="sug" role="option" id="sug-' + i + '" href="' + href(e) + '" data-i="' + i + '">' + ico(e, "s") + '<span class="sug-n">' + esc(e.nom) + (e.parent ? ' <span class="note">' + esc(e.parent.nom) + "</span>" : "") + '</span><span class="chip-s">' + esc(DB.sec[e.k].sing) + "</span></a>";
  };

  /* ── Résumé et infobulle ─────────────────────────────────────────────── */
  function resume(e) {
    var d = e.d || {};
    switch (e.k) {
      case "statistiques": return String(e.d);
      case "effets": return e.desc;
      case "talents": return Object.keys(d.stats || {}).map(function (k) { return WK.statTxt(DB, k, d.stats[k]); }).concat(d.desc ? [d.desc] : []).join(" · ");
      case "ascendances": return d.desc || "";
      case "codex": return d.text || "";
      case "zones": return e.desc || "";
      case "corruptions": return d.text ? d.text.replace("{v}", nb(d.min) + "–" + nb(d.max)) : WK.statTxt(DB, d.stat, d.min, d.max);
      case "elites": return eliteEffets(d).join(" · ");
      case "atlas": return d.desc || "";
      default: return e.desc || (typeof d === "string" ? d : "");
    }
  }
  R.resume = resume;
  R.infobulle = function (e) {
    var d = e.d || {}, S = DB.sec[e.k], corps = "";
    if (e.k === "legendaires") return R.carteLegendaire(e, true);
    if (e.k === "competences") corps = '<p class="tt-l">' + elem(d.type) + (d.mana ? " · " + T("coutMana", { n: nb(d.mana) }) : "") + (d.cd ? " · " + T("ttRecharge", { v: sec(d.cd) }) : "") + (d.time ? " · " + sec(d.time) : "") + "</p>" +
      '<p class="tt-l">' + (d.tags || []).map(function (t) { return '<span class="mini">' + esc(DB.tags[t] || t) + "</span>"; }).join(" ") + "</p>";
    else if (e.k === "supports") corps = '<p class="tt-l">' + (d.tags || []).map(function (t) { return '<span class="mini">' + esc(DB.tags[t] || t) + "</span>"; }).join(" ") + (d.cost ? " · " + T("ttCout", { v: "×" + nb(d.cost) }) : "") + "</p>" + '<div class="tt-sup">' + R.tableSupport({ mod: d.mod, lvl: {}, req: d.req }) + "</div>";
    else if (e.k === "armes") corps = '<p class="tt-l">' + esc(DB.kinds[d.kind] || "") + " · " + T("ttNiveau", { n: nb(d.req) }) + '</p><p class="tt-l">' + T("ttDegats", { d: nb(degatsArme(d, d.req)), v: nb(d.aps) }) + '</p><p class="tt-l">' + implicite(e).replace(/<a [^>]*>|<\/a>/g, "") + "</p>";
    else if (e.k === "armures" || e.k === "boucliers") corps = '<p class="tt-l">' + esc(DB.slots[e.slot] || "") + " · " + T("ttNiveau", { n: nb(d.req) }) + '</p><p class="tt-l">' + implicite(e).replace(/<a [^>]*>|<\/a>/g, "") + "</p>";
    else if (e.k === "affixes") { var t = d.rolls[0].tiers, x = t[t.length - 1]; corps = '<p class="tt-l">' + T(d.isP ? "prefixe" : "suffixe") + " · " + esc(L.cats[d.cat]) + " · " + T("nPaliers", { n: t.length }) + '</p><p class="tt-l">' + T("kv", { k: "T1", v: esc(WK.statTxt(DB, d.stat, x[1], x[2])) }) + "</p>"; }
    else if (e.k === "monstres") corps = '<p class="tt-l">' + (d.boss ? '<span class="boss">' + T("boss") + "</span> · " : "") + T("ttMonstre", { vie: nb(d.life), deg: nb(d.dmg), xp: nb(d.xp) }) + "</p>";
    else if (e.k === "zones" && e.z) corps = '<p class="tt-l">' + esc(T("niveauN", { n: nb(e.z.lvl) })) + (e.acte ? " · " + esc(e.acte.nom) : "") + "</p>";
    var r = resume(e);
    if (r && e.k !== "corruptions") corps += '<p class="tt-d">' + esc(court(r, 230)) + "</p>";
    else if (r) corps += '<p class="tt-l">' + esc(r) + "</p>";
    return '<div class="tt-tete">' + ico(e, "m") + '<div><p class="tt-n">' + esc(e.nom) + '</p><p class="tt-s">' + esc(S.sing) + (e.parent ? " · " + esc(e.parent.nom) : "") + "</p></div></div>" + corps;
  };
})(typeof window !== "undefined" ? window : globalThis);
