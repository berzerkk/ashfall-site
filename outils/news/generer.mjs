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

// ── Survols « avant / après » des notes de version ─────────────────────────────────────────────────────────────────
// Données : <jeu>/site/data/changes/<version>.json (tools/patch_notes.mjs du jeu) — chaque élément de jeu modifié,
// ajouté ou retiré, avec ses lignes avant/après dans chaque langue. Dans les notes, un nom en gras qui est exactement
// celui d'un de ces éléments (dans la langue de la page) reçoit une fiche au survol (au toucher sur mobile : js/news.js).
const CHG = {};
function changements(ver) {
  if (!(ver in CHG)) { const f = path.join(OFF, 'data', 'changes', ver + '.json'); CHG[ver] = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; }
  return CHG[ver];
}
let ICONES = null; // « rubrique/permalien » → icône du wiki du site (donnees/fr/catalogue.json)
function icone(x) {
  if (!ICONES) {
    ICONES = new Map(); const f = path.join(SITE, 'donnees', 'fr', 'catalogue.json');
    if (fs.existsSync(f)) for (const e of JSON.parse(fs.readFileSync(f, 'utf8')).entrees) if (e.icone) ICONES.set(e.s + '/' + e.slug, e.icone);
  }
  if (!x.wiki) return null;
  const [p, ancre] = x.wiki.split('#');
  return ICONES.get(x.sec + '/' + (ancre ? ancre.slice(2) : p.split('/')[1])) || null;
}
const cleNom = t => String(t).normalize('NFC').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/[’ʼ]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
const MAX_LIGNES = 14;
function carte(x, ui, L, racine) {
  const ico = icone(x), lignes = x.lignes || [];
  const etat = { mod: ui.mod, nouveau: ui.nouveau, retire: ui.retire }[x.etat];
  let h = `<div class="chg-carte chg-${x.etat}"><div class="chg-tete">${ico ? `<img class="chg-ico" src="${racine + ico}" alt="" loading="lazy">` : ''}`
    + `<div class="chg-titre"><div class="chg-nom">${echap(x.nom)}</div><div class="chg-sous">${echap(x.sous || '')}</div></div><span class="chg-etat">${echap(etat)}</span></div>`;
  if (x.ancien) h += `<p class="chg-ancien">${echap(ui.renomme.replace('{n}', x.ancien))}</p>`;
  const chiffres = lignes.filter(r => !r.t), textes = lignes.filter(r => r.t);
  const vus = chiffres.slice(0, MAX_LIGNES), reste = chiffres.length - vus.length;
  if (vus.length) {
    h += '<ul class="chg-lignes">' + vus.map(r => {
      const lab = r.l ? `<span class="chg-lab">${echap(r.l)}</span>` : '';
      if (x.etat === 'nouveau' || r.a == null) return `<li>${lab}<span class="chg-b">${echap(r.b)}</span>${x.etat === 'nouveau' ? '' : ` <span class="chg-tag">${echap(ui.nouveau)}</span>`}</li>`;
      if (r.b == null) return `<li>${lab}<span class="chg-a">${echap(r.a)}</span> <span class="chg-tag chg-tag-r">${echap(ui.retire)}</span></li>`;
      return `<li>${lab}<span class="chg-a">${echap(r.a)}</span><span class="chg-fl" aria-hidden="true">→</span><span class="chg-b">${echap(r.b)}</span></li>`;
    }).join('') + '</ul>';
    if (reste > 0) h += `<p class="chg-plus">${echap(ui.plus.replace('{n}', reste))}</p>`;
  }
  for (const r of textes.slice(0, 3)) {
    h += `<div class="chg-texte"><span class="chg-lab">${echap(r.l || '')}</span>`
      + (r.a != null && x.etat !== 'nouveau' ? `<p class="chg-a"><span class="chg-mini">${echap(ui.avant)}</span>${echap(r.a)}</p>` : '')
      + (r.b != null ? `<p class="chg-b">${x.etat !== 'nouveau' ? `<span class="chg-mini">${echap(ui.apres)}</span>` : ''}${echap(r.b)}</p>` : '') + '</div>';
  }
  if (x.wiki) h += `<a class="chg-wiki" href="${racine}${dossierL(L)}wiki/${x.wiki}">${echap(ui.wiki)} →</a>`;
  return h + '</div>';
}
// pose les survols sur les noms en gras de `html` (notes de la version `ver`) ; les fiches vont dans `fiches`
function survols(html, ver, L, racine, fiches) {
  const C = changements(ver), liste = C && C.langs && (C.langs[L] || C.langs.en);
  if (!liste || !liste.length) return html;
  const ui = (C.ui && (C.ui[L] || C.ui.en)) || {};
  const parNom = new Map();
  for (const x of liste) for (const n of [x.nom, x.ancien]) if (n) { const k = cleNom(n); if (!parNom.has(k)) parNom.set(k, []); if (!parNom.get(k).includes(x)) parNom.get(k).push(x); }
  return html.replace(/<strong>([^<]{2,80})<\/strong>/g, (m, t) => {
    const xs = parNom.get(cleNom(t));
    if (!xs) return m;
    const cle = ver + '|' + cleNom(t);
    let i = fiches.cles.indexOf(cle);
    if (i < 0) { i = fiches.cles.length; fiches.cles.push(cle); fiches.html.push(xs.slice(0, 4).map(x => carte(x, ui, L, racine)).join('')); }
    fiches.n++;
    return `<strong class="chg" tabindex="0" role="button" aria-haspopup="dialog" data-chg="${i}">${t}</strong>`;
  });
}
const gabarits = fiches => fiches.html.map((h, i) => `<template id="chg-${i}">${h}</template>`).join('\n');

