// Construction du site publié, à partir de ce qui est versionné dans site/ (aucune donnée du jeu n'est lue ici).
// Lancé par Wrangler avant chaque déploiement (wrangler.jsonc, « build ») avec --deploiement ; en local : npm run construire.
//   1. pages fixes du wiki (outils/wiki/pages.mjs) ;
//   2. plans du site pour les moteurs de recherche : sitemap.xml (index) et sitemap-<langue>.xml ;
//   3. --deploiement seulement (les fichiers versionnés ne sont pas modifiés en local) : accueil du wiki déjà rendu
//      dans <langue>/wiki.html.
// Durées de cache : site/_headers (versionné).
// Produits non versionnés : site/wiki/, site/<langue>/wiki/, site/sitemap*.xml (.gitignore).
import fs from 'node:fs';
import path from 'node:path';

import { SITE } from './chemins.mjs';
import { LANGUES, adresse } from './partage.mjs';
import { pagesWiki } from './wiki/pages.mjs';

const deploiement = process.argv.includes('--deploiement');
const dossierL = L => (L === 'fr' ? '' : L + '/');
const lister = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(n => n.isDirectory() ? lister(path.join(d, n.name)) : [path.join(d, n.name)]) : [];
const t0 = Date.now();

// 1. wiki
const adresses = pagesWiki({ accueil: deploiement });

// 2. plans du site
const pages = [];
for (const L of LANGUES) {
  for (const p of ['index.html', 'createur.html']) if (fs.existsSync(path.join(SITE, dossierL(L), p))) pages.push({ L, page: p });
  for (const f of fs.readdirSync(path.join(SITE, dossierL(L), 'news')).filter(f => f.endsWith('.html')).sort()) pages.push({ L, page: 'news/' + f });
}
const echapper = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const parLangue = {};
for (const a of [...pages, ...adresses]) (parLangue[a.L] ||= []).push(adresse(a.L, a.page));
parLangue.fr.push('https://play-ashfall.com/confidentialite');
for (const L of LANGUES) {
  fs.writeFileSync(path.join(SITE, `sitemap-${L}.xml`), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    parLangue[L].map(u => `<url><loc>${echapper(u)}</loc></url>`).join('\n') + '\n</urlset>\n');
}
fs.writeFileSync(path.join(SITE, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  LANGUES.map(L => `<sitemap><loc>https://play-ashfall.com/sitemap-${L}.xml</loc></sitemap>`).join('\n') + '\n</sitemapindex>\n');
console.log(`plans du site : ${Object.values(parLangue).reduce((n, l) => n + l.length, 0)} adresses`);

const total = lister(SITE).length;
console.log(`site : ${total} fichiers${total > 19000 ? ' — ATTENTION : proche de la limite de 20 000 fichiers de Cloudflare (offre gratuite)' : ''} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
