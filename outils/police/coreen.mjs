// Assemble des syllabes coréennes à partir des 24 lettres dessinées (images-coreen/), dans le style Ashfall Hache.
// Chaque lettre est mise à la taille de sa place dans le carré (gauche, haut, bas…), puis l'épaisseur de ses traits est
// corrigée (dilatation / érosion séparée en largeur et en hauteur) : sans ça, une lettre réduite aurait des traits trop
// fins et une lettre élargie des traits trop épais. Le résultat est re-tracé en segments droits, comme les autres lettres.
// Usage : node coreen.mjs <sortie.otf> <fichier texte contenant les syllabes voulues>
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import opentype from 'opentype.js';

// ffmpeg : variable FFMPEG, sinon celui de D:/softwares, sinon celui du PATH (pas de dépendance npm : le déploiement Cloudflare n'en a pas besoin)
const FF = process.env.FFMPEG || ['D:/softwares/ffmpeg/ffmpeg.exe'].find(p => fs.existsSync(p)) || 'ffmpeg';
const DIR = 'images-coreen';
const [OUT = 'coreen-essai.otf', TEXTE] = process.argv.slice(2);
const FICHIERS = { giyeok: 'ㄱ', nieun: 'ㄴ', digeut: 'ㄷ', rieul: 'ㄹ', mieum: 'ㅁ', bieup: 'ㅂ', siot: 'ㅅ', ieung: 'ㅇ', jieut: 'ㅈ', chieut: 'ㅊ', kieuk: 'ㅋ',
  tieut: 'ㅌ', pieup: 'ㅍ', hieut: 'ㅎ', a: 'ㅏ', ya: 'ㅑ', eo: 'ㅓ', yeo: 'ㅕ', o: 'ㅗ', yo: 'ㅛ', u: 'ㅜ', yu: 'ㅠ', eu: 'ㅡ', i: 'ㅣ' };

// ── images ──
function charger(f) {
  let w = 0, h = 0;
  try { execFileSync(FF, ['-hide_banner', '-i', f], { stdio: ['ignore', 'ignore', 'pipe'] }); } catch (e) { const m = /, (\d{2,5})x(\d{2,5})/.exec(e.stderr.toString()); w = +m[1]; h = +m[2]; }
  const px = execFileSync(FF, ['-v', 'error', '-i', f, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1 << 26 });
  let x0 = w, x1 = 0, y0 = h, y1 = 0; const n = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[y * w + x] < 128) { n[y * w + x] = 1; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const W = x1 - x0 + 1, H = y1 - y0 + 1, b = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) b[y * W + x] = n[(y + y0) * w + x + x0];
  return { w: W, h: H, b };
}
const mediane = a => { a.sort((x, y) => x - y); return a[a.length >> 1]; };
// épaisseur des traits verticaux (longueurs d'encre courtes le long des lignes) et horizontaux (le long des colonnes)
function epaisseurs({ w, h, b }) {
  const mesure = (n, m, lire) => { const r = []; for (let j = 0; j < n; j++) { let c = 0; for (let i = 0; i <= m; i++) { if (i < m && lire(i, j)) c++; else { if (c > m * 0.04 && c < m * 0.45) r.push(c); c = 0; } } } return r.length ? mediane(r) : 0; };
  let v = mesure(h, w, (i, j) => b[j * w + i]), o = mesure(w, h, (i, j) => b[i * w + j]);
  return { v: v || o || 120, o: o || v || 120 };
}
const SRC = {};
for (const f of fs.readdirSync(DIR)) { const m = /^\d+_cor_(\w+)\.png$/.exec(f); if (m && FICHIERS[m[1]]) { const im = charger(path.join(DIR, f)); SRC[FICHIERS[m[1]]] = { ...im, ...{ ep: epaisseurs(im) } }; } }
const manquantes = Object.values(FICHIERS).filter(c => !SRC[c]);
if (manquantes.length) { console.log('lettres manquantes : ' + manquantes.join(' ')); process.exit(1); }

