/* Langues du site (comme le site officiel) : le français est à la racine (index.html, wiki.html, createur.html),
   les autres langues dans un dossier par langue (en/index.html, en/wiki.html…), générés par outils/i18n/generer.mjs.
   Chaque page déclare sur <html> : lang, data-root ("" ou "../") et data-page (son nom de fichier).
   Redirection seulement depuis les pages à la racine (français, l'adresse par défaut) : vers la langue choisie dans le menu,
   sinon celle du navigateur (anglais par défaut). Une page de langue ouverte directement (/ko/…, lien partagé) n'est jamais
   redirigée, ni une page vue par un robot d'indexation (chaque langue doit rester indexable à sa propre adresse).
   L'adresse (paramètres ?tag=…, fragment #b=…) est conservée quand on change de langue. */
(function () {
  document.documentElement.classList.add("js"); // styles qui supposent le script actif (apparitions au défilement…)
  var LANGUES = [
    { code: "fr", nom: "Français" }, { code: "en", nom: "English" }, { code: "es", nom: "Español" },
    { code: "de", nom: "Deutsch" }, { code: "it", nom: "Italiano" }, { code: "pt-BR", nom: "Português (Brasil)" },
    { code: "ru", nom: "Русский" }, { code: "ko", nom: "한국어" }
  ];
  // même clé que l'ancien site : le choix de langue des visiteurs est conservé
  var SOURCE = "fr", REPLI = "en", CLE = "ashfall-lang";
  var h = document.documentElement;
  var racine = h.getAttribute("data-root") || "";
  var codes = LANGUES.map(function (l) { return l.code; });
  var courante = codes.indexOf(h.lang) >= 0 ? h.lang : SOURCE;
  // data-page est relu à chaque fois : le wiki le change en passant d'une page à l'autre sans recharger
  function url(c) { return racine + (c === SOURCE ? "" : c + "/") + (h.getAttribute("data-page") || "index.html"); }
  window.ASHFALL_LANGUES = { liste: LANGUES, courante: courante, racine: racine, url: url };

  // choix mémorisé, sinon langue du navigateur
  var voulue = null;
  try { voulue = localStorage.getItem(CLE); } catch (e) {}
  if (codes.indexOf(voulue) < 0) {
    voulue = null;
    var nav = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""];
    for (var i = 0; i < nav.length && !voulue; i++) {
      var t = String(nav[i] || "").toLowerCase().replace("_", "-"), b = t.split("-")[0];
      for (var j = 0; j < codes.length && !voulue; j++) if (codes[j].toLowerCase() === t) voulue = codes[j];
      for (j = 0; j < codes.length && !voulue; j++) if (codes[j].toLowerCase().split("-")[0] === b) voulue = codes[j];
    }
    voulue = voulue || REPLI;
  }
  var robot = /bot|crawl|spider|slurp|lighthouse|facebookexternalhit|embedly|preview/i.test(navigator.userAgent || "");
  if (courante === SOURCE && voulue !== courante && !robot && !/[?&]lang=(?:garder|keep)\b/.test(location.search)) { location.replace(url(voulue) + location.search + location.hash); return; }

  // menu des langues, posé dans chaque [data-langue] de la page (navigation et pied)
  function monter() {
    var places = document.querySelectorAll("[data-langue]");
    Array.prototype.forEach.call(places, function (place) {
      var actuelle = LANGUES[codes.indexOf(courante)];
      place.classList.add("langue");
      place.innerHTML = '<button type="button" class="langue-bouton" aria-haspopup="true" aria-expanded="false" title="' + actuelle.nom + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z"/></svg>' +
        '<span>' + (courante === "pt-BR" ? "PT" : courante.toUpperCase()) + '</span></button>' +
        '<ul class="langue-liste" role="menu" hidden>' + LANGUES.map(function (l) {
          return '<li role="none"><a role="menuitem" lang="' + l.code + '" hreflang="' + l.code + '" href="' + url(l.code) + '" data-code="' + l.code + '"' +
            (l.code === courante ? ' aria-current="true"' : "") + ">" + l.nom + "</a></li>";
        }).join("") + "</ul>";
      var bouton = place.querySelector(".langue-bouton"), liste = place.querySelector(".langue-liste");
      function ouvrir(o) { liste.hidden = !o; bouton.setAttribute("aria-expanded", o); }
      bouton.addEventListener("click", function (e) { e.stopPropagation(); ouvrir(liste.hidden); });
      document.addEventListener("click", function () { ouvrir(false); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") ouvrir(false); });
      liste.addEventListener("click", function (e) {
        var a = e.target.closest("a[data-code]"); if (!a) return;
        e.preventDefault();
        try { localStorage.setItem(CLE, a.getAttribute("data-code")); } catch (er) {}
        location.href = url(a.getAttribute("data-code")) + location.search.replace(/[?&]lang=[^&]*/, "").replace(/^&/, "?") + location.hash;
      });
    });
  }
  // navigation trop large pour la langue (mots longs) : on passe au menu burger plutôt que de couper des liens
  function ajusterNav() {
    var nav = document.querySelector(".le .nav");
    if (!nav) return;
    nav.classList.remove("serree");
    if (window.innerWidth <= 1100) return;
    // un bloc de liens déborde si ses enfants sortent de sa boîte (à gauche pour celui de gauche, calé à droite)
    var trop = Array.prototype.some.call(nav.querySelectorAll(".nav-g, .nav-d"), function (n) {
      var b = n.getBoundingClientRect(), e = n.children;
      if (!e.length) return false;
      return e[0].getBoundingClientRect().left < b.left - 1 || e[e.length - 1].getBoundingClientRect().right > b.right + 1;
    });
    if (trop || nav.scrollWidth > nav.clientWidth + 1) nav.classList.add("serree");
  }
  function demarrer() {
    monter(); ajusterNav();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(ajusterNav);
    var t; window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(ajusterNav, 100); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer); else demarrer();
})();
