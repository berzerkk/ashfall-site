// Chemins utilisés par tous les scripts.
// OFFICIEL : les données produites par le jeu (dossier site/ du dépôt ashfall-godot), seulement LU :
//   données du jeu, catalogue du wiki, icônes, actualités, captures, latest.json, flux.
//   Variable d'environnement ASHFALL_SITE, sinon ../ashfall-godot/site.
// GODOT : le dépôt du jeu, seulement lu, utile uniquement pour refaire les portraits des monstres (variable ASHFALL_GODOT).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SITE = path.join(RACINE, 'site');
export const GODOT = path.resolve(process.env.ASHFALL_GODOT || path.join(RACINE, '../ashfall-godot'));
export const OFFICIEL = path.resolve(process.env.ASHFALL_SITE || path.join(GODOT, 'site'));

export function verifierOfficiel() {
  if (fs.existsSync(path.join(OFFICIEL, 'wiki/catalogue.json'))) return;
  console.error('Données du jeu introuvables : ' + OFFICIEL + '\nPoser ashfall-godot à côté de ce dépôt (son dossier site/), ou donner le chemin dans la variable ASHFALL_SITE.');
  process.exit(1);
}
