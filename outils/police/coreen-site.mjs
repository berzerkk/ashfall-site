// Fabrique la police coréenne du site : toutes les syllabes présentes sur nos pages coréennes (pages, données, interface).
// À relancer après une mise à jour des textes coréens ; une syllabe absente s'affiche dans la police coréenne classique.
// Usage : npm run coreen
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { SITE } from '../chemins.mjs';

process.chdir(import.meta.dirname);
const lister = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(n => n.isDirectory() ? lister(path.join(d, n.name)) : [path.join(d, n.name)]);
const sources = [...lister(path.join(SITE, 'ko')), ...lister(path.join(SITE, 'donnees/ko')), ...lister(path.join(SITE, 'js'))].filter(f => /\.(html|json|js)$/.test(f));
const jeu = new Set(); for (const f of sources) for (const c of fs.readFileSync(f, 'utf8').match(/[가-힣]/g) || []) jeu.add(c);
fs.writeFileSync('syllabes-site.txt', [...jeu].sort().join(''));
console.log(sources.length + ' fichiers lus, ' + jeu.size + ' syllabes');
process.stdout.write(execFileSync(process.execPath, ['coreen.mjs', path.join(SITE, 'media/police/Ashfall-coreen.otf'), 'syllabes-site.txt']));
