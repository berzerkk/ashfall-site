// Reprend dans site/ les fichiers publiés que produit le jeu (dossier site/ de ashfall-godot, seulement lu) :
//   - latest.json et latest.json.sig : manifeste de mise à jour lu par le jeu (scripts/boot.gd). Sans lui, plus de mises à jour ;
//   - news/feed.json et <langue>/news/feed.json : flux des actualités (écran titre du jeu, annonces Discord) ;
//   - media/og.jpg et media/shots/ : images des flux et des aperçus de partage.
// Usage : node outils/jeu.mjs (fait partie de npm run tout). S'arrête s'il manque un fichier indispensable.
import fs from 'node:fs';
import path from 'node:path';

import { SITE, OFFICIEL, verifierOfficiel } from './chemins.mjs';
import { LANGUES } from './partage.mjs';

verifierOfficiel();
const LIMITE = 25 * 1024 * 1024; // taille maximale d'un fichier chez Cloudflare
const OBLIG = ['latest.json', 'latest.json.sig', 'news/feed.json', 'media/og.jpg'];
for (const L of LANGUES) if (L !== 'fr') OBLIG.push(L + '/news/feed.json');
for (const f of OBLIG) if (!fs.existsSync(path.join(OFFICIEL, f))) { console.error('Arrêt : manque ' + path.join(OFFICIEL, f)); process.exit(1); }

const copies = OBLIG.map(f => [path.join(OFFICIEL, f), path.join(SITE, f)]);
const shots = path.join(OFFICIEL, 'media/shots');
for (const n of fs.readdirSync(shots)) if (fs.statSync(path.join(shots, n)).isFile()) copies.push([path.join(shots, n), path.join(SITE, 'media/shots', n)]);

let n = 0;
for (const [a, b] of copies) {
  if (fs.statSync(a).size > LIMITE) { console.error('Arrêt : plus de 25 Mo : ' + a); process.exit(1); }
  if (fs.existsSync(b) && fs.readFileSync(a).equals(fs.readFileSync(b))) continue;
  fs.mkdirSync(path.dirname(b), { recursive: true });
  fs.copyFileSync(a, b); n++;
}
// captures retirées côté jeu : retirées ici aussi
const garder = new Set(fs.readdirSync(shots));
for (const x of fs.readdirSync(path.join(SITE, 'media/shots'))) if (!garder.has(x)) { fs.rmSync(path.join(SITE, 'media/shots', x)); n++; }

// la version de l'accueil doit être celle du manifeste
const latest = JSON.parse(fs.readFileSync(path.join(SITE, 'latest.json'), 'utf8'));
const vAccueil = (/<p class="hero-kicker">Version ([\d.]+)<\/p>/.exec(fs.readFileSync(path.join(SITE, 'index.html'), 'utf8')) || [])[1];
console.log(`Fichiers du jeu : ${copies.length} vérifiés, ${n} mis à jour ; latest.json ${latest.version}.`);
if (vAccueil !== latest.version) console.warn(`Attention : l'accueil annonce la version ${vAccueil}, latest.json la ${latest.version}. Mettre à jour site/index.html, site/wiki.html et les traductions (README).`);
