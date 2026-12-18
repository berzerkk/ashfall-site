/* Ashfall — créateur de build (maquette du nouveau site), en 8 langues.
   Langue : <html lang> ; racine du site : <html data-root> ("" pour le français, "../" dans les dossiers /<langue>/).
   Données : donnees/<langue>/builder.json (copie de window.ASHFALL_BUILDER du site officiel dans cette langue) ;
   liens du wiki : donnees/<langue>/catalogue.json. Les identifiants (y compris les bases d'objets, dont l'identifiant est
   le nom français) sont les mêmes dans toutes les langues : un lien partagé depuis une langue s'ouvre dans les autres.
   Textes de l'interface : js/createur-i18n.js. Règles et format de partage : js/createur-logique.js (identiques à l'officiel).
   Builds enregistrés dans ce navigateur (localStorage « ashfall-builds », clé de l'ancien créateur, commun à toutes les langues). */
(function () {
  'use strict';
  var O = window.CrOutils, LG = window.CreateurLogique;
  var esc = O.esc, h = O.h, tip = O.tip, norm = O.norm;
  var root = document.getElementById('cr');
  var KEY = 'ashfall-builds';
  var LANG = document.documentElement.lang || 'fr';
  var ROOT = document.documentElement.getAttribute('data-root') || '';
  var DATA = ROOT + 'donnees/' + LANG + '/';
  var T = window.CrI18n.t;
  var E, D, R, LB, A;   // moteur, données, règles, libellés, vues des arbres
  var num = window.CrI18n.cur.num, num2 = window.CrI18n.cur.num2, pct = window.CrI18n.cur.pct, cmp = window.CrI18n.cur.cmp;
  // chemins des médias : ceux des données (« media/… », y compris dans les infobulles HTML) sont relatifs à la racine du site
  function prefixMedia(x) {
    if (typeof x === 'string') return /^media\//.test(x) ? ROOT + x : (x.indexOf('src="media/') >= 0 ? x.split('src="media/').join('src="' + ROOT + 'media/') : x);
    if (Array.isArray(x)) { for (var i = 0; i < x.length; i++) x[i] = prefixMedia(x[i]); return x; }
    if (x && typeof x === 'object') Object.keys(x).forEach(function (k) { x[k] = prefixMedia(x[k]); });
    return x;
  }

  // ───────────────────────────── navigation du site (burger, comme js/main.js) ─────────────────────────────
  (function () {
    var nav = document.getElementById('nav'), bg = document.getElementById('burger');
    if (!nav || !bg) return;
    bg.addEventListener('click', function () { nav.classList.toggle('ouvert'); bg.setAttribute('aria-expanded', nav.classList.contains('ouvert') ? 'true' : 'false'); });
    nav.querySelectorAll('nav a').forEach(function (a) { a.addEventListener('click', function () { nav.classList.remove('ouvert'); }); });
  })();

  fetch(DATA + 'builder.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) { init(ROOT ? prefixMedia(d) : d); }).catch(function (e) {
    if (window.console) console.error(e);
    root.innerHTML = '<div class="wrap cr-erreur"><h2>' + esc(T('err.title')) + '</h2><p>' + T('err.text', { f: '<code>' + esc(DATA + 'builder.json') + '</code>', e: esc(e.message || e) }) + '</p></div>';
  });

  // ───────────────────────────── état ─────────────────────────────
  var S = {
    store: null, temp: null, tab: 'gear', gearSel: 'weapon', godSel: null,
    undo: [], redo: [], last: null, views: {}, search: { talents: '', asc: '', atlas: '' }, open: {}, vue: null, statFiltre: ''
  };
  var TABS = ['gear', 'skills', 'cls', 'talents', 'atlas', 'solar', 'notes'].map(function (k) { return [k, T('tab.' + k)]; });
  function cur() { return S.store.builds.filter(function (x) { return x.id === S.store.cur; })[0]; }
  function entry() { return S.temp || cur(); }
  function B() { return entry().data; }
  var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(S.store)); } catch (e) {} }
  var saveT = null;
  function saveSoon() { if (S.temp) { syncHashSoon(); return; } var e = cur(); if (e) e.updated = Date.now(); clearTimeout(saveT); saveT = setTimeout(persist, 250); }
  function newEntry(name, data) {
    var e = { id: uid(), name: name || T('defaultName'), updated: Date.now(), data: E.fix(data || E.blank()) };
    S.store.builds.unshift(e); S.store.cur = e.id; persist(); return e;
  }
  function resetHistory() { S.undo = []; S.redo = []; S.last = JSON.stringify(B()); }
  function replaceData(d) { if (S.temp) S.temp.data = d; else cur().data = d; }

  // L'adresse suit le build temporaire (lien ou exemple) : elle reste partageable telle quelle.
  var hashT = null, hashCode = '';
  function syncHashSoon() {
    clearTimeout(hashT);
    hashT = setTimeout(function () {
      if (!S.temp) return;
      LG.encodeCode(S.temp.name, S.temp.data).then(function (c) { hashCode = c; history.replaceState(null, '', location.pathname + location.search + '#b=' + c); });
    }, 400);
  }
  function clearHash() { hashCode = ''; if (/#b=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); }

  // ───────────────────────────── modifications ─────────────────────────────
  // what : 'all' (tout redessiner), 'pane' (onglet courant + résumé), 'soft' (résumé seul)
  function commit(what) {
    var now = JSON.stringify(B());
    if (S.last != null && S.last !== now) { S.undo.push(S.last); if (S.undo.length > 80) S.undo.shift(); S.redo = []; }
    S.last = now;
    saveSoon();
    if (what === 'all') { renderBarre(); renderClasse(); renderVolet(); }
    else if (what === 'pane') { if (S.vue && S.vue.update) S.vue.update(); else renderVolet(); renderClasse(true); }
    renderResume(); majHisto(); majOnglets();
    O.refreshTip();
  }
  function annuler() {
    if (!S.undo.length) return;
    S.redo.push(JSON.stringify(B())); var p = S.undo.pop(); replaceData(JSON.parse(p)); S.last = p;
    saveSoon(); renderTout(); O.toast(T('ui.undone'));
  }
  function retablir() {
    if (!S.redo.length) return;
    S.undo.push(JSON.stringify(B())); var p = S.redo.pop(); replaceData(JSON.parse(p)); S.last = p;
    saveSoon(); renderTout(); O.toast(T('ui.redone'));
  }
  document.addEventListener('keydown', function (e) {
    if (!(e.ctrlKey || e.metaKey) || !E) return;
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || document.querySelector('.cr-modal')) return;
    var k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); annuler(); }
    else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); retablir(); }
  });

  // ───────────────────────────── liens du wiki ─────────────────────────────
  var WSEC = { skills: 'competences', supports: 'supports', classes: 'classes', ascensions: 'ascendances', trees: 'arbres', talents: 'talents', atlas: 'atlas',
    legendary: 'legendaires', weapons: 'armes', shields: 'boucliers', armor: 'armures', affixes: 'affixes', effects: 'effets', stats: 'statistiques' };
  var WIKI = null;   // { 'section|clé': slug }
  function wikiHref(ref) {
    var i = ref.indexOf('|'), sec = ref.slice(0, i), key = ref.slice(i + 1);
    var slug = WIKI && (WIKI[ref] || (sec === 'affixes' && WIKI['affixes|*:' + key.split(':').pop()]));
    // talents et talents de classe : décrits dans la page de leur arbre ou de leur classe
    if (WIKI && WIKI['@' + ref]) return 'wiki/' + WIKI['@' + ref];
    // pages du wiki : wiki/<rubrique>/<permalien> (relatif au dossier de la langue)
    return WSEC[sec] ? 'wiki/' + WSEC[sec] + (slug ? '/' + slug : '') : 'wiki';
  }
  function wikiRef(sec, key) {
    // entrées à identifiant numérique dans le catalogue : on passe par le nom
    if (sec === 'weapons' || sec === 'shields' || sec === 'armor' || sec === 'legendary') return sec + '|nom:' + key;
    return sec + '|' + key;
  }
  function lien(sec, key, text, color) {
    var ref = wikiRef(sec, key);
    return '<a class="cr-wk" data-wk="' + esc(ref) + '" href="' + esc(wikiHref(ref)) + '" target="_blank" rel="noopener" title="' + esc(T('wk.open')) + '"' + (color ? ' style="color:' + esc(color) + '"' : '') + '>' + esc(text) + '</a>';
  }
  function lienIcone(sec, key) {
    var ref = wikiRef(sec, key);
    return '<a class="cr-wk-ic" data-wk="' + esc(ref) + '" href="' + esc(wikiHref(ref)) + '" target="_blank" rel="noopener" title="' + esc(T('wk.see')) + '" aria-label="' + esc(T('wk.see')) + '">' + esc(T('wk.short')) + '</a>';
  }
  function chargerWiki() {
    fetch(DATA + 'catalogue.json').then(function (r) { return r.json(); }).then(function (C) {
      var W = {};
      (C.entrees || []).forEach(function (e) {
        if (!WSEC[e.s] || !e.slug) return;
        var numeric = /^\d+$/.test(String(e.id));
        if (e.s === 'affixes') { var st = e.data && e.data.stat; if (st) { W['affixes|' + e.parent + ':' + st] = e.slug; if (!W['affixes|*:' + st]) W['affixes|*:' + st] = e.slug; } return; }
        if (numeric) W[e.s + '|nom:' + e.nom] = e.slug; else W[e.s + '|' + e.id] = e.slug;
      });
      // talents → arbres/<arbre>#t-<talent>, talents de classe → classes/<classe>#a-<nœud>
      (C.entrees || []).forEach(function (e) {
        var p = e.s === 'talents' ? ['trees', 'arbres', 't-'] : e.s === 'ascensions' ? ['classes', 'classes', 'a-'] : null;
        var ps = p && e.slug && W[p[0] + '|' + e.parentId];
        if (ps) W['@' + e.s + '|' + e.id] = p[1] + '/' + ps + '#' + p[2] + e.slug;
      });
      WIKI = W;
      document.querySelectorAll('a[data-wk]').forEach(function (a) { a.href = wikiHref(a.getAttribute('data-wk')); });
    }).catch(function () {});
  }
  // lien pris en charge par délégation (contenu redessiné) : rien à faire, les href sont posés au rendu

  // ───────────────────────────── petits rendus communs ─────────────────────────────
  var ELEM = { fire: '#ff8a4c', cold: '#7fd0ff', light: '#ffe066', lightning: '#ffe066', erosion: '#c48cff', phys: '#d9c7a7' };
  var img = function (p, cls) { return p ? '<img class="' + (cls || '') + '" src="' + esc(p) + '" alt="" loading="lazy">' : ''; };
  var supIcon = function (sp) { return sp.icon || (ROOT + 'media/wiki/icon/' + sp.id + '-support.svg'); };
  var slotIcon = function (s) { return ROOT + 'media/wiki/icon/' + E.slotKey(s) + '-item.svg'; };
  function statLines(st, mult, col) {
    return Object.keys(st || {}).map(function (k) { return '<span style="color:' + (col || '#b0c0d0') + '">' + esc(E.statText(k, st[k] * (mult == null ? 1 : mult))) + '</span>'; }).join('<br>');
  }
  var tagsTxt = function (tags) { return (tags || []).map(function (g) { return LB.tags[g] || g; }).join(' · '); };
  function skillTip(s, lv) {
    if (!s) return '';
    if (s.tip) return s.tip;
    var t = '<strong style="color:#e8b04a">' + esc(s.name) + '</strong>   <span style="color:' + (ELEM[s.type] || '#4fc3b0') + '">' + esc(s.typeName || '') + '</span><br>';
    t += '<span class="cr-tip-dim">' + esc(tagsTxt(s.tags)) + '</span><br>';
    if (lv) t += '<span style="color:#e8b04a">' + esc(T('sk.gem', { n: lv })) + '</span><br>';
    t += '<br>' + esc(s.desc || '') + '<br>';
    var meta = [];
    if (s.mana) meta.push(T(s.manaPerSec ? 'sk.perSec' : 'sk.mana', { n: num(s.mana) }));
    if (s.time) meta.push(T('sk.time', { n: num(s.time) }));
    if (s.cd) meta.push(T('sk.cd', { n: num(s.cd) }));
    if (s.reserve) meta.push(T('sk.reserveTip', { n: num(s.reserve) }));
    if (meta.length) t += '<br>' + esc(meta.join(' · ')) + '<br>';
    if (s.weapons && s.weapons.length) t += '<span style="color:#ffb060">' + esc(T('sk.weapons', { w: s.weapons.map(function (k) { return LB.kinds[k] || k; }).join(', ') })) + '</span><br>';
    if (s.attrs && s.attrs.length) t += '<span class="cr-tip-dim">' + esc(T('sk.attrs', { a: s.attrs.map(function (a) { return T('attr.' + a); }).join(' · ') })) + '</span>';
    if (s.stats && Object.keys(s.stats).length) t += '<br>' + statLines(s.stats, 1, '#4fc3b0');
    return t;
  }
  function classTip(c) {
    return '<strong style="color:' + esc(c.color) + '">' + esc(c.name) + '</strong>   <span class="cr-tip-dim">' + esc(c.role) + '</span><br><br>' + esc(c.desc) +
      (c.passive && c.passive.name ? '<br><br><span style="color:#e8b04a">' + esc(c.passive.name) + '</span><br><span class="cr-tip-dim">' + esc(c.passive.desc) + '</span>' : '');
  }
  // Fiche d'un objet (port de itemCard de l'officiel), avec liens du wiki quand withLinks
  function itemCard(slot, it, info, withLinks) {
    if (!info) return '<span class="cr-tip-dim">' + esc(T('gear.empty')) + '</span>';
    var b = B();
    var nameHtml = withLinks ? (info.leg ? lien('legendary', info.leg.name, info.name, info.color) : esc(info.name)) : esc(info.name);
    var baseSec = info.base ? (info.base.aps != null ? 'weapons' : info.base.kind === 'shield' ? 'shields' : 'armor') : '';
    var baseLink = info.base ? (withLinks ? lien(baseSec, info.base.name, info.base.name) : esc(info.base.name)) : '';
    var t = '<strong style="color:' + esc(info.color) + '">' + nameHtml + '</strong><br><span style="color:#9a8a78">' + esc(info.type) +
      (info.base && it.r !== 'normal' ? ' — ' + baseLink : (info.leg ? ' — ' + esc(info.leg.baseName) : '')) + '</span><br>';
    t += '<span style="color:' + (info.req > b.level ? '#e85555' : '#c0a060') + '">' + esc(T('gear.req', { n: info.req })) + '</span>' + (it.il && !info.leg ? ' <span class="cr-tip-dim">' + esc(T('gear.ilvlSmall', { n: it.il })) + '</span>' : '') + '<br>';
    if (info.dmg) t += '<br>' + esc(T('gear.dmg', { a: num(info.dmg[0]), b: num(info.dmg[1]), s: num(info.dmg[2]) })) + '<br>';
    var impl = {};
    if (info.leg) Object.keys(info.leg.implicit || {}).forEach(function (k) { impl[k] = info.leg.implicit[k]; });
    else if (info.base) {
      if (E.isWeaponBase(info.base)) { if (info.base.implStat) impl[info.base.implStat] = info.stats[info.base.implStat] - ((it.a || []).filter(function (a) { return a.s === info.base.implStat; }).reduce(function (x, a) { return x + a.v; }, 0)) - (it.c && it.c.s === info.base.implStat ? it.c.v : 0); }
      else Object.keys(info.base.implicit || {}).forEach(function (k) { impl[k] = info.base.implicit[k]; });
      if (it.e) impl.energyMax = it.e;
    }
    if (it.c) impl[it.c.s] = (impl[it.c.s] || 0) + it.c.v;
    if (Object.keys(impl).length) t += '<hr>' + statLines(impl);
    if (info.leg) {
      t += '<hr>' + (info.leg.stats || []).map(function (s) { return '<span style="color:#e8b04a">' + esc(E.statText(s.stat, s.val)) + '</span>'; }).join('<br>');
      info.flags.forEach(function (f) { t += '<br><span style="color:#ff8a1a">' + (withLinks ? lien('effects', f.id, f.desc, '#ff8a1a') : esc(f.desc)) + '</span>'; });
      if (info.leg.lore) t += '<br><br><em style="color:#7a6a58">' + esc(info.leg.lore) + '</em>';
    } else if ((it.a || []).length || it.g) {
      var row = function (a) {
        var d = E.affixDef(slot, info.base, a.s) || {};
        var col = d.cat === 'special' ? '#4fc3b0' : d.cat === 'ultimate' ? '#e8b04a' : '#e0d8cc';
        return '<span class="cr-tier" style="background:' + E.tierColor(a.t) + '">T' + a.t + '</span> <span style="color:' + col + '">' + esc(E.statText(a.s, a.v)) + '</span>';
      };
      var P = (it.a || []).filter(function (a) { return (E.affixDef(slot, info.base, a.s) || {}).isP; });
      var Sf = (it.a || []).filter(function (a) { var d = E.affixDef(slot, info.base, a.s); return d && !d.isP; });
      t += '<hr>';
      if (P.length) t += '<span style="color:#e8b04a">◆ ' + esc(T('gear.PRE')) + '</span><br>' + P.map(row).join('<br>') + '<br>';
      if (Sf.length) t += '<span style="color:#4fc3b0">◇ ' + esc(T('gear.SUF')) + '</span><br>' + Sf.map(row).join('<br>');
      if (it.g) {
        var g = D.items.glitch.filter(function (x) { return x.stat === it.g.s; })[0];
        if (g) t += '<br><span style="color:' + R.glitchColor + '">' + esc(g.text.replace('{v10}', num(it.g.v / 10)).replace('{v}', num(it.g.v))) + '</span>';
      }
    }
    return t;
  }

  // ───────────────────────────── démarrage ─────────────────────────────
  function init(data) {
    D = data; E = LG.create(D, LANG); R = D.rules; LB = D.labels;
    A = window.CrArbres({ E: E, B: B, commit: commit, S: S, toast: O.toast, lien: lien, lienIcone: lienIcone, statLines: statLines, renderVolet: function () { renderVolet(); } });
    try { S.store = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { S.store = null; }
    if (!S.store || !Array.isArray(S.store.builds)) S.store = { builds: [], cur: null };
    S.store.builds.forEach(function (x) { x.data = E.fix(x.data); });
    if (!S.store.builds.length) newEntry(T('defaultName'));
    if (!cur()) S.store.cur = S.store.builds[0].id;
    try { S.tab = sessionStorage.getItem('cr-onglet') || 'gear'; } catch (e) {}
    if (!TABS.some(function (t) { return t[0] === S.tab; })) S.tab = 'gear';
    root.innerHTML = '';
    construire();
    var code = (location.hash.match(/#b=([A-Za-z0-9_-]+)/) || [])[1];
    if (code) ouvrirCode(code, 'lien'); else { resetHistory(); renderTout(); }
    window.addEventListener('hashchange', function () {
      var c = (location.hash.match(/#b=([A-Za-z0-9_-]+)/) || [])[1];
      if (c && c !== hashCode) ouvrirCode(c, 'lien');
    });
    setTimeout(chargerWiki, 300);
  }
  function ouvrirCode(code, kind) {
    LG.decodeCode(code).then(function (o) {
      hashCode = code;
      S.temp = { id: '', name: o.n || T('defaultName'), data: E.fix(o.d), kind: kind };
      resetHistory(); renderTout();
    }, function () { O.toast(T('imp.bad'), 'warn'); clearHash(); resetHistory(); renderTout(); });
  }

  // ───────────────────────────── structure de la page ─────────────────────────────
  var el = {};
  function construire() {
    var tete = h('section', 'cr-tete');
    tete.innerHTML = '<div class="wrap"><p class="cr-surtitre">' + esc(T('top.kicker', { v: D.version })) + '</p><h1>' + esc(T('title')) + '</h1></div>';
    el.barre = h('div', 'wrap cr-barre'); tete.appendChild(el.barre);
    root.appendChild(tete);
    el.bandeau = h('div', 'cr-bandeau'); el.bandeau.hidden = true; root.appendChild(el.bandeau);
    el.classe = h('section', 'wrap cr-classe'); root.appendChild(el.classe);
    var corps = h('div', 'wrap cr-corps');
    var principal = h('div', 'cr-principal');
    el.onglets = h('div', 'cr-onglets'); el.onglets.setAttribute('role', 'tablist'); el.onglets.setAttribute('aria-label', T('top.tabsAria'));
    el.volet = h('div', 'cr-volet'); el.volet.setAttribute('role', 'tabpanel');
    principal.appendChild(el.onglets); principal.appendChild(el.volet);
    el.resume = h('aside', 'cr-resume'); el.resume.setAttribute('aria-label', T('sum.aria'));
    el.poignee = h('button', 'cr-poignee'); el.poignee.type = 'button'; el.poignee.setAttribute('aria-expanded', 'false');
    el.poignee.addEventListener('click', function () { var o = el.resume.classList.toggle('ouvert'); el.poignee.setAttribute('aria-expanded', o ? 'true' : 'false'); document.body.classList.toggle('cr-feuille-ouverte', o); });
    el.resumeCorps = h('div', 'cr-resume-corps');
    el.resume.appendChild(el.poignee); el.resume.appendChild(el.resumeCorps);
    corps.appendChild(principal); corps.appendChild(el.resume);
    root.appendChild(corps);
    TABS.forEach(function (t) {
      var x = h('button', 'cr-onglet', esc(t[1]) + '<span class="cr-pastille" hidden></span>'); x.type = 'button'; x.setAttribute('role', 'tab'); x.dataset.tab = t[0];
      x.addEventListener('click', function () { allerOnglet(t[0]); });
      x.addEventListener('keydown', function (e) {
        var i = TABS.findIndex(function (z) { return z[0] === S.tab; });
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); var n = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length][0]; allerOnglet(n); el.onglets.querySelector('[data-tab="' + n + '"]').focus(); }
      });
      el.onglets.appendChild(x);
    });
  }
  function allerOnglet(k) {
    S.tab = k; try { sessionStorage.setItem('cr-onglet', k); } catch (e) {}
    majOnglets(); renderVolet();
  }
  function majOnglets() {
    var b = B();
    el.onglets.querySelectorAll('.cr-onglet').forEach(function (x) {
      var on = x.dataset.tab === S.tab;
      x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false'); x.tabIndex = on ? 0 : -1;
      if (on) x.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      var p = x.querySelector('.cr-pastille'), n = 0;
      if (x.dataset.tab === 'talents') n = E.talentPts(b) - E.spentTalents(b);
      if (x.dataset.tab === 'cls') n = E.ascPts(b) - b.asc.length;
      p.hidden = !n; p.textContent = n > 0 ? n : (n < 0 ? '!' : '');
      p.title = n > 0 ? T('tab.toSpend', { n: n }) : n < 0 ? T('tab.over') : '';
      p.classList.toggle('mal', n < 0);
    });
  }
  function renderTout() { O.hideTip(); renderBarre(); renderClasse(); majOnglets(); renderVolet(); renderResume(); majHisto(); }

  // ───────────────────────────── barre des builds ─────────────────────────────
  function btn(label, fn, cls, title) { var x = h('button', 'cr-btn ' + (cls || ''), label); x.type = 'button'; if (title) { x.title = title; x.setAttribute('aria-label', title); } x.addEventListener('click', fn); return x; }
  function renderBarre() {
    var e = entry(), b = B(), c = E.CL[b.cls];
    el.barre.innerHTML = '';
    var mes = btn('<img src="' + esc(c.icon) + '" alt=""><span>' + esc(T('bar.my')) + '</span><small>' + S.store.builds.length + '</small> ▾', ouvrirMesBuilds, 'cr-mes', T('bar.myTitle'));
    var nm = h('input', 'cr-nom'); nm.value = e.name; nm.maxLength = 60; nm.placeholder = T('bar.namePh'); nm.setAttribute('aria-label', T('bar.namePh'));
    // frappe du nom : on enregistre et on met à jour le titre du résumé, sans redessiner la page
    nm.addEventListener('input', function () {
      e.name = nm.value || T('defaultName'); saveSoon(); majPoignee();
      var t = el.resumeCorps.querySelector('.cr-r-tete b'); if (t) t.textContent = e.name;
    });
    var g1 = h('div', 'cr-groupe'); g1.appendChild(mes); g1.appendChild(nm);
    el.undoB = btn('↶', annuler, 'icone', T('ui.undo')); el.redoB = btn('↷', retablir, 'icone', T('ui.redo'));
    g1.appendChild(el.undoB); g1.appendChild(el.redoB);
    var g2 = h('div', 'cr-groupe');
    g2.appendChild(btn(esc(T('bar.copyLink')), copierLien, 'or'));
    g2.appendChild(btn(esc(T('bar.export')), exporter));
    g2.appendChild(btn(esc(T('bar.import')), importer));
    g2.appendChild(btn(esc(T('bar.examples')), ouvrirExemples));
    el.barre.appendChild(g1); el.barre.appendChild(g2);
    // bandeau du build temporaire (lien ou exemple)
    if (S.temp) {
      el.bandeau.hidden = false;
      el.bandeau.innerHTML = '<div class="wrap cr-bandeau-in"><span class="cr-badge' + (S.temp.kind === 'exemple' ? ' ex' : '') + '">' + esc(T(S.temp.kind === 'exemple' ? 'ban.example' : 'ban.link')) + '</span><p>' +
        esc(T(S.temp.kind === 'exemple' ? 'ban.exText' : 'ban.linkText')) + '</p></div>';
      var row = el.bandeau.querySelector('.cr-bandeau-in');
      row.appendChild(btn(esc(T('keep')), garder, 'or'));
      row.appendChild(btn(esc(T('ban.back')), function () { S.temp = null; clearHash(); resetHistory(); renderTout(); }));
    } else { el.bandeau.hidden = true; el.bandeau.innerHTML = ''; }
    majHisto();
  }
  function majHisto() { if (el.undoB) { el.undoB.disabled = !S.undo.length; el.redoB.disabled = !S.redo.length; } }
  function garder() {
    var t = S.temp; S.temp = null; newEntry(t.name, t.data); clearHash(); resetHistory(); O.toast(T('saved')); renderTout();
  }
  function lienDe(code) { return location.href.split('#')[0].split('?')[0] + '#b=' + code; }
  function copierLien() { var e = entry(); LG.encodeCode(e.name, e.data).then(function (c) { O.copier(lienDe(c), T('toast.linkCopied')); }); }
  function exporter() {
    var e = entry();
    LG.encodeCode(e.name, e.data).then(function (c) {
      var m = O.modal(T('exp.title'), { cls: 'moyenne' });
      m.body.innerHTML = '<p class="cr-texte">' + esc(T('exp.text', { n: e.name })) + '</p>';
      var ta = h('textarea', 'cr-code'); ta.readOnly = true; ta.value = c; ta.rows = 4; m.body.appendChild(ta);
      var lk = h('input', 'cr-code'); lk.readOnly = true; lk.value = lienDe(c); m.body.appendChild(h('div', 'cr-flbl', esc(T('exp.link'))));
      m.body.appendChild(lk);
      var row = h('div', 'cr-rangee fin');
      row.appendChild(btn(esc(T('bar.copyLink')), function () { O.copier(lk.value, T('toast.linkCopiedShort')); }));
      row.appendChild(btn(esc(T('exp.copyCode')), function () { O.copier(c, T('toast.codeCopied')); }, 'or'));
      m.body.appendChild(row);
      setTimeout(function () { ta.focus(); ta.select(); }, 0);
    });
  }
  function importer() {
    var m = O.modal(T('imp.title'), { cls: 'moyenne' });
    m.body.innerHTML = '<p class="cr-texte">' + esc(T('imp.text')) + '</p>';
    var ta = h('textarea', 'cr-code'); ta.rows = 5; ta.placeholder = T('imp.ph'); m.body.appendChild(ta);
    var err = h('p', 'cr-erreur-ligne'); m.body.appendChild(err);
    var row = h('div', 'cr-rangee fin');
    row.appendChild(btn(esc(T('ui.cancel')), m.close));
    var ok = btn(esc(T('imp.btn')), function () {
      LG.decodeCode(ta.value).then(function (o) {
        m.close(); S.temp = null; clearHash(); newEntry(o.n || T('defaultName'), o.d); resetHistory(); O.toast(T('imp.done')); renderTout();
      }, function () { err.textContent = T('imp.bad'); ta.focus(); });
    }, 'or');
    row.appendChild(ok); m.body.appendChild(row);
    ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) ok.click(); });
    setTimeout(function () { ta.focus(); }, 0);
  }
  var dateCourte = window.CrI18n.cur.date;
  function ouvrirMesBuilds() {
    var m = O.modal(T('bar.my'), { cls: 'moyenne' });
    function draw() {
      m.body.innerHTML = '';
      var list = h('div', 'cr-builds');
      S.store.builds.forEach(function (x) {
        var c = E.CL[x.data.cls] || D.classes[0], on = !S.temp && x.id === S.store.cur;
        var row = h('div', 'cr-build' + (on ? ' on' : ''));
        var main = h('button', 'cr-build-main', '<img src="' + esc(c.icon) + '" alt=""><span><b>' + esc(x.name) + '</b><small>' + esc(T('mb.sub', { c: c.name, n: x.data.level, d: dateCourte(x.updated) })) + '</small></span>');
        main.type = 'button';
        main.addEventListener('click', function () { S.temp = null; clearHash(); S.store.cur = x.id; persist(); resetHistory(); m.close(); renderTout(); });
        row.appendChild(main);
        var acts = h('div', 'cr-build-act');
        acts.appendChild(btn(esc(T('mb.rename')), function () {
          var inp = h('input', 'cr-nom'); inp.value = x.name; inp.maxLength = 60;
          main.replaceWith(inp); inp.focus(); inp.select();
          var fin = function () { x.name = inp.value.trim() || x.name; persist(); draw(); if (on) renderBarre(); };
          inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') fin(); if (e.key === 'Escape') { e.stopPropagation(); draw(); } });
          inp.addEventListener('blur', fin);
        }, 'petit'));
        acts.appendChild(btn(esc(T('dup')), function () {
          var copy = { id: uid(), name: T('copyOf', { n: x.name }), updated: Date.now(), data: E.clone(x.data) };
          S.store.builds.splice(S.store.builds.indexOf(x), 0, copy); persist(); draw(); O.toast(T('toast.dup'));
        }, 'petit'));
        acts.appendChild(btn(esc(T('del')), function () {
          O.confirmer(T('mb.delTitle'), T('mb.delText', { n: x.name }), T('del'), function () {
            S.store.builds = S.store.builds.filter(function (z) { return z !== x; });
            if (!S.store.builds.length) newEntry(T('defaultName'));
            if (!cur()) S.store.cur = S.store.builds[0].id;
            persist(); resetHistory(); draw(); renderTout();
          }, true);
        }, 'petit danger'));
        row.appendChild(acts); list.appendChild(row);
      });
      m.body.appendChild(list);
      var row2 = h('div', 'cr-rangee');
      row2.appendChild(btn(esc(T('mb.new')), function () { S.temp = null; clearHash(); newEntry(T('defaultName'), E.blank(B().cls)); resetHistory(); m.close(); renderTout(); }, 'or'));
      row2.appendChild(btn(esc(T('mb.dupOpen')), function () { var src = entry(); S.temp = null; clearHash(); newEntry(T('copyOf', { n: src.name }), E.clone(src.data)); resetHistory(); m.close(); renderTout(); }));
      row2.appendChild(btn(esc(T('mb.examples')), function () { m.close(); ouvrirExemples(); }));
      m.body.appendChild(row2);
      m.body.appendChild(h('p', 'cr-mini', esc(T('mb.note', { a: T('bar.copyLink'), b: T('bar.export') }))));
    }
    draw();
  }
  function carteExemple(ex, onLoad) {
    var X = E.example(ex), b = X.build, c = E.CL[b.cls];
    var x = h('div', 'cr-exemple');
    x.style.setProperty('--cc', c.color);
    x.innerHTML = '<span class="cr-badge ex">' + esc(T('ban.example')) + '</span><div class="cr-ex-tete"><img src="' + esc(c.icon) + '" alt=""><div><b>' + esc(X.short) + '</b><small>' + esc(T('ui.clsLevel', { c: c.name, n: b.level })) + '</small></div></div>' +
      '<p>' + esc(X.resume) + '</p><div class="cr-ex-ic">' + b.bar.filter(Boolean).map(function (id) { return img(E.SK[id].icon); }).join('') + '</div>';
    x.appendChild(btn(esc(T('ex.load')), function () { onLoad(X, b); }, 'or'));
    return x;
  }
  function chargerExemple(X, b) {
    S.temp = { id: '', name: X.name, data: b, kind: 'exemple' }; resetHistory(); renderTout(); syncHashSoon();
    O.toast(T('ex.loaded'));
  }
  function ouvrirExemples() {
    var m = O.modal(T('ex.modal'), { cls: 'large' });
    m.body.appendChild(h('p', 'cr-texte', esc(T('ex.intro', { k: T('keep') }))));
    var g = h('div', 'cr-exemples');
    LG.EXEMPLES.forEach(function (ex) { g.appendChild(carteExemple(ex, function (e2, b) { m.close(); chargerExemple(e2, b); })); });
    m.body.appendChild(g);
  }

  // ───────────────────────────── classe et niveau ─────────────────────────────
  function renderClasse(onlyInfo) {
    var b = B();
    if (onlyInfo && el.classeInfo) { el.classeInfo.innerHTML = infoNiveau(b); return; }
    el.classe.innerHTML = '';
    var row = h('div', 'cr-classes'); row.setAttribute('role', 'radiogroup'); row.setAttribute('aria-label', T('cls'));
    D.classes.forEach(function (c) {
      var on = c.id === b.cls;
      var x = h('button', 'cr-cls' + (on ? ' on' : ''), img(c.icon) + '<span>' + esc(c.name) + '</span>');
      x.type = 'button'; x.style.setProperty('--cc', c.color); x.setAttribute('role', 'radio'); x.setAttribute('aria-checked', on ? 'true' : 'false');
      tip(x, classTip(c));
      x.addEventListener('click', function () {
        var bb = B(); if (bb.cls === c.id) return;
        var lost = bb.asc.length || bb.runes.some(Boolean);
        bb.cls = c.id; bb.asc = []; bb.runes = [null, null, null, null];
        commit('all');
        O.toast(lost ? T('cls.reset') : T('ui.colon', { a: T('cls'), b: c.name }));
      });
      row.appendChild(x);
    });
    el.classe.appendChild(row);
    var lv = h('div', 'cr-niveau');
    lv.innerHTML = '<label for="crNiv" class="cr-flbl">' + esc(T('level')) + '</label>';
    var rng = h('input'); rng.type = 'range'; rng.min = 1; rng.max = R.maxLevel; rng.value = b.level; rng.id = 'crNivR'; rng.setAttribute('aria-label', T('lvl.slider'));
    var nb = h('input', 'cr-num'); nb.type = 'number'; nb.min = 1; nb.max = R.maxLevel; nb.value = b.level; nb.id = 'crNiv';
    var setLv = function (v) { var bb = B(); var n = Math.max(1, Math.min(R.maxLevel, parseInt(v, 10) || 1)); if (n === bb.level) return; bb.level = n; commit('pane'); nb.value = n; rng.value = n; };
    rng.addEventListener('input', function () { nb.value = rng.value; el.classeInfo.innerHTML = infoNiveau({ level: +rng.value, asc: B().asc, talents: B().talents }); });
    rng.addEventListener('change', function () { setLv(rng.value); });
    nb.addEventListener('change', function () { setLv(nb.value); });
    lv.appendChild(rng); lv.appendChild(nb);
    el.classeInfo = h('span', 'cr-mini cr-niv-info', infoNiveau(b));
    lv.appendChild(el.classeInfo);
    el.classe.appendChild(lv);
  }
  function infoNiveau(b) {
    var lvl = b.level, tp = Math.max(0, lvl - 1), ap = R.ascLevels.filter(function (l) { return lvl >= l; }).length;
    var glv = R.gemCap[Math.min(R.gemCap.length, lvl) - 1];
    return esc(T('lvl.info', { t: tp, a: ap, g: glv, e: R.energyBase + R.energyPerLevel * lvl }));
  }

  // ───────────────────────────── onglet courant ─────────────────────────────
  function renderVolet() {
    O.hideTip();
    var focusKey = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-cle');
    el.volet.innerHTML = '';
    var fn = { gear: paneGear, skills: paneSkills, cls: A.paneCls, talents: A.paneTalents, atlas: A.paneAtlas, solar: paneSolar, notes: paneNotes }[S.tab];
    if (estVide(B()) && S.tab !== 'notes') el.volet.appendChild(invitation());
    S.vue = fn(el.volet) || null;
    if (focusKey) { var f = el.volet.querySelector('[data-cle="' + focusKey + '"]'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {} }
  }
  function estVide(b) { return !Object.keys(b.gear).length && !b.bar.some(Boolean) && !b.talents.trees.length && !b.asc.length && !b.auras.some(Boolean); }
  function invitation() {
    var x = h('div', 'cr-invite');
    x.appendChild(h('p', null, T('inv.text')));
    var g = h('div', 'cr-exemples compact');
    LG.EXEMPLES.forEach(function (ex) { g.appendChild(carteExemple(ex, chargerExemple)); });
    x.appendChild(g);
    return x;
  }

  // ───────────────────────────── équipement ─────────────────────────────
  var RAR = ['normal', 'magic', 'rare', 'glitched', 'legendary'].map(function (k) { return [k, T('rar.' + k)]; });
  function rarColor(r) { return r === 'glitched' ? R.glitchColor : R.rarityColors[r]; }
  function paneGear(pane) {
    var b = B();
    pane.appendChild(h('p', 'cr-aide', esc(T('gear.help'))));
    var wrap = h('div', 'cr-equip');
    var doll = h('div', 'cr-poupee');
    var wi = E.itemInfo('weapon', b.gear.weapon);
    E.SLOTS.forEach(function (s) {
      var it = b.gear[s], info = E.itemInfo(s, it);
      var locked = s === 'offhand' && wi && E.hands(wi) === 2;
      var cell = h('button', 'cr-emp s-' + s + (s === S.gearSel ? ' sel' : '') + (locked ? ' verrou' : '') + (it && !info ? ' inconnu' : ''));
      cell.type = 'button'; cell.style.setProperty('--rc', info ? info.color : '#3a3328');
      cell.innerHTML = '<span class="ic">' + (info ? img(info.icon) : img(slotIcon(s), 'fantome')) + '</span><span class="slb">' + esc(E.slotName(s)) + '</span>' +
        (info ? '<span class="nm" style="color:' + esc(info.color) + '">' + esc(info.name) + '</span>' : '<span class="nm vide">' + esc(locked ? T('gear.locked2hShort') : T('gear.empty')) + '</span>') +
        (info && info.req > b.level ? '<span class="cr-alerte" title="' + esc(T('gear.reqHigh')) + '">!</span>' : '');
      cell.setAttribute('aria-pressed', s === S.gearSel ? 'true' : 'false');
      tip(cell, info ? itemCard(s, it, info) : esc(locked ? T('gear.locked2h') : T('gear.emptySlot')));
      cell.addEventListener('click', function () { S.gearSel = s; renderVolet(); });
      doll.appendChild(cell);
    });
    wrap.appendChild(doll);
    wrap.appendChild(itemEditor(S.gearSel));
    pane.appendChild(wrap);
  }
  function field(label, ctl, cls) { var f = h('div', 'cr-champ' + (cls ? ' ' + cls : '')); f.appendChild(h('span', 'cr-flbl', esc(label))); f.appendChild(ctl); return f; }
  function numIn(v, min, max, key, onSet) {
    var w = h('div', 'cr-curseur');
    var r = h('input'); r.type = 'range'; r.min = min; r.max = max; r.value = v; r.setAttribute('aria-label', T('ui.slider'));
    var n = h('input', 'cr-num'); n.type = 'number'; n.min = min; n.max = max; n.value = v; n.setAttribute('data-cle', key);
    var clamp = function (x) { return Math.max(+min, Math.min(+max, parseInt(x, 10) || +min)); };
    r.addEventListener('input', function () { n.value = r.value; if (w._live) w._live(+r.value); });
    r.addEventListener('change', function () { onSet(clamp(r.value)); });
    n.addEventListener('change', function () { onSet(clamp(n.value)); });
    if (+min === +max) r.disabled = true;
    w.appendChild(r); w.appendChild(n);
    return w;
  }
  function itemEditor(s) {
    var b = B(), it = b.gear[s];
    var ed = h('div', 'cr-editeur');
    var wi = E.itemInfo('weapon', b.gear.weapon);
    var head = h('div', 'cr-ed-tete', '<h3>' + esc(E.slotName(s)) + '</h3>');
    if (it) head.appendChild(btn(esc(T('gear.clear')), function () { delete B().gear[s]; commit('pane'); }, 'petit danger'));
    if (it && (s === 'ring1' || s === 'ring2')) {
      var other = s === 'ring1' ? 'ring2' : 'ring1';
      head.appendChild(btn(esc(T('gear.copyRing')), function () { var bb = B(); bb.gear[other] = E.clone(bb.gear[s]); commit('pane'); O.toast(T('gear.ringCopied')); }, 'petit'));
    }
    ed.appendChild(head);
    if (s === 'offhand' && wi && E.hands(wi) === 2) { ed.appendChild(h('div', 'cr-vide', esc(T('gear.offLocked')))); return ed; }
    var seg = h('div', 'cr-seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', T('gear.rarityAria'));
    RAR.forEach(function (r) {
      var on = it && it.r === r[0];
      var x = btn(esc(r[1]), function () {
        var bb = B(), cur2 = bb.gear[s];
        if (r[0] === 'legendary') { pickLeg(s); return; }
        if (cur2 && cur2.r !== 'legendary' && E.baseOf(s, cur2.b)) {
          cur2.r = r[0]; if (r[0] === 'normal') cur2.a = []; if (r[0] === 'magic') E.trimMagic(s, cur2); if (r[0] !== 'glitched') delete cur2.g;
          if (r[0] === 'glitched' && !cur2.g) { var g0 = D.items.glitch[0]; cur2.g = { s: g0.stat, v: g0.max }; }
          if (r[0] !== 'rare' && r[0] !== 'glitched') delete cur2.n;
          commit('pane'); return;
        }
        pickBase(s, function (id) {
          var it2 = { r: r[0], b: id, il: Math.max(1, Math.min(R.maxLevel, B().level)), a: [], e: 0 };
          it2.e = E.energyMax(it2.il);
          if (r[0] === 'glitched') { var g1 = D.items.glitch[0]; it2.g = { s: g1.stat, v: g1.max }; }
          B().gear[s] = it2; commit('pane');
        });
      }, 'seg' + (on ? ' on' : ''));
      x.style.setProperty('--rc', rarColor(r[0])); x.setAttribute('aria-pressed', on ? 'true' : 'false');
      seg.appendChild(x);
    });
    ed.appendChild(seg);
    if (!it) { ed.appendChild(h('div', 'cr-vide', esc(T('gear.pickRarity')))); return ed; }
    var info = E.itemInfo(s, it);
    if (!info) {
      ed.appendChild(h('div', 'cr-vide', esc(T('gear.unknown', { id: it.b || it.l }))));
      return ed;
    }
    var grid = h('div', 'cr-ed-grille'), form = h('div', 'cr-ed-form');
    var card = h('div', 'cr-fiche', itemCard(s, it, info, true));
    card.style.setProperty('--rc', info.color);
    if (it.r === 'legendary') {
      var lb = h('button', 'cr-choisir', img(info.icon) + '<span style="color:' + R.rarityColors.legendary + '">' + esc(info.name) + '</span><small>' + esc(T('gear.changeLeg')) + '</small>');
      lb.type = 'button'; lb.addEventListener('click', function () { pickLeg(s); });
      form.appendChild(field(T('gear.legs'), lb));
      form.appendChild(h('p', 'cr-mini', esc(T('gear.fixed'))));
      form.appendChild(field(T('gear.corruption'), corruptSel(s, it)));
    } else {
      var bb2 = h('button', 'cr-choisir', img(info.icon) + '<span>' + esc(info.base.name) + '</span><small>' + esc(T('gear.changeBase')) + '</small>');
      bb2.type = 'button';
      bb2.addEventListener('click', function () { pickBase(s, function (id) { var x = B().gear[s]; x.b = id; x.a = (x.a || []).filter(function (a) { return E.affixDef(s, E.baseOf(s, id), a.s); }); commit('pane'); }); });
      form.appendChild(field(T('gear.base'), bb2));
      form.appendChild(field(T('gear.ilvl'), numIn(it.il || 1, 1, R.maxLevel, 'il-' + s, function (v) { var x = B().gear[s]; x.il = v; E.clampItem(s, x); commit('pane'); })));
      var em = E.energyMax(it.il || 1);
      if (em > 0) form.appendChild(field(T('gear.energyMax', { n: em }), numIn(it.e || 0, 0, em, 'en-' + s, function (v) { B().gear[s].e = v; commit('pane'); })));
      else form.appendChild(h('p', 'cr-mini', esc(T('gear.energyFrom', { n: R.energyBrackets[R.energyBrackets.length - 1][0] }))));
      if (it.r === 'rare' || it.r === 'glitched') {
        var nm = h('input', 'cr-texte-in'); nm.value = it.n || ''; nm.placeholder = T('rar.' + it.r); nm.maxLength = 40; nm.setAttribute('data-cle', 'nom-' + s);
        nm.addEventListener('input', function () { B().gear[s].n = nm.value; saveSoon(); });
        nm.addEventListener('change', function () { commit('pane'); });
        form.appendChild(field(T('gear.name'), nm));
      }
      if (it.r !== 'normal') { form.appendChild(affixBlock(s, it, true)); form.appendChild(affixBlock(s, it, false)); }
      if (it.r === 'glitched') form.appendChild(field(T('gear.glitch'), glitchSel(s, it)));
      form.appendChild(field(T('gear.corruption'), corruptSel(s, it)));
    }
    grid.appendChild(form); grid.appendChild(card);
    ed.appendChild(grid);
    return ed;
  }
  function affixBlock(s, it, isP) {
    var base = E.baseOf(s, it.b), pool = E.affixPool(s, base);
    var max = it.r === 'magic' ? 1 : 3;
    var mine = (it.a || []).filter(function (a) { var d = E.affixDef(s, base, a.s); return d && d.isP === isP; });
    var box = h('div', 'cr-affixes');
    box.appendChild(h('div', 'cr-aff-tete ' + (isP ? 'pre' : 'suf'), (isP ? '◆ ' : '◇ ') + esc(T(isP ? 'aff.pre' : 'aff.suf')) + ' <small>' + mine.length + '/' + max + '</small>'));
    mine.forEach(function (a) {
      var d = E.affixDef(s, base, a.s), idx = it.a.indexOf(a);
      var row = h('div', 'cr-aff cat-' + d.cat);
      var ts = h('select', 'cr-tier-sel'); ts.setAttribute('aria-label', T('gear.tier')); ts.setAttribute('data-cle', 'ti-' + s + '-' + a.s);
      for (var gi = d.tiers.length - 1; gi >= 0; gi--) {
        if (!E.tierOk(d.tiers, gi, it.il)) continue;
        var t = d.tiers.length - gi, o = h('option', null, 'T' + t + ' · ' + num(d.tiers[gi][1]) + '–' + num(d.tiers[gi][2]));
        o.value = t; if (t === a.t) o.selected = true; ts.appendChild(o);
      }
      ts.style.setProperty('--tc', E.tierColor(a.t));
      ts.addEventListener('change', function () { var x = B().gear[s].a[idx]; x.t = +ts.value; x.v = E.tierRange(d, x.t)[2]; commit('pane'); });
      var tr = E.tierRange(d, a.t) || d.tiers[0], lo = Math.min(tr[1], tr[2]), hi = Math.max(tr[1], tr[2]);
      var txt = h('span', 'cr-aff-txt', esc(E.statText(a.s, a.v)) + ' <small>' + esc(d.name) + (d.cat !== 'normal' ? ' · ' + esc(T('cat.' + d.cat)) : '') + '</small>');
      var val = numIn(a.v, lo, hi, 'av-' + s + '-' + a.s, function (v) { B().gear[s].a[idx].v = v; commit('pane'); });
      val._live = function (v) { txt.firstChild.textContent = E.statText(a.s, v); };
      var rm = h('button', 'cr-x', '✕'); rm.type = 'button'; rm.title = T('aff.remove'); rm.setAttribute('aria-label', T('aff.remove'));
      rm.addEventListener('click', function () { var x = B().gear[s]; x.a.splice(idx, 1); commit('pane'); });
      var l1 = h('div', 'cr-aff-l1'); l1.appendChild(ts); l1.appendChild(txt); l1.appendChild(h('span', null, lienIcone('affixes', E.poolKey(s, base).replace('_minion', '') + ':' + a.s))); l1.appendChild(rm);
      row.appendChild(l1); row.appendChild(val);
      box.appendChild(row);
    });
    if (mine.length < max) {
      var add = h('button', 'cr-ajout', esc(T(isP ? 'aff.addP' : 'aff.addS'))); add.type = 'button';
      add.addEventListener('click', function () {
        var x = B().gear[s], used = {}, catN = { special: 0, ultimate: 0 };
        (x.a || []).forEach(function (a) { used[a.s] = true; var dd = E.affixDef(s, base, a.s); if (dd && catN[dd.cat] != null) catN[dd.cat]++; });
        var CAT = { normal: T('cat.normal'), special: T('cat.special'), ultimate: T('cat.ultimate') };
        var items = pool.filter(function (d) { return d.isP === isP; }).map(function (d) {
          var best = E.bestTier(d.tiers, x.il), capped = catN[d.cat] != null && catN[d.cat] >= (R.catCaps[d.cat] || 99);
          var range = best ? E.tierRange(d, best) : null;
          var minIl = E.tierMinIlvl(d.tiers, d.tiers.length - 1);
          var why = used[d.stat] ? T('aff.present') : !best ? T('aff.noTier', { n: minIl }) : capped ? T('gear.catCap', { c: CAT[d.cat], n: R.catCaps[d.cat] }) : '';
          var tiersTxt = d.tiers.map(function (tr2, gi) { var t = d.tiers.length - gi, ok = E.tierOk(d.tiers, gi, x.il); return '<span style="color:' + (ok ? E.tierColor(t) : '#555') + '">T' + t + ' ' + num(tr2[1]) + '–' + num(tr2[2]) + ' <small>(' + esc(T('ui.lv', { n: E.tierMinIlvl(d.tiers, gi) })) + ')</small></span>'; }).reverse().join('<br>');
          return { id: d.stat, name: E.statText(d.stat, range ? range[2] : d.tiers[d.tiers.length - 1][2]), sub: d.name + ' · ' + CAT[d.cat] + (best ? ' · ' + T('aff.tiers', { a: best, b: d.tiers.length }) : ''),
            color: d.cat === 'special' ? '#4fc3b0' : d.cat === 'ultimate' ? '#e8b04a' : null, off: !!why, why: why, cat: d.cat,
            tip: '<strong>' + esc(d.name) + '</strong> <span class="cr-tip-dim">· ' + esc(CAT[d.cat] + ' · ' + T('aff.weight', { n: d.w })) + '</span><br>' + tiersTxt, search: d.stat,
            wiki: lienIcone('affixes', E.poolKey(s, base).replace('_minion', '') + ':' + d.stat) };
        });
        O.picker({ title: T(isP ? 'aff.titleP' : 'aff.titleS', { n: x.il }), wide: true, items: items, noIcons: true,
          chips: [{ id: 'n', grp: 'cat', label: CAT.normal, test: function (i) { return i.cat === 'normal'; } }, { id: 's', grp: 'cat', label: CAT.special, test: function (i) { return i.cat === 'special'; } }, { id: 'u', grp: 'cat', label: CAT.ultimate, test: function (i) { return i.cat === 'ultimate'; } }] },
        function (stat) {
          if (!stat) return;
          var xx = B().gear[s], d = E.affixDef(s, base, stat), t = E.bestTier(d.tiers, xx.il), tr2 = E.tierRange(d, t);
          (xx.a = xx.a || []).push({ s: stat, t: t, v: tr2[2] }); commit('pane');
        });
      });
      box.appendChild(add);
    }
    return box;
  }
  function corruptSel(s, it) {
    var sel = h('select', 'cr-sel'), o0 = h('option', null, esc(T('gear.corruptNone'))); o0.value = ''; sel.appendChild(o0); sel.setAttribute('data-cle', 'co-' + s);
    D.items.corruption.forEach(function (c) { var o = h('option', null, esc(c.name + ' — ' + E.statText(c.stat, c.max) + ' (' + num(c.min) + '–' + num(c.max) + ')')); o.value = c.stat; if (it.c && it.c.s === c.stat) o.selected = true; sel.appendChild(o); });
    var wrap = h('div', 'cr-pile'); wrap.appendChild(sel);
    if (it.c) {
      var c = D.items.corruption.filter(function (x) { return x.stat === it.c.s; })[0];
      if (c) wrap.appendChild(numIn(it.c.v, c.min, c.max, 'cv-' + s, function (v) { B().gear[s].c.v = v; commit('pane'); }));
    }
    sel.addEventListener('change', function () { var c2 = D.items.corruption.filter(function (x) { return x.stat === sel.value; })[0]; B().gear[s].c = c2 ? { s: c2.stat, v: c2.max } : null; commit('pane'); });
    return wrap;
  }
  function glitchSel(s, it) {
    var sel = h('select', 'cr-sel'), o0 = h('option', null, '—'); o0.value = ''; sel.appendChild(o0); sel.setAttribute('data-cle', 'gl-' + s);
    D.items.glitch.forEach(function (g) { var o = h('option', null, esc(g.name)); o.value = g.stat; if (it.g && it.g.s === g.stat) o.selected = true; sel.appendChild(o); });
    var wrap = h('div', 'cr-pile'); wrap.appendChild(sel);
    if (it.g) {
      var g = D.items.glitch.filter(function (x) { return x.stat === it.g.s; })[0];
      if (g) { wrap.appendChild(numIn(it.g.v, g.min, g.max, 'gv-' + s, function (v) { B().gear[s].g.v = v; commit('pane'); })); wrap.appendChild(h('p', 'cr-mini', esc(g.text.replace('{v10}', num(it.g.v / 10)).replace('{v}', num(it.g.v))))); }
    }
    sel.addEventListener('change', function () { var g2 = D.items.glitch.filter(function (x) { return x.stat === sel.value; })[0]; B().gear[s].g = g2 ? { s: g2.stat, v: g2.max } : null; commit('pane'); });
    return wrap;
  }
  function pickBase(s, cb) {
    var b = B(), curB = b.gear[s] && b.gear[s].b;
    var items = E.basesFor(s).map(function (bs) {
      var isW = E.isWeaponBase(bs);
      var impl = isW ? (bs.implStat ? E.statText(bs.implStat, bs.implBase) : '') : Object.keys(bs.implicit || {}).map(function (k) { return E.statText(k, bs.implicit[k]); }).join(' · ');
      var kindName = isW ? (LB.kinds[bs.kind] || bs.kind) : bs.kind === 'shield' ? (LB.kinds.shield || T('gear.shield')) : E.slotName(E.slotKey(s));
      var sec = isW ? 'weapons' : bs.kind === 'shield' ? 'shields' : 'armor';
      return { id: bs.id, name: bs.name, icon: bs.icon, group: kindName, kind: bs.kind || 'armure', cur: bs.id === curB,
        sub: T('ui.lv', { n: bs.req }) + (isW ? ' · ' + T('base.dmg', { d: num(Math.max(1, Math.floor(bs.d + bs.s * Math.min(R.maxLevel, b.level)))), l: Math.min(R.maxLevel, b.level), a: num(bs.aps) }) : '') + (impl ? ' · ' + impl : ''),
        wiki: lienIcone(sec, bs.name), search: kindName, req: bs.req,
        tip: '<strong>' + esc(bs.name) + '</strong><br><span class="cr-tip-dim">' + esc(kindName + ' · ' + T('ui.levelN', { n: bs.req })) + '</span>' + (impl ? '<br>' + esc(impl) : '') + (bs.req > b.level ? '<br><span class="cr-tip-mal">' + esc(T('base.tooHigh')) + '</span>' : '') };
    });
    items.sort(function (x, y) { return cmp(x.group, y.group) || x.req - y.req; });
    var kinds = []; items.forEach(function (i) { if (kinds.indexOf(i.kind) < 0) kinds.push(i.kind); });
    var chips = kinds.length > 1 ? kinds.map(function (k) { return { id: k, grp: 'genre', label: k === 'armure' ? T('base.armor') : (LB.kinds[k] || k), test: function (i) { return i.kind === k; } }; }) : null;
    chips = (chips || []).concat([{ id: 'lvl', label: T('base.wearable', { n: b.level }), test: function (i) { return i.req <= b.level; } }]);
    O.picker({ title: T('gear.pickBase') + ' — ' + E.slotName(s), wide: true, items: items, chips: chips }, function (id) { if (id) cb(id); });
  }
  function pickLeg(s) {
    var b = B(), curL = b.gear[s] && b.gear[s].l;
    var items = E.legsFor(s).map(function (l) {
      var info = E.itemInfo(s, { r: 'legendary', l: l.id });
      return { id: l.id, name: l.name, icon: l.icon, color: R.legTierColors[l.tier] || R.rarityColors.legendary, cur: l.id === curL, req: l.req,
        sub: (LB.legTiers[l.tier - 1] || '') + ' · ' + T('ui.levelN', { n: l.req }) + (l.kind ? ' · ' + (LB.kinds[l.kind] || l.kind) : '') + (l.exclusive ? ' · ' + T('gear.exclusive') : ''),
        search: (l.stats || []).map(function (x) { return E.statText(x.stat, x.val); }).join(' ') + ' ' + (l.flags || []).map(function (f) { return f.desc; }).join(' '),
        wiki: lienIcone('legendary', l.name), tip: itemCard(s, { r: 'legendary', l: l.id }, info), tier: l.tier };
    });
    items.sort(function (x, y) { return x.req - y.req; });
    O.picker({ title: T('gear.pickLeg') + ' — ' + E.slotName(s), wide: true, items: items,
      chips: [1, 2, 3, 4].map(function (t) { return { id: 't' + t, grp: 'tier', label: LB.legTiers[t - 1] || 'T' + t, test: function (i) { return i.tier === t; } }; }).concat([{ id: 'lvl', label: T('base.wearable', { n: b.level }), test: function (i) { return i.req <= b.level; } }]) },
    function (id) { if (!id) return; var bb = B(), old = bb.gear[s]; bb.gear[s] = { r: 'legendary', l: id, c: old && old.c || null }; commit('pane'); });
  }

  // ───────────────────────────── compétences ─────────────────────────────
  // filtres des fenêtres de choix : libellés des mots-clés pris dans les données (labels.tags)
  var SKILL_CHIPS = ['attack', 'spell', 'melee', 'projectile', 'area', 'minion', 'fire', 'cold', 'lightning', 'erosion', 'physical', 'dot', 'curse', 'defense', 'movement'];
  var SUP_CHIPS = ['damage', 'area', 'projectile', 'speed', 'crit', 'minion', 'fire', 'cold', 'lightning', 'erosion', 'physical', 'dot', 'cost', 'cooldown', 'life'];
  function tagChips(list) { return list.map(function (k) { return { id: k, label: LB.tags[k] || k, test: function (it) { return it.tags.indexOf(k) >= 0; } }; }); }
  function paneSkills(pane) {
    var b = B(), lv = E.gemLv(b), r = E.compute(b);
    pane.appendChild(h('p', 'cr-aide', T('sk.help', { c: R.supportSlotCost.join(', ') })));
    pane.appendChild(h('div', 'cr-energie', jauge(T('sum.energy'), r.spent, r.energy, 'teal') + '<span class="cr-mini">' + esc(T('sk.gems', { g: lv, n: b.level })) + '</span>'));
    var sec = function (title) { var x = h('div', 'cr-sec'); x.appendChild(h('div', 'cr-sec-titre', esc(title))); pane.appendChild(x); return x; };
    var bars = sec(T('sk.bar'));
    b.bar.forEach(function (sid, i) { bars.appendChild(skillRow(i, false, lv, r)); });
    var au = sec(T('sk.auras') + ' · ' + T('sum.reserve') + ' ' + pct(r.reserve) + (r.reserveLife ? ' · ' + T('sum.reserveLife') + ' ' + pct(r.reserveLife) : ''));
    b.auras.forEach(function (aid, i) { au.appendChild(skillRow(i, true, lv, r)); });
    if (b.cls === R.runeClass) {
      var ru = sec(T('sk.runes')), row = h('div', 'cr-runes');
      b.runes.forEach(function (rid, i) {
        var open = b.level >= R.runeSlotLevels[i], s = E.SK[rid];
        var x = h('button', 'cr-tuile' + (open ? '' : ' verrou'), s ? img(s.icon) : '<span class="plus">' + (open ? '+' : '🔒') + '</span>');
        x.type = 'button'; x.setAttribute('aria-label', s ? T('sk.runeAria', { s: s.name }) : T('sk.pickRune'));
        tip(x, s ? skillTip(s, lv) : esc(open ? T('sk.pickRune') : T('sk.unlock', { n: R.runeSlotLevels[i] })));
        x.addEventListener('click', function () {
          if (!open) { O.toast(T('sk.unlockAt', { n: R.runeSlotLevels[i] }), 'warn'); return; }
          var bb = B();
          O.picker({ title: T('sk.pickRune'), none: T('sk.remove'), items: D.skills.filter(function (k) { return k.runeElem; }).map(function (k) {
            var used = bb.runes.indexOf(k.id);
            return { id: k.id, name: k.name, icon: k.icon, tip: skillTip(k, lv), cur: bb.runes[i] === k.id, off: used >= 0 && used !== i, why: T('sk.slotUsed', { n: used + 1 }), wiki: lienIcone('skills', k.id), sub: tagsTxt(k.tags) };
          }) }, function (v) { B().runes[i] = v; commit('pane'); });
        });
        x.addEventListener('contextmenu', function (e) { e.preventDefault(); B().runes[i] = null; commit('pane'); });
        var cell = h('div', 'cr-rune'); cell.appendChild(x);
        cell.appendChild(h('span', 'cr-mini', s ? lien('skills', s.id, s.name) : esc(open ? T('sk.slot', { n: i + 1 }) : T('sk.unlock', { n: R.runeSlotLevels[i] }))));
        row.appendChild(cell);
      });
      ru.appendChild(row);
    }
  }
  function jauge(label, a, m, cls) {
    var pct = m > 0 ? Math.min(100, a / m * 100) : 0;
    return '<div class="cr-jauge ' + (a > m ? 'trop ' : '') + (cls || '') + '"><span class="l">' + esc(label) + '</span><span class="v">' + num(a) + ' / ' + num(m) + '</span><i style="width:' + pct + '%"></i></div>';
  }
  function skillRow(i, aura, lv, r) {
    var b = B(), sid = aura ? b.auras[i] : b.bar[i], supp = aura ? b.auraSupp[i] : b.supp[i], s = E.SK[sid];
    var need = aura ? R.auraSlotLevels[i] : R.skillSlotLevels[i], open = b.level >= need;
    var row = h('div', 'cr-comp' + (open ? '' : ' verrou') + (s ? '' : ' vide'));
    var setSkill = function (v) {
      var bb = B();
      if (aura) { bb.auras[i] = v; if (!v) bb.auraSupp[i] = []; else E.pruneSupp(bb.auraSupp[i], v); }
      else { bb.bar[i] = v; if (!v) bb.supp[i] = []; else E.pruneSupp(bb.supp[i], v); }
      commit('pane');
    };
    var tile = h('button', 'cr-tuile grande', s ? img(s.icon) : '<span class="plus">' + (open ? '+' : '🔒') + '</span>');
    tile.type = 'button'; tile.setAttribute('aria-label', s ? T('sk.change', { s: s.name }) : T(aura ? 'sk.pickAura' : 'sk.pick'));
    if (s) tile.style.setProperty('--ec', ELEM[s.type] || '#e8b04a');
    tip(tile, s ? skillTip(s, lv) : esc(open ? T(aura ? 'sk.pickAura' : 'sk.pick') : T('sk.unlockedAt', { n: need })));
    tile.addEventListener('click', function () { if (!open) { O.toast(T('sk.unlockAt', { n: need }), 'warn'); return; } pickSkill(i, aura, lv, setSkill); });
    tile.addEventListener('contextmenu', function (e) { e.preventDefault(); if (s) setSkill(null); });
    row.appendChild(tile);
    var cost = E.supportCostTo(supp);
    var extra = '';
    if (aura && s) {
      var on = r.auraOn.filter(function (x) { return x.i === i; })[0];
      extra = on ? ' · ' + esc(T(on.life ? 'sk.resLife' : 'sk.resMana', { v: pct(on.rv) })) : (open ? ' · <span class="cr-mal">' + esc(T('sk.auraOff')) + '</span>' : '');
    }
    var wk = '';
    if (s && s.weapons && s.weapons.length) {
      var wi = E.itemInfo('weapon', b.gear.weapon), ok = wi && s.weapons.indexOf(wi.kind) >= 0;
      wk = ' · <span class="' + (ok ? '' : 'cr-mal') + '">' + esc(T('sk.weapon', { w: s.weapons.map(function (k) { return LB.kinds[k] || k; }).join(', ') })) + '</span>';
    }
    var info = h('div', 'cr-comp-info', '<span class="cr-mini">' + esc(T(aura ? 'sk.aura' : 'sk.slot', { n: i + 1 }) + (open ? '' : ' · ' + T('ui.levelN', { n: need })) + (cost ? ' · ' + T('sk.cost', { n: cost }) : '')) + '</span>' +
      '<b>' + (s ? lien('skills', s.id, s.name) : '—') + '</b>' + (s ? '<span class="cr-mini">' + esc(tagsTxt(s.tags)) + extra + wk + '</span>' : ''));
    if (s) { var rm = h('button', 'cr-x', '✕'); rm.type = 'button'; rm.title = T('sk.removeSkill'); rm.setAttribute('aria-label', T('sk.removeSkill')); rm.addEventListener('click', function () { setSkill(null); }); info.appendChild(rm); }
    row.appendChild(info);
    var sups = h('div', 'cr-supports');
    for (var j = 0; j < 5; j++) (function (j) {
      var spid = supp[j], sp = E.SP[spid];
      var bad = sp && s && !E.supportFits(sp, sid, supp);
      var c = h('button', 'cr-tuile sup' + (s && open ? '' : ' verrou') + (bad ? ' mauvais' : ''), (sp ? img(supIcon(sp)) : '<span class="plus">+</span>') + '<span class="cout">' + (R.supportSlotCost[j] || '') + '</span>');
      c.type = 'button'; c.setAttribute('aria-label', sp ? T('sk.suppAria', { s: sp.name }) : T('sk.addSupp', { n: R.supportSlotCost[j] }));
      tip(c, function () { var en = T('sk.cost', { n: R.supportSlotCost[j] }); return sp ? (bad ? '<div class="cr-tip-why">⛔ ' + esc(E.supportBlock(sp, sid, supp, aura)) + '</div>' : '') + sp.tip + '<br><span class="cr-tip-dim">' + esc(T('sk.suppSlot', { n: j + 1, e: en })) + '</span>' : esc(T('sk.addSuppTip', { e: en })); });
      c.addEventListener('click', function () {
        if (!s) { O.toast(T('sk.skillFirst'), 'warn'); return; }
        if (!open) { O.toast(T('sk.unlockAt', { n: need }), 'warn'); return; }
        pickSupport(i, j, aura, r);
      });
      c.addEventListener('contextmenu', function (e) { e.preventDefault(); var bb = B(), l = aura ? bb.auraSupp[i] : bb.supp[i]; l[j] = null; while (l.length && !l[l.length - 1]) l.pop(); commit('pane'); });
      sups.appendChild(c);
    })(j);
    row.appendChild(sups);
    return row;
  }
  function pickSkill(i, aura, lv, set) {
    var b = B(), used = aura ? b.auras : b.bar, cur2 = used[i], c = E.CL[b.cls];
    var wi = E.itemInfo('weapon', b.gear.weapon);
    var list = D.skills.filter(function (k) { return aura ? E.isAuraSkill(k) : !E.isAuraSkill(k); }).map(function (k) {
      var u = used.indexOf(k.id), start = ((c.start || {}).skills || []).indexOf(k.id) >= 0;
      var wneed = k.weapons && k.weapons.length ? k.weapons.map(function (x) { return LB.kinds[x] || x; }).join(', ') : '';
      var wbad = wneed && !(wi && k.weapons.indexOf(wi.kind) >= 0);
      return { id: k.id, name: k.name, icon: k.icon, tags: k.tags || [], cur: k.id === cur2,
        sub: (start ? T('sk.startCls') + ' · ' : '') + tagsTxt(k.tags) + (k.reserve ? ' · ' + T('sk.reserveShort', { v: pct(k.reserve) }) : '') + (wneed ? ' · ' + T('sk.weapon', { w: wneed }) + (wbad ? ' ' + T('sk.notEquipped') : '') : ''),
        tip: skillTip(k, lv), off: u >= 0 && u !== i, why: T('sk.slotUsed', { n: u + 1 }), wiki: lienIcone('skills', k.id), search: (k.desc || '') + ' ' + (k.typeName || ''), start: start };
    });
    list.sort(function (x, y) { return (y.start - x.start) || cmp(x.name, y.name); });
    O.picker({ title: T(aura ? 'sk.pickAura' : 'sk.pick') + ' — ' + T(aura ? 'sk.aura' : 'sk.slot', { n: i + 1 }), wide: true, none: cur2 ? T('sk.remove') : null, items: list,
      chips: aura ? null : tagChips(SKILL_CHIPS) }, set);
  }
  function pickSupport(i, j, aura, r) {
    var b = B(), sid = aura ? b.auras[i] : b.bar[i], supp = aura ? b.auraSupp[i] : b.supp[i], spid = supp[j], s = E.SK[sid];
    var others = supp.filter(function (x, k) { return k !== j; });
    var items = D.supports.filter(function (x) { return !!x.aura === !!aura; }).map(function (x) {
      var trial = others.concat([x.id]);
      var why = supp.indexOf(x.id) >= 0 && x.id !== spid ? T('sp.linked') : E.supportBlock(x, sid, trial, aura);
      return { id: x.id, name: x.name, icon: supIcon(x), tags: x.tags || [], cur: x.id === spid, off: !!why, why: why,
        sub: tagsTxt(x.tags) + (x.cost && x.cost !== 1 ? ' · ' + T('sp.cost', { n: num2(x.cost) }) : ''), tip: x.tip, wiki: lienIcone('supports', x.id), search: x.desc || '' };
    });
    items.sort(function (x, y) { return (x.off - y.off) || cmp(x.name, y.name); });
    var slotCost = R.supportSlotCost[j];
    var trialList = supp.slice(); while (trialList.length <= j) trialList.push(null); trialList[j] = trialList[j] || 'x';
    var counted = aura || b.level >= R.skillSlotLevels[i];
    var after = counted ? r.spent - E.supportCostTo(supp) + E.supportCostTo(trialList) : r.spent;
    O.picker({ title: T('sp.title', { n: j + 1, s: s.name }), wide: true, none: spid ? T('sk.remove') : null, items: items,
      info: T('sp.info', { c: slotCost, after: '<b class="' + (after > r.energy ? 'cr-mal' : '') + '">' + after + ' / ' + r.energy + '</b>' }),
      chips: aura ? null : tagChips(SUP_CHIPS) },
    function (v) {
      var bb = B(), l = aura ? bb.auraSupp[i] : bb.supp[i];
      while (l.length < j) l.push(null);
      l[j] = v; while (l.length && !l[l.length - 1]) l.pop();
      commit('pane');
    });
  }

  // ───────────────────────────── système solaire ─────────────────────────────
  function paneSolar(pane) {
    var b = B(), Sx = D.space.solar, r = E.solar(b), NS = O.NS;
    pane.appendChild(h('p', 'cr-aide', esc(T('so.help', { p: pct(R.starStep * 100) }))));
    var wrap = h('div', 'cr-solaire');
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '-210 -210 420 420'); svg.setAttribute('class', 'cr-orrery'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', T('tab.solar'));
    svg.innerHTML = '<defs><radialGradient id="crSoleil"><stop offset="0" stop-color="#fff3c4"/><stop offset=".45" stop-color="#ffb347"/><stop offset="1" stop-color="#ff6a1a" stop-opacity=".2"/></radialGradient></defs><circle r="26" fill="url(#crSoleil)"/>';
    var radii = [80, 135, 190], ang = [-60, 30, 150];
    for (var i = 0; i < Sx.slots; i++) {
      svg.appendChild(O.svgEl('circle', { r: radii[i], fill: 'none', stroke: '#3a3328', 'stroke-dasharray': '3 6' }));
      var x = b.solar.slots[i], p = x && E.PLANETS[x.p];
      if (p) { var a = ang[i] * Math.PI / 180; svg.appendChild(O.svgEl('circle', { cx: Math.cos(a) * radii[i], cy: Math.sin(a) * radii[i], r: 13 + (x.s || 1) * 1.5, fill: p.planet || '#888', stroke: p.glow || '#fff', 'stroke-width': 2 })); }
    }
    wrap.appendChild(svg);
    var cards = h('div', 'cr-orbites');
    for (var j = 0; j < Sx.slots; j++) (function (j) {
      var x = b.solar.slots[j], p = x && E.PLANETS[x.p], ln = r.lines[j];
      var c = h('div', 'cr-orbite');
      c.appendChild(h('div', 'cr-sec-titre', esc((Sx.slot_names || [])[j] || ('#' + (j + 1))) + ' <small>' + esc(T('so.mult', { k: num2(Sx.slot_mult[j]) })) + '</small>'));
      var fam = p ? D.space.families[p.family] || {} : null;
      var pb = h('button', 'cr-choisir', p ? '<span class="cr-opt-sw" style="background:' + esc(p.planet) + ';box-shadow:0 0 10px ' + esc(p.glow) + '"></span><span>' + esc(p.name) + '</span><small style="color:' + esc(fam.color || '') + '">' + esc(fam.name || '') + '</small>' : '<span>' + esc(T('so.none')) + '</span><small>' + esc(T('so.pick')) + '</small>');
      pb.type = 'button';
      pb.addEventListener('click', function () {
        O.picker({ title: T('so.planet') + ' — ' + ((Sx.slot_names || [])[j] || ('#' + (j + 1))), none: p ? T('so.clear') : null, items: D.space.planets.map(function (q) {
          var f = D.space.families[q.family] || {};
          return { id: q.id, name: q.name, swatch: q.planet, cur: p && p.id === q.id, sub: (f.name || '') + ' · ' + Object.keys(q.bonus || {}).map(function (k) { return E.statText(k, q.bonus[k]); }).join(' · '),
            tip: '<strong>' + esc(q.name) + '</strong><br><span style="color:' + esc(f.color || '#fff') + '">' + esc(f.name || '') + '</span><br>' + esc(q.desc || '') };
        }) }, function (id) { B().solar.slots[j] = id ? { p: id, s: (x && x.s) || 3 } : null; commit('pane'); });
      });
      c.appendChild(pb);
      if (p) {
        var stars = h('div', 'cr-etoiles'); stars.setAttribute('role', 'radiogroup'); stars.setAttribute('aria-label', T('so.stars'));
        for (var k = 1; k <= 5; k++) (function (k) {
          var st = h('button', 'cr-etoile' + (k <= x.s ? ' on' : ''), '★'); st.type = 'button'; st.setAttribute('aria-label', T('so.starAria', { n: k })); st.setAttribute('aria-checked', k === x.s ? 'true' : 'false'); st.setAttribute('role', 'radio');
          st.addEventListener('click', function () { B().solar.slots[j].s = k; commit('pane'); });
          stars.appendChild(st);
        })(k);
        c.appendChild(field(T('so.stars'), stars));
        if (ln) c.appendChild(h('div', 'cr-orbite-st', '<small>' + esc(T('so.mult', { k: num2(ln.k) })) + '</small><br>' + statLines(ln.stats, 1, '#e8b04a')));
      }
      cards.appendChild(c);
    })(j);
    wrap.appendChild(cards);
    pane.appendChild(wrap);
    var tot = h('div', 'cr-solaire-total');
    tot.appendChild(field(T('so.combo'), h('b', null, esc(r.combo || '—'))));
    tot.appendChild(field(T('so.total'), h('div', null, statLines(r.total, 1, '#e8b04a') || '—')));
    pane.appendChild(tot);
  }

  // ───────────────────────────── notes ─────────────────────────────
  function paneNotes(pane) {
    var b = B();
    pane.appendChild(h('p', 'cr-aide', esc(T('no.help'))));
    var ta = h('textarea', 'cr-notes'); ta.value = b.notes || ''; ta.placeholder = T('no.ph'); ta.setAttribute('aria-label', T('tab.notes')); ta.setAttribute('data-cle', 'notes');
    var cnt = h('div', 'cr-mini', esc(T('no.chars', { n: ta.value.length })));
    // pas de nouveau rendu pendant la frappe : on enregistre seulement
    ta.addEventListener('input', function () { B().notes = ta.value; cnt.textContent = T('no.chars', { n: ta.value.length }); saveSoon(); });
    ta.addEventListener('change', function () { commit('soft'); });
    pane.appendChild(ta); pane.appendChild(cnt);
  }

  // ───────────────────────────── résumé ─────────────────────────────
  var GROUPES = [['attr', T('grp.attr')], ['def', T('grp.def')], ['off', T('grp.off')], ['res', T('grp.res')], ['other', T('grp.other')]];
  // repères du résumé : k = statistiques additionnées, f = affichage de la valeur (V renvoie 0 pour une statistique absente)
  var plus = function (v) { return '+' + num(v); };
  var plusPct = function (v) { return '+' + pct(v); };
  var flatPct = function (a, p) { return function (V) { return plus(V[a]) + (V[p] ? ' · ' + plusPct(V[p]) : ''); }; };
  var REPERES = [
    [T('grp.def'), [
      { id: 'life', l: T('rp.life'), k: ['maxLife', 'maxLifePct'], f: flatPct('maxLife', 'maxLifePct') },
      { id: 'es', l: T('rp.es'), k: ['energyShield', 'energyShieldPct'], f: flatPct('energyShield', 'energyShieldPct') },
      { id: 'armor', l: T('rp.armor'), k: ['armor', 'armorPct'], f: flatPct('armor', 'armorPct') },
      { id: 'evasion', l: T('rp.evasion'), k: ['evasion', 'evasionPct'], f: flatPct('evasion', 'evasionPct') },
      { id: 'block', l: T('rp.block'), k: ['blockChance'], f: function (V) { return pct(V.blockChance); } },
      { id: 'res', l: T('rp.res'), k: ['resFire', 'resCold', 'resLightning', 'resErosion', 'resAll'], res: true }
    ]],
    [T('rp.off'), [
      { id: 'dmg', l: T('rp.dmg'), k: ['dmgPct'], f: function (V) { return plusPct(V.dmgPct); } },
      { id: 'crit', l: T('rp.crit'), k: ['critChance', 'critChancePct'], f: function (V) { return plusPct(V.critChance) + (V.critChancePct ? ' · ' + plusPct(V.critChancePct) + ' ' + T('rp.inc') : ''); } },
      { id: 'critMulti', l: T('rp.critMulti'), k: ['critMulti'], f: function (V) { return plusPct(V.critMulti); } },
      { id: 'as', l: T('rp.as'), k: ['attackSpeedPct'], f: function (V) { return plusPct(V.attackSpeedPct); } },
      { id: 'cs', l: T('rp.cs'), k: ['castSpeedPct'], f: function (V) { return plusPct(V.castSpeedPct); } },
      { id: 'minion', l: T('rp.minion'), k: ['minionDmgPct'], f: function (V) { return plusPct(V.minionDmgPct); } }
    ]],
    [T('grp.res'), [
      { id: 'mana', l: T('rp.mana'), k: ['maxMana', 'maxManaPct'], f: flatPct('maxMana', 'maxManaPct') },
      { id: 'manaRegen', l: T('rp.manaRegen'), k: ['manaRegen', 'manaRegenPct'], f: flatPct('manaRegen', 'manaRegenPct') },
      { id: 'aura', l: T('rp.aura'), k: ['auraEffectPct'], f: function (V) { return plusPct(V.auraEffectPct); } }
    ]],
    [T('grp.other'), [
      { id: 'ms', l: T('rp.ms'), k: ['moveSpeedPct'], f: function (V) { return plusPct(V.moveSpeedPct); } },
      { id: 'rarity', l: T('rp.rarity'), k: ['rarityPct'], f: function (V) { return plusPct(V.rarityPct); } },
      { id: 'skillLvl', l: T('rp.skillLvl'), k: ['skillLvlAll'], f: function (V) { return plus(V.skillLvlAll); } }
    ]]
  ];
  function sourcesHtml(r, keys) {
    var out = '';
    keys.forEach(function (k) {
      var s = r.stats[k]; if (!s) return;
      out += '<div class="cr-src-tete">' + esc(E.statText(k, s.t)) + '</div>' + s.s.map(function (x) { return '<div class="cr-src"><span>' + esc(x[0]) + '</span><b>' + esc(num(x[1])) + '</b></div>'; }).join('');
    });
    return out || '<span class="cr-mini">' + esc(T('sum.noSrc')) + '</span>';
  }
  function majPoignee(r) {
    var b = B(), e = entry();
    r = r || E.compute(b);
    var nw = r.warns.length + E.validate(b).length;
    el.poignee.innerHTML = '<span class="cr-p-nom">' + esc(e.name) + '</span><span class="cr-p-st">' + esc(etat(r)) + '</span>' +
      (nw ? '<span class="cr-p-w">⚠ ' + nw + '</span>' : '') + '<span class="cr-p-fl" aria-hidden="true">▲</span>';
  }
  function etat(r) { return T('sum.talents') + ' ' + r.tp + '/' + r.tmax + ' · ' + T('sum.asc') + ' ' + r.ap + '/' + r.amax + ' · ' + T('sum.energy') + ' ' + r.spent + '/' + r.energy; }
  function renderResume() {
    var b = B(), r = E.compute(b), extra = E.validate(b), c = E.CL[b.cls], e = entry();
    var sc = el.resumeCorps.scrollTop;
    el.resumeCorps.innerHTML = '';
    majPoignee(r);
    var V = {}; Object.keys(r.stats).forEach(function (k) { V[k] = r.stats[k].t; });
    var g0 = function (k) { return V[k] || 0; };
    var head = h('div', 'cr-r-tete', '<img src="' + esc(c.icon) + '" alt=""><div><b>' + esc(e.name) + '</b><small>' + lien('classes', c.id, c.name, c.color) + ' · ' + esc(T('ui.levelN', { n: b.level })) + '</small></div>');
    el.resumeCorps.appendChild(head);
    var tl = r.tmax - r.tp, al = r.amax - r.ap;
    el.resumeCorps.appendChild(h('div', 'cr-jauges',
      jauge(T('sum.talents') + (tl > 0 ? ' · ' + T('sum.toPlace', { n: tl }) : ''), r.tp, r.tmax) + jauge(T('sum.asc') + (al > 0 ? ' · ' + T('sum.toPlace', { n: al }) : ''), r.ap, r.amax) + jauge(T('sum.energy'), r.spent, r.energy, 'teal') +
      '<div class="cr-jauge"><span class="l">' + esc(T('sum.reserve')) + '</span><span class="v">' + esc(pct(r.reserve)) + '</span><i style="width:' + Math.min(100, r.reserve) + '%"></i></div>' +
      (r.reserveLife ? '<div class="cr-jauge"><span class="l">' + esc(T('sum.reserveLife')) + '</span><span class="v">' + esc(pct(r.reserveLife)) + '</span><i style="width:' + Math.min(100, r.reserveLife / 0.9) + '%"></i></div>' : '') +
      '<div class="cr-jauge plat"><span class="l">' + esc(T('tab.atlas')) + '</span><span class="v">' + esc(T('sum.pts', { n: b.atlas.length })) + '</span></div>'));
    var warns = r.warns.concat(extra);
    if (warns.length) {
      var wb = h('details', 'cr-alertes'); wb.open = warns.length <= 4 || S.open.warns;
      wb.innerHTML = '<summary>⚠ ' + esc(T('sum.warn')) + ' (' + warns.length + ')</summary>' + warns.map(function (w) { return '<div>' + esc(w) + '</div>'; }).join('');
      wb.addEventListener('toggle', function () { S.open.warns = wb.open; });
      el.resumeCorps.appendChild(wb);
    } else el.resumeCorps.appendChild(h('div', 'cr-ok', esc(T('sum.ok'))));
    // repères
    var det = h('div', 'cr-reperes-detail');
    REPERES.forEach(function (grp) {
      el.resumeCorps.appendChild(h('div', 'cr-r-sous', esc(grp[0])));
      var grid = h('div', 'cr-reperes');
      grp[1].forEach(function (x) {
        var any = x.k.some(function (k) { return V[k]; });
        var card = h('button', 'cr-repere' + (any ? '' : ' nul') + (S.open['rp:' + x.id] ? ' on' : '')); card.type = 'button';
        var val;
        if (x.res) {
          val = [['resFire', 'fire'], ['resCold', 'cold'], ['resLightning', 'light'], ['resErosion', 'erosion']].map(function (q) {
            return '<span class="cr-res" style="color:' + ELEM[q[1]] + '" title="' + esc((LB.types || {})[q[1]] || q[1]) + '">' + num(g0(q[0]) + g0('resAll')) + '</span>';
          }).join('');
        } else val = any ? esc(x.f(new Proxy(V, { get: function (o, k) { return o[k] || 0; } }))) : '—';
        card.innerHTML = '<span class="l">' + esc(x.l) + '</span><span class="v">' + val + '</span>';
        tip(card, function () { return '<strong>' + esc(x.l) + '</strong><br>' + sourcesHtml(r, x.k); });
        card.addEventListener('click', function () {
          var k = 'rp:' + x.id, was = S.open[k];
          Object.keys(S.open).forEach(function (z) { if (z.indexOf('rp:') === 0) delete S.open[z]; });
          if (!was) S.open[k] = true;
          renderResume();
        });
        grid.appendChild(card);
        if (S.open['rp:' + x.id]) { det.innerHTML = '<b>' + esc(x.l) + '</b>' + sourcesHtml(r, x.k); }
      });
      el.resumeCorps.appendChild(grid);
    });
    if (det.innerHTML) el.resumeCorps.appendChild(det);
    // liste complète
    var keys = Object.keys(r.stats);
    var sub = h('div', 'cr-r-sous', esc(T('sum.all')) + ' <small>(' + keys.length + ')</small>');
    el.resumeCorps.appendChild(sub);
    var filt = h('input', 'cr-recherche petite'); filt.type = 'search'; filt.placeholder = T('sum.filter'); filt.value = S.statFiltre; filt.setAttribute('aria-label', T('sum.filter'));
    el.resumeCorps.appendChild(filt);
    if (!keys.length) el.resumeCorps.appendChild(h('div', 'cr-mini', esc(T('sum.none'))));
    var lines = [];
    GROUPES.forEach(function (g) {
      var ks = keys.filter(function (k) { return E.groupOf(k) === g[0]; }).sort(function (a, z) { return cmp(E.statText(a, 1), E.statText(z, 1)); });
      if (!ks.length) return;
      var box = h('div', 'cr-stats'); var gt = h('div', 'cr-grp', esc(g[1])); box.appendChild(gt);
      ks.forEach(function (k) {
        var s = r.stats[k], open = S.open['st:' + k];
        var line = h('div', 'cr-stat' + (open ? ' on' : ''));
        var bt = h('button', 'cr-stat-l', esc(E.statText(k, s.t)) + '<small>' + s.s.length + '</small>'); bt.type = 'button'; bt.setAttribute('aria-expanded', open ? 'true' : 'false');
        bt.addEventListener('click', function () { S.open['st:' + k] = !S.open['st:' + k]; var o = S.open['st:' + k]; line.classList.toggle('on', o); bt.setAttribute('aria-expanded', o ? 'true' : 'false'); srcs.hidden = !o; });
        var srcs = h('div', 'cr-stat-src', s.s.map(function (x) { return '<div class="cr-src"><span>' + esc(x[0]) + '</span><b>' + esc(num(x[1])) + '</b></div>'; }).join(''));
        srcs.hidden = !open;
        line.appendChild(bt); line.appendChild(srcs);
        line._hay = norm(E.statText(k, s.t) + ' ' + k + ' ' + s.s.map(function (x) { return x[0]; }).join(' '));
        box.appendChild(line); lines.push({ el: line, box: box });
      });
      el.resumeCorps.appendChild(box);
    });
    var applyF = function () {
      S.statFiltre = filt.value; var f = norm(filt.value.trim());
      lines.forEach(function (l) { l.el.hidden = f && l.el._hay.indexOf(f) < 0; });
      el.resumeCorps.querySelectorAll('.cr-stats').forEach(function (bx) { bx.hidden = !Array.prototype.some.call(bx.querySelectorAll('.cr-stat'), function (x) { return !x.hidden; }); });
    };
    filt.addEventListener('input', applyF); applyF();
    var mk = Object.keys(r.map);
    if (mk.length) {
      var mb = h('div', 'cr-stats'); mb.appendChild(h('div', 'cr-grp', esc(T('sum.map'))));
      mk.forEach(function (k) { var ml = (D.atlas.mapLabels || {})[k]; mb.appendChild(h('div', 'cr-stat plat', esc(ml ? ml.t.replace('{v}', num(r.map[k] * ml.k)) : E.statText(k, r.map[k])))); });
      el.resumeCorps.appendChild(mb);
    }
    var foot = h('div', 'cr-r-pied');
    foot.appendChild(btn(esc(T('sum.copy')), function () { O.copier(resumeTexte(b, r), T('sum.copied')); }, 'petit'));
    foot.appendChild(h('span', 'cr-mini', esc(T('gameVersion', { v: D.version }))));
    el.resumeCorps.appendChild(foot);
    el.resumeCorps.scrollTop = sc;
  }
  function resumeTexte(b, r) {
    var c = E.CL[b.cls], e = entry(), out = [];
    out.push(e.name + ' — ' + T('ui.clsLevel', { c: c.name, n: b.level }));
    out.push(etat(r) + ' · ' + T('sum.reserve') + ' ' + pct(r.reserve));
    b.bar.forEach(function (sid, i) { if (!sid) return; out.push('• ' + (E.SK[sid] || {}).name + (b.supp[i].filter(Boolean).length ? ' + ' + b.supp[i].filter(Boolean).map(function (x) { return (E.SP[x] || {}).name; }).join(', ') : '')); });
    b.auras.forEach(function (sid, i) { if (!sid) return; out.push('• ' + T('ui.colon', { a: T('sk.aura', { n: i + 1 }), b: (E.SK[sid] || {}).name }) + (b.auraSupp[i].filter(Boolean).length ? ' + ' + b.auraSupp[i].filter(Boolean).map(function (x) { return (E.SP[x] || {}).name; }).join(', ') : '')); });
    if (b.talents.trees.length) out.push(T('ui.colon', { a: T('god.gods'), b: b.talents.trees.map(function (t) { return (E.TR[t] || {}).name + ' (' + E.treePts(b, t) + ')'; }).join(', ') }));
    E.SLOTS.forEach(function (s) { var info = E.itemInfo(s, b.gear[s]); if (info) out.push(T('ui.colon', { a: E.slotName(s), b: info.name })); });
    out.push(T('ui.colon', { a: T('sum.stats'), b: '' }).replace(/\s+$/, ''));
    Object.keys(r.stats).sort().forEach(function (k) { out.push('  ' + E.statText(k, r.stats[k].t)); });
    return out.join('\n');
  }
})();
