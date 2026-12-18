// Pages d'actualités de la maquette mixte, dans les 8 langues, au format du site officiel (une page par version + la liste).
// Le contenu (titres, textes, notes de version, images) est repris des pages générées par le jeu (ashfall-godot/site/news), LU SEULEMENT ;
// l'habillage (en-tête, pied, styles) est celui de notre site, pris dans nos pages d'accueil déjà traduites.
// Sorties : site/news/*.html (français) et site/<langue>/news/*.html ; images dans media/news/.
// À lancer après outils/i18n/generer.mjs (il lit les accueils traduits).  Usage : node outils/news/generer.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import { SITE, OFFICIEL as OFF, verifierOfficiel } from '../chemins.mjs';
import { poserPartage } from '../partage.mjs';

verifierOfficiel();
const LANGUES = ['fr', 'en', 'es', 'de', 'it', 'pt-BR', 'ru', 'ko'];
const dossierL = L => (L === 'fr' ? '' : L + '/');

const entre = (s, debut, fin, depuis = 0) => { const a = s.indexOf(debut, depuis); if (a < 0) return null; const b = s.indexOf(fin, a + debut.length); return b < 0 ? null : s.slice(a + debut.length, b); };
const images = new Set();
// image officielle « ../media/shots/x » → notre « media/news/x » (copiée), relative à la page
function image(src, racine) {
  const m = /^(?:\.\.\/)+media\/shots\/(.+)$/.exec(src || '');
  if (!m) return src;
  let nom = m[1];
  const webp = nom.replace(/\.(jpe?g|png)$/i, '_1280.webp');
  if (webp !== nom && fs.existsSync(path.join(OFF, 'media/shots', webp))) nom = webp; // version allégée si elle existe
  images.add(nom);
  return racine + 'media/news/' + nom;
}
// liens du contenu officiel → nos pages
function lien(h) {
  return h.replace(/wiki\/index\.html$/, 'wiki.html').replace(/^\.\.\/wiki\/$/, '../wiki.html').replace(/builder\.html$/, 'createur.html');
}
function contenu(html, racine) {
  return html
    .replace(/\s(src)="([^"]+)"/g, (m, a, v) => ` ${a}="${image(v, racine)}"`)
    .replace(/\sdata-full="[^"]*"/g, '')
    .replace(/\shref="([^"]+)"/g, (m, v) => ` href="${lien(v)}"`);
}

// en-tête et pied de notre accueil (déjà traduits), recalés d'un dossier plus bas
function habillage(L) {
  const acc = fs.readFileSync(path.join(SITE, dossierL(L), 'index.html'), 'utf8');
  const a = acc.indexOf('<div class="le">'), b = acc.indexOf('</header>\n</div>', a) + '</header>\n</div>'.length;
  const c = acc.lastIndexOf('<div class="le">\n<footer'), d = acc.indexOf('</footer>\n</div>', c) + '</footer>\n</div>'.length;
  const tete = acc.slice(0, acc.indexOf('<body'));
  const recale = s => s.replace(/\s(href|src)="([^"]*)"/g, (m, at, v) => {
    if (/^(?:[a-z]+:|\/\/)/i.test(v)) return m;
    if (v === '#') return ` ${at}="../index.html"`;
    if (v.startsWith('#')) return ` ${at}="../index.html${v}"`;
    if (v.startsWith('news/')) return ` ${at}="${v.slice(5)}"`;
    return ` ${at}="../${v}"`;
  });
  let entete = recale(acc.slice(a, b)), pied = recale(acc.slice(c, d));
  // dans les actualités, « Actualités » mène à la liste des actualités
  entete = entete.replace(/<a href="\.\.\/index\.html#actus">([^<]*)<\/a>/, '<a href="index.html" aria-current="page">$1</a>');
  const lienNoscript = /<link rel="stylesheet" href="([^"]*)polices\.css">/.exec(tete);
  return { entete, pied, maquette: /<body data-maquette/.test(acc), polices: !!lienNoscript };
}

function page(L, { titre, description, page: nomPage, corps, h }) {
  const racine = L === 'fr' ? '../' : '../../';
  return `<!DOCTYPE html>
<html lang="${L}" data-root="${racine}" data-page="news/${nomPage}">
<head>
<meta charset="utf-8">
<script src="${racine}js/langue.js"></script>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titre}</title>
<meta name="description" content="${description}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800;900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${racine}css/style.css">
<link rel="stylesheet" href="${racine}css/entete-pied.css">
${h.polices ? `<link rel="stylesheet" href="${racine}css/polices.css">\n` : ''}<link rel="stylesheet" href="${racine}css/news.css">
<link rel="icon" href="${racine}media/favicon.svg" type="image/svg+xml">
<link rel="icon" href="${racine}media/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${racine}media/apple-touch-icon.png">
</head>
<body${h.maquette ? ' data-maquette' : ''} class="page-news">
${h.entete}
${corps}
${h.pied}
<script src="${racine}js/news.js"></script>
${h.polices ? `<script src="${racine}js/polices.js"></script>\n` : ''}</body>
</html>
`;
}

