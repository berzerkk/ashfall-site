// Pages fixes du wiki : une page HTML déjà rendue par adresse du wiki et par langue
//   site/wiki/<rubrique>.html, site/wiki/<rubrique>/<permalien>.html (français), site/<langue>/wiki/… (autres langues),
//   plus wiki/recherche.html et wiki/404.html (adresse inconnue du wiki, servie par Cloudflare avec le statut 404).
// Le rendu est celui du navigateur (js/wiki-donnees.js et js/wiki-rendu.js, exécutés ici sous Node), dans l'habillage de
// <langue>/wiki.html : titre, description, adresse canonique et hreflang propres à chaque page. Les moteurs de recherche
// lisent ainsi chaque fiche à sa propre adresse ; dans le navigateur, js/wiki.js prend le relais sans recharger.
// Ne lit que site/ (js, donnees) : tourne aussi sur la machine de déploiement (voir outils/construire.mjs).
// Les fichiers produits ne sont pas versionnés (.gitignore).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import { SITE } from '../chemins.mjs';
import { LANGUES, balisesPartage } from '../partage.mjs';

const dossierL = L => (L === 'fr' ? '' : L + '/');
const attr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const texte = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const court = (t, n = 158) => (t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t);

// Le moteur du wiki dans un contexte isolé, pour une langue
function moteur(L) {
  const ctx = { console }; ctx.window = ctx; vm.createContext(ctx);
  const fichiers = ['js/wiki-donnees.js', 'js/i18n/wiki.fr.js', ...(L === 'fr' ? [] : [`js/i18n/wiki.${L}.js`]), 'js/wiki-rendu.js'];
  for (const f of fichiers) vm.runInContext(fs.readFileSync(path.join(SITE, f), 'utf8'), ctx, { filename: f });
  const lire = f => JSON.parse(fs.readFileSync(path.join(SITE, 'donnees', L, f), 'utf8'));
  const WK = ctx.WK;
  WK.setLangue(L);
  const DB = WK.construire(lire('catalogue.json'), lire('builder.json'));
  const R = WK.R;
  R.init(DB);
  R.racine = L === 'fr' ? '' : '../'; // relatif à <base href="/<langue>/">
  R.base = '/' + dossierL(L) + 'wiki/'; R.urlAccueil = '/' + dossierL(L) + 'wiki';
  return { WK, DB, R, T: WK.t };
}

/** Écrit les pages ; accueil : réécrit aussi <langue>/wiki.html avec l'accueil déjà rendu (déploiement seulement,
 *  pour ne pas modifier les fichiers versionnés en local). Renvoie les adresses à indexer ({ L, page }). */
export function pagesWiki({ accueil = false } = {}) {
  const PROG = JSON.parse(fs.readFileSync(path.join(SITE, 'donnees/progression.json'), 'utf8'));
  const adresses = [];
  let n = 0;
  for (const L of LANGUES) {
    const { WK, DB, R, T } = moteur(L);
    const retro = R.calculerRetro();
    const fShell = path.join(SITE, dossierL(L), 'wiki.html');
    const brut = fs.readFileSync(fShell, 'utf8');
    // contenu d'attente de la page (chargement, noscript) : gardé pour les pages rendues par le navigateur
    const attente = ((/<main class="wk-main" id="wk-app"[^>]*>([\s\S]*?)<\/main>/.exec(brut) || [])[1] || '').replace(/data-route="[^"]*"/, '');
    const shell = brut.replace(/\s*<main class="wk-main" id="wk-app"[^>]*>[\s\S]*?<\/main>/, '\n    <main class="wk-main" id="wk-app" tabindex="-1"></main>');
    const descWiki = (/<meta name="description" content="([^"]*)"/.exec(shell) || [])[1] || '';
    const racine = path.join(SITE, dossierL(L), 'wiki');
    fs.rmSync(racine, { recursive: true, force: true });

    function ecrire(route, { titre, description, contenu, k = null, indexer = true, fichier = null }) {
      const titreComplet = titre + ' — ' + T('titreSuffixe');
      const page = route ? 'wiki/' + route : 'wiki.html';
      let h = shell
        .replace(/data-page="[^"]*"/, `data-page="${page}"`)
        .replace(/<title>[^<]*<\/title>/, `<title>${attr(titreComplet)}</title>`)
        .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${attr(description)}">` + (indexer ? '' : '\n<meta name="robots" content="noindex">'))
        .replace(/<!--partage-->[\s\S]*?<!--\/partage-->/, () => indexer ? balisesPartage({ langue: L, page, titre: titreComplet, description }) : '')
        .replace(/(<nav class="wk-side" id="wk-side"[^>]*>)[\s\S]*?(<\/nav>)/, (m, a, b) => a + R.menu(k) + b)
        .replace(/(<span class="wk-v" id="wk-v"[^>]*>)[^<]*/, (m, a) => a + 'v' + DB.version)
        .replace('<main class="wk-main" id="wk-app" tabindex="-1"></main>', () => `<main class="wk-main" id="wk-app" tabindex="-1"${contenu == null ? '' : ` data-route="${attr(route)}"`}>${contenu == null ? attente : contenu}</main>`);
      const f = fichier || path.join(racine, route + '.html');
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, h);
      if (indexer) adresses.push({ L, page });
      n++;
    }

    if (accueil) ecrire('', { titre: T('accueil'), description: descWiki, contenu: R.accueil(), fichier: fShell });
    else adresses.push({ L, page: 'wiki.html' });
    // rubriques et fiches
    for (const s of WK.SECTIONS) {
      const S = DB.sec[s.k];
      if (!S.list.length) continue;
      ecrire(s.k, { titre: S.nom, description: court(`${S.nom} (${S.list.length}) — ${descWiki}`), contenu: R.pageListe(s.k, {}), k: s.k });
      for (const e of S.list) {
        if (R.pageDe(e)) continue; // talents et talents de classe : décrits dans la page de leur arbre ou de leur classe
        const resume = texte(R.resume(e)) || texte(e.desc);
        const description = court(resume ? `${e.nom} : ${resume}` : `${e.nom} — ${S.sing}. ${descWiki}`);
        ecrire(s.k + '/' + e.slug, { titre: e.nom + ' — ' + S.nom, description, contenu: R.pageEntite(e, retro), k: s.k });
      }
    }
    // pages de synthèse
    ecrire('deblocages', { titre: T('deblocagesTitre'), description: court(texte(T('deblocagesIntro')) || descWiki), contenu: R.pageDeblocages({}), k: 'deblocages' });
    ecrire('deblocage-supports', { titre: T('debSupportsTitre'), description: descWiki, contenu: R.pageDeblocageSupports(), k: 'deblocage-supports' });
    ecrire('progression', { titre: T('progTitre'), description: court(texte(T('progIntro')) || descWiki), contenu: R.pageProgression(PROG), k: 'progression' });
    // recherche (le contenu dépend de ?q=, rendu par le navigateur) et adresse inconnue
    ecrire('recherche', { titre: T('recherche'), description: descWiki, contenu: null, indexer: false });
    ecrire('404', { titre: T('introuvable'), description: descWiki, contenu: null, indexer: false });
  }
  console.log(`wiki : ${n} pages fixes écrites (${LANGUES.length} langues)`);
  return adresses;
}