// Les correctifs (0.14.1, 0.13.2…) n'ont pas de page officielle, seulement des notes dans le journal des changements
// (data/<langue>/changelog.js). On les ajoute au bas de la page de leur version (0.14.1 → page 0.14.0), ancre #v0-14-1.
const echap = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const mef = t => echap(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>');
function correctifs(L, fichier, src, racine, fiches) {
  const m = /^(\d+)-(\d+)-0\.html$/.exec(fichier), f = path.join(OFF, 'data', dossierL(L), 'changelog.js');
  if (!m || !fs.existsSync(f)) return '';
  const c = {}; c.window = c; vm.runInNewContext(fs.readFileSync(f, 'utf8'), c);
  return (c.ASHFALL_LOG || []).filter(v => { const [a, b, z] = v.ver.split('.'); return a === m[1] && b === m[2] && z !== '0' && !fs.existsSync(path.join(src, v.ver.replace(/\./g, '-') + '.html')); })
    .map(v => `<div class="post-notes post-correctif" id="v${v.ver.replace(/\./g, '-')}"><h2>${echap(v.ver)} · ${mef(v.title)}</h2>${v.intro ? `<p>${mef(v.intro)}</p>` : ''}<div class="ver-body">` +
      survols((v.groups || []).map(g => `<h4>${mef(g.title)}</h4><ul>${g.items.map(i => `<li>${mef(i)}</li>`).join('')}</ul>`).join(''), v.ver, L, racine, fiches) + '</div></div>').join('\n');
}
let total = 0, nbCorrectifs = 0, nbSurvols = 0;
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
      let texte = s.slice(debut + '<div class="wrap post-body">'.length, nav);
      // survols avant/après sur les notes de version de la page (pas sur la présentation au-dessus)
      const fiches = { cles: [], html: [], n: 0 }, ver = f.replace(/\.html$/, '').replace(/-/g, '.');
      const notes = texte.indexOf('<div class="post-notes"');
      if (notes >= 0) texte = texte.slice(0, notes) + survols(texte.slice(notes), ver, L, racine, fiches);
      const patchs = correctifs(L, f, src, racine, fiches); nbCorrectifs += (patchs.match(/post-correctif/g) || []).length;
      nbSurvols += fiches.n;
      const navHtml = s.slice(nav, s.indexOf('</nav>', nav) + 6);
      const boutons = actions.replace(/class="btn ghost"/g, 'class="btn btn-dark"').replace(/class="btn"/g, 'class="btn btn-red"');
      corps = `<article class="news-art">
  <header class="news-hero">${heroImg ? `<img class="news-couv" src="${image(heroImg, racine)}" alt="">` : ''}<div class="news-voile"></div>
    <div class="wrap news-tete"><p class="news-sur">${surtitre}</p><h1>${h1}</h1><p class="news-chapo">${chapo}</p><div class="news-actions">${contenu(boutons, racine)}</div></div>
  </header>
  <div class="wrap news-corps">${contenu(texte, racine)}${patchs}${contenu(navHtml, racine)}</div>
</article>${fiches.html.length ? '\n' + gabarits(fiches) : ''}`;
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
console.log(`${total} pages d'actualités générées, ${nbCorrectifs} correctifs ajoutés, ${nbSurvols} noms avec survol avant/après ; ${copiees} images, ${manquantes.length} manquante(s)`, manquantes.slice(0, 5));