// ── mise en place d'une lettre dans une boîte, à l'épaisseur voulue ──
function etaler(b, w, h, r, horizontal) { // r > 0 : épaissit, r < 0 : amincit, sur un seul axe
  if (!r) return b;
  const val = r > 0 ? 1 : 0, R = Math.abs(r), out = new Uint8Array(w * h), n = horizontal ? h : w, m = horizontal ? w : h;
  const idx = horizontal ? (i, j) => j * w + i : (i, j) => i * w + j;
  for (let j = 0; j < n; j++) { let c = 0; // nombre de pixels « val » dans la fenêtre
    for (let i = -R; i < m; i++) { const e = i + R, s = i - R - 1; if (e < m) { if (b[idx(e, j)] === val) c++; } if (s >= 0 && b[idx(s, j)] === val) c--; if (i >= 0) out[idx(i, j)] = c ? val : 1 - val; } }
  return out;
}
const cache = new Map();
function lettre(c, [x0, y0, x1, y1], ev, eo) { // contours de la lettre dans la boîte (repère image, y vers le bas)
  const cle = [c, x0, y0, x1, y1, ev, eo].join(); if (cache.has(cle)) return cache.get(cle);
  const s = SRC[c], BW = x1 - x0, BH = y1 - y0;
  // taille avant correction : telle qu'après épaississement la lettre remplisse exactement la boîte
  let rx = 0, ry = 0; for (let k = 0; k < 4; k++) { rx = Math.round((ev - s.ep.v * (BW - 2 * rx) / s.w) / 2); ry = Math.round((eo - s.ep.o * (BH - 2 * ry) / s.h) / 2); }
  // traits en biais : leur épaisseur mesurée à la verticale est trompeuse (264 px pour ㅅ), et amincir rognerait leurs pieds
  if ('ㅅㅈㅊ'.includes(c)) { rx = Math.max(rx, -6); ry = Math.max(ry, -6); }
  const w = BW - 2 * rx, h = BH - 2 * ry, M = 4 + Math.max(0, rx, ry), W = w + 2 * M, H = h + 2 * M;
  let g = new Uint8Array(W * H);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { // moyenne de la zone source couverte par le pixel
    const a0 = Math.floor(x * s.w / w), a1 = Math.max(a0 + 1, Math.floor((x + 1) * s.w / w)), c0 = Math.floor(y * s.h / h), c1 = Math.max(c0 + 1, Math.floor((y + 1) * s.h / h));
    let t = 0, n = 0; for (let q = c0; q < c1 && q < s.h; q++) for (let p = a0; p < a1 && p < s.w; p++) { t += s.b[q * s.w + p]; n++; }
    if (t * 2 >= n) g[(y + M) * W + x + M] = 1; }
  g = etaler(etaler(g, W, H, rx, true), W, H, ry, false);
  const r = tracer(g, W, H).map(p => p.map(([x, y]) => [x - M + rx + x0, y - M + ry + y0]));
  cache.set(cle, r); return r;
}
// ── tracé : bords des pixels puis simplification en segments droits ──
function tracer(b, w, h) {
  const n = (x, y) => x >= 0 && y >= 0 && x < w && y < h && b[y * w + x], W1 = w + 1, S = new Map();
  const aj = (x, y, X, Y) => { const k = y * W1 + x; (S.get(k) || S.set(k, []).get(k)).push([X, Y]); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!n(x, y)) continue;
    if (!n(x, y - 1)) aj(x, y, x + 1, y); if (!n(x + 1, y)) aj(x + 1, y, x + 1, y + 1); if (!n(x, y + 1)) aj(x + 1, y + 1, x, y + 1); if (!n(x - 1, y)) aj(x, y + 1, x, y); }
  const out = [];
  while (S.size) { const k0 = S.keys().next().value; let x = k0 % W1, y = (k0 - x) / W1; const p = [];
    for (;;) { const k = y * W1 + x, l = S.get(k); if (!l) break; p.push([x, y]); const [X, Y] = l.pop(); if (!l.length) S.delete(k); x = X; y = Y; }
    let a = 0; for (let i = 0; i < p.length; i++) { const [q, r] = p[i], [s, t] = p[(i + 1) % p.length]; a += q * t - s * r; }
    if (Math.abs(a) / 2 > 90) out.push(simplifier(p, 2)); }
  return out.filter(p => p.length > 2);
}
function rdp(p, e) { const [ax, ay] = p[0], [bx, by] = p[p.length - 1], L = Math.hypot(bx - ax, by - ay) || 1; let d = 0, k = 0;
  for (let i = 1; i < p.length - 1; i++) { const v = Math.abs((bx - ax) * (ay - p[i][1]) - (ax - p[i][0]) * (by - ay)) / L; if (v > d) { d = v; k = i; } }
  return d <= e ? [p[0], p[p.length - 1]] : rdp(p.slice(0, k + 1), e).slice(0, -1).concat(rdp(p.slice(k), e)); }
