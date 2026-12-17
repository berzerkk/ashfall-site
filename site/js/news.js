/* Actualités : navigation du site (barre collée au défilement, menu burger), comme sur l'accueil. */
(function () {
  var nav = document.getElementById("nav"), burger = document.getElementById("burger");
  if (!nav) return;
  function colle() { nav.classList.toggle("colle", window.scrollY > 40); }
  window.addEventListener("scroll", colle, { passive: true }); colle();
  if (burger) burger.addEventListener("click", function () { nav.classList.toggle("ouvert"); });
  nav.querySelectorAll("nav a").forEach(function (a) { a.addEventListener("click", function () { nav.classList.remove("ouvert"); }); });
})();
