// Icônes tirées du A du logo (media/logo/ashfall-logo-dore.svg) : A doré sur fond sombre, halo de braise,
// dans l'esprit de l'icône du serveur Discord.
//   site/media/favicon.svg            favicon vectoriel (carré arrondi)
//   site/favicon.ico                  16, 32 et 48 px (demandé par défaut par les navigateurs et les moteurs de recherche)
//   site/media/favicon-32.png, site/media/apple-touch-icon.png (180 px), site/media/icone-512.png
//   ../ashfall-discord/assets/icon.png  icône du serveur Discord (512 px, carré plein : Discord la découpe en rond)
// Rendu des PNG par Chromium (Playwright) : module @playwright/test cherché dans PLAYWRIGHT_DIR,
// sinon ../market-panic/node_modules. Usage : node outils/icones.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { RACINE, SITE } from './chemins.mjs';

const logo = fs.readFileSync(path.join(SITE, 'media/logo/ashfall-logo-dore.svg'), 'utf8');
const A = /<path[^>]*\sd="([^"]+)"/.exec(logo)[1];
const [vx, vy, vw, vh] = /viewBox="([^"]+)"/.exec(logo)[1].split(/\s+/).map(Number);

// arrondi : rayon des coins (0 = carré plein) ; haut : part de la hauteur occupée par le A
function svg({ arrondi = 0.22, haut = 0.74, halo = true } = {}) {
  const T = 512, s = (T * haut) / vh, w = vw * s;
  const tx = (T - w) / 2 - vx * s, ty = (T - vh * s) / 2 - vy * s + T * 0.01;
  const forme = `<path d="${A}" fill-rule="evenodd" transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${s.toFixed(5)})"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${T} ${T}">
<defs>
<radialGradient id="fond" cx=".5" cy=".46" r=".62"><stop offset="0" stop-color="#1c130b"/><stop offset=".55" stop-color="#0e0c0b"/><stop offset="1" stop-color="#07080b"/></radialGradient>
<linearGradient id="or" x1="0" y1="${(ty + vy * s).toFixed(1)}" x2="0" y2="${(ty + (vy + vh) * s).toFixed(1)}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff1c9"/><stop offset=".5" stop-color="#f0bd5a"/><stop offset="1" stop-color="#c27a2c"/></linearGradient>
<filter id="halo" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="16"/></filter>
</defs>
<rect width="${T}" height="${T}" rx="${(T * arrondi).toFixed(1)}" fill="url(#fond)"/>
${halo ? `${forme} fill="#ff7a3a" opacity=".3" filter="url(#halo)"/>\n` : ''}${forme} fill="url(#or)"/>
</svg>
`;
}

const favicon = svg();
fs.writeFileSync(path.join(SITE, 'media/favicon.svg'), favicon);
console.log('media/favicon.svg');

const require = createRequire(path.join(path.resolve(process.env.PLAYWRIGHT_DIR || path.join(RACINE, '../market-panic/node_modules')), 'x.js'));
let chromium;
try { ({ chromium } = require('@playwright/test')); } catch { console.log('Playwright introuvable (PLAYWRIGHT_DIR) : PNG non refaits'); process.exit(0); }
const nav = await chromium.launch();
async function png(source, taille) {
  const p = await nav.newPage({ viewport: { width: taille, height: taille } });
  await p.setContent(`<html><body style="margin:0;background:transparent">${source.replace('<svg ', `<svg width="${taille}" height="${taille}" `)}</body></html>`);
  const b = await p.screenshot({ omitBackground: true, type: 'png' });
  await p.close();
  return b;
}
const ecrire = (f, b) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); console.log(path.relative(RACINE, f)); };
// petites tailles : A plus grand et sans halo (lisible à 16 px)
const petit = svg({ haut: 0.84, halo: false, arrondi: 0.18 });
const ico = [];
for (const t of [16, 32, 48]) ico.push([t, await png(petit, t)]);
ecrire(path.join(SITE, 'media/favicon-32.png'), ico[1][1]);
// .ico : en-tête, répertoire, puis les PNG tels quels (format accepté depuis Windows Vista)
const tete = Buffer.alloc(6 + 16 * ico.length);
tete.writeUInt16LE(0, 0); tete.writeUInt16LE(1, 2); tete.writeUInt16LE(ico.length, 4);
let pos = tete.length;
ico.forEach(([t, b], i) => {
  const o = 6 + 16 * i;
  tete.writeUInt8(t, o); tete.writeUInt8(t, o + 1); tete.writeUInt16LE(1, o + 4); tete.writeUInt16LE(32, o + 6);
  tete.writeUInt32LE(b.length, o + 8); tete.writeUInt32LE(pos, o + 12); pos += b.length;
});
ecrire(path.join(SITE, 'favicon.ico'), Buffer.concat([tete, ...ico.map(x => x[1])]));
ecrire(path.join(SITE, 'media/apple-touch-icon.png'), await png(svg({ arrondi: 0 }), 180));
ecrire(path.join(SITE, 'media/icone-512.png'), await png(favicon, 512));
const discord = path.join(RACINE, '../ashfall-discord/assets/icon.png');
if (fs.existsSync(path.dirname(discord))) ecrire(discord, await png(svg({ arrondi: 0, haut: 0.64 }), 512));
await nav.close();