function simplifier(b, e) { let f = 0, m = -1; b.forEach(([x, y], i) => { const d = (x - b[0][0]) ** 2 + (y - b[0][1]) ** 2; if (d > m) { m = d; f = i; } });
  return rdp(b.slice(0, f + 1), e).slice(0, -1).concat(rdp(b.slice(f).concat([b[0]]), e).slice(0, -1)); }

// ── décomposition et gabarits (carré de 860 unités, y vers le bas) ──
const L = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'], V = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'], T = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
const PAIRE = { 'ㄲ': 'ㄱㄱ', 'ㄸ': 'ㄷㄷ', 'ㅃ': 'ㅂㅂ', 'ㅆ': 'ㅅㅅ', 'ㅉ': 'ㅈㅈ', 'ㄳ': 'ㄱㅅ', 'ㄵ': 'ㄴㅈ', 'ㄶ': 'ㄴㅎ', 'ㄺ': 'ㄹㄱ', 'ㄻ': 'ㄹㅁ', 'ㄼ': 'ㄹㅂ', 'ㄽ': 'ㄹㅅ', 'ㄾ': 'ㄹㅌ', 'ㄿ': 'ㄹㅍ', 'ㅀ': 'ㄹㅎ', 'ㅄ': 'ㅂㅅ' };
const MIXTE = { 'ㅘ': 'ㅗㅏ', 'ㅙ': 'ㅗㅐ', 'ㅚ': 'ㅗㅣ', 'ㅝ': 'ㅜㅓ', 'ㅞ': 'ㅜㅔ', 'ㅟ': 'ㅜㅣ', 'ㅢ': 'ㅡㅣ' };
const COLLE = { 'ㅐ': 'ㅏ', 'ㅒ': 'ㅑ', 'ㅔ': 'ㅓ', 'ㅖ': 'ㅕ' }; // voyelle + ㅣ
function consonne(c, [x0, y0, x1, y1], ev, eo) {
  const p = PAIRE[c]; if (!p) return lettre(c, [x0, y0, x1, y1], ev, eo);
  const m = (x0 + x1) / 2, e = Math.round(ev * 0.8), j = 12; // deux lettres côte à côte, un peu plus fines
  return [...lettre(p[0], [x0, y0, Math.round(m - j), y1], e, eo), ...lettre(p[1], [Math.round(m + j), y0, x1, y1], e, eo)];
}
function verticale(v, [x0, y0, x1, y1], ev, eo) { // calée à droite de sa zone
  const fut = Math.round(ev * 1.45); // largeur d'un fût avec ses pointes
  if (v === 'ㅣ') return lettre('ㅣ', [x1 - fut - 40, y0, x1 - 40, y1], ev, eo);
  const b = COLLE[v]; if (!b) return lettre(v, [x0, y0, x1, y1], ev, eo);
  const e = Math.round(ev * 0.85), f = Math.round(e * 1.45); // deux fûts : la barre du premier touche le second
  const dedans = b === 'ㅏ' || b === 'ㅑ';
  return [...lettre(b, [x0 - (dedans ? 20 : 45), y0 + 25, dedans ? x1 - f + Math.round(f * 0.4) : x1 - f - 30, y1 - 25], e, eo), ...lettre('ㅣ', [x1 - f + 10, y0, x1 + 10, y1], e, eo)];
}
function horizontale(v, [x0, y0, x1, y1], ev, eo) {
  if (v === 'ㅡ') { const m = (y0 + y1) / 2, d = Math.round(eo * 0.75); return lettre('ㅡ', [x0, Math.round(m - d), x1, Math.round(m + d)], ev, eo); }
  return lettre(v, [x0, y0, x1, y1], ev, eo);
}
// consonne à gauche d'une voyelle, sans finale : les lettres à jambes écartées (ㅅㅈㅊ) sont plus larges et moins hautes ;
// un peu moins large devant ㅔ ㅖ, qui prennent plus de place
function gaucheSeule(c, v) { const j = 'ㅅㅈㅊ'.includes(c), d = v === 'ㅔ' || v === 'ㅖ' ? 30 : 0; return j ? [-5, 140, 520 - d * 2, 750] : [15, 90, 490 - d, 750]; }
function syllabe(ch) {
  const n = ch.charCodeAt(0) - 0xAC00, c = L[Math.floor(n / 588)], v = V[Math.floor(n % 588 / 28)], t = T[n % 28];
  if (MIXTE[v]) { const [h, d] = MIXTE[v];
    return t ? [...consonne(c, [20, 0, 500, 265], 82, 62), ...horizontale(h, [0, 295, 545, 490], 78, 60), ...verticale(d, [565, 0, 860, 520], 82, 62), ...consonne(t, [150, 565, 820, 860], 88, 64)]
      : [...consonne(c, [20, 25, 500, 420], 96, 76), ...horizontale(h, [0, 470, 555, 780], 90, 74), ...verticale(d, [580, 0, 860, 860], 96, 74)]; }
  if ('ㅗㅛㅜㅠㅡ'.includes(v)) return t ? [...consonne(c, [160, 0, 700, 265], 96, 66), ...horizontale(v, [10, 300, 850, 500], 88, 68), ...consonne(t, [150, 560, 710, 860], 96, 66)]
    : [...consonne(c, [140, 10, 720, 440], 112, 84), ...horizontale(v, [0, 490, 860, 850], 104, 88)];
  return t ? [...consonne(c, [20, 20, 490, 455], 100, 78), ...verticale(v, [550, 0, 850, 500], 100, 74), ...consonne(t, [150, 555, 820, 860], 100, 70)]
    : [...consonne(c, gaucheSeule(c, v), 116, 90), ...verticale(v, [545, 0, 850, 860], 116, 88)];
}

