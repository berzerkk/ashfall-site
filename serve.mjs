// Aperçu local du site : npm run apercu, puis http://localhost:8085
// node serve.mjs <dossier> sert un autre dossier.
// Gère les requêtes partielles (Range) : indispensables pour lire et boucler les vidéos MP4 dans le navigateur.
// Comme Cloudflare (html_handling « auto-trailing-slash », not_found_handling « 404-page ») : /wiki/competences sert
// wiki/competences.html, et une adresse inconnue reçoit le 404.html le plus proche (statut 404).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.argv[2] ? path.resolve(process.argv[2]) : path.join(path.dirname(fileURLToPath(import.meta.url)), 'site');
const PORT = Number(process.env.PORT) || 8085;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.otf': 'font/otf',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon' };
const estFichier = f => { try { return fs.statSync(f).isFile(); } catch { return false; } };
// 404.html le plus proche en remontant les dossiers de l'adresse demandée
function page404(p) {
  for (let d = path.posix.dirname(p); ; d = path.posix.dirname(d)) {
    const f = path.join(ROOT, d, '404.html');
    if (estFichier(f)) return f;
    if (d === '/' || d === '.') return null;
  }
}

http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  let file = path.join(ROOT, p), statut = 200;
  if (!estFichier(file) && estFichier(file + '.html')) file += '.html';
  else if (!estFichier(file) && page404(p)) { file = page404(p); statut = 404; }
  if (!file.startsWith(ROOT) || /serve\.mjs$|\.sh$/.test(file)) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('404'); }
    const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    if (range) {
      const start = range[1] ? Number(range[1]) : 0;
      const end = range[2] ? Math.min(Number(range[2]), st.size - 1) : st.size - 1;
      res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(statut, { 'Content-Type': type, 'Content-Length': st.size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  });
}).listen(PORT, '127.0.0.1', () => console.log(`Ashfall : http://localhost:${PORT}`));
