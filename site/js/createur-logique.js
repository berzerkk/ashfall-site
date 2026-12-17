/* Ashfall — créateur de build (maquette) : logique pure, sans DOM.
   Règles reprises fidèlement du créateur officiel (ashfall-site/builder.js) : sommes de statistiques par source,
   points de talent (niveau − 1), points de classe (paliers rules.ascLevels), énergie contre coût des supports,
   réservation des auras avec plafonds, calcul des objets, valeurs des supports, système solaire, Arbre des Terres.
   Format de partage identique à l'officiel : « z » + base64url(deflate-raw(JSON {n, d})), repli « j » + base64url(JSON).
   Textes : js/createur-i18n.js (8 langues) ; create(D, langue) lie le moteur à une langue (par défaut D.lang).
   Utilisable dans le navigateur (window.CreateurLogique) et dans node (module.exports). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./createur-i18n.js'));
  else root.CreateurLogique = factory(root.CrI18n);
})(typeof self !== 'undefined' ? self : this, function (I18N) {
  'use strict';

  // formats français par défaut (hors moteur) ; chaque moteur créé par create() a ses propres num/num2/t dans sa langue
  var F = I18N.F, FR = I18N.make('fr'), num = FR.num, num2 = FR.num2;

  // ───────────────────────────── code de partage ─────────────────────────────
  function toB64(bin) { return typeof btoa === 'function' ? btoa(bin) : Buffer.from(bin, 'binary').toString('base64'); }
  function fromB64(t) { return typeof atob === 'function' ? atob(t) : Buffer.from(t, 'base64').toString('binary'); }
  function b64(bytes) { var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return toB64(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64(t) { t = t.replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; var s = fromB64(t), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  function streamBytes(bytes, tr) { return new Response(new Blob([bytes]).stream().pipeThrough(tr)).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
  var hasCS = function () { return typeof CompressionStream !== 'undefined'; };
  // Encode {n: nom, d: build} exactement comme l'officiel (même ordre de clés).
  function encodeCode(name, data, noCompress) {
    var bytes = new TextEncoder().encode(JSON.stringify({ n: name, d: data }));
    if (!noCompress && hasCS()) return streamBytes(bytes, new CompressionStream('deflate-raw')).then(function (z) { return 'z' + b64(z); });
    return Promise.resolve('j' + b64(bytes));
  }
  // Accepte un code nu ou un lien contenant #b=… ; rend {n, d} sans correction.
  function extractCode(text) {
    var code = String(text || '').trim();
    var m = code.match(/#b=([A-Za-z0-9_-]+)/); if (m) code = m[1];
    return code;
  }
  function decodeCode(text) {
    var code = extractCode(text);
    try {
      if (!/^[A-Za-z0-9_-]{2,}$/.test(code)) throw new Error('code');
      var kind = code[0], bytes = unb64(code.slice(1));
      var p = kind === 'z' ? streamBytes(bytes, new DecompressionStream('deflate-raw')) : Promise.resolve(bytes);
      return p.then(function (b) { var o = JSON.parse(new TextDecoder().decode(b)); if (!o || !o.d || typeof o.d !== 'object') throw new Error('build'); return o; });
    } catch (e) { return Promise.reject(e); }
  }

  // Générateur pseudo-aléatoire déterministe (mulberry32) pour les builds aléatoires des tests
  function rng(seed) {
    var a = seed >>> 0;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  // ───────────────────────────── moteur lié aux données ─────────────────────────────
  function create(D, lang) {
    var R = D.rules, LB = D.labels;
    var I = I18N.make(lang || D.lang || 'fr'), T = I.t, num = I.num;
    var byId = function (arr) { var o = {}; arr.forEach(function (x) { o[x.id] = x; }); return o; };
    var SK = byId(D.skills), SP = byId(D.supports), CL = byId(D.classes), TR = byId(D.talents.trees), LEG = byId(D.items.legendaries);
    var WEAP = byId(D.items.weapons), SHIELD = byId(D.items.shields), ARM = {};
    Object.keys(D.items.armor).forEach(function (s) { ARM[s] = byId(D.items.armor[s]); });
    var NODE_TREE = {}, NODE = {}, CORE_TREE = {};
    D.talents.trees.forEach(function (t) {
      t.nodes.forEach(function (n) { NODE_TREE[n.id] = t; NODE[n.id] = n; });
      (t.cores || []).forEach(function (ct) { ct.choices.forEach(function (ch) { CORE_TREE[ch.id] = { tree: t, tier: ct, choice: ch }; }); });
    });
    var ATLAS = D.atlas.nodes;
    var PLANETS = byId(D.space.planets);
    var SLOTS = ['helm', 'amulet', 'weapon', 'chest', 'offhand', 'gloves', 'belt', 'ring1', 'boots', 'ring2'];
    var slotKey = function (s) { return s === 'ring1' || s === 'ring2' ? 'ring' : s; };
    var slotName = function (s) { return LB.slots[s] || s; };
    var isAuraSkill = function (k) { return (k.tags || []).indexOf('aura') >= 0; };

    function statText(stat, val) {
      var tpl = LB.stats[stat];
      if (!tpl) return stat + ' ' + num(val);
      var t = String(tpl);
      if (val < 0) t = t.split('+{v}').join('{v}');
      return t.split('{v}').join(num(val)).replace('+-', '-').replace('−-', '-');
    }

    // ── builds ──
    function blank(cls) {
      return { v: 1, cls: cls || D.classes[0].id, level: 60, asc: [], talents: { trees: [], alloc: {}, cores: {} },
        bar: [null, null, null, null, null], supp: [[], [], [], [], []], auras: [null, null, null, null], auraSupp: [[], [], [], []],
        runes: [null, null, null, null], gear: {}, atlas: [], solar: { slots: [null, null, null] }, notes: '' };
    }
    // Comme fix() de l'officiel (clés manquantes, classe, niveau), plus une remise en forme des structures
    // pour qu'un code abîmé ne fasse pas planter la page. Les identifiants inconnus sont conservés.
    function fix(b) {
      if (!b || typeof b !== 'object') b = {};
      var z = blank(b.cls);
      Object.keys(z).forEach(function (k) { if (b[k] == null) b[k] = z[k]; });
      if (!CL[b.cls]) b.cls = D.classes[0].id;
      b.level = Math.max(1, Math.min(R.maxLevel, parseInt(b.level, 10) || 1));
      var arr = function (x, n, fill) { x = Array.isArray(x) ? x : []; while (x.length < n) x.push(fill()); return x; };
      b.asc = Array.isArray(b.asc) ? b.asc : [];
      if (typeof b.talents !== 'object') b.talents = z.talents;
      b.talents.trees = Array.isArray(b.talents.trees) ? b.talents.trees : [];
      if (!b.talents.alloc || typeof b.talents.alloc !== 'object') b.talents.alloc = {};
      if (!b.talents.cores || typeof b.talents.cores !== 'object') b.talents.cores = {};
      b.bar = arr(b.bar, 5, function () { return null; });
      b.supp = arr(b.supp, 5, function () { return []; }).map(function (x) { return Array.isArray(x) ? x : []; });
      b.auras = arr(b.auras, 4, function () { return null; });
      b.auraSupp = arr(b.auraSupp, 4, function () { return []; }).map(function (x) { return Array.isArray(x) ? x : []; });
      b.runes = arr(b.runes, 4, function () { return null; });
      if (typeof b.gear !== 'object' || Array.isArray(b.gear)) b.gear = {};
      Object.keys(b.gear).forEach(function (s) { if (!b.gear[s] || typeof b.gear[s] !== 'object') delete b.gear[s]; });
      b.atlas = Array.isArray(b.atlas) ? b.atlas : [];
      if (!b.solar || typeof b.solar !== 'object') b.solar = { slots: [null, null, null] };
      b.solar.slots = arr(b.solar.slots, D.space.solar.slots || 3, function () { return null; });
      if (typeof b.notes !== 'string') b.notes = String(b.notes || '');
      return b;
    }
    function clone(b) { return JSON.parse(JSON.stringify(b)); }

    // ── règles ──
    var gemLv = function (b) { return R.gemCap[Math.min(R.gemCap.length, b.level) - 1]; };
    var talentPts = function (b) { return Math.max(0, b.level - 1); };
    var ascPts = function (b) { return R.ascLevels.filter(function (l) { return b.level >= l; }).length; };
    var spentTalents = function (b) { var t = 0; Object.keys(b.talents.alloc).forEach(function (k) { t += b.talents.alloc[k] || 0; }); return t; };
    function treePts(b, tid) { var t = 0; (TR[tid] ? TR[tid].nodes : []).forEach(function (n) { t += b.talents.alloc[n.id] || 0; }); return t; }
    function colNeed(tree, c) { var thr = tree.thresholds || [0, 3, 6, 9, 12, 15]; return c < thr.length ? (thr[c] || 0) : (thr[thr.length - 1] || 0) + 3 * (c - thr.length + 1); }
    function nodeOf(tree, id) { return tree.nodes.filter(function (n) { return n.id === id; })[0]; }
    function canAlloc(b, tree, n) {
      var a = b.talents.alloc;
      if (spentTalents(b) >= talentPts(b)) return false;
      if ((a[n.id] || 0) >= n.max) return false;
      if (treePts(b, tree.id) < colNeed(tree, n.col)) return false;
      if (n.req) { var rq = nodeOf(tree, n.req); if (rq && (a[n.req] || 0) < rq.max) return false; }
      return true;
    }
    // Raison du refus (pour les infobulles) ; '' si le nœud peut être pris
    function allocBlock(b, tree, n) {
      var a = b.talents.alloc;
      if ((a[n.id] || 0) >= n.max) return T('blk.maxRank');
      if (spentTalents(b) >= talentPts(b)) return T('blk.noTalent', { n: b.level });
      var need = colNeed(tree, n.col);
      if (treePts(b, tree.id) < need) return T('blk.colNeed', { n: need, t: treePts(b, tree.id) });
      if (n.req) { var rq = nodeOf(tree, n.req); if (rq && (a[n.req] || 0) < rq.max) return T('blk.req', { r: rq.name, a: a[n.req] || 0, m: rq.max }); }
      return '';
    }
    function canRefund(b, tree, n) {
      var a = b.talents.alloc, rank = a[n.id] || 0;
      if (rank <= 0) return false;
      if (tree.nodes.some(function (o) { return o.req === n.id && (a[o.id] || 0) > 0; })) return false;
      var tp = treePts(b, tree.id) - 1;
      return tree.nodes.every(function (o) { var r = o.id === n.id ? rank - 1 : (a[o.id] || 0); return r <= 0 || tp >= colNeed(tree, o.col); });
    }
    function treeOpen(b, i) { return i === 0 || (b.talents.trees[i - 1] && treePts(b, b.talents.trees[i - 1]) >= R.treeUnlock); }
    function resetTree(b, tid) {
      var t = TR[tid]; if (!t) return;
      t.nodes.forEach(function (n) { delete b.talents.alloc[n.id]; });
      Object.keys(b.talents.cores).forEach(function (k) { if (k.indexOf(tid + ':') === 0) delete b.talents.cores[k]; });
    }

    // Arbre de classe : départ dès le niveau du passif, sinon lié à un nœud pris ; retrait si le reste reste relié.
    function clsNode(c, id) { return c.tree.filter(function (n) { return n.id === id; })[0]; }
    function ascCan(b, c, n) {
      if (b.asc.indexOf(n.id) >= 0 || b.asc.length >= ascPts(b)) return false;
      if (n.start) return b.level >= ((c.passive || {}).level || 5);
      return n.links.some(function (l) { return b.asc.indexOf(l) >= 0; });
    }
    function ascConnected(c, taken) {
      var ok = {}, changedF = true;
      while (changedF) {
        changedF = false;
        taken.forEach(function (id) {
          if (ok[id]) return;
          var n = clsNode(c, id); if (!n) return;
          if (n.start || n.links.some(function (l) { return ok[l]; })) { ok[id] = true; changedF = true; }
        });
      }
      return taken.every(function (id) { return ok[id]; });
    }
    // Arbre des Terres : relié au départ par des nœuds alloués.
    function atlasReach(alloc, target) {
      var seen = {}, q = ['start'];
      while (q.length) {
        var cur = q.shift(); if (seen[cur]) continue; seen[cur] = true;
        if (cur === target) return true;
        if (cur === 'start' || alloc.indexOf(cur) >= 0) ((ATLAS[cur] || {}).links || []).forEach(function (l) { if (!seen[l]) q.push(l); });
      }
      return false;
    }
    function atlasCanRemove(b, id) {
      if (id === 'start' || b.atlas.indexOf(id) < 0) return false;
      var rest = b.atlas.filter(function (x) { return x !== id; });
      return rest.every(function (x) { return atlasReach(rest, x); });
    }

    // ── objets ──
    function baseOf(slot, id) {
      if (slot === 'weapon') return WEAP[id];
      if (slot === 'offhand') return SHIELD[id] || WEAP[id];
      return (ARM[slotKey(slot)] || {})[id];
    }
    function isWeaponBase(base) { return base && base.aps != null; }
    function poolKey(slot, base) {
      if (isWeaponBase(base)) return R.minionKinds.indexOf(base.kind) >= 0 ? 'weapon_minion' : 'weapon';
      return slotKey(slot);
    }
    function tierMinIlvl(tiers, gi) {
      var n = tiers.length - gi, lv = tiers[gi][0];
      R.tierCapLv.forEach(function (c) { if (n < c[1]) lv = Math.max(lv, c[0]); });
      return lv;
    }
    function tierOk(tiers, gi, il) { return il >= tierMinIlvl(tiers, gi); }
    function bestTier(tiers, il) { for (var gi = tiers.length - 1; gi >= 0; gi--) if (tierOk(tiers, gi, il)) return tiers.length - gi; return 0; }
    function tierRange(d, t) { return d.tiers[d.tiers.length - t]; }
    function tierColor(t) {
      var C = R.tierColors, n = C.length - 1, x = Math.max(0, Math.min(1, (t - 1) / n)) * n, i = Math.floor(x), f = x - i;
      var a = C[i], c = C[Math.min(i + 1, n)];
      var mix = function (k) { return Math.round(parseInt(a.substr(k, 2), 16) * (1 - f) + parseInt(c.substr(k, 2), 16) * f); };
      return 'rgb(' + mix(1) + ',' + mix(3) + ',' + mix(5) + ')';
    }
    var energyMax = function (il) { for (var i = 0; i < R.energyBrackets.length; i++) if (il >= R.energyBrackets[i][0]) return R.energyBrackets[i][1]; return 0; };
    function affixPool(slot, base) { return D.items.pools[poolKey(slot, base)] || []; }
    function affixDef(slot, base, stat) { return affixPool(slot, base).filter(function (a) { return a.stat === stat; })[0]; }
    function basesFor(s) {
      if (s === 'weapon') return D.items.weapons;
      if (s === 'offhand') return D.items.shields.concat(D.items.weapons.filter(function (w) { return R.twoHanded.indexOf(w.kind) < 0; }));
      return D.items.armor[slotKey(s)] || [];
    }
    function legsFor(s) {
      var k = slotKey(s);
      return D.items.legendaries.filter(function (l) {
        if (s === 'offhand') return l.slot === 'offhand' || (l.slot === 'weapon' && R.twoHanded.indexOf(l.kind) < 0);
        return l.slot === k || (k === 'ring' && (l.slot === 'ring1' || l.slot === 'ring2'));
      });
    }
    // Statistiques d'un objet planifié : implicite, énergie, affixes, corruption, glitch, légendaire.
    function itemInfo(slot, it) {
      if (!it) return null;
      var st = {}, add = function (k, v) { if (v) st[k] = (st[k] || 0) + v; };
      var info = { stats: st, flags: [], dmg: null, req: 1, name: '', color: R.rarityColors[it.r] || '#d8d8d8', type: '', icon: null, base: null };
      if (it.r === 'legendary') {
        var L = LEG[it.l]; if (!L) return null;
        info.name = L.name; info.req = L.req; info.color = R.rarityColors.legendary; info.icon = L.icon; info.leg = L;
        Object.keys(L.implicit || {}).forEach(function (k) { add(k, L.implicit[k]); });
        (L.stats || []).forEach(function (s) { add(s.stat, s.val); });
        info.flags = L.flags || [];
        if (L.kind) { info.dmg = [L.wMin, L.wMax, L.aps]; info.kind = L.kind; }
        info.type = L.kind ? (LB.kinds[L.kind] || '') : slotName(slotKey(L.slot));
      } else {
        var b = baseOf(slot, it.b); if (!b) return null;
        var il = it.il || 1;
        info.base = b; info.icon = b.icon; info.req = Math.max(b.req, Math.max(1, Math.floor(il * 0.75)));
        if (isWeaponBase(b)) {
          if (b.implStat) add(b.implStat, Math.max(b.implBase, Math.floor(b.implBase + il * b.implScale)));
          var dm = Math.max(1, Math.floor(b.d + b.s * il)); info.dmg = [dm, dm, b.aps]; info.kind = b.kind;
          info.type = LB.kinds[b.kind] || '';
        } else {
          Object.keys(b.implicit || {}).forEach(function (k) { add(k, b.implicit[k]); });
          info.type = b.kind === 'shield' ? (LB.kinds.shield || '') : slotName(slotKey(slot));
          if (b.kind === 'shield') info.kind = 'shield';
        }
        if (it.e) add('energyMax', it.e);
        (it.a || []).forEach(function (a) { add(a.s, a.v); });
        if (it.r === 'glitched' && it.g) add(it.g.s, it.g.v);
        var pre = (it.a || []).filter(function (a) { var d = affixDef(slot, b, a.s); return d && d.isP; })[0];
        var suf = (it.a || []).filter(function (a) { var d = affixDef(slot, b, a.s); return d && !d.isP; })[0];
        if (it.r === 'normal') info.name = b.name;
        else if (it.r === 'magic') info.name = [pre && affixDef(slot, b, pre.s).name, b.name, suf && affixDef(slot, b, suf.s).name].filter(Boolean).join(' ');
        else info.name = it.n || T('rar.' + it.r) || b.name;
        if (it.r === 'glitched') info.color = R.glitchColor;
      }
      if (it.c) add(it.c.s, it.c.v);
      return info;
    }
    function hands(info) { return info && info.kind && R.twoHanded.indexOf(info.kind) >= 0 ? 2 : 1; }
    function trimMagic(s, it) {
      var base = baseOf(s, it.b), p = 0, q = 0;
      it.a = (it.a || []).filter(function (a) { var d = affixDef(s, base, a.s); if (!d) return false; if (d.isP) return ++p <= 1; return ++q <= 1; });
    }
    function clampItem(s, it) {
      var base = baseOf(s, it.b);
      (it.a || []).forEach(function (a) {
        var d = affixDef(s, base, a.s); if (!d) return;
        var best = bestTier(d.tiers, it.il);
        if (best && a.t < best) { a.t = best; var tr = tierRange(d, a.t); a.v = Math.max(tr[1], Math.min(tr[2], a.v)); }
      });
      it.e = Math.min(it.e || 0, energyMax(it.il));
    }
    // Valeurs d'un support au niveau L (Combat.support_values) : mod au niveau 1 + lvl × (L − 1) / 19.
    function supportValues(sp, lv) {
      var v = {}, k = (Math.max(1, lv) - 1) / 19;
      Object.keys(sp.mod || {}).forEach(function (x) { v[x] = sp.mod[x]; });
      Object.keys(sp.lvl || {}).forEach(function (x) { v[x] = (v[x] || 0) + sp.lvl[x] * k; });
      return v;
    }
    function supportFits(sp, sid, links) {
      if (!sp) return false;
      if (sp.compat.indexOf(sid) >= 0) return true;
      return links.indexOf('spellTotem') >= 0 && sp.compatTotem.indexOf(sid) >= 0;
    }
    // Pourquoi un support ne va pas sur une compétence ('' si compatible)
    function supportBlock(sp, sid, links, aura) {
      var s = SK[sid];
      if (!s) return T('sb.noSkill');
      if (!!sp.aura !== !!aura) return sp.aura ? T('sb.auraOnly') : T('sb.notAura');
      if (supportFits(sp, sid, links)) return '';
      if (sp.compatTotem.indexOf(sid) >= 0) return T('sb.totem', { s: s.name, t: (SP.spellTotem || {}).name || 'spellTotem' });
      var req = (sp.req || []).map(function (g) { return LB.tags[g] || g; }).join(', ');
      return T('sb.incompat', { s: s.name }) + (req ? T('sb.applies', { r: req }) : '');
    }
    function pruneSupp(list, sid) {
      for (var j = 0; j < list.length; j++) if (list[j] && !supportFits(SP[list[j]], sid, list)) list[j] = null;
    }
    var supportCostTo = function (list) { var hi = -1, c = 0; (list || []).forEach(function (x, j) { if (x) hi = j; }); for (var j = 0; j <= hi; j++) c += R.supportSlotCost[j] || 3; return c; };

    // ── système solaire ──
    function solar(b) {
      var S = D.space.solar, total = {}, lines = [], placed = [];
      b.solar.slots.forEach(function (x, i) { if (x && PLANETS[x.p]) placed.push({ i: i, x: x, p: PLANETS[x.p] }); });
      placed.forEach(function (o) {
        var k = (1 + R.starStep * ((o.x.s || 1) - 1)) * (S.slot_mult[Math.min(o.i, S.slot_mult.length - 1)] || 1);
        var got = {};
        Object.keys(o.p.bonus || {}).forEach(function (s) { got[s] = o.p.bonus[s] * k; total[s] = (total[s] || 0) + got[s]; });
        lines[o.i] = { k: k, stats: got };
      });
      var combo = '';
      if (placed.length === S.slots) {
        var f = placed.map(function (o) { return o.p.family; });
        var same = f.every(function (x) { return x === f[0]; }), distinct = f[0] !== f[1] && f[1] !== f[2] && f[0] !== f[2];
        var cb = same ? S.same_family : (distinct ? S.all_families : null);
        if (cb) { combo = cb.name; Object.keys(cb.stats).forEach(function (s) { total[s] = (total[s] || 0) + cb.stats[s]; }); }
      }
      return { total: total, lines: lines, combo: combo };
    }

    // ── calcul du résumé (port fidèle de compute() de l'officiel) ──
    function compute(b) {
      var W = function (k, o) { return T('warn.' + k, o); };
      var stats = {}, map = {}, warns = [], coreFlags = {};
      var add = function (src, k, v) { if (!v) return; (stats[k] = stats[k] || { t: 0, s: [] }).t += v; stats[k].s.push([src, v]); };
      var c = CL[b.cls];
      b.asc.forEach(function (id) { var n = clsNode(c, id); if (n) Object.keys(n.stats || {}).forEach(function (k) { add(T('src.asc') + ' · ' + n.name, k, n.stats[k]); }); });
      Object.keys(b.talents.alloc).forEach(function (id) {
        var r = b.talents.alloc[id] || 0, t = NODE_TREE[id]; if (!r || !t) return;
        var n = nodeOf(t, id); Object.keys(n.stats || {}).forEach(function (k) { add(t.name + ' · ' + n.name, k, n.stats[k] * r); });
      });
      Object.keys(b.talents.cores).forEach(function (key) {
        var tid = key.split(':')[0], tier = +key.split(':')[1], t = TR[tid]; if (!t) return;
        t.cores.forEach(function (ct) { if (ct.tier !== tier) return; ct.choices.forEach(function (ch) {
          if (ch.id === b.talents.cores[key]) { Object.keys(ch.stats || {}).forEach(function (k) { add(t.name + ' · ' + ch.name, k, ch.stats[k]); }); (ch.flags || []).forEach(function (f) { coreFlags[f] = true; }); }
          if (ch.id === b.talents.cores[key] && treePts(b, tid) < ct.need) warns.push(W('treeLocked', { t: ch.name, n: ct.need }));
        }); });
      });
      var glitched = 0, flags = {};
      SLOTS.forEach(function (s) {
        var info = itemInfo(s, b.gear[s]); if (!info) return;
        Object.keys(info.stats).forEach(function (k) { add(slotName(s) + ' · ' + info.name, k, info.stats[k]); });
        info.flags.forEach(function (f) { flags[f.id] = true; });
        if (b.gear[s].r === 'glitched') glitched++;
        if (info.req > b.level) warns.push(W('req', { i: info.name, n: info.req }));
      });
      var wi = itemInfo('weapon', b.gear.weapon);
      if (wi && hands(wi) === 2 && b.gear.offhand) warns.push(W('twoHand'));
      Object.keys(R.glitchLegPerItem).forEach(function (f) {
        if (!flags[f] || !glitched) return;
        var per = R.glitchLegPerItem[f]; Object.keys(per).forEach(function (k) { add(T('src.glitch'), k, per[k] * glitched); });
      });
      var sol = solar(b);
      Object.keys(sol.total).forEach(function (k) { add(T('src.solar'), k, sol.total[k]); });
      b.atlas.forEach(function (id) { var n = ATLAS[id]; if (n) Object.keys(n.stats || {}).forEach(function (k) { map[k] = (map[k] || 0) + n.stats[k]; }); });
      var energy = R.energyBase + R.energyPerLevel * b.level + ((stats.energyMax || {}).t || 0);
      var spent = 0;
      var cost = function (list) { var hi = -1; (list || []).forEach(function (x, j) { if (x) hi = j; }); for (var j = 0; j <= hi; j++) spent += R.supportSlotCost[j] || 3; };
      b.bar.forEach(function (sid, i) { if (b.level >= R.skillSlotLevels[i]) cost(b.supp[i]); });
      b.auras.forEach(function (aid, i) { if (aid) cost(b.auraSupp[i]); });
      var A = R.aura, effPct = (stats.auraEffectPct || {}).t || 0, resPct = (stats.reservationPct || {}).t || 0;
      var blood = flags.bloodMagic || coreFlags.bloodMagic, reserve = 0, reserveLife = 0, auraOff = [], auraOn = [];
      var glv = gemLv(b);
      b.auras.forEach(function (aid, i) {
        var def = SK[aid]; if (!def || b.level < R.auraSlotLevels[i]) return;
        var eff = 1 + effPct / 100, cc = 1, more = 1, onBlood = false, used = {};
        (b.auraSupp[i] || []).forEach(function (sid) {
          var sp = SP[sid]; if (!sp || used[sid] || !sp.aura) return; used[sid] = true;
          cc += (sp.cost || 1) - 1;
          var m = supportValues(sp, glv);
          eff += (m.auraEffect || 0) / 100;
          if (m.auraMore) more *= 1 + m.auraMore / 100;
          if (m.bloodReserve != null) onBlood = true;
        });
        var rv = (def.reserve || 30) * Math.max(A.minCost, cc) * (1 + resPct / 100);
        var life = onBlood || blood;
        if (life ? reserveLife + rv > A.lifeCap + 0.001 : reserve + rv > A.manaCap + 0.001) { auraOff.push(def.name); return; }
        if (life) reserveLife += rv; else reserve += rv;
        auraOn.push({ i: i, id: aid, rv: Math.round(rv * 10) / 10, life: !!life });
        var lvs = 1 + A.lvScale * (glv - 1);
        Object.keys(def.stats || {}).forEach(function (k) { add(def.name, k, def.stats[k] * lvs * eff * more); });
      });
      auraOff.forEach(function (n) { warns.push(W('auraOff', { a: n })); });
      var tp = spentTalents(b), tmax = talentPts(b), ap = b.asc.length, amax = ascPts(b);
      if (tp > tmax) warns.push(W('talents', { a: tp, b: tmax }));
      if (ap > amax) warns.push(W('asc', { a: ap, b: amax }));
      if (spent > energy) warns.push(W('energy', { a: spent, b: energy }));
      b.talents.trees.forEach(function (tid, i) { if (!treeOpen(b, i)) warns.push(W('treeLocked', { t: (TR[tid] || {}).name || tid, n: R.treeUnlock })); });
      var kind = wi && wi.kind;
      b.bar.forEach(function (sid) {
        var s = SK[sid]; if (!s || !s.weapons || !s.weapons.length) return;
        if (s.weapons.indexOf(kind) < 0) warns.push(W('weapon', { s: s.name, w: s.weapons.map(function (k) { return LB.kinds[k] || k; }).join(', ') }));
      });
      return { stats: stats, map: map, warns: warns, energy: energy, spent: spent, reserve: Math.round(reserve * 10) / 10, reserveLife: Math.round(reserveLife * 10) / 10,
        tp: tp, tmax: tmax, ap: ap, amax: amax, solar: sol, gemLv: glv, auraOn: auraOn, flags: flags, coreFlags: coreFlags };
    }

    // ── contrôle strict des règles (en plus des avertissements de l'officiel) : chemins, rangs, compatibilités ──
    function validate(b) {
      var out = [], c = CL[b.cls], a = b.talents.alloc;
      var seenAsc = {}, lvPassive = (c.passive || {}).level || 5;
      b.asc.forEach(function (id) { if (!clsNode(c, id)) out.push(T('v.ascUnknown', { id: id })); if (seenAsc[id]) out.push(T('v.ascDupe', { id: id })); seenAsc[id] = 1; });
      if (!ascConnected(c, b.asc.filter(function (id) { return clsNode(c, id); }))) out.push(T('v.ascLinks'));
      if (b.asc.length && b.level < lvPassive) out.push(T('v.ascLevel', { n: lvPassive }));
      Object.keys(a).forEach(function (id) {
        var t = NODE_TREE[id], r = a[id] || 0; if (!r) return;
        if (!t) { out.push(T('v.talentUnknown', { id: id })); return; }
        var n = NODE[id];
        if (b.talents.trees.indexOf(t.id) < 0) out.push(T('v.godNotPicked', { n: n.name, t: t.name }));
        if (r > n.max) out.push(T('v.rank', { n: n.name, r: r, m: n.max }));
        if (treePts(b, t.id) < colNeed(t, n.col)) out.push(T('v.colNeed', { n: n.name, p: colNeed(t, n.col), t: t.name }));
        if (n.req) { var rq = NODE[n.req]; if (rq && (a[n.req] || 0) < rq.max) out.push(T('v.prereq', { n: n.name, r: rq.name })); }
      });
      var seenT = {};
      b.talents.trees.forEach(function (tid) { if (!TR[tid]) out.push(T('v.godUnknown', { id: tid })); if (seenT[tid]) out.push(T('v.godDupe', { id: tid })); seenT[tid] = 1; });
      if (b.talents.trees.length > R.treeSlots) out.push(T('v.godMany', { a: b.talents.trees.length, b: R.treeSlots }));
      var check = function (sid, supp, aura, label) {
        if (!sid) { if (supp.some(Boolean)) out.push(T('v.suppNoSkill', { l: label })); return; }
        var s = SK[sid]; if (!s) { out.push(T('v.skillUnknown', { l: label, id: sid })); return; }
        if (isAuraSkill(s) !== !!aura) out.push(T('v.skillWrongSlot', { l: label, s: s.name }));
        var seen = {};
        supp.forEach(function (x) {
          if (!x) return; var sp = SP[x];
          if (!sp) { out.push(T('v.suppUnknown', { l: label, id: x })); return; }
          if (seen[x]) out.push(T('v.suppDupe', { l: label, s: sp.name })); seen[x] = 1;
          var why = supportBlock(sp, sid, supp, aura); if (why) out.push(T('ui.colon', { a: sp.name, b: why }));
        });
      };
      var dupe = function (list, key) { var seen = {}; list.forEach(function (x) { if (x && seen[x]) out.push(T(key, { s: (SK[x] || {}).name || x })); seen[x] = 1; }); };
      var locked = function (label, n) { out.push(T('v.slotLocked', { l: label, n: n })); };
      b.bar.forEach(function (sid, i) { var l = T('sk.slot', { n: i + 1 }); check(sid, b.supp[i] || [], false, l); if (sid && b.level < R.skillSlotLevels[i]) locked(l, R.skillSlotLevels[i]); });
      b.auras.forEach(function (aid, i) { var l = T('sk.aura', { n: i + 1 }); check(aid, b.auraSupp[i] || [], true, l); if (aid && b.level < R.auraSlotLevels[i]) locked(l, R.auraSlotLevels[i]); });
      dupe(b.bar, 'v.dupeSkill'); dupe(b.auras, 'v.dupeAura'); dupe(b.runes, 'v.dupeRune');
      b.runes.forEach(function (rid, i) {
        if (!rid) return;
        if (b.cls !== R.runeClass) out.push(T('v.runeClass', { c: (CL[R.runeClass] || {}).name || R.runeClass }));
        if (!SK[rid] || !SK[rid].runeElem) out.push(T('v.runeUnknown', { id: rid }));
        if (b.level < R.runeSlotLevels[i]) locked(T('v.rune', { n: i + 1 }), R.runeSlotLevels[i]);
      });
      Object.keys(b.gear).forEach(function (s) {
        var it = b.gear[s];
        if (SLOTS.indexOf(s) < 0) { out.push(T('v.slotUnknown', { id: s })); return; }
        var info = itemInfo(s, it);
        if (!info) { out.push(T('v.itemUnknown', { s: slotName(s) })); return; }
        if (it.r === 'legendary') { if (legsFor(s).indexOf(info.leg) < 0) out.push(T('v.legSlot', { i: info.name, s: slotName(s) })); return; }
        if (basesFor(s).indexOf(info.base) < 0) out.push(T('v.baseSlot', { i: info.name, s: slotName(s) }));
        var maxA = it.r === 'magic' ? 1 : it.r === 'normal' ? 0 : 3, nP = 0, nS = 0, cat = {}, used = {};
        (it.a || []).forEach(function (x) {
          var d = affixDef(s, info.base, x.s);
          if (!d) { out.push(T('v.affixBad', { i: info.name, id: x.s })); return; }
          if (used[x.s]) out.push(T('v.affixDupe', { i: info.name })); used[x.s] = 1;
          if (d.isP) nP++; else nS++;
          cat[d.cat] = (cat[d.cat] || 0) + 1;
          var gi = d.tiers.length - x.t;
          if (!(gi >= 0 && gi < d.tiers.length) || !tierOk(d.tiers, gi, it.il || 1)) { out.push(T('v.tier', { i: info.name, t: x.t, n: it.il })); return; }
          var tr = d.tiers[gi];
          if (x.v < Math.min(tr[1], tr[2]) || x.v > Math.max(tr[1], tr[2])) out.push(T('v.range', { i: info.name, v: statText(x.s, x.v) }));
        });
        if (nP > maxA || nS > maxA) out.push(T('v.affixMany', { i: info.name }));
        Object.keys(R.catCaps).forEach(function (k) { if ((cat[k] || 0) > R.catCaps[k]) out.push(T('v.catMany', { i: info.name, c: T('cat.' + k) })); });
        if ((it.e || 0) > energyMax(it.il || 1)) out.push(T('v.energy', { i: info.name, n: energyMax(it.il || 1) }));
      });
      return out;
    }

    // ── regroupement des statistiques pour le résumé ──
    function groupOf(k) {
      if (/^(strength|dexterity|intelligence)$/.test(k)) return 'attr';
      if (/^(maxMana|mana|energyMax|reservation|auraEffect|elixir|potion)/.test(k)) return 'res';
      if (/^(maxLife|life|armor|evasion|energyShield|es[A-Z]|block|res[A-Z]|damageTaken|dodge)/.test(k)) return 'def';
      if (/^(moveSpeed|gold|rarity|xp|pickup|glitch|knockback)/.test(k)) return 'other';
      return 'off';
    }

    // ── génération : builds d'exemple et builds aléatoires valides ──
    function scoreStats(st, prefs) {
      var s = 0; Object.keys(st || {}).forEach(function (k) { var i = prefs.indexOf(k); if (i >= 0) s += (prefs.length - i) * 2 + 4; });
      return s;
    }
    function allocTalents(b, prefs, quotas, rnd) {
      var total = talentPts(b);
      b.talents.trees.forEach(function (tid, i) {
        var t = TR[tid]; if (!t) return;
        var budget = Math.round(total * (quotas ? quotas[i] || 0 : 1));
        var guard = 0;
        while (guard++ < 400 && spentTalents(b) < total && treePts(b, tid) < budget && treeOpen(b, i)) {
          var cand = t.nodes.filter(function (n) { return canAlloc(b, t, n); });
          if (!cand.length) break;
          var pick;
          if (rnd) pick = cand[Math.floor(rnd() * cand.length)];
          else pick = cand.map(function (n) { return { n: n, s: scoreStats(n.stats, prefs) + (n.kind === 'medium' ? 2 : 0) - n.col * 0.1 + ((b.talents.alloc[n.id] || 0) ? 1 : 0) }; })
            .sort(function (x, y) { return y.s - x.s; })[0].n;
          b.talents.alloc[pick.id] = (b.talents.alloc[pick.id] || 0) + 1;
        }
      });
    }
    function pickCores(b, picks, rnd) {
      b.talents.trees.forEach(function (tid) {
        var t = TR[tid]; if (!t) return;
        (t.cores || []).forEach(function (ct) {
          if (treePts(b, tid) < ct.need) return;
          var want = picks && picks[tid + ':' + ct.tier];
          var ch = ct.choices.filter(function (x) { return x.id === want; })[0] || (rnd ? ct.choices[Math.floor(rnd() * ct.choices.length)] : ct.choices[0]);
          b.talents.cores[tid + ':' + ct.tier] = ch.id;
        });
      });
    }
    function allocAsc(b, prefs, rnd) {
      var c = CL[b.cls], guard = 0;
      while (guard++ < 50 && b.asc.length < ascPts(b)) {
        var cand = c.tree.filter(function (n) { return ascCan(b, c, n); });
        if (!cand.length) break;
        var pick = rnd ? cand[Math.floor(rnd() * cand.length)] : cand.map(function (n) { return { n: n, s: scoreStats(n.stats, prefs) + (n.links.some(function (l) { return b.asc.indexOf(l) >= 0; }) ? 3 : 0) }; }).sort(function (x, y) { return y.s - x.s; })[0].n;
        b.asc.push(pick.id);
      }
    }
    function energyBudget(b) {
      var e = R.energyBase + R.energyPerLevel * b.level;
      SLOTS.forEach(function (s) { var info = itemInfo(s, b.gear[s]); if (info) e += info.stats.energyMax || 0; });
      return e;
    }
    function spentEnergy(b) {
      var sp = 0;
      b.bar.forEach(function (sid, i) { if (b.level >= R.skillSlotLevels[i]) sp += supportCostTo(b.supp[i]); });
      b.auras.forEach(function (aid, i) { if (aid) sp += supportCostTo(b.auraSupp[i]); });
      return sp;
    }
    // Ajoute des supports (liste de préférence, puis au hasard si rnd) tant que l'énergie suffit.
    function fillSupports(b, aura, i, wanted, rnd, maxN) {
      var sid = aura ? b.auras[i] : b.bar[i], list = aura ? b.auraSupp[i] : b.supp[i];
      if (!sid) return;
      var pool = (wanted || []).slice();
      if (rnd) {
        var all = D.supports.filter(function (x) { return !!x.aura === !!aura; }).map(function (x) { return x.id; });
        for (var k = all.length - 1; k > 0; k--) { var j = Math.floor(rnd() * (k + 1)), tmp = all[k]; all[k] = all[j]; all[j] = tmp; }
        pool = pool.concat(all);
      }
      var budget = energyBudget(b);
      for (var p = 0; p < pool.length && list.filter(Boolean).length < (maxN || 5); p++) {
        var spid = pool[p], sp = SP[spid];
        if (!sp || list.indexOf(spid) >= 0 || !!sp.aura !== !!aura) continue;
        var trial = list.concat([spid]);
        if (!supportFits(sp, sid, trial)) continue;
        var before = spentEnergy(b);
        var extra = supportCostTo(trial) - supportCostTo(list);
        if (before + extra > budget) break;
        list.push(spid);
      }
    }
    // Base la plus haute permise par le niveau ; les bases dont l'implicite suit les préférences passent devant.
    function bestBase(s, level, kinds, implPrefs) {
      var ok = basesFor(s).filter(function (bs) { return bs.req <= level && (!kinds || kinds.indexOf(bs.kind) >= 0); });
      var sc = function (bs) {
        var keys = bs.implStat ? [bs.implStat] : Object.keys(bs.implicit || {});
        return bs.req + (keys.some(function (k) { return (implPrefs || []).indexOf(k) >= 0; }) ? 100 : 0);
      };
      ok.sort(function (x, y) { return sc(y) - sc(x); });
      return ok[0];
    }
    function makeItem(s, base, r, il, prefs, rnd) {
      var it = { r: r, b: base.id, il: il, a: [], e: 0 };
      var em = energyMax(il); it.e = rnd ? Math.floor(rnd() * (em + 1)) : em;
      if (r === 'normal') return it;
      var max = r === 'magic' ? 1 : 3, pool = affixPool(s, base), cat = {};
      [true, false].forEach(function (isP) {
        var cand = pool.filter(function (d) { return d.isP === isP && bestTier(d.tiers, il) > 0; });
        if (rnd) cand.sort(function () { return rnd() - 0.5; });
        else {
          var rank = function (d) { var i = prefs.indexOf(d.stat); return i < 0 ? 999 : i; };
          cand.sort(function (x, y) { return rank(x) - rank(y) || y.w - x.w; });
        }
        var n = rnd ? Math.floor(rnd() * (max + 1)) : max;
        cand.forEach(function (d) {
          if (n <= 0) return;
          if (R.catCaps[d.cat] != null && (cat[d.cat] || 0) >= R.catCaps[d.cat]) return;
          var best = bestTier(d.tiers, il), t = best;
          if (rnd) t = best + Math.floor(rnd() * (d.tiers.length - best + 1));
          var tr = tierRange(d, t), lo = Math.min(tr[1], tr[2]), hi = Math.max(tr[1], tr[2]);
          var v = rnd ? lo + Math.floor(rnd() * (hi - lo + 1)) : tr[2];
          it.a.push({ s: d.stat, t: t, v: v }); cat[d.cat] = (cat[d.cat] || 0) + 1; n--;
        });
      });
      if (r === 'rare' || r === 'glitched') it.n = '';
      if (r === 'glitched') { var g = D.items.glitch[rnd ? Math.floor(rnd() * D.items.glitch.length) : 0]; it.g = { s: g.stat, v: g.max }; }
      return it;
    }
    // Build d'exemple : spécification lisible → état complet et valide.
    function autoBuild(spec) {
      var b = blank(spec.cls); b.level = spec.level;
      var prefs = spec.prefs || [];
      // équipement d'abord : il fixe l'énergie disponible pour les supports
      Object.keys(spec.gear || {}).forEach(function (s) {
        var g = spec.gear[s];
        if (g.leg) { b.gear[s] = { r: 'legendary', l: g.leg, c: g.c || null }; return; }
        var base = g.base ? baseOf(s, g.base) : bestBase(s, b.level, g.kinds, g.impl || spec.implPrefs);
        if (!base) return;
        var il = Math.min(R.maxLevel, g.il || b.level);
        b.gear[s] = makeItem(s, base, g.r || 'rare', il, g.prefs || prefs);
        if (g.n) b.gear[s].n = g.n;
        if (g.c) b.gear[s].c = g.c;
      });
      (spec.bar || []).forEach(function (x, i) { if (b.level >= R.skillSlotLevels[i]) b.bar[i] = x.id; });
      (spec.auras || []).forEach(function (x, i) { if (b.level >= R.auraSlotLevels[i]) b.auras[i] = x.id; });
      (spec.auras || []).forEach(function (x, i) { if (b.auras[i]) fillSupports(b, true, i, x.supp, null, x.max); });
      (spec.bar || []).forEach(function (x, i) { if (b.bar[i]) fillSupports(b, false, i, x.supp, null, x.max); });
      (spec.runes || []).forEach(function (id, i) { if (b.level >= R.runeSlotLevels[i]) b.runes[i] = id; });
      b.talents.trees = (spec.trees || []).slice(0, R.treeSlots);
      allocTalents(b, prefs, spec.quotas);
      pickCores(b, spec.cores);
      allocAsc(b, spec.ascPrefs || prefs);
      var guard = 0;
      while (guard++ < 200 && b.atlas.length < (spec.atlasN || 0)) {
        var cand = Object.keys(ATLAS).filter(function (id) { return id !== 'start' && b.atlas.indexOf(id) < 0 && atlasReach(b.atlas, id); });
        if (!cand.length) break;
        cand.sort(function (x, y) { return scoreStats(ATLAS[y].stats, spec.atlasPrefs || []) - scoreStats(ATLAS[x].stats, spec.atlasPrefs || []); });
        b.atlas.push(cand[0]);
      }
      (spec.solar || []).forEach(function (x, i) { b.solar.slots[i] = x ? { p: x.p, s: x.s } : null; });
      b.notes = spec.notes || '';
      return b;
    }
    // Build aléatoire mais valide pour une classe (tests et bouton « au hasard »).
    function randomBuild(cls, seed) {
      var rnd = rng(seed || 1), pick = function (a) { return a[Math.floor(rnd() * a.length)]; };
      var b = blank(cls); b.level = 1 + Math.floor(rnd() * R.maxLevel);
      // équipement
      var wantTwo = rnd() < 0.4;
      SLOTS.forEach(function (s) {
        if (rnd() < 0.15) return;
        if (s === 'offhand') { var wi = itemInfo('weapon', b.gear.weapon); if (wi && hands(wi) === 2) return; }
        var r = pick(['normal', 'magic', 'rare', 'rare', 'glitched', 'legendary']);
        if (r === 'legendary') {
          var legs = legsFor(s).filter(function (l) { return l.req <= b.level; });
          if (s === 'weapon' && !wantTwo) legs = legs.filter(function (l) { return R.twoHanded.indexOf(l.kind) < 0; });
          if (legs.length) { b.gear[s] = { r: 'legendary', l: pick(legs).id, c: null }; return; }
          r = 'rare';
        }
        var bases = basesFor(s).filter(function (bs) { return bs.req <= b.level; });
        if (s === 'weapon' && !wantTwo) bases = bases.filter(function (bs) { return R.twoHanded.indexOf(bs.kind) < 0; });
        if (!bases.length) return;
        var base = pick(bases);
        var maxIl = Math.min(R.maxLevel, Math.floor((b.level + 0.999) / 0.75));
        var il = 1 + Math.floor(rnd() * maxIl);
        while (il > 1 && Math.max(base.req, Math.floor(il * 0.75)) > b.level) il--;
        b.gear[s] = makeItem(s, base, r, il, [], rnd);
      });
      SLOTS.forEach(function (s) {
        if (b.gear[s] && rnd() < 0.2) { var c = pick(D.items.corruption); b.gear[s].c = { s: c.stat, v: c.min + Math.floor(rnd() * (c.max - c.min + 1)) }; }
        if (b.gear[s] && b.gear[s].r === 'glitched' && b.gear[s].g) { var g = D.items.glitch.filter(function (x) { return x.stat === b.gear[s].g.s; })[0]; b.gear[s].g.v = g.min + Math.floor(rnd() * (g.max - g.min + 1)); }
      });
      // compétences
      var wi2 = itemInfo('weapon', b.gear.weapon), kind = wi2 && wi2.kind;
      var skills = D.skills.filter(function (k) { return !isAuraSkill(k) && !k.runeElem && (!k.weapons || !k.weapons.length || k.weapons.indexOf(kind) >= 0); });
      b.bar.forEach(function (_x, i) {
        if (b.level < R.skillSlotLevels[i] || rnd() < 0.1) return;
        var free = skills.filter(function (k) { return b.bar.indexOf(k.id) < 0; }); if (!free.length) return;
        b.bar[i] = pick(free).id;
      });
      var auras = D.skills.filter(isAuraSkill);
      b.auras.forEach(function (_x, i) {
        if (b.level < R.auraSlotLevels[i] || rnd() < 0.3) return;
        var free = auras.filter(function (k) { return b.auras.indexOf(k.id) < 0; }); if (!free.length) return;
        b.auras[i] = pick(free).id;
      });
      b.auras.forEach(function (_x, i) { fillSupports(b, true, i, [], rnd, 1 + Math.floor(rnd() * 3)); });
      b.bar.forEach(function (_x, i) { fillSupports(b, false, i, [], rnd, 1 + Math.floor(rnd() * 5)); });
      // auras au-delà du plafond de réservation : retirées pour rester valide
      for (var guardA = 0; guardA < 4; guardA++) {
        var r0 = compute(b), on = {}; r0.auraOn.forEach(function (x) { on[x.i] = true; });
        var off = b.auras.map(function (x, i) { return x && b.level >= R.auraSlotLevels[i] && !on[i] ? i : -1; }).filter(function (i) { return i >= 0; });
        if (!off.length) break;
        off.forEach(function (i) { b.auras[i] = null; b.auraSupp[i] = []; });
      }
      if (cls === R.runeClass) {
        var runes = D.skills.filter(function (k) { return k.runeElem; });
        b.runes.forEach(function (_x, i) { if (b.level < R.runeSlotLevels[i] || rnd() < 0.2) return; var free = runes.filter(function (k) { return b.runes.indexOf(k.id) < 0; }); if (free.length) b.runes[i] = pick(free).id; });
      }
      // talents
      var trees = D.talents.trees.map(function (t) { return t.id; }).sort(function () { return rnd() - 0.5; });
      b.talents.trees = [trees[0]];
      var total = talentPts(b), guard = 0;
      while (guard++ < 2000 && spentTalents(b) < total) {
        var last = b.talents.trees[b.talents.trees.length - 1];
        if (b.talents.trees.length < R.treeSlots && treePts(b, last) >= R.treeUnlock && rnd() < 0.15) b.talents.trees.push(trees[b.talents.trees.length]);
        var cand = [];
        b.talents.trees.forEach(function (tid, i) { if (!treeOpen(b, i)) return; TR[tid].nodes.forEach(function (n) { if (canAlloc(b, TR[tid], n)) cand.push(n); }); });
        if (!cand.length) {
          if (b.talents.trees.length < R.treeSlots && treePts(b, last) >= R.treeUnlock) { b.talents.trees.push(trees[b.talents.trees.length]); continue; }
          break;
        }
        var n = pick(cand); b.talents.alloc[n.id] = (b.talents.alloc[n.id] || 0) + 1;
        if (rnd() < 0.05) break;
      }
      pickCores(b, null, rnd);
      allocAsc(b, [], rnd);
      var na = Math.floor(rnd() * 30);
      for (var k = 0; k < na; k++) {
        var cAt = Object.keys(ATLAS).filter(function (id) { return id !== 'start' && b.atlas.indexOf(id) < 0 && atlasReach(b.atlas, id); });
        if (!cAt.length) break; b.atlas.push(pick(cAt));
      }
      b.solar.slots = b.solar.slots.map(function () { return rnd() < 0.3 ? null : { p: pick(D.space.planets).id, s: 1 + Math.floor(rnd() * 5) }; });
      b.notes = T('ex.random', { n: seed });
      return b;
    }
    // Build d'exemple dans la langue du moteur : état complet + nom, résumé et notes traduits (noms tirés des données).
    function example(ex) {
      var b = autoBuild(ex.spec), c = CL[ex.spec.cls] || {}, r = ex.rot || [];
      var sk = function (id) { return (SK[id] || {}).name || id; };
      b.notes = [T('ex.head'), T('ex.' + ex.key + '.rot', { a: sk(r[0]), b: sk(r[1]), c: sk(r[2]) }), T('ex.' + ex.key + '.prio')].join('\n');
      return { key: ex.key, build: b, cls: c, short: c.name + ', ' + sk(ex.skill), name: T('ex.title', { c: c.name, s: sk(ex.skill) }),
        resume: T('ex.' + ex.key + '.resume', { m: sk(ex.m) }) };
    }

    return {
      D: D, R: R, LB: LB, I: I, t: T, F: F, num: num, num2: I.num2, pct: I.pct, cmp: I.cmp, lang: I.lang,
      SK: SK, SP: SP, CL: CL, TR: TR, LEG: LEG, WEAP: WEAP, SHIELD: SHIELD, ARM: ARM, NODE_TREE: NODE_TREE, NODE: NODE, CORE_TREE: CORE_TREE, ATLAS: ATLAS, PLANETS: PLANETS,
      SLOTS: SLOTS, slotKey: slotKey, slotName: slotName, isAuraSkill: isAuraSkill, statText: statText,
      blank: blank, fix: fix, clone: clone,
      gemLv: gemLv, talentPts: talentPts, ascPts: ascPts, spentTalents: spentTalents, treePts: treePts, colNeed: colNeed, nodeOf: nodeOf,
      canAlloc: canAlloc, allocBlock: allocBlock, canRefund: canRefund, treeOpen: treeOpen, resetTree: resetTree,
      clsNode: clsNode, ascCan: ascCan, ascConnected: ascConnected, atlasReach: atlasReach, atlasCanRemove: atlasCanRemove,
      baseOf: baseOf, isWeaponBase: isWeaponBase, poolKey: poolKey, tierMinIlvl: tierMinIlvl, tierOk: tierOk, bestTier: bestTier, tierRange: tierRange, tierColor: tierColor,
      energyMax: energyMax, affixPool: affixPool, affixDef: affixDef, basesFor: basesFor, legsFor: legsFor, itemInfo: itemInfo, hands: hands, trimMagic: trimMagic, clampItem: clampItem,
      supportValues: supportValues, supportFits: supportFits, supportBlock: supportBlock, pruneSupp: pruneSupp, supportCostTo: supportCostTo,
      solar: solar, compute: compute, validate: validate, groupOf: groupOf,
      autoBuild: autoBuild, randomBuild: randomBuild, example: example
    };
  }

  // ───────────────────────────── builds d'exemple ─────────────────────────────
  // Spécifications lisibles ; autoBuild() en tire un état complet et conforme aux règles, example() y ajoute les textes traduits
  // (createur-i18n.js : ex.<clé>.resume / .rot / .prio ; skill = compétence du titre, rot = compétences citées dans la rotation).
  // Les légendaires sont désignés par leur identifiant (nom français, identique dans toutes les langues des données).
  var EXEMPLES = [
    {
      key: 'braise', skill: 'cleave', rot: ['leap', 'cleave', 'whirlwind'],
      spec: {
        cls: 'warrior', level: 70,
        prefs: ['dmgPct', 'meleePct', 'physPct', 'areaDmgPct', 'attackSpeedPct', 'maxLife', 'maxLifePct', 'strength', 'armor', 'armorPct', 'critMulti', 'lifeLeechPct', 'resAll', 'addPhys'],
        trees: ['might', 'iron'], quotas: [0.6, 0.4],
        bar: [
          { id: 'cleave', supp: ['brutality', 'concentrated', 'multiStrike', 'leech', 'hitFlatPhys'] },
          { id: 'whirlwind', supp: ['channelSpeed', 'brutality'] },
          { id: 'leap', supp: ['cooldownMaster'] },
          { id: 'guardFortify' }, { id: 'elixirLife' }
        ],
        auras: [{ id: 'auraPhys', supp: [] }, { id: 'auraArmor', supp: [] }],
        gear: {
          weapon: { kinds: ['sword2h'] }, helm: {}, chest: {}, gloves: { leg: 'Poigne du Titan' }, boots: {}, belt: {}, amulet: {}, ring1: {}, ring2: { impl: ['resCold'] }
        },
        implPrefs: ['armor', 'strength', 'resFire'],
        atlasN: 12, atlasPrefs: ['rarityPct', 'qtyPct'],
        solar: [{ p: 'xerion', s: 3 }, null, null]
      }
    },
    {
      key: 'pyro', skill: 'fireball', m: 'meteor', rot: ['meteor', 'fireball', 'blink'],
      spec: {
        cls: 'pyromancer', level: 70,
        prefs: ['firePct', 'spellPct', 'dmgPct', 'castSpeedPct', 'igniteDmgPct', 'igniteChance', 'critChance', 'critMulti', 'intelligence', 'maxMana', 'energyShield', 'maxLife', 'projPct', 'addSpell'],
        trees: ['flame', 'knowledge'], quotas: [0.6, 0.4],
        bar: [
          { id: 'fireball', supp: ['multiProj', 'fireAdd', 'igniteFury', 'swiftCaster', 'elemFocus'] },
          { id: 'meteor', supp: ['bigArea', 'concentrated'] },
          { id: 'blink' }, { id: 'curseFire' }, { id: 'elixirMana' }
        ],
        auras: [{ id: 'auraFire', supp: ['auraPotency'] }, { id: 'auraES', supp: [] }],
        gear: {
          weapon: { kinds: ['staff'] }, helm: { leg: 'Couronne du Brasier Éternel' }, chest: {}, gloves: {}, boots: {}, belt: {}, amulet: {}, ring1: {}, ring2: { impl: ['resLightning'] }
        },
        implPrefs: ['energyShield', 'intelligence', 'resFire', 'spellPct', 'firePct'],
        atlasN: 12, atlasPrefs: ['xpPct'],
        solar: [{ p: 'xerion', s: 3 }, null, null]
      }
    },
    {
      key: 'invoc', skill: 'summonSkeletons', rot: ['summonSkeletons', 'boneGolem', 'convocation'],
      spec: {
        cls: 'summoner', level: 70,
        prefs: ['minionDmgPct', 'minionLifePct', 'minionAtkSpeedPct', 'minionMax', 'boneDmgPct', 'skillLvlMinion', 'skillLvlBone', 'maxLife', 'intelligence', 'minionSpeedPct', 'resAll', 'energyShield'],
        trees: ['legion', 'horde'], quotas: [0.6, 0.4],
        bar: [
          { id: 'summonSkeletons', supp: ['minionLegion', 'minionElite', 'minionBond', 'minionHaste', 'multiSummon'] },
          { id: 'boneGolem', supp: ['minionGuard', 'minionBond'] },
          { id: 'summonWisps', supp: ['durLong'] }, { id: 'convocation' }, { id: 'curseHit' }
        ],
        auras: [{ id: 'auraMinion', supp: ['auraPotency'] }, { id: 'auraRegen', supp: [] }],
        gear: {
          weapon: { kinds: ['sceptre'] }, offhand: { kinds: ['shield'] }, helm: { leg: 'Couronne du Roi-Liche' }, chest: {}, gloves: {}, boots: {}, belt: {}, amulet: {}, ring1: {}, ring2: { impl: ['resErosion'] }
        },
        implPrefs: ['energyShield', 'intelligence', 'minionDmgPct', 'resCold'],
        atlasN: 12, atlasPrefs: ['rarityPct'],
        solar: [{ p: 'xerion', s: 3 }, null, null]
      }
    }
  ];

  return { I18N: I18N, F: F, num: num, num2: num2, b64: b64, unb64: unb64, encodeCode: encodeCode, decodeCode: decodeCode, extractCode: extractCode, rng: rng, create: create, EXEMPLES: EXEMPLES };
});
