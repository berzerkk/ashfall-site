// Assemble la police Ashfall Hache à partir des formes vectorisées (svg/glyphes.json) : fichier .otf avec crénage.
// - lettres, chiffres, Œ et ponctuation : formes dessinées puis vectorisées ;
// - signes dérivés (: ; · ’ ' — – » ) ¡ ¿ “ ” „ " …) : fabriqués à partir des formes dessinées, pour qu'ils soient identiques ;
// - lettres accentuées (É È Ê Ë À Â Ä Î Ï Ô Ö Ù Û Ü Ÿ Ç Á Í Ó Ú Ì Ò, et Ñ Ã Õ avec le tilde) : lettre + accent, l'accent posé au-dessus du point le plus haut ;
// - minuscules : pour l'instant les mêmes formes que les majuscules (petites capitales à venir).
// Usage : node construire-police.mjs <glyphes.json> <sortie.otf> [dossier où écrire un SVG par caractère]
import fs from 'node:fs';
import path from 'node:path';
import opentype from 'opentype.js';
import { profil, ecart, crenage, ajouterKern } from './crenage.mjs';

const [SRC = 'svg/glyphes.json', OUT = 'Ashfall-essai.otf', DOSSIER_SVG] = process.argv.slice(2);
const { glyphes } = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const APPROCHE = 42; // espace de chaque côté d'un caractère, en unités (em = 1000, capitales = 700)
// Lettres en triangle : leurs pieds larges laissent déjà du vide au-dessus d'eux, on rapproche donc les voisines.
const APPROCHE_LETTRE = { A: 0, 'À': 0, 'Â': 0, 'Ä': 0 };
const ECART_ACCENT = 32; // espace entre le haut de la lettre et le bas de l'accent
const ECHELLE_ACCENT = 0.85; // sur les capitales, les accents sont un peu réduits pour ne pas monter trop haut

// ── outils sur les contours (repère police : y vers le haut) ──
const boite = cs => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  cs.flat().forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }); return { x0, x1, y0, y1 }; };
const deplace = (cs, dx, dy) => cs.map(b => b.map(([x, y]) => [Math.round(x + dx), Math.round(y + dy)]));
const miroir = cs => { const { x0, x1 } = boite(cs); return cs.map(b => b.map(([x, y]) => [x0 + x1 - x, y]).reverse()); }; // sens des contours conservé
const tourne = cs => { const { x0, x1, y0, y1 } = boite(cs); return cs.map(b => b.map(([x, y]) => [x0 + x1 - x, y0 + y1 - y])); }; // demi-tour (sens des contours conservé)
const etire = (cs, f) => { const { x0 } = boite(cs); return cs.map(b => b.map(([x, y]) => [Math.round(x0 + (x - x0) * f), y])); };
const forme = cs => { const b = boite(cs); return { contours: deplace(cs, -b.x0, 0), largeur: Math.round(b.x1 - b.x0) }; };
// bords de l'encre d'une forme entre deux hauteurs : [xmin, xmax], ou null
function tranche(cs, ya, yb) { let g = Infinity, d = -Infinity;
  for (let y = ya; y <= yb; y += 6) for (const b of cs) for (let i = 0; i < b.length; i++) {
    const [x0, y0] = b[i], [x1, y1] = b[(i + 1) % b.length];
    if ((y0 <= y) !== (y1 <= y)) { const x = x0 + (y - y0) / (y1 - y0) * (x1 - x0); g = Math.min(g, x); d = Math.max(d, x); } }
  return g <= d ? [g, d] : null; }
// point le plus haut de l'encre entre deux abscisses
function sommet(cs, xa, xb) { let h = -Infinity;
  for (let x = xa; x <= xb; x += 6) for (const b of cs) for (let i = 0; i < b.length; i++) {
    const [x0, y0] = b[i], [x1, y1] = b[(i + 1) % b.length];
    if ((x0 <= x) !== (x1 <= x)) h = Math.max(h, y0 + (x - x0) / (x1 - x0) * (y1 - y0)); }
  return h; }

