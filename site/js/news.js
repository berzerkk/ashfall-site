/* Actualités : navigation du site (barre collée au défilement, menu burger), comme sur l'accueil. */
(function () {
  var nav = document.getElementById("nav"), burger = document.getElementById("burger");
  if (!nav) return;
  function colle() { nav.classList.toggle("colle", window.scrollY > 40); }
  window.addEventListener("scroll", colle, { passive: true }); colle();
  if (burger) burger.addEventListener("click", function () { burger.setAttribute("aria-expanded", nav.classList.toggle("ouvert") ? "true" : "false"); });
  nav.querySelectorAll("nav a").forEach(function (a) { a.addEventListener("click", function () { nav.classList.remove("ouvert"); if (burger) burger.setAttribute("aria-expanded", "false"); }); });
})();

/* Notes de version : fiche « avant / après » d'un élément modifié (nom en gras, classe .chg, fiche dans <template id="chg-N">).
   Survol à la souris ; toucher ou Entrée pour l'épingler (feuille en bas de l'écran sur téléphone) ; Échap ou clic ailleurs pour fermer. */
(function () {
  var noms = document.querySelectorAll(".chg[data-chg]");
  if (!noms.length) return;
  var pop = document.createElement("div"), cible = null, epingle = false, minuteur = 0;
  pop.className = "chg-pop"; pop.setAttribute("role", "dialog"); pop.hidden = true;
  document.body.appendChild(pop);
  var survolPossible = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  function etroit() { return window.innerWidth < 640; }

  function placer() {
    if (!cible || pop.hidden) return;
    pop.classList.toggle("chg-feuille", etroit());
    if (etroit()) { pop.style.left = pop.style.top = ""; return; }
    var r = cible.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, m = 10;
    var x = Math.min(Math.max(m, r.left + r.width / 2 - w / 2), window.innerWidth - w - m);
    var y = r.bottom + 8;
    if (y + h > window.innerHeight - m && r.top - 8 - h > m) y = r.top - 8 - h;
    pop.style.left = Math.round(x) + "px"; pop.style.top = Math.round(Math.max(m, y)) + "px";
  }
  function ouvrir(el, pin) {
    clearTimeout(minuteur);
    var t = document.getElementById("chg-" + el.getAttribute("data-chg"));
    if (!t) return;
    if (cible !== el) {
      if (cible) cible.classList.remove("chg-actif");
      pop.innerHTML = "";
      pop.appendChild(t.content.cloneNode(true));
      if (etroit()) {
        var x = document.createElement("button");
        x.type = "button"; x.className = "chg-fermer"; x.setAttribute("aria-label", "✕"); x.textContent = "✕";
        x.addEventListener("click", fermer);
        pop.insertBefore(x, pop.firstChild);
      }
      cible = el; el.classList.add("chg-actif");
    }
    epingle = epingle || !!pin;
    pop.hidden = false; pop.scrollTop = 0;
    placer();
  }
  function fermer() {
    clearTimeout(minuteur);
    pop.hidden = true; epingle = false;
    if (cible) cible.classList.remove("chg-actif");
    cible = null;
  }
  function fermerBientot() { if (epingle) return; clearTimeout(minuteur); minuteur = setTimeout(fermer, 180); }

  noms.forEach(function (el) {
    if (survolPossible) {
      el.addEventListener("mouseenter", function () { ouvrir(el, false); });
      el.addEventListener("mouseleave", fermerBientot);
    }
    el.addEventListener("click", function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      if (cible === el && epingle) fermer(); else ouvrir(el, true);
    });
    el.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); if (cible === el && epingle) fermer(); else ouvrir(el, true); }
    });
  });
  pop.addEventListener("mouseenter", function () { clearTimeout(minuteur); });
  pop.addEventListener("mouseleave", fermerBientot);
  pop.addEventListener("click", function (ev) { ev.stopPropagation(); });
  document.addEventListener("click", function () { if (!pop.hidden) fermer(); });
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && !pop.hidden) { var c = cible; fermer(); if (c) c.focus(); } });
  window.addEventListener("resize", placer);
  window.addEventListener("scroll", function () { if (!pop.hidden && !etroit()) { if (epingle) placer(); else fermer(); } }, { passive: true });
})();
