# Ashfall : site play-ashfall.com

Site de [play-ashfall.com](https://play-ashfall.com), à jour de la **version 0.14.1** du jeu.

Site statique, sans compilation : le dossier `site/` est publié tel quel par le Worker Cloudflare `ashfall-site`
(`wrangler.jsonc`, dossier `./site`) à chaque push sur `main`. `outils/` et le reste du dépôt ne sont pas en ligne.

## Voir le site en local

Il faut Node 20.11 ou plus récent. Aucune installation pour cette étape. La police coréenne (`npm run coreen`) utilise ffmpeg
(variable `FFMPEG`, sinon `D:/softwares/ffmpeg/ffmpeg.exe`, sinon celui du PATH).

```
npm run apercu
```

Puis ouvrir http://localhost:8085. Les pages françaises (racine) redirigent vers la langue mémorisée ou celle du navigateur ; une page de langue (`en/`, `ko/`…) ouverte directement ne redirige jamais, ni pour un robot d’indexation. `?lang=garder` empêche toute redirection.

## Contenu

| Dossier | Contenu |
|---|---|
| `site/` | Le site complet : accueil, wiki, créateur de build, actualités, en 8 langues |
| `site/index.html`, `wiki.html`, `createur.html` | Les pages françaises : **ce sont elles qu'on modifie à la main** |
| `site/en/`, `es/`, `de/`, `it/`, `pt-BR/`, `ru/`, `ko/` | Pages traduites, **générées** |
| `site/news/` (et dans chaque langue) | Actualités, **générées** depuis les données du jeu |
| `site/donnees/` | Données du wiki et du créateur, **générées** depuis les données du jeu |
| `site/media/police/` | La police des titres « Ashfall Hache » (latin, cyrillique) et sa version coréenne |
| `outils/` | Les scripts qui génèrent tout ça, et les traductions (`outils/i18n/traductions/`) |

## D'où viennent les données

Les données viennent du jeu : le dossier `site/` du dépôt `ashfall-godot` (généré par le jeu à chaque version : catalogue du
wiki, données du créateur, actualités, captures, `latest.json`, flux `news/feed.json`). Il est seulement **lu**
(`outils/chemins.mjs` : variable `ASHFALL_SITE`, sinon `../ashfall-godot/site`).

Repris de l'ancien site pour ne rien casser :

- `latest.json` + `.sig` (mises à jour du jeu, `scripts/boot.gd`), flux `news/feed.json` de chaque langue (écran titre du
  jeu, Discord), `media/og.jpg` et `media/shots/` : copiés dans `site/` par `npm run jeu` (inclus dans `npm run tout`).
  **Sans `site/latest.json` à jour, les joueurs ne reçoivent plus les mises à jour.**
- Clés du navigateur : builds `ashfall-builds`, langue `ashfall-lang` (les choix des visiteurs sont conservés).
- `?lang=keep` accepté comme `?lang=garder` ; anciens liens du wiki (`wiki/#skills/cleave`) convertis par `js/wiki.js`.
- Redirections `builder.html` → `createur.html`, `wiki/` → `wiki.html` : `site/_redirects` (Cloudflare).
- Balises de partage (`og:`, `twitter:`) et `hreflang` : bloc `<!--partage-->` posé par `outils/partage.mjs`
  (pages françaises et traduites, actualités avec leur couverture).
- Lien de téléchargement (`data-dl="exe"`) relu dans `latest.json` par `js/main.js` ; le lien écrit reste en repli.
- `confidentialite.html` (français + anglais).

## Icônes (favicon, Discord, réseaux, exécutable)

`node outils/icones.mjs` : un seul dessin tiré du A du logo (`media/logo/ashfall-logo-dore.svg`), décliné en
favicon (`media/favicon.svg`, `favicon.ico`, `media/favicon-32.png`, `media/apple-touch-icon.png`, `media/icone-512.png`),
icône du serveur Discord et avatar des comptes sociaux (`../ashfall-discord/assets/icon.png`, `avatar.png` 1080 px,
ronds) et icône du jeu (`../ashfall-godot/assets/app/icon.ico` 16-256 px et `icon.png`). `--planche <fichier.png>` :
planche d'essai seule. Rendu par Playwright (`PLAYWRIGHT_DIR`, sinon `../market-panic/node_modules`).
Envoyer l'icône sur Discord : `bash apply.sh --icon` dans ashfall-discord.

## Mettre le wiki à jour avec le jeu (sans nouvelle version)

`bash outils/donnees-du-jeu.sh` : exporte le wiki (`ashfall-wiki`), les données du créateur (Godot, 8 langues), puis
`npm run tout`. Il lit l'état actuel du jeu, modifications non commitées comprises. Ce qui en dépend : fiches du wiki,
créateur de build, textes et icônes des classes de l'accueil (bloc `CLASSES` de `js/main.js`, réécrit à chaque fois).
Rubriques vides (retirées du wiki) masquées ; pages « Déblocages par classe » et « Déblocage des supports » ; zones :
présence en campagne, plans utilisés et vue du Codex ; page « Progression » (courbes du wiki local, calculées par
`outils/wiki/progression.mjs` d’après `wiki/progression.json` exporté par le wiki).

## Mettre à jour pour une nouvelle version du jeu

D'abord, côté jeu, régénérer les données de `ashfall-godot/site` (`docs/publication.md` du jeu). Elles sont seulement lues ici.

1. `npm install` (la première fois)
2. Dans `site/index.html` et `site/wiki.html`, changer la version, le lien de téléchargement et les nombres (compétences, supports…).
   Faire les mêmes changements dans `outils/i18n/traductions/*.json`, **dans la clé (texte français) et dans la traduction**.
3. `npm run tout` (la dernière étape, `npm run jeu`, reprend `latest.json`, les flux et les captures, et prévient si la version
   de l'accueil diffère de celle de `latest.json`)
4. `npm run apercu` pour vérifier, puis commit et push : le site est mis en ligne par Cloudflare.

Après `npm run tout`, git signale toujours `Ashfall-coreen.otf` comme modifiée : la date de fabrication est écrite dedans, même si
les caractères sont les mêmes.

`npm run tout` enchaîne cinq étapes, qu'on peut aussi lancer seules, dans cet ordre :

| Commande | Effet |
|---|---|
| `npm run donnees` | Données du wiki et du créateur, icônes. Signale les statistiques sans nom, à ajouter dans `site/js/i18n/wiki.<langue>.js` |
| `npm run pages` | Pages traduites. S'arrête si un texte français n'a plus sa traduction |
| `npm run actualites` | Pages d'actualités. Les correctifs (0.14.1…) sont ajoutés au bas de la page de leur version |
| `npm run coreen` | Police coréenne, limitée aux syllabes utilisées. Si elle change, augmenter le `?v=` de `Ashfall-coreen.otf` dans `site/css/entete-pied.css` |
| `npm run jeu` | `latest.json` + `.sig`, flux des actualités, `media/og.jpg`, `media/shots/` repris du jeu |

Plus rarement :

- `npm run police` reconstruit la police des titres depuis `outils/police/svg/glyphes.json`.
- `npm run portraits` ouvre l'outil qui rend les portraits des monstres depuis les modèles 3D, quand il y a de nouveaux monstres.
  Il lit le dépôt du jeu (`ashfall-godot` à côté, ou variable `ASHFALL_GODOT`) ; la liste des monstres est dans
  `outils/monstres/liste.json`. Lancer ensuite `npm run donnees`.

