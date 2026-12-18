// Génère les pages traduites du site : site/<langue>/{index,wiki,createur}.html
// à partir des pages françaises (sources) et de outils/i18n/traductions/<langue>.json :
//   { "commun": { "texte français": "traduction", ... }, "index.html": {...}, "wiki.html": {...}, "createur.html": {...} }
// Une clé est le contenu exact (HTML compris) d'un élément, ou la valeur exacte d'un attribut (alt, title, content…).
// On remplace « >clé< » et « ="clé" » ; les clés introuvables sont signalées.
// Les chemins des fichiers (css/, js/, media/, donnees/) reçoivent « ../ » ; les liens entre pages restent dans la langue.
// Usage : node outils/i18n/generer.mjs   (option --strict : échoue s'il reste des clés introuvables)
import fs from 'node:fs';
import path from 'node:path';

import { RACINE, SITE, OFFICIEL, verifierOfficiel } from '../chemins.mjs';
import { poserPartage } from '../partage.mjs';

verifierOfficiel();
const TRAD = path.join(RACINE, 'outils/i18n/traductions');
const PAGES = ['index.html', 'wiki.html', 'createur.html', '404.html'];
const LANGUES = ['en', 'es', 'de', 'it', 'pt-BR', 'ru', 'ko'];
const strict = process.argv.includes('--strict');

const echapper = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let erreurs = 0;
// balises de partage des pages françaises (sources) : remises à jour depuis leur titre et leur description
const SANS_PARTAGE = new Set(['404.html']); // page d'erreur : ni aperçu, ni adresse canonique
for (const p of PAGES.filter(p => !SANS_PARTAGE.has(p))) {
  const f = path.join(SITE, p), h = fs.readFileSync(f, 'utf8'), n = poserPartage(h, { langue: 'fr', page: p });
  if (n !== h) fs.writeFileSync(f, n);
}
for (const L of LANGUES) {
  const f = path.join(TRAD, L + '.json');
  const t = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
  fs.mkdirSync(path.join(SITE, L), { recursive: true });
  for (const p of PAGES) {
    let h = fs.readFileSync(path.join(SITE, p), 'utf8');
    h = h.replace(/<html lang="fr" data-root="" data-page="([^"]+)">/, `<html lang="${L}" data-root="../" data-page="$1">`);
    // pages à <base href="/"> (wiki, page d'erreur) : la base devient le dossier de la langue
    h = h.replace('<base href="/">', `<base href="/${L}/">`);
    // chemins de fichiers : un niveau plus haut
    h = h.replace(/(\s(?:src|href|poster|data-src|data-full|data-mot-src)=")((?:css|js|media|donnees)\/)/g, '$1../$2');
    h = h.replace(/url\((['"]?)((?:css|js|media|donnees)\/)/g, 'url($1../$2');
    // srcset des vignettes : refait par outils/images.mjs (lancé après) à partir de src, juste dans chaque langue
    h = h.replace(/\s(?:srcset|sizes)="[^"]*"/g, '');
    const dico = { ...(t.commun || {}), ...(t[p] || {}) };
    // les clés les plus longues d'abord, pour ne pas casser une phrase qui en contient une plus courte
    const cles = Object.keys(dico).sort((a, b) => b.length - a.length);
    const absentes = [];
    for (const k of cles) {
      const v = dico[k];
      if (typeof v !== 'string' || !v) continue;
      const re = new RegExp('(>\\s*)' + echapper(k) + '(\\s*<)|(=")' + echapper(k) + '(")', 'g');
      let n = 0;
      h = h.replace(re, (m, a, b, c, d) => { n++; return a !== undefined ? a + v + b : c + v.replace(/"/g, '&quot;') + d; });
      if (!n && !(t.commun && k in t.commun && !(t[p] && k in t[p]))) absentes.push(k);
    }
    // couvertures des actualités : le texte est dans l'image. On prend la version officielle de la langue, sinon l'anglaise
    // (comme la liste des actualités), sinon la française. Images lues dans les données du jeu (ashfall-godot/site), copiées dans media/img/.
    h = h.replace(/media\/img\/(cover_\d+_\d+)_1280\.webp/g, (m, nom) => {
      for (const l of [L, 'en']) {
        const n = `${nom}_${l}_1280.webp`, src = path.join(OFFICIEL, 'media/shots', n), dst = path.join(SITE, 'media/img', n);
        if (!fs.existsSync(src)) continue;
        if (!fs.existsSync(dst) || fs.statSync(dst).size !== fs.statSync(src).size) fs.copyFileSync(src, dst);
        return 'media/img/' + n;
      }
      return m;
    });
    if (!SANS_PARTAGE.has(p)) h = poserPartage(h, { langue: L, page: p });
    fs.writeFileSync(path.join(SITE, L, p), h);
    if (absentes.length) { erreurs += absentes.length; console.log(`${L}/${p} : ${absentes.length} clé(s) introuvable(s) :`, absentes.slice(0, 5).map(x => x.slice(0, 60))); }
  }
  console.log(L, 'ok', Object.keys(t).length ? '' : '(aucune traduction encore : copie française)');
}
if (strict && erreurs) process.exit(1);