// ── police ──
const texte = TEXTE ? fs.readFileSync(TEXTE, 'utf8') : '한국어';
const jeu = [...new Set(texte.match(/[\uAC00-\uD7A3]/g) || [])].sort();
const HAUT = 765, MARGE = 45; // le carré dépasse un peu des capitales latines (700) en haut et en bas
const liste = [new opentype.Glyph({ name: '.notdef', unicode: 0, advanceWidth: 500, path: new opentype.Path() })];
let points = 0;
for (const ch of jeu) { const p = new opentype.Path();
  for (const b of syllabe(ch)) { points += b.length; b.forEach(([x, y], i) => (i ? p.lineTo(x + MARGE, HAUT - y) : p.moveTo(x + MARGE, HAUT - y))); p.close(); }
  liste.push(new opentype.Glyph({ name: 'uni' + ch.charCodeAt(0).toString(16).toUpperCase(), unicode: ch.charCodeAt(0), advanceWidth: 860 + 2 * MARGE, path: p })); }
const police = new opentype.Font({ familyName: 'Ashfall Hache Coreen', styleName: 'Regular', unitsPerEm: 1000, ascender: 820, descender: -200, glyphs: liste });
fs.writeFileSync(OUT, Buffer.from(police.toArrayBuffer()));
console.log(`${jeu.length} syllabes, ${Math.round(points / Math.max(1, jeu.length))} points en moyenne, ${Math.round(fs.statSync(OUT).size / 1024)} Ko`);