// ── formes dessinées ──
const NOM = { OE: 'Œ', ponct_point: '.', ponct_virgule: ',', ponct_exclamation: '!', ponct_interrogation: '?', ponct_tiret: '-',
  ponct_guillemet_ouvrant: '«', ponct_parenthese_ouvrante: '(', ponct_esperluette: '&', ponct_barre_oblique: '/', ponct_pourcent: '%', ponct_plus: '+',
  ponct_diese: '#', fleche_bas: '↓', symb_fleche_haut_droite: '➚', symb_fleur_de_lys: '⚜', symb_etoile_pleine: '✦', symb_couronne: '♛',
  symb_etoile_creuse: '✧', symb_maison: '⌂', symb_visage: '☺', symb_marteaux: '⚒', symb_etoile_huit: '✷' };
const F = {}, ACC = {};
for (const [cle, g] of Object.entries(glyphes)) {
  if (cle.length === 1) F[cle] = g;
  else if (cle.startsWith('chiffre_')) F[cle.slice(8)] = g;
  else if (cle.startsWith('accent_')) ACC[cle.slice(7)] = g;
  else if (NOM[cle]) F[NOM[cle]] = g;
}
// ── signes dérivés ──
if (F['.']) {
  const pt = F['.'].contours;
  F[':'] = forme([...pt, ...deplace(pt, 0, 335)]);
  F['·'] = forme(deplace(pt, 0, 280));
  if (F[',']) {
    const vg = F[','].contours, dx = (boite(vg).x1 - boite(pt).x1) / 2;
    F[';'] = forme([...vg, ...deplace(pt, dx, 335)]);
    F['’'] = forme(deplace(vg, 0, 580)); F["'"] = F['’'];
  }
}
if (F['-']) {
  F['—'] = forme(etire(F['-'].contours, 2.2)); F['–'] = forme(etire(F['-'].contours, 1.45));
  F['−'] = forme(etire(F['-'].contours, 1.25)); // signe moins (stats négatives du wiki)
  const t = F['-'].contours; F['_'] = forme(deplace(etire(t, 1.9), 0, -40 - boite(t).y0)); // trait bas, posé sous la ligne de base
}
// allemand : ẞ et ß (hors majuscules forcées) dessinés comme « SS », deux S accolés
if (F.S) { const s = F.S.contours, l = boite(s).x1 - boite(s).x0; F['ẞ'] = forme([...s, ...deplace(s, l + 2 * APPROCHE, 0)]); }
if (F['«']) F['»'] = forme(miroir(F['«'].contours));
if (F['(']) F[')'] = forme(miroir(F['('].contours));
// espagnol : ¡ et ¿ sont ! et ? retournés
if (F['!']) F['¡'] = forme(tourne(F['!'].contours));
if (F['?']) F['¿'] = forme(tourne(F['?'].contours));
// guillemets anglais et allemands, et points de suspension, à partir de l'apostrophe et du point
if (F['’']) {
  const ap = F['’'].contours, l = boite(ap).x1 - boite(ap).x0, double = [...ap, ...deplace(ap, l + 40, 0)];
  F['”'] = forme(double); F['"'] = F['”'];
  F['“'] = forme(tourne(double));
  F['„'] = forme(deplace(double, 0, -580));
}
if (F['.']) { const pt = F['.'].contours, l = boite(pt).x1 - boite(pt).x0; F['…'] = forme([...pt, ...deplace(pt, l + 70, 0), ...deplace(pt, 2 * (l + 70), 0)]); }
for (const [nom, car] of [['aigu', '´'], ['grave', '`'], ['circonflexe', 'ˆ'], ['trema', '¨'], ['cedille', '¸'], ['tilde', '˜'], ['breve', '˘']])
  if (ACC[nom]) F[car] = forme(deplace(ACC[nom].contours, 0, nom === 'cedille' ? 0 : 520));
