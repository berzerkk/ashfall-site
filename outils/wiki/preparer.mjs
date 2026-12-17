// Prépare les données du nouveau wiki et du nouveau créateur de build à partir des données du jeu (ashfall-godot/site),
// en LECTURE SEULE : on les lit, on écrit seulement dans site (donnees/ et media/wiki/).
// Usage : node outils/wiki/preparer.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import { RACINE, SITE as DST, OFFICIEL as SRC, verifierOfficiel } from '../chemins.mjs';

verifierOfficiel();
const LANGUES = ['fr', 'en', 'es', 'de', 'it', 'pt-BR', 'ru', 'ko'];
const lireCat = l => JSON.parse(fs.readFileSync(path.join(SRC, 'wiki', l === 'fr' ? 'catalogue.json' : `catalogue.${l}.json`), 'utf8'));
const lireBuilder = l => { const ctx = {}; ctx.window = ctx; vm.runInNewContext(fs.readFileSync(path.join(SRC, l === 'fr' ? 'data/builder.js' : `data/${l}/builder.js`), 'utf8'), ctx); return ctx.ASHFALL_BUILDER; };

const plier = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const slugifier = s => plier(s).replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';

// icônes : chemins relatifs à wiki/ (catalogue) ou à la racine (builder) → copiés sous media/wiki/
const icones = new Set();
const icone = p => { if (!p) return null; const rel = p.replace(/^wiki\//, ''); icones.add(rel); return 'media/wiki/' + rel; };

const SANS = new Set(['images']);
const slugs = new Map(); // clé d'entrée -> slug, fixé par le français
{
  const vus = {};
  for (const e of lireCat('fr').entries) {
    if (SANS.has(e.section)) continue;
    const base = slugifier(e.data && e.data.id && !/^\d+$/.test(e.data.id) ? e.data.id : e.name);
    const pris = (vus[e.section] ||= new Set());
    let slug = base, n = 2;
    while (pris.has(slug)) slug = base + '-' + n++;
    pris.add(slug); slugs.set(e.key, slug);
  }
}
// portraits des monstres (rendus depuis les modèles 3D du jeu par outils/monstres) : media/wiki/monstres/<slug>.png
const PORTRAITS = path.join(RACINE, 'outils/monstres/sortie');
const portrait = (section, slug) => {
  if (section !== 'monsters') return null;
  const a = path.join(PORTRAITS, slug + '.png');
  const b = path.join(DST, 'media/wiki/monstres', slug + '.png');
  if (!fs.existsSync(a)) return fs.existsSync(b) ? 'media/wiki/monstres/' + slug + '.png' : null; // pas refait : on garde celui du site
  fs.mkdirSync(path.dirname(b), { recursive: true });
  if (!fs.existsSync(b) || fs.statSync(b).size !== fs.statSync(a).size) fs.copyFileSync(a, b);
  // version grande (ouverte en cliquant sur le portrait de la fiche)
  const ag = path.join(PORTRAITS, 'grand', slug + '.png'), bg = path.join(DST, 'media/wiki/monstres/grand', slug + '.png');
  if (fs.existsSync(ag)) { fs.mkdirSync(path.dirname(bg), { recursive: true }); if (!fs.existsSync(bg) || fs.statSync(bg).size !== fs.statSync(ag).size) fs.copyFileSync(ag, bg); }
  return 'media/wiki/monstres/' + slug + '.png';
};
const parcourir = x => { if (Array.isArray(x)) x.forEach(parcourir); else if (x && typeof x === 'object') for (const k in x) { if (k === 'icon' && typeof x[k] === 'string') x[k] = icone(x[k]); else parcourir(x[k]); } };
// Statistiques sans nom dans les données du jeu : les infobulles officielles affichent leur code brut (« projLifePct: +61.1% »).
// On met à la place le nom déjà écrit pour le wiki (js/i18n/wiki.<langue>.js) ; un code sans nom est signalé.
const CODE = /\b[a-z]+[A-Z]\w*(?=\s*: [+\-−×\d])/g;
for (const L of LANGUES) {
  const cat = lireCat(L), B = lireBuilder(L);
  const entrees = [];
  for (const e of cat.entries) {
    if (SANS.has(e.section)) continue;
    const slug = slugs.get(e.key);
    if (!slug) throw new Error(L + ' : clé inconnue en français ' + e.key);
    const o = { s: e.section, slug, id: e.id, nom: e.name, desc: e.description || '', data: e.data };
    if (e.parent) o.parent = e.parent;
    if (e.parentId) o.parentId = e.parentId;
    const img = portrait(e.section, slug) || icone(e.image) || icone(e.fallbackImage);
    if (img) o.icone = img;
    if (e.fallbackImage && e.image) o.icone2 = icone(e.fallbackImage);
    if (e.unlockLevels) o.deblocage = e.unlockLevels;
    if (e.unlockDefault != null) o.deblocageDefaut = e.unlockDefault;
    if (e.supportUnlockLevel != null) o.niveauSupport = e.supportUnlockLevel;
    if (e.affixPools) o.pools = e.affixPools;
    entrees.push(o);
  }
  if (entrees.length !== slugs.size) throw new Error(L + ' : ' + entrees.length + ' entrées au lieu de ' + slugs.size);
  parcourir(B);
  const noms = fs.readFileSync(path.join(DST, 'js/i18n', `wiki.${L}.js`), 'utf8'), inconnus = new Set();
  for (const x of [...B.supports, ...B.skills]) if (x.tip) x.tip = x.tip.replace(CODE, k => { const m = new RegExp('\\b' + k + ':\\s*"([^"]+)"').exec(noms); if (!m) inconnus.add(k); return m ? m[1] : k; });
  if (inconnus.size) console.log('  ' + L + ' : statistiques sans nom (à ajouter dans js/i18n) : ' + [...inconnus].join(', '));
  const dossier = path.join(DST, 'donnees', L);
  fs.mkdirSync(dossier, { recursive: true });
  fs.writeFileSync(path.join(dossier, 'catalogue.json'), JSON.stringify({
    langue: L, version: cat.gameVersion, sections: cat.sections.filter(s => !SANS.has(s.id)).map(s => ({ id: s.id, nom: s.name, n: entrees.filter(e => e.s === s.id).length })),
    stats: cat.statLabels, tags: cat.tagLabels, emplacements: cat.slotLabels, genres: cat.kindLabels, entrees,
  }));
  fs.writeFileSync(path.join(dossier, 'builder.json'), JSON.stringify(B));
  console.log(L, cat.gameVersion, entrees.length, 'entrées');
}
let copiees = 0, manquantes = [];
for (const rel of icones) {
  const a = path.join(SRC, 'wiki', rel), b = path.join(DST, 'media/wiki', rel);
  if (!fs.existsSync(a)) { manquantes.push(rel); continue; }
  fs.mkdirSync(path.dirname(b), { recursive: true });
  if (!fs.existsSync(b) || fs.statSync(b).size !== fs.statSync(a).size) fs.copyFileSync(a, b);
  copiees++;
}
console.log(`${copiees} icônes copiées, ${manquantes.length} manquantes`, manquantes.slice(0, 5));
