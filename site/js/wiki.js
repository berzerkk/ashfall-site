/* Wiki Ashfall — application : chargement, routage par adresse (/wiki/section/entité, /en/wiki/…), recherche, infobulles.
   Chaque page du wiki existe aussi en page fixe déjà rendue (outils/wiki/pages.mjs, pour les moteurs de recherche et
   l'affichage immédiat) ; ici, les clics dans le wiki changent l'adresse sans recharger (history.pushState).
   Les anciennes adresses à ancre (wiki.html#/competences/…, et celles de l'ancien wiki #skills/…) sont converties.
   Langue : <html lang> ; data-root donne le chemin vers la racine du site (« ../ » dans les dossiers de langue), relatif à
   <base href> (« / » ou « /en/ »), qui garde les liens relatifs justes quelle que soit la profondeur de l'adresse.
   Les données viennent de donnees/<langue>/ ; les textes de l'interface de js/i18n/wiki.<langue>.js. */
(function () {
  "use strict";
  var WK = window.WK, R = WK.R, esc = WK.esc, T = WK.t;
  var H = document.documentElement, RACINE = H.getAttribute("data-root") || "", LANGUE = H.lang || "fr";
  R.racine = RACINE;
  // adresses du wiki dans cette langue : /wiki (accueil), /wiki/<chemin> ; /en/wiki…
  var PREFIXE = "/" + (LANGUE === "fr" ? "" : LANGUE + "/") + "wiki";
  R.base = PREFIXE + "/"; R.urlAccueil = PREFIXE;
  var $ = function (s) { return document.querySelector(s); };
  var app = $("#wk-app"), side = $("#wk-side"), nav = $("#nav"), tt = $("#wk-tt");
  var DB = null, PROG = null, retro = null, cheminPrec = null, courant = { k: null, q: {} };

  /* ── En-tête du site : burger (mêmes classes que js/main.js) ── */
  var burger = $("#burger");
  if (burger && nav) {
    burger.addEventListener("click", function () {
      var o = nav.classList.toggle("ouvert");
      burger.setAttribute("aria-expanded", o ? "true" : "false");
    });
    nav.querySelectorAll("nav a").forEach(function (a) { a.addEventListener("click", function () { nav.classList.remove("ouvert"); }); });
  }
  // hauteur réelle du bandeau fixe : sert au décalage du wiki et à la barre collante
  function hauteurNav() { if (nav) document.documentElement.style.setProperty("--hnav", nav.offsetHeight + "px"); }
  window.addEventListener("resize", hauteurNav); hauteurNav();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(hauteurNav);

  /* ── Menu des sections (petits écrans) ── */
  var btnMenu = $("#wk-menu");
  function menu(o) {
    document.body.classList.toggle("wk-side-ouvert", o);
    btnMenu.setAttribute("aria-expanded", o ? "true" : "false");
  }
  btnMenu.addEventListener("click", function () { menu(!document.body.classList.contains("wk-side-ouvert")); });
  side.addEventListener("click", function (ev) { if (ev.target.closest("a")) menu(false); });

  /* ── Chargement des données ── */
  function charger(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error(url + " : " + r.status); return r.json(); });
  }
  function chargerScript(src) {
    return new Promise(function (ok, ko) {
      var s = document.createElement("script"); s.src = src; s.async = true;
      s.onload = ok; s.onerror = function () { ko(new Error(src)); };
      document.head.appendChild(s);
    });
  }
  var dossier = RACINE + "donnees/" + LANGUE + "/";
  Promise.all([
    chargerScript(RACINE + "js/i18n/wiki." + LANGUE + ".js"),
    charger(dossier + "catalogue.json"), charger(dossier + "builder.json")
  ]).then(function (res) {
    WK.setLangue(LANGUE);
    DB = WK.construire(res[1], res[2]);
    R.init(DB);
    $("#wk-v").textContent = "v" + DB.version;
    var marque = $(".wk-marque"); if (marque) marque.textContent = T("wiki");
    rendreMenu();
    router();
    // index inverse des liens calculé juste après le premier affichage
    setTimeout(function () {
      retro = R.calculerRetro();
      var ph = app.querySelector("[data-retro]");
      if (ph && courant.e) ph.outerHTML = R.blocRetro(courant.e, retro);
    }, 30);
  }).catch(function (err) {
    var dico = WK.I18N && WK.I18N[LANGUE];
    if (dico) WK.setLangue(LANGUE);
    function tx(k, fr) { return dico ? T(k) : fr; }
    app.innerHTML = '<div class="wk-erreur"><h1>' + tx("erreurTitre", "Data unavailable") + "</h1><p>" + tx("erreurTexte", "Unable to read game data") + " (" + esc(err.message) + ").</p>" +
      "<p>" + tx("erreurServeur", "The wiki must be served by a web server (for example node serve.mjs in the site folder).") + "</p></div>";
  });

  function rendreMenu() { side.innerHTML = R.menu(null); }
  function marquerMenu(k) {
    side.querySelectorAll("a[data-k]").forEach(function (a) {
      var on = a.getAttribute("data-k") === k;
      a.classList.toggle("on", on);
      if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
  }

  /* ── Routage ── */
  function estWiki(p) { return p === PREFIXE || p === PREFIXE + ".html" || p === PREFIXE + "/" || p.indexOf(PREFIXE + "/") === 0; }
  function lireAncre() {
    var p = location.pathname, chemin = "";
    if (p.indexOf(PREFIXE + "/") === 0) chemin = p.slice(PREFIXE.length + 1).replace(/\.html$/, "").replace(/\/+$/, "");
    if (chemin === "404") chemin = ""; // page d'erreur servie telle quelle
    var q = {};
    new URLSearchParams(location.search).forEach(function (v, k) { if (k !== "lang") q[k] = v; });
    return { parts: chemin.split("/").filter(Boolean).map(function (x) { try { return decodeURIComponent(x); } catch (e) { return x; } }), q: q, chemin: chemin };
  }
  function naviguer(url, remplacer) {
    history[remplacer ? "replaceState" : "pushState"](null, "", url);
    router();
  }
  // anciennes adresses à ancre du nouveau wiki : wiki.html#/competences/x?tag=y → /wiki/competences/x?tag=y
  function ancreNouvelle() {
    var h = location.hash;
    if (h.indexOf("#/") !== 0) return;
    var i = h.indexOf("?"), c = (i >= 0 ? h.slice(2, i) : h.slice(2)).replace(/\/+$/, ""), qs = i >= 0 ? h.slice(i) : "";
    history.replaceState(null, "", R.chemin(c) + qs);
  }
  // Liens de l'ancien wiki (wiki/#skills/fireball) : section du catalogue et identifiant → #/competences/<permalien>
  var ANCIENNES = { weapons: "armes", shields: "boucliers", armor: "armures", corruption: "corruptions" };
  function ancienLien() {
    var h = location.hash.slice(1);
    if (!h || h.charAt(0) === "/") return false;
    var i = h.indexOf("/"), src = i < 0 ? h : h.slice(0, i), id = "";
    try { id = i < 0 ? "" : decodeURIComponent(h.slice(i + 1)); } catch (e) { id = h.slice(i + 1); }
    var k = ANCIENNES[src] || null;
    WK.SECTIONS.forEach(function (s) { if (!k && s.src === src) k = s.k; });
    if (!k) return false; // simple ancre dans la page
    var cible = "#/";
    if (k && DB.sec[k]) {
      cible = "#/" + k;
      var c = id ? DB.C.entrees.filter(function (x) { return x.s === src && String(x.id) === id; })[0] : null;
      var e = id ? DB.sec[k].byId[id] || (c && DB.sec[k].bySlug[c.slug]) : null;
      if (e) cible += "/" + encodeURIComponent(e.slug);
    }
    history.replaceState(null, "", cible === "#/" ? R.chemin("") : R.chemin(cible.slice(2)));
    return true;
  }
  var prerendu = app.getAttribute("data-route"); // page fixe : contenu déjà rendu pour cette route
  if (prerendu !== null) cheminPrec = prerendu; // pas de retour en haut si on a déjà fait défiler la page fixe
  function router() {
    if (!DB) return;
    ancreNouvelle();
    ancienLien();
    cacherTt();
    var a = lireAncre(), p = a.parts, html, titre = T("wiki"), k = null, e = null;
    // on vide la recherche du haut en changeant de page (sauf sur la page de résultats, qui la reprend)
    var champ = document.getElementById("wk-q");
    if (champ && p[0] !== "recherche") champ.value = "";
    if (!p.length) { html = R.accueil(); titre = T("accueil"); }
    else if (p[0] === "recherche") { html = R.pageRecherche(a.q.q || ""); titre = T("recherche"); }
    else if (p[0] === "deblocages") { html = R.pageDeblocages(a.q); titre = T("deblocagesTitre"); k = "deblocages"; }
    else if (p[0] === "deblocage-supports") { html = R.pageDeblocageSupports(); titre = T("debSupportsTitre"); k = "deblocage-supports"; }
    else if (p[0] === "progression") {
      // courbes de progression : données chargées à la première visite (communes aux langues)
      html = R.pageProgression(PROG); titre = T("progTitre"); k = "progression";
      if (!PROG) charger(RACINE + "donnees/progression.json").then(function (d) { PROG = d; if (lireAncre().parts[0] === "progression") { prerendu = null; router(); } })
        .catch(function (err) { var n = app.querySelector(".wl-progression .note"); if (n) n.textContent = T("erreurTexte") + " (" + err.message + ")."; });
    }
    else if (DB.sec[p[0]]) {
      k = p[0];
      if (p[1]) {
        e = DB.slugGet(k, p[1]);
        // talent ou talent de classe : décrit dans la page de son arbre ou de sa classe (anciennes adresses /wiki/talents/…)
        if (e && R.pageDe(e)) { history.replaceState(null, "", R.href(e)); return router(); }
        if (e) { html = R.pageEntite(e, retro); titre = e.nom + " — " + DB.sec[k].nom; }
        else { html = introuvable(p.join("/"), p[1]); titre = T("introuvable"); }
      } else { html = R.pageListe(k, a.q); titre = DB.sec[k].nom; }
    } else { html = introuvable(p.join("/"), p[p.length - 1]); titre = T("introuvable"); }
    // première route d'une page fixe : le contenu affiché est déjà le bon (sans filtre ni recherche), on le garde
    var cleRoute = a.chemin + (location.search.replace(/[?&]lang=[^&]*/, "").replace(/^&/, "?") || "");
    if (prerendu !== cleRoute) app.innerHTML = html;
    prerendu = null;
    document.title = titre + " — " + T("titreSuffixe");
    // le menu des langues mène à la même page dans l'autre langue
    H.setAttribute("data-page", a.chemin ? "wiki/" + a.chemin : "wiki.html");
    var LG = window.ASHFALL_LANGUES;
    if (LG) document.querySelectorAll(".langue-liste a[data-code]").forEach(function (x) { x.setAttribute("href", LG.url(x.getAttribute("data-code"))); });
    courant = { k: k, q: a.q, e: e, liste: !!(k && !p[1]) };
    marquerMenu(k);
    if (a.chemin !== cheminPrec) {
      window.scrollTo(0, 0);
      if (cheminPrec !== null) app.focus({ preventScroll: true });
    }
    cheminPrec = a.chemin;
    brancherListe();
    cibler();
  }
  function introuvable(chemin, mot) { return R.introuvable(chemin, mot); }
  // élément visé par l'ancre de l'adresse (talent dans son arbre, nœud dans sa classe) : amené à l'écran et mis en évidence
  function cibler() {
    var id = location.hash.slice(1), el = null;
    try { el = id && document.getElementById(decodeURIComponent(id)); } catch (er) { el = null; }
    app.querySelectorAll(".cible").forEach(function (x) { x.classList.remove("cible"); });
    if (!el || !app.contains(el)) return;
    el.classList.add("cible");
    el.scrollIntoView({ block: "center" });
  }
  window.addEventListener("popstate", router);
  // ancre ajoutée à la main (ancien lien collé dans la barre d'adresse) : convertie, puis affichée
  window.addEventListener("hashchange", function () { var avant = location.href; ancreNouvelle(); ancienLien(); if (location.href !== avant) router(); else cibler(); });
  // clics sur un lien du wiki : changement d'adresse sans recharger la page
  document.addEventListener("click", function (ev) {
    if (ev.defaultPrevented || ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey || !DB) return;
    var l = ev.target.closest && ev.target.closest("a[href]");
    if (!l || l.target || l.hasAttribute("download")) return;
    var u = new URL(l.href, location.href);
    if (u.origin !== location.origin || !estWiki(u.pathname)) return;
    if (u.pathname === location.pathname && u.search === location.search && u.hash) return; // ancre dans la page
    ev.preventDefault();
    menu(false);
    var chemin = u.pathname === PREFIXE + ".html" || u.pathname === PREFIXE + "/" ? PREFIXE : u.pathname;
    naviguer(chemin + u.search + u.hash);
  });

  /* Filtre texte des listes : met à jour l'URL sans créer d'entrée d'historique */
  function brancherListe() {
    var inp = $("#wl-q"); if (!inp || !courant.liste) return;
    var t = null;
    inp.addEventListener("input", function () {
      clearTimeout(t);
      t = setTimeout(function () {
        var q = Object.assign({}, courant.q); q.q = inp.value.trim() || null;
        Object.keys(q).forEach(function (x) { if (q[x] == null) delete q[x]; });
        courant.q = q;
        var url = R.url(courant.k, q);
        history.replaceState(null, "", url);
        cheminPrec = lireAncre().chemin;
        $("#wl-res").innerHTML = R.resultatsListe(courant.k, q);
      }, 120);
    });
  }

  /* ── Copier le permalien ── */
  // bestiaire : clic n'importe où sur la ligne d'un monstre → sa fiche (Ctrl/Cmd ou clic molette : nouvel onglet)
  function ligneLien(ev) {
    var tr = ev.target.closest("tr[data-href]");
    if (!tr || ev.target.closest("a, button, input, select")) return;
    if (window.getSelection && String(window.getSelection())) return; // l'utilisateur sélectionne du texte
    var h = tr.getAttribute("data-href");
    if (ev.button === 1 || ev.ctrlKey || ev.metaKey) { window.open(h, "_blank", "noopener"); return; }
    if (ev.button === 0) naviguer(h);
  }
  app.addEventListener("click", ligneLien);
  app.addEventListener("auxclick", ligneLien);
  app.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-copier]"); if (!b) return;
    var url = location.href, fini = function () { var t = b.textContent; b.textContent = T("lienCopie"); b.classList.add("ok"); setTimeout(function () { b.textContent = t; b.classList.remove("ok"); }, 1600); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(fini, function () { secours(url); fini(); });
    else { secours(url); fini(); }
  });
  function secours(txt) {
    var ta = document.createElement("textarea"); ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); } catch (e) { /* rien */ } ta.remove();
  }

  /* ── Recherche globale ── */
  var q = $("#wk-q"), sug = $("#wk-sug"), res = [], actif = -1;
  function ouvrirSug(o) { sug.hidden = !o; q.setAttribute("aria-expanded", o ? "true" : "false"); if (!o) q.removeAttribute("aria-activedescendant"); }
  function majSug() {
    if (!DB) return;
    var v = q.value.trim();
    if (!v) { ouvrirSug(false); return; }
    var tous = WK.chercher(DB, v, 200);
    res = tous.slice(0, 12); actif = res.length ? 0 : -1;
    sug.innerHTML = (res.length ? res.map(function (e, i) { return R.ligneSuggestion(e, i); }).join("") : '<p class="sug-vide">' + T("aucunResultatPour", { q: esc(v) }) + "</p>") +
      (tous.length > res.length ? '<a class="sug-tout" href="' + R.url("recherche", { q: v }) + '">' + T("voirResultats", { n: tous.length }) + " →</a>" : "");
    marquer(); ouvrirSug(true);
  }
  function marquer() {
    sug.querySelectorAll(".sug").forEach(function (a, i) { a.classList.toggle("on", i === actif); a.setAttribute("aria-selected", i === actif ? "true" : "false"); });
    if (actif >= 0) { q.setAttribute("aria-activedescendant", "sug-" + actif); var el = $("#sug-" + actif); if (el) el.scrollIntoView({ block: "nearest" }); }
  }
  function aller(h) { ouvrirSug(false); q.blur(); naviguer(h, location.pathname + location.search === h); }
  q.addEventListener("input", majSug);
  q.addEventListener("focus", function () { if (q.value.trim()) majSug(); });
  q.addEventListener("keydown", function (ev) {
    if (ev.key === "ArrowDown") { ev.preventDefault(); if (sug.hidden) majSug(); else if (res.length) { actif = (actif + 1) % res.length; marquer(); } }
    else if (ev.key === "ArrowUp") { ev.preventDefault(); if (res.length) { actif = (actif - 1 + res.length) % res.length; marquer(); } }
    else if (ev.key === "Enter") {
      ev.preventDefault();
      if (!sug.hidden && actif >= 0 && res[actif]) aller(R.href(res[actif]));
      else if (q.value.trim()) aller(R.url("recherche", { q: q.value.trim() }));
    } else if (ev.key === "Escape") { ev.preventDefault(); if (!sug.hidden) ouvrirSug(false); else { q.value = ""; q.blur(); } }
  });
  sug.addEventListener("mousedown", function (ev) { ev.preventDefault(); }); // garde le focus pendant le clic
  sug.addEventListener("click", function (ev) { var a = ev.target.closest("a"); if (a) { ev.preventDefault(); aller(a.getAttribute("href")); } });
  sug.addEventListener("mousemove", function (ev) { var a = ev.target.closest(".sug"); if (a) { var i = +a.getAttribute("data-i"); if (i !== actif) { actif = i; marquer(); } } });
  q.addEventListener("blur", function () { setTimeout(function () { ouvrirSug(false); }, 120); });
  document.addEventListener("keydown", function (ev) {
    var cible = ev.target, saisie = cible && (cible.tagName === "INPUT" || cible.tagName === "TEXTAREA" || cible.tagName === "SELECT" || cible.isContentEditable);
    if ((ev.key === "k" || ev.key === "K") && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); q.focus(); q.select(); }
    else if (ev.key === "/" && !saisie && !ev.ctrlKey && !ev.metaKey && !ev.altKey) { ev.preventDefault(); q.focus(); q.select(); }
    else if (ev.key === "Escape" && document.body.classList.contains("wk-side-ouvert")) menu(false);
  });

  /* ── Infobulles au survol (souris uniquement ; au toucher, un appui suit le lien) ── */
  var survol = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var minuteur = null, cibleTt = null;
  function cacherTt() { clearTimeout(minuteur); cibleTt = null; tt.hidden = true; }
  function placer(el) {
    var r = el.getBoundingClientRect(), w = tt.offsetWidth, h = tt.offsetHeight, m = 10;
    var x = Math.min(Math.max(m, r.left), window.innerWidth - w - m);
    var y = r.bottom + 8;
    if (y + h > window.innerHeight - m) y = Math.max(m, r.top - h - 8);
    tt.style.left = x + "px"; tt.style.top = y + "px";
  }
  if (survol) {
    document.addEventListener("mouseover", function (ev) {
      if (!DB) return;
      var el = ev.target.closest && ev.target.closest("[data-e]");
      if (!el || el === cibleTt || tt.contains(el)) return;
      clearTimeout(minuteur); cibleTt = el;
      minuteur = setTimeout(function () {
        var p = el.getAttribute("data-e").split("/"), e = DB.slugGet(p[0], p[1]);
        if (!e || cibleTt !== el) return;
        tt.innerHTML = R.infobulle(e);
        tt.hidden = false; placer(el);
      }, 160);
    });
    document.addEventListener("mouseout", function (ev) {
      if (!cibleTt) return;
      var vers = ev.relatedTarget;
      if (vers && cibleTt.contains(vers)) return;
      if (ev.target.closest && ev.target.closest("[data-e]") === cibleTt) cacherTt();
    });
    window.addEventListener("scroll", cacherTt, { passive: true });
  }
})();