// ── cyrillique (russe) ──
const CYR = { cyr_be: 'Б', cyr_ge: 'Г', cyr_de: 'Д', cyr_zhe: 'Ж', cyr_ze: 'З', cyr_el: 'Л', cyr_pe: 'П', cyr_u: 'У', cyr_ef: 'Ф', cyr_tse: 'Ц',
  cyr_che: 'Ч', cyr_sha: 'Ш', cyr_shcha: 'Щ', cyr_tverdyi: 'Ъ', cyr_yery: 'Ы', cyr_myagkiy: 'Ь', cyr_e: 'Э', cyr_yu: 'Ю' };
const cyrManquantes = Object.keys(CYR).filter(k => !glyphes[k]);
if (!cyrManquantes.length) {
  for (const [k, car] of Object.entries(CYR)) F[car] = glyphes[k];
  // lettres identiques aux latines, et deux lettres en miroir
  for (const [cyr, lat] of Object.entries({ 'А': 'A', 'В': 'B', 'Е': 'E', 'К': 'K', 'М': 'M', 'Н': 'H', 'О': 'O', 'Р': 'P', 'С': 'C', 'Т': 'T', 'Х': 'X' })) if (F[lat]) F[cyr] = F[lat];
  if (F.N) F['И'] = forme(miroir(F.N.contours));
  if (F.R) F['Я'] = forme(miroir(F.R.contours));
} else console.log('cyrillique en attente : ' + cyrManquantes.length + ' lettre(s) à dessiner');
// ── lettres accentuées ──
const COMPOSEES = { 'É': ['E', 'aigu'], 'È': ['E', 'grave'], 'Ê': ['E', 'circonflexe'], 'Ë': ['E', 'trema'], 'À': ['A', 'grave'], 'Â': ['A', 'circonflexe'],
  'Ä': ['A', 'trema'], 'Î': ['I', 'circonflexe'], 'Ï': ['I', 'trema'], 'Ô': ['O', 'circonflexe'], 'Ö': ['O', 'trema'], 'Ù': ['U', 'grave'],
  'Û': ['U', 'circonflexe'], 'Ü': ['U', 'trema'], 'Ÿ': ['Y', 'trema'], 'Ç': ['C', 'cedille'],
  // espagnol, italien, portugais (le tilde ne sera là qu'une fois dessiné : sans lui, Ñ Ã Õ restent en Cinzel)
  'Á': ['A', 'aigu'], 'Í': ['I', 'aigu'], 'Ó': ['O', 'aigu'], 'Ú': ['U', 'aigu'], 'Ì': ['I', 'grave'], 'Ò': ['O', 'grave'],
  'Ñ': ['N', 'tilde'], 'Ã': ['A', 'tilde'], 'Õ': ['O', 'tilde'],
  // russe (seulement si le cyrillique est complet)
  'Ё': ['Е', 'trema'], 'Й': ['И', 'breve'] };
for (const [car, [base, acc]] of Object.entries(COMPOSEES)) {
  if (!F[base] || !ACC[acc]) continue;
  const b = F[base].contours, bb = boite(b);
  const a0 = ACC[acc].contours, b0 = boite(a0);
  const a = a0.map(c => c.map(([x, y]) => [Math.round(b0.x0 + (x - b0.x0) * ECHELLE_ACCENT), Math.round(b0.y0 + (y - b0.y0) * ECHELLE_ACCENT)])), ba = boite(a);
  let cs;
  if (acc === 'cedille') { // accrochée sous le milieu du bas de la lettre
    const t = tranche(b, 0, 90) || [bb.x0, bb.x1];
    cs = [...b, ...deplace(a, (t[0] + t[1]) / 2 - (ba.x0 + ba.x1) / 2, 25 - ba.y1)];
  } else { // centrée sur le haut de la lettre, posée au-dessus de son point le plus haut sous l'accent
    const t = tranche(b, bb.y1 - 0.2 * (bb.y1 - bb.y0), bb.y1) || [bb.x0, bb.x1];
    const dx = (t[0] + t[1]) / 2 - (ba.x0 + ba.x1) / 2;
    const h = sommet(b, ba.x0 + dx, ba.x1 + dx);
    cs = [...b, ...deplace(a, dx, (isFinite(h) ? h : bb.y1) + ECART_ACCENT - ba.y0)];
  }
  const bx = boite(cs);
  F[car] = { contours: deplace(cs, -bx.x0, 0), largeur: Math.round(bx.x1 - bx.x0) };
}

