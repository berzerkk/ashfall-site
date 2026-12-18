// Prépare les données du nouveau wiki et du nouveau créateur de build à partir des données du jeu (ashfall-godot/site),
// en LECTURE SEULE : on les lit, on écrit seulement dans site (donnees/ et media/wiki/).
// Usage : node outils/wiki/preparer.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import { RACINE, SITE as DST, OFFICIEL as SRC, verifierOfficiel } from '../chemins.mjs';
import { progression } from './progression.mjs';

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
const classesAccueil = {};
let permaliensFr = null; // noms français utiles aux permaliens (voir l'écriture de builder.json) // langue -> classes du jeu (nom, rôle, description, passif, icône) pour l'accueil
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
    // zones : présence en campagne, niveaux qui utilisent le tracé, vue du Codex (comme le wiki)
    if (e.zone) o.zone = e.zone;
    if (e.overview) o.vue = icone(e.overview);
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
  // permaliens des affixes et corruptions : tirés des noms français, gardés dans chaque langue (le wiki n'a pas à
  // télécharger en plus les données françaises du créateur)
  if (L === 'fr') { const I = B.items || {}, noms = l => (l || []).map(x => ({ name: x.name }));
    permaliensFr = { items: { pools: Object.fromEntries(Object.entries(I.pools || {}).map(([k, l]) => [k, noms(l)])), corruption: noms(I.corruption), glitch: noms(I.glitch) }, labels: { stats: (B.labels && B.labels.stats) || {} } };
  } else B.fr = permaliensFr;
  fs.writeFileSync(path.join(dossier, 'builder.json'), JSON.stringify(B));
  classesAccueil[L] = B.classes;
  console.log(L, cat.gameVersion, entrees.length, 'entrées');
}
let copiees = 0, manquantes = [];
for (const rel of icones) {
  const a = path.join(SRC, 'wiki', rel), b = path.join(DST, 'media/wiki', rel);
  if (!fs.existsSync(a)) { manquantes.push(rel); continue; }
  fs.mkdirSync(path.dirname(b), { recursive: true });
  if (!fs.existsSync(b) || !fs.readFileSync(a).equals(fs.readFileSync(b))) fs.copyFileSync(a, b);
  copiees++;
}
// images générées qui ne servent plus (icônes refaites sous un autre nom, rubriques retirées du wiki) : supprimées.
// icon/ (dessins de repli du wiki) est gardé entier : le créateur et le wiki y prennent aussi des icônes par leur nom.
let retirees = 0;
for (const dossier of ['gen', 'map-overviews']) {
  const racine = path.join(DST, 'media/wiki', dossier);
  if (!fs.existsSync(racine)) continue;
  const voir = d => { for (const x of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, x.name);
    if (x.isDirectory()) { voir(p); if (!fs.readdirSync(p).length) fs.rmdirSync(p); }
    else if (!icones.has(path.relative(path.join(DST, 'media/wiki'), p).split(path.sep).join('/'))) { fs.rmSync(p); retirees++; }
  } };
  voir(racine);
}
console.log(`${copiees} icônes copiées, ${manquantes.length} manquantes`, manquantes.slice(0, 5), `; ${retirees} retirées`);

// Accueil (js/main.js) : textes et icônes des classes repris du jeu, dans chaque langue (bloc CLASSES et TRADUCTIONS).
{
  const f = path.join(DST, 'js/main.js'); let js = fs.readFileSync(f, 'utf8');
  const a = js.indexOf('var CLASSES = ') + 'var CLASSES = '.length, b = js.indexOf('\n  ];', a) + 4;
  const CL = JSON.parse(js.slice(a, b)), parId = l => Object.fromEntries(classesAccueil[l].map(c => [c.id, c]));
  const fr = parId('fr');
  for (const c of CL) {
    const g = fr[c.id]; if (!g) { console.log('  accueil : classe absente du jeu ' + c.id); continue; }
    Object.assign(c, { name: g.name, role: g.role, desc: g.desc, passive: [g.passive && g.passive.name || '', g.passive && g.passive.desc || ''] });
    if (g.icon) c.icon = g.icon; // media/wiki/gen/class/… (icônes de classe du jeu)
  }
  const ind = JSON.stringify(CL, null, 2).replace(/\n/g, '\n  ');
  js = js.slice(0, a) + ind + js.slice(b);
  const m = /var TRADUCTIONS = (\{.*\});\n/.exec(js), TR = JSON.parse(m[1]);
  for (const L of Object.keys(TR)) {
    if (!classesAccueil[L]) continue;
    const g = parId(L);
    for (const c of CL) if (g[c.id]) TR[L].classes[c.id] = [g[c.id].name, g[c.id].role, g[c.id].desc, g[c.id].passive && g[c.id].passive.name || '', g[c.id].passive && g[c.id].passive.desc || ''];
  }
  js = js.replace(m[0], () => 'var TRADUCTIONS = ' + JSON.stringify(TR) + ';\n');
  fs.writeFileSync(f, js);
}

// Page Progression du wiki : courbes calculées d'après les données exportées par le wiki (wiki/progression.json).
{
  const src = path.join(SRC, 'wiki/progression.json');
  if (fs.existsSync(src)) {
    const P = progression(JSON.parse(fs.readFileSync(src, 'utf8')));
    fs.writeFileSync(path.join(DST, 'donnees/progression.json'), JSON.stringify(P));
    console.log(`progression : ${P.sim.length} passes de zone simulées`);
  } else console.log('progression : ' + src + ' absent (refaire l\'export du wiki), page Progression inchangée');
}