// Les correctifs (0.14.1, 0.13.2…) n'ont pas de page officielle, seulement des notes dans le journal des changements
// (data/<langue>/changelog.js). On les ajoute au bas de la page de leur version (0.14.1 → page 0.14.0), ancre #v0-14-1.
const echap = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const mef = t => echap(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>');
function correctifs(L, fichier, src) {
  const m = /^(\d+)-(\d+)-0\.html$/.exec(fichier), f = path.join(OFF, 'data', dossierL(L), 'changelog.js');
  if (!m || !fs.existsSync(f)) return '';
  const c = {}; c.window = c; vm.runInNewContext(fs.readFileSync(f, 'utf8'), c);
  return (c.ASHFALL_LOG || []).filter(v => { const [a, b, z] = v.ver.split('.'); return a === m[1] && b === m[2] && z !== '0' && !fs.existsSync(path.join(src, v.ver.replace(/\./g, '-') + '.html')); })
    .map(v => `<div class="post-notes post-correctif" id="v${v.ver.replace(/\./g, '-')}"><h2>${echap(v.ver)} · ${mef(v.title)}</h2>${v.intro ? `<p>${mef(v.intro)}</p>` : ''}<div class="ver-body">` +
      (v.groups || []).map(g => `<h4>${mef(g.title)}</h4><ul>${g.items.map(i => `<li>${mef(i)}</li>`).join('')}</ul>`).join('') + '</div></div>').join('\n');
}
let total = 0, nbCorrectifs = 0;
for (const L of LANGUES) {
  const src = path.join(OFF, dossierL(L), 'news'), out = path.join(SITE, dossierL(L), 'news');
  if (!fs.existsSync(src)) { console.log(L, ': pas de pages officielles'); continue; }
  fs.mkdirSync(out, { recursive: true });
  const h = habillage(L), racine = L === 'fr' ? '../' : '../../';
  for (const f of fs.readdirSync(src).filter(f => f.endsWith('.html'))) {
    const s = fs.readFileSync(path.join(src, f), 'utf8');
    const titre = entre(s, '<title>', '</title>') || 'Ashfall';
    const description = (/<meta name="description" content="([^"]*)"/.exec(s) || [])[1] || '';
    let corps;
    if (f === 'index.html') {
      const sec = entre(s, '<section class="news-all">', '</section>');
      if (!sec) throw new Error(`${L}/news/index.html : liste introuvable`);
      // le titre de la liste (un h2 dans la page officielle) est le titre principal de notre page
      corps = `<main class="news-liste"><div class="wrap">${contenu(sec.replace(/^\s*<div class="wrap">/, '').replace(/<\/div>\s*$/, '').replace(/<h2>([\s\S]*?)<\/h2>/, '<h1>$1</h1>'), racine)}</div></main>`;
    } else {
      // fond du haut de page : la première capture de l'article (la couverture officielle contient déjà son titre en image)
      const heroImg = (/<figure class="ps-img">\s*<img src="([^"]*)"/.exec(s) || [])[1] || (/<div class="post-hero"><img src="([^"]*)"/.exec(s) || [])[1];
      const surtitre = entre(s, '<div class="eyebrow">', '</div>') || '';
      const h1 = entre(s, '<h1>', '</h1>') || '';
      const chapo = entre(s, '<p class="lead">', '</p>') || '';
      const actions = entre(s, '<div class="actions left">', '</div>') || '';
      const debut = s.indexOf('<div class="wrap post-body">'), nav = s.indexOf('<nav class="post-nav">', debut);
      if (debut < 0 || nav < 0) throw new Error(`${L}/news/${f} : contenu introuvable`);
      const texte = s.slice(debut + '<div class="wrap post-body">'.length, nav);
      const patchs = correctifs(L, f, src); nbCorrectifs += (patchs.match(/post-correctif/g) || []).length;
      const navHtml = s.slice(nav, s.indexOf('</nav>', nav) + 6);
      const boutons = actions.replace(/class="btn ghost"/g, 'class="btn btn-dark"').replace(/class="btn"/g, 'class="btn btn-red"');
      corps = `<article class="news-art">
  <header class="news-hero">${heroImg ? `<img class="news-couv" src="${image(heroImg, racine)}" alt="">` : ''}<div class="news-voile"></div>
    <div class="wrap news-tete"><p class="news-sur">${surtitre}</p><h1>${h1}</h1><p class="news-chapo">${chapo}</p><div class="news-actions">${contenu(boutons, racine)}</div></div>
  </header>
  <div class="wrap news-corps">${contenu(texte, racine)}${patchs}${contenu(navHtml, racine)}</div>
</article>`;
    }
    // aperçu de partage : couverture de l'article officiel (media/shots, publié avec le site), sinon l'image générale
    const ogImage = (/<meta property="og:image" content="([^"]*)"/.exec(s) || [])[1];
    const html = poserPartage(page(L, { titre, description, page: f, corps, h }), { langue: L, page: 'news/' + f, image: ogImage, type: f === 'index.html' ? 'website' : 'article' });
    fs.writeFileSync(path.join(out, f), html);
    total++;
  }
}
// images utilisées par les actualités
const dst = path.join(SITE, 'media/news');
fs.mkdirSync(dst, { recursive: true });
let copiees = 0, manquantes = [];
for (const nom of images) {
  const a = path.join(OFF, 'media/shots', nom), b = path.join(dst, nom);
  if (!fs.existsSync(a)) { manquantes.push(nom); continue; }
  if (!fs.existsSync(b) || fs.statSync(b).size !== fs.statSync(a).size) fs.copyFileSync(a, b);
  copiees++;
}
console.log(`${total} pages d'actualités générées, ${nbCorrectifs} correctifs ajoutés ; ${copiees} images, ${manquantes.length} manquante(s)`, manquantes.slice(0, 5));
