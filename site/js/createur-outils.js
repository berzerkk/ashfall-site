/* Ashfall — créateur de build (maquette) : outils d'interface sans logique de jeu.
   Infobulle déléguée, fenêtre de choix avec recherche et clavier, fenêtres modales, message bref,
   et déplacement / zoom des arbres SVG (molette, glisser, pincer, appui long). Textes : js/createur-i18n.js (window.CrI18n). */
(function () {
  'use strict';
  var T = function (k, o) { return window.CrI18n.t(k, o); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  var norm = function (s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  var NS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attrs) { var e = document.createElementNS(NS, tag); Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); }); return e; }

  // ───────────── infobulle : tout élément portant data-tip et une propriété _tip (texte HTML ou fonction) ─────────────
  var tipEl = null, tipFor = null, lastXY = null;
  function tipBox() { if (!tipEl) tipEl = document.getElementById('crTip'); return tipEl; }
  function place(x, y) {
    var t = tipBox(); t.style.left = '0px'; t.style.top = '0px';
    var r = t.getBoundingClientRect(), px = x + 18, py = y + 16;
    if (px + r.width > window.innerWidth - 10) px = x - r.width - 18;
    if (py + r.height > window.innerHeight - 10) py = Math.max(10, window.innerHeight - r.height - 10);
    t.style.left = Math.round(Math.max(10, px)) + 'px'; t.style.top = Math.round(py) + 'px';
  }
  function tip(el, html) { el._tip = html; el.setAttribute('data-tip', ''); return el; }
  function hideTip() { var t = tipBox(); if (t) t.hidden = true; tipFor = null; }
  function showFor(el, x, y) {
    var html = typeof el._tip === 'function' ? el._tip() : el._tip;
    if (!html) { hideTip(); return; }
    var t = tipBox(); t.innerHTML = html; t.hidden = false; tipFor = el; place(x, y);
  }
  document.addEventListener('pointerover', function (e) {
    if (e.pointerType !== 'mouse') return;
    var el = e.target.closest && e.target.closest('[data-tip]');
    if (el && el !== tipFor) showFor(el, e.clientX, e.clientY);
    else if (!el && tipFor) hideTip();
  });
  document.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    lastXY = [e.clientX, e.clientY];
    if (tipFor && !tipBox().hidden) place(e.clientX, e.clientY);
  }, { passive: true });
  document.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') hideTip(); });
  window.addEventListener('scroll', hideTip, { passive: true });
  // Après un nouveau rendu : remet l'infobulle de l'élément maintenant sous le pointeur
  function refreshTip() {
    if (!lastXY || !tipFor) return;
    var el = document.elementFromPoint(lastXY[0], lastXY[1]);
    el = el && el.closest && el.closest('[data-tip]');
    if (el) showFor(el, lastXY[0], lastXY[1]); else hideTip();
  }

  // ───────────── message bref ─────────────
  function toast(msg, kind) {
    var t = h('div', 'cr-toast' + (kind ? ' ' + kind : ''), esc(msg));
    t.setAttribute('role', 'status');
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add('sort'); }, 2400);
    setTimeout(function () { t.remove(); }, 2900);
  }

  // ───────────── fenêtre modale ─────────────
  var openModals = [];
  function modal(title, opts) {
    opts = opts || {};
    hideTip();
    var prevFocus = document.activeElement;
    var ov = h('div', 'cr-modal'), box = h('div', 'cr-boite' + (opts.cls ? ' ' + opts.cls : ''));
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', title);
    var head = h('div', 'cr-boite-tete', '<h2>' + esc(title) + '</h2>');
    var x = h('button', 'cr-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', T('ui.close'));
    head.appendChild(x); box.appendChild(head);
    var body = h('div', 'cr-boite-corps'); box.appendChild(body);
    ov.appendChild(box); document.body.appendChild(ov);
    document.body.classList.add('cr-modal-ouvert');
    var m = {
      el: ov, box: box, head: head, body: body,
      close: function () {
        hideTip(); ov.remove(); openModals = openModals.filter(function (z) { return z !== m; });
        if (!openModals.length) document.body.classList.remove('cr-modal-ouvert');
        if (prevFocus && prevFocus.focus && document.contains(prevFocus)) try { prevFocus.focus({ preventScroll: true }); } catch (e) {}
        if (opts.onClose) opts.onClose();
      }
    };
    x.addEventListener('click', m.close);
    ov.addEventListener('mousedown', function (e) { if (e.target === ov) m.close(); });
    openModals.push(m);
    return m;
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && openModals.length) { e.preventDefault(); openModals[openModals.length - 1].close(); }
  });

  // ───────────── fenêtre de choix ─────────────
  // items : [{id, name, icon, swatch, sub, tip, color, off, why, cur, wiki (html), group, search}]
  // opts : {title, none (libellé « retirer »), chips [{id, label, test(item)}], info (html sous la recherche), wide}
  function picker(opts, onPick) {
    var m = modal(opts.title, { cls: 'cr-choix' + (opts.wide ? ' large' : '') });
    var top = h('div', 'cr-choix-haut');
    var q = h('input', 'cr-recherche'); q.type = 'search'; q.placeholder = opts.placeholder || T('ui.search');
    q.setAttribute('aria-label', T('ui.searchAria')); q.autocomplete = 'off';
    top.appendChild(q);
    var chipsOn = {};
    var chipBox = null;
    if (opts.chips && opts.chips.length) {
      chipBox = h('div', 'cr-puces');
      opts.chips.forEach(function (c) {
        var b = h('button', 'cr-puce', esc(c.label)); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
        b.addEventListener('click', function () { chipsOn[c.id] = !chipsOn[c.id]; b.setAttribute('aria-pressed', chipsOn[c.id] ? 'true' : 'false'); b.classList.toggle('on', !!chipsOn[c.id]); draw(); });
        chipBox.appendChild(b);
      });
      top.appendChild(chipBox);
    }
    if (opts.info) top.appendChild(h('div', 'cr-choix-info', opts.info));
    var showOff = h('label', 'cr-case', '<input type="checkbox" checked> ' + esc(T('ui.showOff')));
    if (opts.items.some(function (it) { return it.off; })) top.appendChild(showOff);
    m.body.appendChild(top);
    var count = h('div', 'cr-choix-compte'); m.body.appendChild(count);
    var list = h('div', 'cr-choix-liste'); list.setAttribute('role', 'listbox'); m.body.appendChild(list);
    var rows = [], active = -1;
    function pick(it) { m.close(); onPick(it ? it.id : null, it); }
    function setActive(i) {
      if (active >= 0 && rows[active]) rows[active].el.classList.remove('act');
      active = i;
      if (active >= 0 && rows[active]) { rows[active].el.classList.add('act'); rows[active].el.scrollIntoView({ block: 'nearest' }); }
    }
    function draw() {
      list.innerHTML = ''; rows = []; active = -1;
      var f = norm(q.value.trim()), words = f ? f.split(/\s+/) : [];
      var withOff = !showOff.querySelector('input') || showOff.querySelector('input').checked;
      if (opts.none) {
        var nb = h('div', 'cr-opt aucun', '<span class="cr-opt-nom">' + esc(opts.none) + '</span>'); nb.setAttribute('role', 'option');
        nb.addEventListener('click', function () { pick(null); });
        list.appendChild(nb); rows.push({ el: nb, it: null });
      }
      var lastGroup = null, n = 0;
      opts.items.forEach(function (it) {
        if (!withOff && it.off) return;
        var hay = it._hay || (it._hay = norm(it.name + ' ' + (it.sub || '') + ' ' + (it.search || '')));
        if (words.some(function (w) { return hay.indexOf(w) < 0; })) return;
        // puces : « ou » entre puces d'un même groupe (grp), « et » entre groupes
        if (opts.chips) {
          var grps = {};
          opts.chips.forEach(function (c) { if (chipsOn[c.id]) (grps[c.grp || c.id] = grps[c.grp || c.id] || []).push(c); });
          if (Object.keys(grps).some(function (g) { return !grps[g].some(function (c) { return c.test(it); }); })) return;
        }
        if (it.group && it.group !== lastGroup) { lastGroup = it.group; list.appendChild(h('div', 'cr-choix-groupe', esc(it.group))); }
        n++;
        var el = h('div', 'cr-opt' + (it.off ? ' off' : '') + (it.cur ? ' cur' : ''));
        el.setAttribute('role', 'option'); if (it.off) el.setAttribute('aria-disabled', 'true');
        var ico = it.icon ? '<img class="cr-opt-ic" src="' + esc(it.icon) + '" alt="" loading="lazy">' : (it.swatch ? '<span class="cr-opt-sw" style="background:' + esc(it.swatch) + '"></span>' : (opts.noIcons ? '' : '<span class="cr-opt-ic vide"></span>'));
        el.innerHTML = ico + '<span class="cr-opt-tx"><span class="cr-opt-nom"' + (it.color ? ' style="color:' + esc(it.color) + '"' : '') + '>' + esc(it.name) + (it.cur ? ' <small>' + esc(T('ui.current')) + '</small>' : '') + '</span>' +
          (it.sub ? '<span class="cr-opt-sub">' + esc(it.sub) + '</span>' : '') + (it.off && it.why ? '<span class="cr-opt-why">' + esc(it.why) + '</span>' : '') + '</span>' + (it.wiki || '');
        if (it.tip || it.why) tip(el, function () { return (it.why ? '<div class="cr-tip-why">⛔ ' + esc(it.why) + '</div>' : '') + (it.tip || ''); });
        el.addEventListener('click', function (e) { if (e.target.closest('a')) return; if (it.off) { toast(it.why || T('ui.unavailable'), 'warn'); return; } pick(it); });
        list.appendChild(el); rows.push({ el: el, it: it });
      });
      count.textContent = T('ui.results', { n: n });
      var first = rows.findIndex(function (r) { return r.it && !r.it.off; });
      if (f && first >= 0) setActive(first);
    }
    q.addEventListener('input', draw);
    if (showOff.querySelector('input')) showOff.querySelector('input').addEventListener('change', draw);
    q.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        var d = e.key === 'ArrowDown' ? 1 : -1, i = active;
        for (var k = 0; k < rows.length; k++) { i = (i + d + rows.length) % rows.length; if (!rows[i].it || !rows[i].it.off) break; }
        setActive(i);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (active >= 0 && rows[active]) { var r = rows[active]; if (!r.it) pick(null); else if (!r.it.off) pick(r.it); }
      }
    });
    draw();
    var cur = rows.findIndex(function (r) { return r.it && r.it.cur; });
    if (cur >= 0) setActive(cur);
    setTimeout(function () { q.focus(); }, 0);
    return m;
  }

  function confirmer(title, text, okLabel, onOk, danger) {
    var m = modal(title, { cls: 'petite' });
    m.body.appendChild(h('p', 'cr-texte', esc(text)));
    var row = h('div', 'cr-rangee fin');
    var no = h('button', 'cr-btn', esc(T('ui.cancel'))), ok = h('button', 'cr-btn ' + (danger ? 'danger' : 'or'), esc(okLabel));
    no.type = ok.type = 'button';
    no.addEventListener('click', m.close); ok.addEventListener('click', function () { m.close(); onOk(); });
    row.appendChild(no); row.appendChild(ok); m.body.appendChild(row);
    setTimeout(function () { ok.focus(); }, 0);
  }

  function copier(text, okMsg) {
    var done = function () { toast(okMsg || T('ui.copied')); };
    var repli = function () {
      var ta = h('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { window.prompt(T('ui.copyPrompt'), text); }
      ta.remove();
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, repli); else repli();
  }

  // ───────────── déplacement et zoom d'un SVG ─────────────
  // svg : élément <svg> ; g : groupe transformé ; opts : {min, max, onLong(target), state (objet persistant {x,y,k})}
  function panZoom(svg, g, opts) {
    opts = opts || {};
    var st = opts.state || {};
    var min = opts.min || 0.2, max = opts.max || 3;
    var pts = {}, start = null, moved = false, pinch = null, longT = null, suppress = false;
    function apply() { g.setAttribute('transform', 'translate(' + st.x + ',' + st.y + ') scale(' + st.k + ')'); if (opts.onChange) opts.onChange(st); }
    // coordonnées en pixels CSS du SVG (pas de viewBox : 1 unité = 1 px avant zoom)
    function local(cx, cy) { var r = svg.getBoundingClientRect(); return [cx - r.left, cy - r.top]; }
    function zoomAt(px, py, f) {
      var k2 = Math.max(min, Math.min(max, st.k * f)); f = k2 / st.k;
      st.x = px - (px - st.x) * f; st.y = py - (py - st.y) * f; st.k = k2; apply();
    }
    function fit(box) {
      var r = svg.getBoundingClientRect(), W = r.width || 800, H = r.height || 500, pad = 24;
      var kW = (W - pad * 2) / Math.max(1, box.width), kH = (H - pad * 2) / Math.max(1, box.height);
      // écran étroit : on cale la hauteur et on laisse glisser de côté, plutôt qu'un arbre minuscule
      var narrow = W < 600 && kW < kH * 0.8;
      var k = narrow ? Math.min(kH, 0.85) : Math.min(kW, kH, opts.fitMax || 1.1);
      st.k = Math.max(min, Math.min(max, k));
      st.x = narrow ? pad - box.x * st.k : (W - box.width * st.k) / 2 - box.x * st.k;
      st.y = (H - box.height * st.k) / 2 - box.y * st.k;
      apply();
    }
    svg.addEventListener('wheel', function (e) {
      e.preventDefault();
      var p = local(e.clientX, e.clientY);
      zoomAt(p[0], p[1], Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015)));
    }, { passive: false });
    svg.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      pts[e.pointerId] = [e.clientX, e.clientY];
      var ids = Object.keys(pts);
      if (ids.length === 1) {
        start = { x: e.clientX, y: e.clientY, sx: st.x, sy: st.y }; moved = false; suppress = false;
        clearTimeout(longT);
        if (e.pointerType !== 'mouse' && opts.onLong) {
          var target = e.target;
          longT = setTimeout(function () { if (!moved) { suppress = true; opts.onLong(target); } }, 520);
        }
      } else if (ids.length === 2) {
        clearTimeout(longT); moved = true;
        var a = pts[ids[0]], b = pts[ids[1]];
        var c = local((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: st.k, x: st.x, y: st.y, cx: c[0], cy: c[1] };
      }
    });
    svg.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return;
      pts[e.pointerId] = [e.clientX, e.clientY];
      var ids = Object.keys(pts);
      if (ids.length === 2 && pinch) {
        var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        var k2 = Math.max(min, Math.min(max, pinch.k * d / Math.max(1, pinch.d))), f = k2 / pinch.k;
        st.k = k2; st.x = pinch.cx - (pinch.cx - pinch.x) * f; st.y = pinch.cy - (pinch.cy - pinch.y) * f; apply();
        return;
      }
      if (!start) return;
      var dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!moved && Math.hypot(dx, dy) > 6) { moved = true; clearTimeout(longT); try { svg.setPointerCapture(e.pointerId); } catch (er) {} svg.classList.add('glisse'); }
      if (moved) { st.x = start.sx + dx; st.y = start.sy + dy; apply(); }
    });
    function up(e) {
      delete pts[e.pointerId]; clearTimeout(longT);
      if (!Object.keys(pts).length) { start = null; pinch = null; svg.classList.remove('glisse'); if (moved) suppress = true; }
    }
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    // un glisser ou un appui long ne doit pas devenir un clic
    svg.addEventListener('click', function (e) { if (suppress) { e.stopPropagation(); e.preventDefault(); suppress = false; } }, true);
    svg.addEventListener('contextmenu', function (e) { if (e.pointerType && e.pointerType !== 'mouse') e.preventDefault(); });
    if (st.k == null) { st.x = 0; st.y = 0; st.k = 1; }
    apply();
    return {
      state: st, fit: fit, apply: apply,
      zoom: function (f) { var r = svg.getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, f); },
      center: function (x, y) { var r = svg.getBoundingClientRect(); st.x = r.width / 2 - x * st.k; st.y = r.height / 2 - y * st.k; apply(); }
    };
  }

  window.CrOutils = { esc: esc, h: h, norm: norm, svgEl: svgEl, NS: NS, tip: tip, hideTip: hideTip, refreshTip: refreshTip, toast: toast, modal: modal, picker: picker, confirmer: confirmer, copier: copier, panZoom: panZoom };
})();
