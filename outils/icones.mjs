// Icônes de la marque, tirées du A du logo (media/logo/ashfall-logo-dore.svg) : A d'or poli sur fond de braise,
// cerné de sombre, halo et cendres incandescentes. Un seul dessin, décliné selon la forme et la taille :
//   site/media/favicon.svg, site/favicon.ico (16-48), site/media/favicon-32.png, apple-touch-icon.png (180), icone-512.png
//   ../ashfall-discord/assets/icon.png      serveur Discord (512, rond : A tenu dans le cercle)
//   ../ashfall-discord/assets/avatar.png    comptes sociaux (1080, rond : TikTok, YouTube, Instagram, X…)
//   ../ashfall-godot/assets/app/icon.ico, icon.png   exécutable et fenêtre du jeu (carré arrondi, 16 à 256)
// Rendu des PNG par Chromium (Playwright) : module @playwright/test cherché dans PLAYWRIGHT_DIR,
// sinon ../market-panic/node_modules. Usage : node outils/icones.mjs [--planche <fichier.png>] (planche d'essai seule)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { RACINE, SITE } from './chemins.mjs';

const logo = fs.readFileSync(path.join(SITE, 'media/logo/ashfall-logo-dore.svg'), 'utf8');
const A = /<path[^>]*\sd="([^"]+)"/.exec(logo)[1];
const [vx, vy, vw, vh] = /viewBox="([^"]+)"/.exec(logo)[1].split(/\s+/).map(Number);

// Cendres : positions fixes (x, y, rayon, opacité), réparties autour du A
const CENDRES = [[.16, .22, 3.2, .55], [.83, .18, 2.4, .45], [.12, .58, 2.2, .4], [.88, .5, 3, .5], [.24, .82, 2.6, .45],
  [.78, .8, 2.2, .4], [.32, .12, 1.8, .35], [.68, .09, 2.4, .4], [.07, .4, 1.6, .3], [.93, .32, 1.8, .3], [.6, .9, 1.6, .3], [.41, .93, 2, .35]];

// forme : 'rond' (avatar, Discord), 'tuile' (carré arrondi : favicon, exécutable), 'carre' (apple-touch : iOS arrondit lui-même)
// haut : hauteur du A (part du côté) ; dy : décalage vertical du centre ; petit : sans reflet ni cendres, contour plus épais
function svg({ forme = 'tuile', haut = 0.76, dy = -0.04, petit = false } = {}) {
  const T = 512, s = (T * haut) / vh, w = vw * s;
  const tx = (T - w) / 2 - vx * s, ty = (T - vh * s) / 2 - vy * s + T * dy;
  const bas0 = ty + (vy + vh) * s;
  const tr = `transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${s.toFixed(5)})"`;
  const forme_ = (attr) => `<path d="${A}" fill-rule="evenodd" ${tr} ${attr}/>`;
  const contour = (petit ? 12 : 5) / s; // en unités du tracé
  const cadre = forme === 'rond' ? `<circle cx="256" cy="256" r="256"` : `<rect width="${T}" height="${T}" rx="${forme === 'tuile' ? T * 0.2 : 0}"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${T} ${T}">
<defs>
<radialGradient id="fond" cx=".5" cy=".6" r=".7"><stop offset="0" stop-color="#2e180a"/><stop offset=".42" stop-color="#140d09"/><stop offset="1" stop-color="#050608"/></radialGradient>
<radialGradient id="braise" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff7a3a" stop-opacity=".28"/><stop offset="1" stop-color="#ff7a3a" stop-opacity="0"/></radialGradient>
<linearGradient id="or" x1="0" y1="${vy}" x2="0" y2="${vy + vh}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff6dc"/><stop offset=".2" stop-color="#ffd98a"/><stop offset=".5" stop-color="#f0b24c"/><stop offset=".8" stop-color="#cf7f2c"/><stop offset="1" stop-color="#9a4f18"/></linearGradient>
<linearGradient id="reflet" x1="0" y1="0" x2="1" y2="1"><stop offset=".18" stop-color="#fff" stop-opacity="0"/><stop offset=".34" stop-color="#fff" stop-opacity=".28"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="dansA">${forme_('')}</clipPath>
<clipPath id="cadre">${cadre}/></clipPath>
<filter id="halo" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${petit ? 10 : 20}"/></filter>
<filter id="flou"><feGaussianBlur stdDeviation="1.2"/></filter>
</defs>
<g clip-path="url(#cadre)">
${cadre} fill="url(#fond)"/>
<ellipse cx="256" cy="${(bas0 - 0.06 * T).toFixed(1)}" rx="${(w * 0.62).toFixed(1)}" ry="${(T * 0.16).toFixed(1)}" fill="url(#braise)"/>
${petit ? '' : CENDRES.map(([x, y, r, o]) => `<circle cx="${(x * T).toFixed(1)}" cy="${(y * T).toFixed(1)}" r="${r}" fill="#ffc070" opacity="${Math.min(1, o * 1.5)}" filter="url(#flou)"/>`).join('')}
${forme_(`fill="#ff7a2a" opacity="${petit ? .45 : .6}" filter="url(#halo)"`)}
${forme_(`fill="none" stroke="#1c0c04" stroke-width="${contour.toFixed(1)}" stroke-linejoin="round"`)}
${forme_('fill="url(#or)"')}
${petit ? '' : `<rect width="${T}" height="${T}" fill="url(#reflet)" clip-path="url(#dansA)"/>`}
</g>
</svg>
`;
}

