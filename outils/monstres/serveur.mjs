// Petit serveur local pour rendre les portraits des monstres (tête en 3D) dans le navigateur, avec three.js.
// Lit les modèles du jeu en LECTURE SEULE (ashfall-godot), écrit les PNG dans outils/monstres/sortie/.
// Usage : node outils/monstres/serveur.mjs   puis ouvrir http://127.0.0.1:8111/
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { GODOT } from '../chemins.mjs';
const ICI = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')));
const SORTIE = path.join(ICI, 'sortie');
fs.mkdirSync(SORTIE, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png' };
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (req.method === 'POST' && u.pathname === '/enregistrer') {
    const nom = (u.searchParams.get('nom') || '').replace(/[^a-z0-9_-]/gi, '');
    if (!nom) { res.writeHead(400); return res.end(); }
    const morceaux = []; req.on('data', c => morceaux.push(c));
    const dossier = u.searchParams.get('dossier') === 'grand' ? path.join(SORTIE, 'grand') : SORTIE; // grandes images (512 px) à part
    fs.mkdirSync(dossier, { recursive: true });
    req.on('end', () => { fs.writeFileSync(path.join(dossier, nom + '.png'), Buffer.concat(morceaux)); res.writeHead(200); res.end('ok'); });
    return;
  }
  if (req.method !== 'GET') { res.writeHead(405); return res.end(); }
  let p = decodeURIComponent(u.pathname), f;
  if (p.startsWith('/godot/')) f = path.join(GODOT, p.slice(7));
  else if (p === '/liste.json') f = path.join(ICI, 'liste.json');
  else f = path.join(ICI, 'page', p === '/' ? 'index.html' : p.slice(1));
  if (!(f.startsWith(GODOT) || f.startsWith(ICI)) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(f).pipe(res);
}).listen(8111, '127.0.0.1', () => console.log('portraits : http://127.0.0.1:8111/'));
