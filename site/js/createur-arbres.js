/* Ashfall — créateur de build (maquette) : arbres en SVG (talents des dieux, arbre de classe, Arbre des Terres).
   Zoom à la molette ou en pinçant, déplacement en glissant, clic pour prendre, clic droit / Maj + clic / appui long
   pour retirer, recherche qui met en évidence les nœuds. Les vues se mettent à jour sur place (pas de reconstruction). */
(function () {
  'use strict';
  var O = window.CrOutils, esc = O.esc, h = O.h, svgEl = O.svgEl, tip = O.tip, norm = O.norm;

  window.CrArbres = function (X) {
    var E = X.E, R = E.R, T = E.t;

    // coupe un libellé en deux lignes au plus
    function lignes(txt, max) {
      var w = String(txt).split(/\s+/), out = [''];
      w.forEach(function (m) {
        var l = out[out.length - 1];
        if (!l) out[out.length - 1] = m;
        else if ((l + ' ' + m).length <= max) out[out.length - 1] = l + ' ' + m;
        else out.push(m);
      });
      if (out.length > 2) out = [out[0], out.slice(1).join(' ')];
      return out;
    }
    function texte(g, str, y, cls, max) {
      var t = svgEl('text', { class: cls, 'text-anchor': 'middle', y: y });
      lignes(str, max || 18).forEach(function (l, i) { var s = svgEl('tspan', { x: 0, dy: i ? '1.15em' : 0 }); s.textContent = l; t.appendChild(s); });
      g.appendChild(t); return t;
    }

    // Cadre commun : barre d'outils (recherche, zoom), SVG, panneau de détail
    function cadre(host, key, placeholder) {
      var bar = h('div', 'cr-arbre-outils');
      var q = h('input', 'cr-recherche petite'); q.type = 'search'; q.placeholder = placeholder || T('tr.searchNode');
      q.setAttribute('aria-label', T('tr.searchAria')); q.value = X.S.search[key] || '';
      var cnt = h('span', 'cr-mini cr-arbre-compte');
      var zin = h('button', 'cr-btn icone', '+'), zout = h('button', 'cr-btn icone', '−'), fit = h('button', 'cr-btn', esc(T('tr.fit')));
      zin.type = zout.type = fit.type = 'button'; zin.title = T('tr.zoomIn'); zout.title = T('tr.zoomOut');
      zin.setAttribute('aria-label', T('tr.zoomIn')); zout.setAttribute('aria-label', T('tr.zoomOut'));
      bar.appendChild(q); bar.appendChild(cnt); bar.appendChild(h('span', 'cr-espace')); bar.appendChild(zout); bar.appendChild(zin); bar.appendChild(fit);
      host.appendChild(bar);
      var box = h('div', 'cr-arbre-boite');
      var svg = svgEl('svg', { class: 'cr-svg', role: 'group' });
      var g = svgEl('g', {});
      svg.appendChild(g); box.appendChild(svg); host.appendChild(box);
      var detail = h('div', 'cr-detail', '<span class="cr-mini">' + esc(T('tr.detailHint')) + '</span>');
      host.appendChild(detail);
      return { bar: bar, q: q, cnt: cnt, zin: zin, zout: zout, fit: fit, svg: svg, g: g, detail: detail, box: box };
    }
    function brancherZoom(c, stKey, bbox, onLong) {
      var known = X.S.views[stKey];
      var st = known || {};
      // hauteur de la zone adaptée aux proportions de l'arbre (les arbres larges et peu hauts n'ont pas besoin de 640 px)
      var bw = c.box.clientWidth || 700;
      var hh = bw < 600 ? Math.min(window.innerHeight * 0.62, bbox.height * 0.8 + 60) : bw * bbox.height / bbox.width + 60;
      c.box.style.height = Math.round(Math.min(window.innerHeight * 0.7, 680, Math.max(300, hh))) + 'px';
      var pz = O.panZoom(c.svg, c.g, { state: st, min: 0.15, max: 3, onLong: onLong });
      X.S.views[stKey] = pz.state;
      c.zin.addEventListener('click', function () { pz.zoom(1.25); });
      c.zout.addEventListener('click', function () { pz.zoom(0.8); });
      c.fit.addEventListener('click', function () { pz.fit(bbox); });
      if (!known) requestAnimationFrame(function () { pz.fit(bbox); });
      return pz;
    }
    // Événements communs d'un nœud : clic (+), clic droit / Maj (−), clavier, détail
    function brancherNoeud(el, c, onPlus, onMoins, detailHtml) {
      el.setAttribute('tabindex', '0'); el.setAttribute('role', 'button');
      el.addEventListener('click', function (e) { c.detail.innerHTML = detailHtml(); if (e.shiftKey) onMoins(); else onPlus(); });
      el.addEventListener('contextmenu', function (e) { e.preventDefault(); onMoins(); });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPlus(); }
        else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '-') { e.preventDefault(); onMoins(); }
      });
      el.addEventListener('pointerenter', function () { c.detail.innerHTML = detailHtml(); });
      el.addEventListener('focus', function () { c.detail.innerHTML = detailHtml(); });
      el._moins = onMoins;
    }
    function appuiLong(target) {
      var el = target && target.closest && target.closest('[data-n]');
      if (el && el._moins) { el._moins(); if (navigator.vibrate) navigator.vibrate(20); }
    }

    // ───────────────────────────── talents (dieux) ─────────────────────────────
    var CW = 176, RH = 118, TOP = 46;
    function talentTip(tree, n) {
      var b = X.B(), a = b.talents.alloc, rank = a[n.id] || 0, total = E.treePts(b, tree.id);
      var kind = { small: T('tr.small'), medium: T('tr.medium'), keystone: T('tr.keystone') }[n.kind] || T('tr.talent');
      var t = '<strong style="color:#e8b04a">' + esc(n.name) + '</strong><br><span class="cr-tip-dim">' + esc(kind + ' · ' + T('tr.ranks', { n: n.max }) + ' · ' + tree.name) + '</span><br>';
      if (n.desc) t += esc(n.desc) + '<br>';
      if (n.stats && Object.keys(n.stats).length) {
        t += '<span class="cr-tip-dim">' + esc(T('tr.per')) + '</span><br>' + X.statLines(n.stats, 1, '#e2e8f0');
        if (rank > 0 && n.max > 1) t += '<span class="cr-tip-dim">' + esc(T('tr.total', { r: rank, m: n.max })) + '</span><br>' + X.statLines(n.stats, rank, '#4fc3b0');
      }
      var need = E.colNeed(tree, n.col);
      if (need > 0 && total < need) t += '<span class="cr-tip-mal">' + esc(T('blk.colNeed', { n: need, t: total })) + '</span><br>';
      if (n.req) { var rq = E.NODE[n.req]; if (rq) t += '<span class="cr-tip-dim">' + esc(T('tt.prereq', { r: rq.name, m: rq.max })) + '</span><br>'; }
      var why = E.allocBlock(b, tree, n);
      if (why && rank < n.max) t += '<span class="cr-tip-mal">' + esc(why) + '</span><br>';
      t += '<span class="cr-tip-aide">' + esc(T('tt.help')) + '</span>';
      return t;
    }
    function talentView(host, tree) {
      var c = cadre(host, 'talents', T('tt.search'));
      var nodes = tree.nodes, maxCol = 0, maxRow = 0;
      nodes.forEach(function (n) { maxCol = Math.max(maxCol, n.col); maxRow = Math.max(maxRow, n.row); });
      var W = (maxCol + 1) * CW, H = TOP + (maxRow + 1) * RH + 10;
      c.svg.style.setProperty('--tc', tree.color || '#e8b04a');
      c.svg.setAttribute('aria-label', T('tt.aria', { t: tree.name }));
      var defs = svgEl('defs');
      defs.innerHTML = '<clipPath id="crClipLosange" clipPathUnits="objectBoundingBox"><polygon points=".5,0 1,.5 .5,1 0,.5"/></clipPath>';
      c.svg.insertBefore(defs, c.g);
      var bands = [], heads = [];
      for (var col = 0; col <= maxCol; col++) {
        var band = svgEl('rect', { class: 'tb', x: col * CW + 6, y: 0, width: CW - 12, height: H, rx: 6 });
        c.g.appendChild(band); bands.push(band);
        var ht = svgEl('text', { class: 'th', x: col * CW + CW / 2, y: 24, 'text-anchor': 'middle' });
        c.g.appendChild(ht); heads.push(ht);
      }
      var pos = {};
      nodes.forEach(function (n) { pos[n.id] = { x: n.col * CW + CW * 0.5, y: TOP + n.row * RH + RH * 0.45 }; });
      var links = [];
      nodes.forEach(function (n) {
        if (!n.req || !pos[n.req]) return;
        var l = svgEl('line', { class: 'tl', x1: pos[n.req].x, y1: pos[n.req].y, x2: pos[n.id].x, y2: pos[n.id].y });
        c.g.appendChild(l); links.push({ el: l, n: n });
      });
      var els = {};
      nodes.forEach(function (n) {
        var p = pos[n.id], s = n.kind === 'medium' ? 36 : 29;
        var g = svgEl('g', { transform: 'translate(' + p.x + ',' + p.y + ')', 'data-n': n.id, 'aria-label': n.name });
        g.appendChild(svgEl('polygon', { class: 'tn-fond', points: '0,' + (-s) + ' ' + s + ',0 0,' + s + ' ' + (-s) + ',0' }));
        if (n.icon) {
          var im = svgEl('image', { href: n.icon, x: -s * 0.86, y: -s * 0.86, width: s * 1.72, height: s * 1.72, 'clip-path': 'url(#crClipLosange)', class: 'tn-ic' });
          g.appendChild(im);
        }
        g.appendChild(svgEl('polygon', { class: 'tn-bord', points: '0,' + (-s) + ' ' + s + ',0 0,' + s + ' ' + (-s) + ',0' }));
        var badge = svgEl('text', { class: 'tn-rang', y: s + 14, 'text-anchor': 'middle' });
        g.appendChild(badge);
        var lbl = texte(g, n.name, s + 30, 'tn-nom', 20);
        tip(g, function () { return talentTip(tree, n); });
        brancherNoeud(g, c, function () {
          var b = X.B();
          if (E.canAlloc(b, tree, n)) { b.talents.alloc[n.id] = (b.talents.alloc[n.id] || 0) + 1; X.commit('pane'); }
          else X.toast(E.allocBlock(b, tree, n) || T('tt.cantTake'), 'warn');
        }, function () {
          var b = X.B(), a = b.talents.alloc;
          if (!(a[n.id] > 0)) return;
          if (E.canRefund(b, tree, n)) { a[n.id]--; if (!a[n.id]) delete a[n.id]; X.commit('pane'); }
          else X.toast(T('tt.cantRefund'), 'warn');
        }, function () { return talentTip(tree, n); });
        c.g.appendChild(g);
        els[n.id] = { g: g, badge: badge, lbl: lbl, hay: norm(n.name + ' ' + (n.desc || '') + ' ' + Object.keys(n.stats || {}).map(function (k) { return E.statText(k, n.stats[k]); }).join(' ')) };
      });
      var pz = brancherZoom(c, 't:' + tree.id, { x: 0, y: 0, width: W, height: H }, appuiLong);
      var coresBox = h('div', 'cr-majeurs');
      host.appendChild(coresBox);
      function drawCores() {
        var b = X.B(), cores = b.talents.cores, total = E.treePts(b, tree.id);
        coresBox.innerHTML = '';
        (tree.cores || []).forEach(function (ct) {
          var key = tree.id + ':' + ct.tier, chosen = cores[key], open = total >= (ct.need || 10);
          var row = h('div', 'cr-majeur' + (open ? '' : ' verrou'));
          row.appendChild(h('div', 'cr-majeur-tete', '<b>' + esc(T('tr.coreTier', { n: ct.tier })) + '</b> <span class="cr-mini">' + esc(open ? T('tt.unlocked') : T('tr.need', { n: ct.need, t: total })) + '</span>'));
          var ch = h('div', 'cr-majeur-choix');
          ct.choices.forEach(function (x) {
            var on = chosen === x.id;
            var bt = h('div', 'cr-carte-choix' + (on ? ' on' : ''));
            bt.setAttribute('role', 'button'); bt.setAttribute('tabindex', open ? '0' : '-1'); bt.setAttribute('aria-pressed', on ? 'true' : 'false');
            bt.innerHTML = (x.icon ? '<img src="' + esc(x.icon) + '" alt="" loading="lazy">' : '') + '<div><div class="cr-cc-nom">' + X.lien('talents', x.id, x.name) + (on ? ' <span class="cr-actif">' + esc(T('tr.active')) + '</span>' : '') + '</div><div class="cr-cc-desc">' + esc(x.desc || '') + '</div>' +
              (Object.keys(x.stats || {}).length ? '<div class="cr-cc-stats">' + X.statLines(x.stats, 1, '#e8b04a') + '</div>' : '') + '</div>';
            var act = function (e) {
              if (e && e.target.closest('a')) return;
              if (!open) { X.toast(T('ui.colon', { a: T('tr.coreTier', { n: ct.tier }), b: T('tr.needTree', { n: ct.need }) }), 'warn'); return; }
              var bb = X.B();
              if (bb.talents.cores[key] === x.id) delete bb.talents.cores[key]; else bb.talents.cores[key] = x.id;
              X.commit('pane');
            };
            bt.addEventListener('click', act);
            bt.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
            ch.appendChild(bt);
          });
          row.appendChild(ch); coresBox.appendChild(row);
        });
      }
      function update() {
        var b = X.B(), a = b.talents.alloc, total = E.treePts(b, tree.id);
        var f = norm((c.q.value || '').trim()), words = f ? f.split(/\s+/) : [], found = 0;
        X.S.search.talents = c.q.value;
        for (var col = 0; col <= maxCol; col++) {
          var need = E.colNeed(tree, col), open = total >= need;
          bands[col].setAttribute('class', 'tb' + (open ? ' ouvert' : ''));
          heads[col].setAttribute('class', 'th' + (open ? ' ouvert' : ''));
          heads[col].textContent = (need > 0 ? T('tr.ptsCol', { n: need }) : T('tr.start')) + (open ? '' : '  (' + total + '/' + need + ')');
        }
        links.forEach(function (l) { l.el.setAttribute('class', 'tl' + ((a[l.n.id] || 0) > 0 ? ' lit' : '')); });
        nodes.forEach(function (n) {
          var e = els[n.id], rank = a[n.id] || 0, full = rank >= n.max, can = E.canAlloc(b, tree, n);
          var hit = words.length && words.every(function (w) { return e.hay.indexOf(w) >= 0; });
          if (hit) found++;
          e.g.setAttribute('class', 'tn ' + (n.kind === 'medium' ? 'moyen ' : '') + (rank > 0 ? (full ? 'plein' : 'pris') : (can ? 'dispo' : 'ferme')) + (words.length ? (hit ? ' trouve' : ' terne') : ''));
          e.badge.textContent = rank + '/' + n.max;
        });
        c.cnt.textContent = words.length ? T('tr.found', { n: found }) : '';
        drawCores();
      }
      c.q.addEventListener('input', update);
      update();
      return { tree: tree, update: update, pz: pz };
    }

    function paneTalents(pane) {
      pane.appendChild(h('p', 'cr-aide', esc(T('tt.help1', { n: R.treeSlots, p: R.treeUnlock })) + T('tt.help2')));
      var gods = h('div', 'cr-dieux'); pane.appendChild(gods);
      var zone = h('div', 'cr-arbre-zone'); pane.appendChild(zone);
      var view = null;
      function curTid() { var tt = X.B().talents, t = X.S.godSel; if (tt.trees.indexOf(t) < 0) t = tt.trees[0]; return t; }
      function pickTree(i) {
        var tt = X.B().talents;
        O.picker({ title: T('god.pick') + ' — ' + T('god.n', { n: i + 1 }), wide: true, items: E.D.talents.trees.map(function (t) {
          var used = tt.trees.indexOf(t.id);
          return { id: t.id, name: t.name, sub: t.desc, swatch: t.color, color: t.color, cur: tt.trees[i] === t.id,
            off: used >= 0 && used !== i, why: used >= 0 && used !== i ? T('god.used', { n: used + 1 }) : '',
            search: t.nodes.map(function (n) { return n.name; }).join(' '), wiki: X.lienIcone('trees', t.id),
            tip: '<strong style="color:' + esc(t.color) + '">' + esc(t.name) + '</strong><br>' + esc(t.desc || '') + '<br><span class="cr-tip-dim">' + esc(T('god.info', { n: t.nodes.length, c: (t.cores || []).length })) + '</span>' };
        }) }, function (id) {
          if (!id) return;
          var b = X.B(), tt2 = b.talents;
          if (tt2.trees[i] && tt2.trees[i] !== id) E.resetTree(b, tt2.trees[i]);
          tt2.trees[i] = id; X.S.godSel = id; X.commit('pane');
        });
      }
      function drawGods() {
        var b = X.B(), tt = b.talents, cur = curTid();
        gods.innerHTML = '';
        for (var i = 0; i < R.treeSlots; i++) (function (i) {
          var tid = tt.trees[i], t = E.TR[tid], open = E.treeOpen(b, i);
          var x = h('div', 'cr-dieu' + (t ? ' on' : '') + (open ? '' : ' verrou') + (tid && tid === cur ? ' cur' : ''));
          if (t) x.style.setProperty('--gc', t.color);
          x.setAttribute('role', 'button'); x.setAttribute('tabindex', '0');
          var pts = t ? E.treePts(b, tid) : 0;
          x.innerHTML = '<span class="cr-mini">' + esc(T('god.n', { n: i + 1 })) + '</span><b>' + (t ? X.lien('trees', t.id, t.name) : esc(open ? (tt.trees.length >= i ? '+ ' + T('god.pick') : '—') : T('god.locked', { n: R.treeUnlock }))) + '</b>' +
            (t ? '<span class="cr-mini">' + esc(T('god.pts', { n: pts }) + (open ? '' : ' · ' + T('god.lockedShort'))) + '</span>' : '');
          if (t) tip(x, '<strong style="color:' + esc(t.color) + '">' + esc(t.name) + '</strong><br>' + esc(t.desc || ''));
          var act = function (e) {
            if (e && e.target.closest('a,button')) return;
            if (t) { X.S.godSel = tid; drawGods(); drawView(); return; }
            if (!open) { X.toast(T('god.needPrev', { n: R.treeUnlock }), 'warn'); return; }
            if (i > tt.trees.length) { X.toast(T('god.pickFirst', { n: tt.trees.length + 1 }), 'warn'); return; }
            pickTree(Math.min(i, tt.trees.length));
          };
          x.addEventListener('click', act);
          x.addEventListener('keydown', function (e) { if (e.key === 'Enter') act(); });
          if (t) {
            var ac = h('span', 'cr-dieu-act');
            [[T('god.change'), function () { pickTree(i); }], [T('god.reset'), function () { E.resetTree(X.B(), tid); X.commit('pane'); }],
              [T('god.remove'), function () { var bb = X.B(); E.resetTree(bb, tid); bb.talents.trees.splice(i, 1); X.commit('pane'); }]].forEach(function (p) {
              var bt = h('button', 'cr-lienbtn', esc(p[0])); bt.type = 'button'; bt.addEventListener('click', function (e) { e.stopPropagation(); p[1](); }); ac.appendChild(bt);
            });
            x.appendChild(ac);
          }
          gods.appendChild(x);
        })(i);
      }
      function drawView() {
        zone.innerHTML = '';
        var t = E.TR[curTid()];
        if (!t) { view = null; zone.appendChild(h('div', 'cr-vide', esc(T('god.empty')))); return; }
        var b = X.B();
        zone.appendChild(h('div', 'cr-arbre-titre', '<b style="color:' + esc(t.color) + '">' + esc(t.name) + '</b> <span class="cr-mini" id="crTalPts"></span>'));
        view = talentView(zone, t);
        majPts();
      }
      function majPts() {
        var b = X.B(), el = document.getElementById('crTalPts'); if (!el || !view) return;
        var left = E.talentPts(b) - E.spentTalents(b);
        el.textContent = T('god.here', { n: E.treePts(b, view.tree.id) }) + ' · ' + (left >= 0 ? T('god.left', { n: left }) : T('god.over', { n: -left }));
      }
      drawGods(); drawView();
      return { update: function () { drawGods(); if (view && view.tree.id === curTid()) { view.update(); majPts(); } else drawView(); } };
    }

    // ───────────────────────────── arbre de classe (ascendance) ─────────────────────────────
    var ACW = 180, ARH = 130;
    function ascTip(c, n) {
      var b = X.B(), on = b.asc.indexOf(n.id) >= 0;
      var t = '<strong style="color:' + esc(c.color) + '">' + esc(n.name) + '</strong>' + (n.start ? ' <span class="cr-tip-dim">· ' + esc(T('as.start')) + '</span>' : '') + '<br>' + esc(n.desc || '');
      if (Object.keys(n.stats || {}).length) t += '<br><br>' + X.statLines(n.stats, 1, '#e2e8f0');
      if (!on) { var why = ascWhy(b, c, n); if (why) t += '<br><span class="cr-tip-mal">' + esc(why) + '</span>'; }
      t += '<br><span class="cr-tip-aide">' + esc(on ? T('as.rmHelp') : T('as.takeHelp')) + '</span>';
      return t;
    }
    function ascWhy(b, c, n) {
      if (b.asc.indexOf(n.id) >= 0) return '';
      var lv = (c.passive || {}).level || 5;
      if (b.asc.length >= E.ascPts(b)) {
        var next = R.ascLevels.filter(function (l) { return l > b.level; })[0];
        return next ? T('as.noPtsNext', { n: next }) : T('as.noPts');
      }
      if (n.start && b.level < lv) return T('as.availAt', { n: lv });
      if (!n.start && !n.links.some(function (l) { return b.asc.indexOf(l) >= 0; })) return T('as.mustLink');
      return '';
    }
    function paneCls(pane) {
      var b = X.B(), c = E.CL[b.cls], p = c.passive || {};
      pane.appendChild(h('p', 'cr-aide', T('as.help', { l: R.ascLevels.join(', ') })));
      var top = h('div', 'cr-passif', '<img src="' + esc(c.icon) + '" alt=""><div><span class="cr-mini">' + esc(T('as.passive') + ' · ' + T('as.passiveAt', { n: p.level || 5 })) + '</span><b style="color:' + esc(c.color) + '">' + X.lien('classes', c.id, p.name || c.name, c.color) + '</b><p>' + esc(p.desc || '') + '</p></div>');
      pane.appendChild(top);
      var head = h('div', 'cr-arbre-titre', '<b style="color:' + esc(c.color) + '">' + esc(T('src.asc') + ' — ' + c.name) + '</b> <span class="cr-mini" id="crAscPts"></span> ');
      var rst = h('button', 'cr-lienbtn', esc(T('tr.resetAll'))); rst.type = 'button';
      rst.addEventListener('click', function () { X.B().asc = []; X.commit('pane'); });
      head.appendChild(rst);
      pane.appendChild(head);
      var host = h('div', 'cr-arbre-zone'); pane.appendChild(host);
      var cc = cadre(host, 'asc', T('as.search'));
      cc.svg.style.setProperty('--tc', c.color);
      var defs = svgEl('defs'); defs.innerHTML = '<clipPath id="crClipRond" clipPathUnits="objectBoundingBox"><circle cx=".5" cy=".5" r=".5"/></clipPath>';
      cc.svg.insertBefore(defs, cc.g);
      var maxX = 0, maxY = 0;
      c.tree.forEach(function (n) { maxX = Math.max(maxX, n.x); maxY = Math.max(maxY, n.y); });
      var pos = function (n) { return { x: n.x * ACW + ACW / 2, y: (n.y - 1) * ARH + 80 }; };
      var W = (maxX + 1) * ACW, H = (maxY - 1) * ARH + 150;
      var links = [], els = {}, drawn = {};
      c.tree.forEach(function (n) {
        n.links.forEach(function (l) {
          var o = E.clsNode(c, l); if (!o || drawn[l + '|' + n.id]) return; drawn[n.id + '|' + l] = 1;
          var a = pos(n), z = pos(o), ln = svgEl('line', { class: 'tl', x1: a.x, y1: a.y, x2: z.x, y2: z.y });
          cc.g.appendChild(ln); links.push({ el: ln, a: n.id, b: l });
        });
        if (n.start) { var a2 = pos(n), d = svgEl('line', { class: 'tl depart', x1: a2.x, y1: a2.y - 70, x2: a2.x, y2: a2.y }); cc.g.appendChild(d); links.push({ el: d, a: n.id, b: null }); }
      });
      c.tree.forEach(function (n) {
        var q = pos(n), r = 30;
        var g = svgEl('g', { transform: 'translate(' + q.x + ',' + q.y + ')', 'data-n': n.id, 'aria-label': n.name });
        g.appendChild(svgEl('circle', { class: 'tn-fond', r: r }));
        if (n.icon) g.appendChild(svgEl('image', { href: n.icon, x: -r, y: -r, width: r * 2, height: r * 2, 'clip-path': 'url(#crClipRond)', class: 'tn-ic' }));
        g.appendChild(svgEl('circle', { class: 'tn-bord', r: r }));
        texte(g, n.name, r + 18, 'tn-nom', 20);
        tip(g, function () { return ascTip(c, n); });
        brancherNoeud(g, cc, function () {
          var bb = X.B();
          if (bb.asc.indexOf(n.id) >= 0) { X.toast(T('as.rmHint')); return; }
          if (E.ascCan(bb, c, n)) { bb.asc.push(n.id); X.commit('pane'); } else X.toast(ascWhy(bb, c, n) || T('ui.impossible'), 'warn');
        }, function () {
          var bb = X.B(); if (bb.asc.indexOf(n.id) < 0) return;
          var rest = bb.asc.filter(function (x) { return x !== n.id; });
          if (E.ascConnected(c, rest)) { bb.asc = rest; X.commit('pane'); } else X.toast(T('as.cut'), 'warn');
        }, function () { return ascTip(c, n); });
        cc.g.appendChild(g);
        els[n.id] = { g: g, hay: norm(n.name + ' ' + (n.desc || '') + ' ' + Object.keys(n.stats || {}).map(function (k) { return E.statText(k, n.stats[k]); }).join(' ')) };
      });
      brancherZoom(cc, 'a:' + c.id, { x: 0, y: 0, width: W, height: H }, appuiLong);
      function update() {
        var bb = X.B(), f = norm(cc.q.value.trim()), words = f ? f.split(/\s+/) : [], found = 0;
        X.S.search.asc = cc.q.value;
        links.forEach(function (l) { var on = bb.asc.indexOf(l.a) >= 0 && (l.b === null || bb.asc.indexOf(l.b) >= 0); l.el.setAttribute('class', 'tl' + (l.b === null ? ' depart' : '') + (on ? ' lit' : '')); });
        c.tree.forEach(function (n) {
          var e = els[n.id], on = bb.asc.indexOf(n.id) >= 0, can = E.ascCan(bb, c, n);
          var hit = words.length && words.every(function (w) { return e.hay.indexOf(w) >= 0; }); if (hit) found++;
          e.g.setAttribute('class', 'tn rond ' + (on ? 'plein' : can ? 'dispo' : 'ferme') + (words.length ? (hit ? ' trouve' : ' terne') : ''));
        });
        cc.cnt.textContent = words.length ? T('tr.found', { n: found }) : '';
        var el = document.getElementById('crAscPts');
        if (el) { var next = R.ascLevels.filter(function (l) { return l > bb.level; })[0]; el.textContent = T('as.pts', { a: bb.asc.length, b: E.ascPts(bb) }) + (next ? ' · ' + T('as.nextPt', { n: next }) : ''); }
      }
      cc.q.addEventListener('input', update);
      update();
      return { update: function () { if (X.B().cls !== c.id) return X.renderVolet(); update(); } };
    }

    // ───────────────────────────── Arbre des Terres ─────────────────────────────
    function atlasTip(id) {
      var n = E.ATLAS[id], br = E.D.atlas.branches[n.branch] || {}, col = br.color || '#99a6b8';
      var b = X.B(), on = id === 'start' || b.atlas.indexOf(id) >= 0, can = !on && E.atlasReach(b.atlas, id);
      return '<strong style="color:' + esc(col) + '">' + esc(n.name) + '</strong>' + (br.name ? ' <span class="cr-tip-dim">' + esc(br.name) + '</span>' : '') +
        ' <span class="cr-tip-dim">· ' + esc({ start: T('at.start'), notable: T('at.notable'), normal: T('at.normal') }[n.type] || n.type) + '</span><br>' + esc(n.desc || '') +
        (id === 'start' ? '' : '<br><span class="cr-tip-aide">' + esc(on ? T('as.rmHelp') : can ? T('at.alloc') : T('at.mustLink')) + '</span>');
    }
    function paneAtlas(pane) {
      pane.appendChild(h('p', 'cr-aide', T('at.help')));
      var head = h('div', 'cr-arbre-titre', '<b>' + esc(T('tab.atlas')) + '</b> <span class="cr-mini" id="crAtlasPts"></span> ');
      var rst = h('button', 'cr-lienbtn', esc(T('tr.resetAll'))); rst.type = 'button';
      rst.addEventListener('click', function () { X.B().atlas = []; X.commit('pane'); });
      head.appendChild(rst); pane.appendChild(head);
      var legend = h('div', 'cr-legende');
      Object.keys(E.D.atlas.branches).forEach(function (k) { var x = E.D.atlas.branches[k]; if (x.name) legend.appendChild(h('span', null, '<i style="background:' + esc(x.color) + '"></i>' + esc(x.name))); });
      pane.appendChild(legend);
      var host = h('div', 'cr-arbre-zone'); pane.appendChild(host);
      var cc = cadre(host, 'atlas', T('at.search'));
      var ATLAS = E.ATLAS, ids = Object.keys(ATLAS), minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      ids.forEach(function (id) { var n = ATLAS[id]; minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x); minY = Math.min(minY, n.y); maxY = Math.max(maxY, n.y); });
      var col = function (n) { return ((E.D.atlas.branches[n.branch] || {}).color) || '#99a6b8'; };
      var links = [], els = {}, drawn = {};
      ids.forEach(function (id) {
        var n = ATLAS[id];
        (n.links || []).forEach(function (l) {
          var o = ATLAS[l]; if (!o || drawn[l + '|' + id]) return; drawn[id + '|' + l] = 1;
          var ln = svgEl('line', { class: 'tl', x1: n.x, y1: n.y, x2: o.x, y2: o.y });
          ln.style.setProperty('--lc', col(n.branch === 'none' ? o : n));
          cc.g.appendChild(ln); links.push({ el: ln, a: id, b: l });
        });
      });
      ids.forEach(function (id) {
        var n = ATLAS[id], r = n.type === 'start' ? 34 : n.type === 'notable' ? 24 : 15;
        var g = svgEl('g', { transform: 'translate(' + n.x + ',' + n.y + ')', 'data-n': id, 'aria-label': n.name });
        g.style.setProperty('--nc', col(n));
        if (n.type === 'notable') g.appendChild(svgEl('rect', { class: 'tn-fond', x: -r, y: -r, width: r * 2, height: r * 2, transform: 'rotate(45)' }));
        else g.appendChild(svgEl('circle', { class: 'tn-fond', r: r }));
        if (n.type !== 'normal') texte(g, n.name, r + 22, 'tn-nom', 18);
        tip(g, function () { return atlasTip(id); });
        brancherNoeud(g, cc, function () {
          if (id === 'start') return;
          var bb = X.B();
          if (bb.atlas.indexOf(id) >= 0) { X.toast(T('at.rmHint')); return; }
          if (E.atlasReach(bb.atlas, id)) { bb.atlas.push(id); X.commit('pane'); } else X.toast(T('at.mustLink'), 'warn');
        }, function () {
          var bb = X.B(); if (bb.atlas.indexOf(id) < 0) return;
          if (E.atlasCanRemove(bb, id)) { bb.atlas = bb.atlas.filter(function (x) { return x !== id; }); X.commit('pane'); }
          else X.toast(T('at.cut'), 'warn');
        }, function () { return atlasTip(id); });
        cc.g.appendChild(g);
        els[id] = { g: g, n: n, hay: norm(n.name + ' ' + (n.desc || '') + ' ' + ((E.D.atlas.branches[n.branch] || {}).name || '')) };
      });
      var pad = 60;
      brancherZoom(cc, 'atlas', { x: minX - pad, y: minY - pad, width: maxX - minX + pad * 2, height: maxY - minY + pad * 2 }, appuiLong);
      var bonus = h('div', 'cr-atlas-bonus'); pane.appendChild(bonus);
      function update() {
        var bb = X.B(), f = norm(cc.q.value.trim()), words = f ? f.split(/\s+/) : [], found = 0;
        X.S.search.atlas = cc.q.value;
        var on = function (id) { return id === 'start' || bb.atlas.indexOf(id) >= 0; };
        links.forEach(function (l) { l.el.setAttribute('class', 'tl' + (on(l.a) && on(l.b) ? ' lit' : '')); });
        ids.forEach(function (id) {
          var e = els[id], o = on(id), can = !o && E.atlasReach(bb.atlas, id);
          var hit = words.length && words.every(function (w) { return e.hay.indexOf(w) >= 0; }); if (hit) found++;
          e.g.setAttribute('class', 'tn at t-' + e.n.type + ' ' + (o ? 'plein' : can ? 'dispo' : 'ferme') + (words.length ? (hit ? ' trouve' : ' terne') : ''));
        });
        cc.cnt.textContent = words.length ? T('tr.found', { n: found }) : '';
        var el = document.getElementById('crAtlasPts'); if (el) el.textContent = T('at.used', { n: bb.atlas.length });
        var r = E.compute(bb), mk = Object.keys(r.map);
        bonus.innerHTML = '<div class="cr-sec-titre">' + esc(T('at.bonus')) + '</div>' + (mk.length ? mk.map(function (k) {
          var ml = (E.D.atlas.mapLabels || {})[k];
          return '<div class="cr-ligne-stat">' + esc(ml ? ml.t.replace('{v}', Lnum(r.map[k] * ml.k)) : E.statText(k, r.map[k])) + '</div>';
        }).join('') : '<span class="cr-mini">' + esc(T('at.none')) + '</span>');
      }
      var Lnum = E.num;
      cc.q.addEventListener('input', update);
      update();
      return { update: update };
    }

    return { paneTalents: paneTalents, paneCls: paneCls, paneAtlas: paneAtlas };
  };
})();
