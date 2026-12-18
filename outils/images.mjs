// Images réduites pour les vignettes : chaque image « *_1280.webp » affichée en petit (cartes des actualités, captures
// des mécaniques, illustrations des articles) reçoit une version « *_640.webp » et un srcset dans les pages : le
// navigateur ne télécharge la grande que si l'écran en a besoin (écran haute densité, mobile en pleine largeur).
// Les versions 640 sont faites avec ffmpeg (D:\softwares\ffmpeg ou variable FFMPEG), seulement si elles manquent.
// À relancer après les pages et les actualités (npm run tout le fait). Usage : node outils/images.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import { SITE } from './chemins.mjs';

const FFMPEG = process.env.FFMPEG || 'D:/softwares/ffmpeg/ffmpeg.exe';
// largeur affichée selon la boîte qui contient l'image (classe de l'élément parent), mesurée sur les pages
const TAILLES = {
  'fnews-img': '(max-width: 980px) 92vw, 600px',
  'ncard': '(max-width: 980px) 92vw, 400px',
  'nc-img': '(max-width: 700px) 92vw, 400px',
  'meca-shot': '(max-width: 980px) 45vw, 320px',
  'ps-img': '(max-width: 800px) 92vw, 500px',
};
const lister = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(n => n.isDirectory() ? (n.name === 'media' || n.name === 'wiki' ? [] : lister(path.join(d, n.name))) : [path.join(d, n.name)]);
let faites = 0, pages = 0, images = 0;
const petite = new Map(); // chemin de la grande → la petite existe ?
function reduire(fichier) {
  if (petite.has(fichier)) return petite.get(fichier);
  const p = fichier.replace(/_1280\.webp$/, '_640.webp');
  let ok = fs.existsSync(p);
  if (!ok && fs.existsSync(fichier)) {
    execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-i', fichier, '-vf', 'scale=640:-2:flags=lanczos', '-c:v', 'libwebp', '-quality', '80', p]);
    ok = true; faites++;
  }
  petite.set(fichier, ok);
  return ok;
}
for (const f of lister(SITE).filter(f => f.endsWith('.html'))) {
  const a = fs.readFileSync(f, 'utf8');
  const b = a.replace(/<img\b[^>]*>/g, (tag, i) => {
    const src = (/\ssrc="([^"]+_1280\.webp)"/.exec(tag) || [])[1];
    if (!src) return tag;
    const avant = a.slice(Math.max(0, i - 300), i), cls = [...avant.matchAll(/<[a-z]+[^>]*\sclass="([^"]+)"[^>]*>/g)].pop();
    const boite = cls && Object.keys(TAILLES).find(k => cls[1].split(/\s+/).includes(k));
    let t = tag.replace(/\s(?:srcset|sizes)="[^"]*"/g, '');
    if (!boite) return t;
    const fichier = path.resolve(path.dirname(f), src);
    if (!fichier.startsWith(SITE) || !reduire(fichier)) return t;
    images++;
    return t.replace(/\ssrc="[^"]+"/, m => `${m} srcset="${src.replace(/_1280\.webp$/, '_640.webp')} 640w, ${src} 1280w" sizes="${TAILLES[boite]}"`);
  });
  if (b !== a) { fs.writeFileSync(f, b); pages++; }
}
console.log(`images : ${faites} version(s) 640 faite(s), ${images} image(s) avec srcset, ${pages} page(s) modifiée(s)`);