// Déclinaisons : hauteur du A tenue dans le cercle pour les formats ronds (pointe et pieds du A à l'intérieur)
const ROND = { forme: 'rond', haut: 0.72, dy: -0.04 };
const TUILE = { forme: 'tuile', haut: 0.76, dy: -0.01 };
const PETIT = { forme: 'tuile', haut: 0.86, dy: 0, petit: true };

const require = createRequire(path.join(path.resolve(process.env.PLAYWRIGHT_DIR || path.join(RACINE, '../market-panic/node_modules')), 'x.js'));
let chromium;
try { ({ chromium } = require('@playwright/test')); } catch { chromium = null; }

const iPlanche = process.argv.indexOf('--planche');
if (iPlanche < 0) {
  fs.writeFileSync(path.join(SITE, 'media/favicon.svg'), svg(TUILE));
  console.log('site/media/favicon.svg');
}
if (!chromium) { console.log('Playwright introuvable (PLAYWRIGHT_DIR) : PNG non refaits'); process.exit(0); }
const nav = await chromium.launch();
async function png(source, taille) {
  const p = await nav.newPage({ viewport: { width: taille, height: taille } });
  await p.setContent(`<html><body style="margin:0;background:transparent">${source.replace('<svg ', `<svg width="${taille}" height="${taille}" `)}</body></html>`);
  const b = await p.screenshot({ omitBackground: true, type: 'png' });
  await p.close();
  return b;
}
const ecrire = (f, b) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); console.log(path.relative(RACINE, f)); };
// .ico : en-tête, répertoire, puis les PNG tels quels (format accepté depuis Windows Vista)
function ico(images) {
  const tete = Buffer.alloc(6 + 16 * images.length);
  tete.writeUInt16LE(0, 0); tete.writeUInt16LE(1, 2); tete.writeUInt16LE(images.length, 4);
  let pos = tete.length;
  images.forEach(([t, b], i) => {
    const o = 6 + 16 * i;
    tete.writeUInt8(t >= 256 ? 0 : t, o); tete.writeUInt8(t >= 256 ? 0 : t, o + 1); tete.writeUInt16LE(1, o + 4); tete.writeUInt16LE(32, o + 6);
    tete.writeUInt32LE(b.length, o + 8); tete.writeUInt32LE(pos, o + 12); pos += b.length;
  });
  return Buffer.concat([tete, ...images.map(x => x[1])]);
}
const variante = (t) => t <= 48 ? PETIT : TUILE;

if (iPlanche >= 0) {
  // planche d'essai : rond (Discord, réseaux) en grand et en petit, tuile, petites tailles sur fond sombre et clair
  const img = async (o, t) => 'data:image/png;base64,' + (await png(svg(o), t)).toString('base64');
  const html = `<body style="margin:0;background:#313338;font:13px sans-serif;color:#ccc;display:flex;flex-wrap:wrap;gap:22px;align-items:center;padding:22px">
<img src="${await img(ROND, 512)}" width="300" style="border-radius:50%">
<img src="${await img(ROND, 160)}" width="80" style="border-radius:50%"><img src="${await img(ROND, 96)}" width="48" style="border-radius:50%"><img src="${await img(ROND, 64)}" width="32" style="border-radius:50%">
<img src="${await img(TUILE, 256)}" width="160">
<span style="background:#202124;padding:10px"><img src="${await img(PETIT, 48)}" width="48"> <img src="${await img(PETIT, 32)}" width="32"> <img src="${await img(PETIT, 16)}" width="16"></span>
<span style="background:#f3f3f3;padding:10px"><img src="${await img(PETIT, 32)}" width="32"> <img src="${await img(PETIT, 16)}" width="16"></span></body>`;
  const p = await nav.newPage({ viewport: { width: 1000, height: 380 } });
  await p.setContent(html); await p.waitForTimeout(300);
  await p.screenshot({ path: process.argv[iPlanche + 1] });
  await nav.close();
  process.exit(0);
}

// site
const petites = [];
for (const t of [16, 32, 48]) petites.push([t, await png(svg(variante(t)), t)]);
ecrire(path.join(SITE, 'media/favicon-32.png'), petites[1][1]);
ecrire(path.join(SITE, 'favicon.ico'), ico(petites));
ecrire(path.join(SITE, 'media/apple-touch-icon.png'), await png(svg({ ...TUILE, forme: 'carre' }), 180));
ecrire(path.join(SITE, 'media/icone-512.png'), await png(svg(TUILE), 512));
// Discord et comptes sociaux
const discord = path.join(RACINE, '../ashfall-discord/assets');
if (fs.existsSync(discord)) {
  ecrire(path.join(discord, 'icon.png'), await png(svg(ROND), 512));
  ecrire(path.join(discord, 'avatar.png'), await png(svg(ROND), 1080));
}
// jeu : icône de l'exécutable (.ico) et de la fenêtre (icon.png, 256)
const app = path.join(RACINE, '../ashfall-godot/assets/app');
if (fs.existsSync(app)) {
  const images = [];
  for (const t of [16, 24, 32, 48, 64, 128, 256]) images.push([t, await png(svg(variante(t)), t)]);
  ecrire(path.join(app, 'icon.ico'), ico(images));
  ecrire(path.join(app, 'icon.png'), images[images.length - 1][1]);
}
await nav.close();
