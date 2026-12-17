#!/usr/bin/env bash
# Régénère, côté jeu, les données lues par le site (sans publier de version) puis reconstruit le site :
#   1. wiki : catalogue de ashfall-wiki exporté dans ashfall-godot/site/wiki (données, icônes, vues du Codex) ;
#   2. créateur de build : export Godot de chaque langue (tools/builder_dump.tscn, via tools/with_godot.sh) puis
#      ashfall-godot/site/data[/<langue>]/builder.js (tools/site_builder.mjs) ;
#   3. npm run tout ici.
# Lit l'état ACTUEL du jeu (fichiers non commités compris). Usage : bash outils/donnees-du-jeu.sh
set -euo pipefail
ICI="$(cd "$(dirname "$0")/.." && pwd)"
JEU="${ASHFALL_GODOT:-$ICI/../ashfall-godot}"
WIKI="${ASHFALL_WIKI:-$ICI/../ashfall-wiki}"
G="${GODOT:-D:/softwares/Godot_v4.7.2-stable_win64.exe}"
TMP="${TEMP:-/tmp}"

(cd "$WIKI" && node tools/static-export.mjs)
for L in fr en es de it pt-BR ru ko; do
  (cd "$JEU" && WAIT=300 bash tools/with_godot.sh timeout 300 "$G" --headless --path . tools/builder_dump.tscn -- \
    --lang="$L" --out "$(cygpath -w "$TMP/builder_$L" 2>/dev/null || echo "$TMP/builder_$L")" > "$TMP/builder_dump_$L.log" 2>&1) \
    || { echo "builder_dump $L en échec : $TMP/builder_dump_$L.log"; exit 1; }
done
(cd "$JEU" && node tools/site_builder.mjs)
(cd "$ICI" && npm run tout)
