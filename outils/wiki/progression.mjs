// Page « Progression » du wiki : calcul repris du wiki local (ashfall-wiki, public/app.js, curvesView), d'après les
// données brutes exportées par son tools/static-export.mjs (site/wiki/progression.json du jeu).
// Formules du jeu (garder synchronisé avec ashfall-wiki et main.gd / enemy.gd / data.gd / skills.gd) :
//   xp_to_next, XP / PV / dégâts des monstres selon le niveau, Data.curve, Data.level_mult, chances de groupe d'élite.
// Le résultat (nombres seulement, sans texte) est écrit dans site/donnees/progression.json, commun aux langues.
const MAX_LEVEL = 100;
// data.gd xp_to_next
const xpToNext = (n) => { let b = 30 * Math.pow(n, 1.55) + 20 * n; if (n < 10) b *= 1.2 - 0.2 * (n - 1) / 9; b *= 1 + 0.25 * Math.min(1, Math.max(0, (n - 19) / 31)); if (n > 55) b *= Math.pow(1.07, n - 55); return Math.round(b); };
// enemy.gd : XP d'un monstre, PV / dégâts de base, PV resserrés (hors boss)
const monXp = (base, lvl) => base * (1 + 0.18 * (lvl - 1)) * (1 + 0.015 * (lvl - 1));
const lifeBase = (b) => 30 * Math.pow(Math.max(1, b) / 30, 0.75);
const monLife = (base, lvl) => base * (1 + (lvl - 1) * 0.22) * Math.pow(1.045, lvl - 1);
const monDmg = (base, lvl) => { const early = 1 + 0.5 * Math.min(1, Math.max(0, 1 - lvl / 14)); return base * (1 + (lvl - 1) * 0.14) * Math.pow(1.022, lvl - 1) * early; };
// data.gd curve()
function curveVal(curves, name, lvl) {
  const c = (curves || {})[name]; if (!c) return 0;
  const t = Math.min(1, Math.max(0, (lvl - (c.start || 0)) / Math.max(1, (c.end || 100) - (c.start || 0))));
  return (c.max || 0) * Math.pow(t, c.pow || 1);
}
// main.gd _populate : chances de groupe magique / rare
function eliteChances(curves, lvl) {
  const ramp = Math.min(1, Math.max(0, (lvl - 1) / 12));
  return { rare: 0.015 + (0.10 - 0.015) * ramp + curveVal(curves, 'rare', lvl), magic: 0.06 + (0.18 - 0.06) * ramp + curveVal(curves, 'magic', lvl) };
}
const r = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

// Simulation de la campagne puis des cauchemars : une passe par zone, tous les monstres tués.
function simulate(M) {
  const zones = [], curves = M.curves || {};
  let lvl = 1, xp = 0;
  const playZone = (z, zl, act, tierId) => {
    const pool = Object.entries(z.pool || {});
    const tw = pool.reduce((a, [, w]) => a + w, 0) || 1;
    // multiplicateurs par niveau de zone (Data.level_mult du jeu)
    const mult = { hp: 1 + curveVal(curves, 'hp_lvl', zl), dmg: 1 + curveVal(curves, 'dmg_lvl', zl), speed: curves.speed_lvl ? 0.86 + curveVal(curves, 'speed_lvl', zl) : 1 };
    let avgXp = 0, avgLife = 0, avgDps = 0, avgSpd = 0;
    for (const [t, w] of pool) {
      const d = M.monsters[t]; if (!d) continue; const k = w / tw;
      avgXp += k * monXp(d.xp, zl);
      avgLife += k * monLife(d.boss ? d.life : lifeBase(d.life), zl) * mult.hp;
      avgDps += k * monDmg(d.dmg, zl) * mult.dmg / (d.atkTime || 1);
      avgSpd += k * d.speed * mult.speed;
    }
    const tier = (M.tiers || []).find((t) => t.id === tierId) || { hp: 1, dmg: 1 };
    const packs = (M.packs || {})[z.id] || z.packs || 28;
    const count = 4.2 * (1 + curveVal(curves, 'density', zl));
    const ec = eliteChances(curves, zl);
    const eliteXp = 1 + ec.magic * 1.2 + ec.rare / count * 4;
    const zxp = packs * count * avgXp * eliteXp + monXp((M.monsters[z.boss] || { xp: 100 }).xp, zl);
    const before = lvl;
    xp += zxp;
    while (lvl < MAX_LEVEL && xp >= xpToNext(lvl)) { xp -= xpToNext(lvl); lvl++; }
    zones.push({ z: z.id, t: tierId, zl, a: act, b: before, f: r(lvl + (lvl < MAX_LEVEL ? xp / xpToNext(lvl) : 0), 3), xp: Math.round(zxp),
      pv: r(avgLife * (tier.hp || 1), 1), dps: r(avgDps * (tier.dmg || 1), 2), v: r(avgSpd, 1) });
  };
  // campagne en cinq actes, dans l'ordre du jeu (campaign_order) ; cartes des Terres errantes (endgame_only) et en chantier (wip) exclues
  const order = (M.campaign_order || []).map(String);
  const rank = (id) => { const i = order.indexOf(String(id)); return i < 0 ? 1e6 : i; };
  const all = [];
  for (const map of (M.maps || []).filter((m) => !m.sandbox)) for (const z of map.levels || []) if (!z.endgame_only && !z.wip) all.push([z, map.id]);
  all.sort((a, b) => rank(a[0].id) - rank(b[0].id));
  all.forEach(([z, act]) => playZone(z, z.lvl, act, 0));
  for (const t of (M.tiers || []).filter((t) => t.id > 0)) all.forEach(([z, act], i) => playZone(z, Math.min(100, (t.lvlAdd || 58) + Math.round(0.8 * i)), act, t.id));
  return zones;
}

export function progression(M) {
  const curves = M.curves || {};
  const niveaux = [];
  for (let l = 1; l <= MAX_LEVEL; l++) {
    const ec = eliteChances(curves, l);
    niveaux.push({ n: l, dens: r(4 * (1 + curveVal(curves, 'density', l)), 3), rare: r(ec.rare * 100, 2), magic: r(ec.magic * 100, 2) });
  }
  const xp = []; for (let l = 1; l < MAX_LEVEL; l++) xp.push(xpToNext(l));
  const pv = Object.entries(M.monsters || {}).filter(([, d]) => !d.boss && d.life < 1e6 && d.life > 0).sort((a, b) => a[1].life - b[1].life)
    .map(([k, d]) => [k, d.life, r(lifeBase(d.life), 1)]);
  // Écho / Frappe multiple : chaque répétition rejoue le coup et ajoute +5 % de dégâts à tout le lancer (skills.gd repeat_count)
  const rep = [];
  for (let p = 0; p <= 300; p += 10) {
    const sure = Math.floor(p / 100), f = (p % 100) / 100, e = (n) => (1 + n) * (1 + 0.05 * n);
    rep.push([p, r((1 - f) * e(sure) + f * e(sure + 1), 3)]);
  }
  return { sim: simulate(M), xp, niveaux, pv, rep, paliers: (M.tiers || []).map((t) => ({ id: t.id, qty: +t.qty || 0, mf: +t.mf || 0, hp: +t.hp || 1, dmg: +t.dmg || 1 })) };
}