// ── glyphes ──
// (opentype.js 1.3.4 perd l'option « unicodes » à cause d'une priorité d'opérateurs : on passe le premier code puis on ajoute les autres)
function glyphe(opts, codes) { const g = new opentype.Glyph({ ...opts, unicode: codes[0] }); codes.slice(1).forEach(c => g.addUnicode(c)); return g; }
const liste = [
  new opentype.Glyph({ name: '.notdef', unicode: 0, advanceWidth: 500, path: new opentype.Path() }),
  glyphe({ name: 'space', advanceWidth: 250, path: new opentype.Path() }, [32, 0xA0]),
  glyphe({ name: 'nnbsp', advanceWidth: 120, path: new opentype.Path() }, [0x202F]),
];
function chemin(g, ap) { const p = new opentype.Path();
  for (const b of g.contours) { b.forEach(([x, y], i) => (i ? p.lineTo(x + ap, y) : p.moveTo(x + ap, y))); p.close(); } return p; }
const info = {};
for (const [car, g] of Object.entries(F)) {
  const ap = APPROCHE_LETTRE[car] ?? APPROCHE, avance = g.largeur + 2 * ap;
  const min = car.toLowerCase(), codes = [car.codePointAt(0)];
  if (min !== car && min.length === 1) codes.push(min.codePointAt(0)); // la minuscule pointe vers la même forme
  info[car] = { idx: liste.length, ap, avance, prof: profil(g.contours) };
  liste.push(glyphe({ name: 'g' + car.codePointAt(0).toString(16), advanceWidth: avance, path: chemin(g, ap) }, codes));
}
const police = new opentype.Font({
  familyName: 'Ashfall Hache', styleName: 'Regular', unitsPerEm: 1000, ascender: 820, descender: -200,
  designer: 'Ashfall', description: 'Police de titres maison d\'Ashfall', glyphs: liste,
});

// ── crénage : lettres (accentuées comprises), chiffres et Œ entre eux ; point et virgule après eux ──
const CRENES = Object.keys(info).filter(c => /[\p{L}\p{N}]/u.test(c));
const paires = [], rapport = [];
for (const a of CRENES) for (const b of [...CRENES, '.', ',']) {
  if (!info[b]) continue;
  const A = info[a], B = info[b];
  const v = crenage(ecart(A.prof, A.avance, A.ap, B.prof, B.ap), { reference: 2 * APPROCHE });
  if (!v) continue;
  paires.push([A.idx, B.idx, v]); rapport.push([a + b, v]);
}
fs.writeFileSync(OUT, ajouterKern(Buffer.from(police.toArrayBuffer()), paires));

// ── un SVG par caractère (repère image : y vers le bas, ligne de base et hauteur de capitale communes) ──
if (DOSSIER_SVG) {
  fs.mkdirSync(DOSSIER_SVG, { recursive: true });
  for (const [car, g] of Object.entries(F)) {
    const ap = info[car].ap, haut = 900, bas = -250, d = g.contours.map(b => 'M' + b.map(([x, y]) => `${x + ap} ${haut - y}`).join('L') + 'Z').join('');
    const nom = 'U+' + car.codePointAt(0).toString(16).toUpperCase().padStart(4, '0') + (/[\p{L}\p{N}]/u.test(car) ? '_' + car : '');
    fs.writeFileSync(path.join(DOSSIER_SVG, nom + '.svg'),
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${info[car].avance} ${haut - bas}"><path fill="#000" d="${d}"/></svg>\n`);
  }
}
rapport.sort((x, y) => x[1] - y[1]);
console.log(`${path.basename(OUT)} : ${liste.length} glyphes (${Object.keys(F).length} caractères) ; ${paires.length} paires crénées`);
console.log('caractères : ' + Object.keys(F).sort().join(''));
console.log('composées : ' + Object.keys(COMPOSEES).filter(c => F[c]).join(' '));
