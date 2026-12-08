// The page selects the language; the local editor defaults to French.
const _lang = (document.documentElement?.lang || 'fr').toLowerCase().split('-')[0];
const english = _lang === 'en';
const spanish = _lang === 'es';
const locale = english ? 'en-US' : spanish ? 'es-ES' : 'fr-FR';
// Spanish dictionary keyed by English string. ui(fr, en) returns ES[en] ?? en for Spanish.
const ES = {
  'Guide': 'Guía',
  'VERSION': 'VERSIÓN',
  'All content': 'Todo el contenido',
  'Character': 'Personaje',
  'Skills': 'Habilidades',
  'Equipment': 'Equipamiento',
  'World': 'Mundo',
  'Reference': 'Referencia',
  'Analysis': 'Análisis',
  'entries': 'entradas',
  'entry': 'entrada',
  'No entries match this search.': 'Ninguna entrada coincide con esta búsqueda.',
  'Data is read directly from the game.': 'Los datos se leen directamente del juego.',
  'Show the next 120 entries': 'Mostrar las siguientes 120 entradas',
  'All types': 'Todos los tipos',
  '11 charts': '11 gráficos',
  'Progression curves calculated from the game code.': 'Curvas de progresión calculadas desde el código del juego.',
  'Data up to date': 'Datos actualizados',
  'Data unavailable': 'Datos no disponibles',
  'Unable to read game data': 'No se pueden leer los datos del juego',
  '← Previous': '← Anterior',
  'Next →': 'Siguiente →',
  'Section': 'Sección',
  'Guardian': 'Guardián',
  'Monsters': 'Monstruos',
  'Lv.': 'Niv.',
  'outside the campaign': 'fuera de la campaña',
  'In-game reference:': 'Referencia en el juego:',
  'Maps, levels, guardians and monsters are read from game data; text is based on the story and release notes.': 'Los mapas, niveles, guardianes y monstruos se leen de los datos del juego; el texto se basa en la historia y las notas de versión.',
  'Full data': 'Datos completos',
  'View raw data': 'Ver datos sin procesar',
  'Yes': 'Sí',
  'No': 'No',
  'None': 'Ninguno',
  'Entry': 'Entrada',
  'properties': 'propiedades',
  'Possible affixes': 'Afijos posibles',
  'Prefixes': 'Prefijos',
  'Suffixes': 'Sufijos',
  'Min. item level': 'Niv. mín. de objeto',
  'Formulas copied from the game': 'Fórmulas copiadas del juego',
  'and data from': 'y datos de',
  '(act multipliers, curves, tiers). Hover over a chart to read values. The simulation assumes one run per zone with all monsters killed.': '(multiplicadores de acto, curvas, niveles). Pasa el cursor sobre un gráfico para leer los valores. La simulación asume una pasada por zona con todos los monstruos eliminados.',
  'Zone level': 'Nivel de zona',
  'Player level (end of zone)': 'Nivel del jugador (fin de zona)',
  'Simulated progression: player vs zones (five-act campaign, then Nightmare tiers)': 'Progresión simulada: jugador vs zonas (campaña en cinco actos y luego niveles de Pesadilla)',
  'Background color = act (I green, II red, III blue, IV yellow, V orange). Gap > 0: the player is ahead.': 'Color de fondo = acto (I verde, II rojo, III azul, IV amarillo, V naranja). Diferencia > 0: el jugador va por delante.',
  'Levels gained per zone': 'Niveles ganados por zona',
  'One bar per zone (campaign, then Nightmares): highlights zones where leveling is too fast or too slow.': 'Una barra por zona (campaña y luego Pesadillas): destaca las zonas donde se sube de nivel demasiado rápido o lento.',
  'Required XP': 'XP requerida',
  'XP required for the next level (logarithmic scale)': 'XP requerida para el siguiente nivel (escala logarítmica)',
  'Steeper beyond level 55 (×1.07 per level).': 'Más pronunciado a partir del nivel 55 (×1,07 por nivel).',
  'Average HP': 'PV medios',
  'Average monster HP per zone (log)': 'PV medios de un monstruo por zona (log)',
  'Average DPS': 'DPS medio',
  'Average monster damage per second per zone (log)': 'Daño por segundo medio de un monstruo por zona (log)',
  'Speed': 'Velocidad',
  'Average monster speed per zone': 'Velocidad media de los monstruos por zona',
  'Monsters per pack (base 4)': 'Monstruos por grupo (base 4)',
  'Pack size by zone level': 'Tamaño de grupo según el nivel de zona',
  'Magic pack %': 'Grupo mágico %',
  'Rare pack %': 'Grupo raro %',
  'Elite pack chance by zone level': 'Probabilidad de grupo élite según el nivel de zona',
  'Base HP (data)': 'PV de base (datos)',
  'Effective HP (30·(HP/30)^0.75)': 'PV efectivos (30·(PV/30)^0,75)',
  'Base HP per monster (excluding bosses)': 'PV de base por monstruo (excluidos jefes)',
  'Item quantity %': 'Cantidad de objetos %',
  'Rarity (MF) %': 'Rareza (MF) %',
  'HP ×100': 'PV ×100',
  'Damage ×100': 'Daño ×100',
  'Difficulty tiers: loot and monsters': 'Niveles de dificultad: botín y monstruos',
  'Average multiplier': 'Multiplicador medio',
  'Echo / Multistrike: average damage per cast by repeat chance': 'Eco / Golpe múltiple: daño medio por lanzamiento según la probabilidad de repetición',
  'Each repeat replays the hit and adds +5% damage to the entire cast; above 100%, multiple repeats occur.': 'Cada repetición vuelve a ejecutar el golpe y añade un +5 % de daño a todo el lanzamiento; por encima del 100 %, se producen varias repeticiones.',
  ' level(s), ': ' nivel(es), ',
  ' monsters / pack': ' monstruos / grupo',
  ' damage per cast': ' daño por lanzamiento',
  'zone lv. ': 'zona niv. ',
  'player ': 'jugador ',
  'GAME DATA': 'DATOS DEL JUEGO',
  'LOCAL': 'LOCAL',
};
const ui = (fr, en) => spanish ? (ES[en] ?? en) : english ? en : fr;
const number = (value, options = {}) => Number(value).toLocaleString(locale, options);
const $ = selector => document.querySelector(selector);
const escape = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const fold = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const plain = value => String(value).replace(/\[\/?(?:b|i|u|color|font_size|center|url)(?:=[^\]]*)?\]/g,'');
const fieldNames = {name:'Nom', desc:'Description', description:'Description', base:'Base', req:'Niveau requis', tier:'Tier', slot:'Emplacement', kind:'Type',
  aps:'Attaques par seconde', cd:'Recharge (s)', time:'Temps de lancement (s)', mana:'Coût en mana', tags:'Mots-clés', baseStats:'Statistiques de base',
  implicit:'Implicite', aStats:'Affixes fixes', flags:'Effets', stats:'Statistiques', lore:'Histoire', mod:'Modificateurs', reqAny:'Compatibilité',
  tiers:'Paliers', isP:'Préfixe', w:'Poids', cat:'Catégorie', level:'Niveau', life:'Vie', dmg:'Dégâts', speed:'Vitesse', ai:'Comportement', xp:'Expérience',
  cost:'Coût / multiplicateur', radius:'Rayon', r:'Rayon', color:'Couleur', links:'Connexions', max:'Maximum', min:'Minimum', val:'Valeur',
  dMin:'Dégâts minimum de base', dMax:'Dégâts maximum de base', wMin:'Dégâts minimum', wMax:'Dégâts maximum', sMin:'Progression minimum', sMax:'Progression maximum',
  model:'Ressource du jeu (non affichée)', path:'Chemin', icon:'Icône source', text:'Description', role:'Rôle', parent:'Groupe'};
if (spanish) Object.assign(fieldNames, {
  name:'Nombre', desc:'Descripción', description:'Descripción', base:'Base', req:'Nivel requerido', tier:'Grado', slot:'Ranura', kind:'Tipo',
  aps:'Ataques por segundo', cd:'Recarga (s)', time:'Tiempo de lanzamiento (s)', mana:'Coste de maná', tags:'Etiquetas', baseStats:'Estadísticas de base',
  implicit:'Implícito', aStats:'Afijos fijos', flags:'Efectos', stats:'Estadísticas', lore:'Historia', mod:'Modificadores', reqAny:'Compatibilidad',
  tiers:'Grados', isP:'Prefijo', w:'Peso', cat:'Categoría', level:'Nivel', life:'Vida', dmg:'Daño', speed:'Velocidad', ai:'Comportamiento', xp:'Experiencia',
  cost:'Coste / multiplicador', radius:'Radio', r:'Radio', color:'Color', links:'Conexiones', max:'Máximo', min:'Mínimo', val:'Valor',
  dMin:'Daño mínimo de base', dMax:'Daño máximo de base', wMin:'Daño mínimo', wMax:'Daño máximo', sMin:'Progresión mínima', sMax:'Progresión máxima',
  model:'Recurso del juego (no mostrado)', path:'Ruta', icon:'Icono fuente', text:'Descripción', role:'Rol', parent:'Grupo',
});
if (english) Object.assign(fieldNames, {
  name:'Name', desc:'Description', description:'Description', base:'Base', req:'Required level', tier:'Tier', slot:'Slot', kind:'Type',
  aps:'Attacks per second', cd:'Cooldown (s)', time:'Cast time (s)', mana:'Mana cost', tags:'Tags', baseStats:'Base stats',
  implicit:'Implicit', aStats:'Fixed affixes', flags:'Effects', stats:'Stats', lore:'Lore', mod:'Modifiers', reqAny:'Compatibility',
  tiers:'Tiers', isP:'Prefix', w:'Weight', cat:'Category', level:'Level', life:'Life', dmg:'Damage', speed:'Speed', ai:'Behavior', xp:'Experience',
  cost:'Cost / multiplier', radius:'Radius', r:'Radius', color:'Color', links:'Connections', max:'Maximum', min:'Minimum', val:'Value',
  dMin:'Minimum base damage', dMax:'Maximum base damage', wMin:'Minimum damage', wMax:'Maximum damage', sMin:'Minimum scaling', sMax:'Maximum scaling',
  model:'Game resource (not displayed)', path:'Path', icon:'Source icon', text:'Description', role:'Role', parent:'Group',
});
let catalogue, section = 'skills', selected = '', filter = '', limit = 120, requestActive = false;
let byId = new Map();

let editor = null; // mode édition (wiki local uniquement)
const order = [
  [ui('Guide', 'Guide'),['guide']],
  [ui('Personnage', 'Character'),['classes','ascensions','trees','talents','atlas']],
  [ui('Compétences', 'Skills'),['skills','supports']],
  [ui('Équipement', 'Equipment'),['legendary','weapons','armor','shields','affixes','effects','materials','crafting','corruption']],
  [ui('Monde', 'World'),['monsters','elites','levels','maps','tiers','props']],
  [ui('Référence', 'Reference'),['codex','stats','skins','images','rules','other']],
];
function href(entry) { return '#' + entry.section + '/' + encodeURIComponent(entry.key); }
function icon(entry, large = false) {
  const fallback = typeof entry.data?.icon === 'string' ? Array.from(entry.data.icon).slice(0,3).join('') : '◇';
  return `<span class="icon${large ? ' large' : ''}" data-fallback="${escape(fallback)}" data-fallback-image="${escape(entry.fallbackImage || '')}">${entry.image ? `<img ${large ? '' : 'loading="lazy"'} src="${escape(entry.image)}" alt="${escape(entry.name)}">` : escape(fallback)}</span>`;
}
function statName(stat) {
  return (catalogue.statLabels[stat] || stat).replace(/^[+−-]?\{v\}\s*(?:%\s*)?(?:de |d['’])?/,'');
}
function statSentence(stat, value) { return (catalogue.statLabels[stat] || `${stat} : {v}`).replaceAll('{v}',number(value, { maximumFractionDigits: 20 })).replace('+-','−'); }
function secondary(entry) {
  if (['legendary','weapons','armor','shields'].includes(entry.section)) return [catalogue.kindLabels[entry.data.kind] || catalogue.slotLabels[entry.data.slot] || catalogue.slotLabels[entry.parent],entry.data.req != null ? `${ui('Niv.', 'Lv.')} ${number(entry.data.req)}` : ''].filter(Boolean).join(' · ');
  return (entry.parent ? (catalogue.slotLabels[entry.parent] || entry.parent) + ' · ' : '') + entry.id;
}
function badge(entry) { return entry.section === 'legendary' ? `<span class="badge t${Number(entry.data.tier) || 4}">T${Number(entry.data.tier) || 4}</span>` : ''; }
function navigation() {
  const link = id => { const s = catalogue.sections.find(s => s.id === id); return s ? `<a href="#${id}" class="${section === id ? 'active' : ''}"><span>${escape(s.name)}</span><small>${number(s.count)}</small></a>` : ''; };
  $('#navigation').innerHTML = `<a href="#all" class="${section === 'all' ? 'active' : ''}"><span>${ui('Tout le contenu', 'All content')}</span><small>${number(catalogue.entries.length)}</small></a>` + order.map(([group, ids]) => `<div class="nav-group">${group}</div>${ids.map(link).join('')}`).join('') + `<div class="nav-group">${ui('Analyse', 'Analysis')}</div><a class="nav-sources ${section === 'curves' ? 'active' : ''}" href="#curves"><span>Progression</span></a>`;
}
function facetValue(entry) {
  if (section === 'legendary') return 'T' + entry.data.tier;
  return entry.parent || entry.data?.kind || entry.data?.type || entry.data?.cat || '';
}
function prepareFacet() {
  const values = [...new Set(catalogue.entries.filter(e => e.section === section).map(facetValue).filter(Boolean))].sort((a,b) => String(a).localeCompare(String(b),locale));
  $('#facet').hidden = values.length < 2;
  $('#facet').innerHTML = `<option value="">${ui('Tous les types', 'All types')}</option>` + values.map(v => `<option value="${escape(v)}">${escape(catalogue.slotLabels[v] || v)}</option>`).join('');
  if (!values.includes(filter)) filter = '';
  $('#facet').value = filter;
}
function candidates() {
  const query = fold($('#search').value).trim();
  return (catalogue.entries.filter(e => section === 'all' || e.section === section)).filter(e =>
    (!filter || facetValue(e) === filter) && (!query || fold([e.name,e.id,e.parent || '',JSON.stringify(e.data)].join(' ')).includes(query)));
}
function renderList() {
  if (section === 'curves') {
    $('#count').textContent = ui('11 graphiques', '11 charts');
    $('#results').innerHTML = `<p class="empty">${ui('Courbes de progression calculées depuis le code du jeu.', 'Progression curves calculated from the game code.')}</p>`;
    $('#detail').innerHTML = curvesView();
    return;
  }
  const rows = candidates();
  $('#count').textContent = `${number(rows.length)} ${rows.length > 1 ? ui('entrées', 'entries') : ui('entrée', 'entry')}`;
  if (!rows.some(e => e.key === selected)) selected = rows[0]?.key || '';
  const position = rows.findIndex(e => e.key === selected);
  if (position >= limit) limit = Math.ceil((position + 1) / 120) * 120;
  $('#results').innerHTML = rows.slice(0,limit).map(e => `<a class="result ${selected === e.key ? 'active' : ''}" href="${href(e)}">${icon(e)}<span class="result-text"><span class="result-name">${escape(e.name)}</span><span class="result-id">${escape(secondary(e))}</span></span></a>`).join('') || `<p class="empty">${ui('Aucune entrée ne correspond à cette recherche.', 'No entries match this search.')}</p>`;
  if (rows.length > limit) $('#results').insertAdjacentHTML('beforeend', `<button class="result more">${ui('Afficher les 120 entrées suivantes', 'Show the next 120 entries')}</button>`);
  $('#detail').innerHTML = rows.length ? pager(rows, position) + detail(rows.find(e => e.key === selected)) : `<p class="empty">${ui('Les données sont lues directement dans le jeu.', 'Data is read directly from the game.')}</p>`;
  $('#results .result.active')?.scrollIntoView?.({ block: 'nearest' });

}
function pager(rows, position) {
  if (rows.length < 2 || position < 0) return '';
  const link = (row, label, cls) => row ? `<a class="pager-link ${cls}" href="${href(row)}" title="${escape(row.name)}">${label}</a>` : `<span class="pager-link ${cls} off">${label}</span>`;
  const name = catalogue.sections.find(s => s.id === section)?.name || ui('Tout le contenu', 'All content');
  return `<div class="pager"><span class="pager-path">${escape(name)} <b>${number(position + 1)}</b> / ${number(rows.length)}</span>${link(rows[position - 1], ui('← Précédent', '← Previous'), 'prev')}${link(rows[position + 1], ui('Suivant →', 'Next →'), 'next')}</div>`;
}
const FACT_SKIP = new Set(['name','id','desc','description','text','lore','color','icon','model','path','tags']);
function factSheet(entry) {
  const data = entry.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return '';
  const facts = Object.entries(data).filter(([key, v]) => !FACT_SKIP.has(key) && (typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && v.length <= 26 && !v.startsWith('res:')))).slice(0, 12);
  if (facts.length < 2) return '';
  return '<div class="facts">' + facts.map(([key, v]) => {
    const label = catalogue.statLabels[key] ? statName(key) : fieldNames[key] || key;
    const value = typeof v === 'number' ? number(v, { maximumFractionDigits: 3 }) : renderValue(v, key, 1);
    return `<div class="fact"><span>${escape(label)}</span><b>${value}</b></div>`;
  }).join('') + '</div>';
}
function affixRolls(entry) {
  const p = entry.affixPools;
  if (!p) return '';
  const labels = catalogue.statLabels || {};
  const chip = (a) => {
    const stat = String(a.stat);
    const label = labels[stat] || stat;
    return '<a class="affix-chip" href="#stats" title="' + escape(stat) + '">' +
      '<b>' + escape(label) + '</b></a>';
  };
  const group = (list, label) => list.length
    ? '<div class="affix-group"><h4>' + label + ' <small>(' + number(list.length) + ')</small></h4><div class="affix-chips">' + list.map(chip).join('') + '</div></div>'
    : '';
  return '<h3>' + ui('Affixes possibles', 'Possible affixes') + '</h3>' + group(p.prefixes, ui('Préfixes', 'Prefixes')) + group(p.suffixes, ui('Suffixes', 'Suffixes'));
}

// ─── Progression : formules du jeu (garder synchronisé avec main.gd / enemy.gd / skills.gd / loot.gd) ───
const MAX_LEVEL = 100;
const fr = (v, d = 0) => number(v, { maximumFractionDigits: d, minimumFractionDigits: d });
const kfmt = (v) => (v >= 1e6 ? fr(v / 1e6, 1) + 'M' : v >= 1000 ? fr(v / 1000, v >= 10000 ? 0 : 1) + 'k' : fr(v, v < 10 ? 1 : 0));
// main.gd xp_to_next
function xpToNext(n) { let b = 30 * Math.pow(n, 1.55) + 20 * n; if (n < 10) b *= 1.2 - 0.2 * (n - 1) / 9; if (n > 55) b *= Math.pow(1.07, n - 55); return Math.round(b); }
// enemy.gd : XP d'un monstre, PV / dégâts de base, PV resserrés (hors boss)
function monXp(base, lvl) { return base * (1 + 0.18 * (lvl - 1)) * (1 + 0.015 * (lvl - 1)); }
function lifeBase(b) { return 30 * Math.pow(Math.max(1, b) / 30, 0.75); }
function monLife(base, lvl) { return base * (1 + (lvl - 1) * 0.22) * Math.pow(1.045, lvl - 1); }
function monDmg(base, lvl) { const early = 1 + 0.5 * Math.min(1, Math.max(0, 1 - lvl / 14)); return base * (1 + (lvl - 1) * 0.14) * Math.pow(1.022, lvl - 1) * early; }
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
const ACT_COLORS = { act1: '#7fd44a', act2: '#c0485a', act3: '#5ac8e8', act4: '#e8c46a', act5: '#ff7a5a', terres: '#b48cff' };

function chartFrame(label, body, extra = '') {
  return '<figure class="chart"><figcaption>' + escape(label) + extra + '</figcaption>' + body + '</figure>';
}

// Courbes multiples : series = [{name, color, points:[{x, y, tip}], dash}] ; abscisses communes (indices).
// opts : label, fmt, log (échelle log), note (texte sous le titre), xs (libellés), bandColors (fond par x).
function svgMulti(series, opts) {
  const o = Object.assign({ w: 780, h: 260, pad: 46, label: '', fmt: (v) => kfmt(v), log: false, note: '' }, opts || {});
  const all = series.flatMap((s) => s.points.map((p) => p.y)).filter((v) => isFinite(v));
  const n = Math.max(...series.map((s) => s.points.length));
  const minPos = Math.max(1e-6, Math.min(...all.filter((v) => v > 0)));
  const maxY = (Math.max(...all) || 1) * 1.06;
  const innerW = o.w - o.pad * 2, innerH = o.h - o.pad * 2;
  const x = (i) => o.pad + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW);
  const ly = (v) => Math.log10(Math.max(minPos, v));
  const y = o.log ? (v) => o.pad + innerH - ((ly(v) - ly(minPos)) / Math.max(1e-6, ly(maxY) - ly(minPos))) * innerH
    : (v) => o.pad + innerH - (v / maxY) * innerH;
  const gridVals = o.log ? [0, 0.25, 0.5, 0.75, 1].map((f) => Math.pow(10, ly(minPos) + (ly(maxY) - ly(minPos)) * f)) : [0, 0.25, 0.5, 0.75, 1].map((f) => maxY * f);
  const grid = gridVals.map((v) => { const yy = y(v); return '<line x1="' + o.pad + '" y1="' + yy.toFixed(1) + '" x2="' + (o.w - o.pad) + '" y2="' + yy.toFixed(1) + '" stroke="#ffffff16"/><text x="' + (o.pad - 6) + '" y="' + (yy + 4).toFixed(1) + '" fill="#ffffff60" font-size="10" text-anchor="end">' + escape(o.fmt(v)) + '</text>'; }).join('');
  const xsrc = series[0].points;
  const tickEvery = Math.max(1, Math.round(n / 12));
  const ticks = xsrc.map((p, i) => (i % tickEvery === 0 || i === n - 1) ? '<text x="' + x(i).toFixed(1) + '" y="' + (o.h - o.pad + 16) + '" fill="#ffffff60" font-size="10" text-anchor="middle">' + escape(String(p.x)) + '</text>' : '').join('');
  const bands = o.bandColors ? xsrc.map((p, i) => { const bw = innerW / Math.max(1, n - 1); return '<rect x="' + Math.max(o.pad, x(i) - bw / 2).toFixed(1) + '" y="' + o.pad + '" width="' + bw.toFixed(1) + '" height="' + innerH + '" fill="' + o.bandColors[i] + '" fill-opacity="0.07"/>'; }).join('') : '';
  const lines = series.map((s) => '<polyline fill="none" stroke="' + s.color + '" stroke-width="2.2"' + (s.dash ? ' stroke-dasharray="6 4"' : '') + ' points="' + s.points.map((p, i) => x(i).toFixed(1) + ',' + y(p.y).toFixed(1)).join(' ') + '"/>').join('');
  const band = innerW / Math.max(1, n - 1);
  const hover = xsrc.map((p, i) => '<rect x="' + Math.max(o.pad, x(i) - band / 2).toFixed(1) + '" y="' + o.pad + '" width="' + band.toFixed(1) + '" height="' + innerH + '" fill="#000" fill-opacity="0" pointer-events="all"><title>' +
    escape(String(p.x) + '\n' + series.map((s) => s.name + ' : ' + (s.points[i] ? (s.points[i].tip || o.fmt(s.points[i].y)) : '—')).join('\n')) + '</title></rect>').join('');
  const legend = series.length > 1 ? ' <span class="chart-legend">' + series.map((s) => '<span style="color:' + s.color + '">■ ' + escape(s.name) + '</span>').join(' ') + '</span>' : '';
  return chartFrame(o.label, (o.note ? '<p class="chart-note">' + escape(o.note) + '</p>' : '') +
    '<svg viewBox="0 0 ' + o.w + ' ' + o.h + '" role="img" aria-label="' + escape(o.label) + '">' + bands + grid + lines + ticks + hover + '</svg>', legend);
}

function svgBars(items, opts) {
  const o = Object.assign({ w: 780, h: 230, pad: 40, label: '', color: '#7fd44a', note: '' }, opts || {});
  const maxY = Math.max.apply(null, items.map((i) => i.y)) * 1.12 || 1;
  const innerW = o.w - o.pad * 2, innerH = o.h - o.pad * 2;
  const bw = innerW / items.length;
  const bars = items.map((it, i) => {
    const bh = (it.y / maxY) * innerH;
    const left = o.pad + i * bw + bw * 0.15;
    return '<rect x="' + left.toFixed(1) + '" y="' + (o.pad + innerH - bh).toFixed(1) + '" width="' + (bw * 0.7).toFixed(1) + '" height="' + bh.toFixed(1) + '" fill="' + (it.color || o.color) + '" rx="3">' +
      '<title>' + escape(it.tip || (it.x + ' → ' + it.v)) + '</title></rect>' +
      '<text x="' + (left + bw * 0.35).toFixed(1) + '" y="' + (o.h - o.pad + 15) + '" fill="#ffffff60" font-size="9" text-anchor="middle">' + escape(it.x) + '</text>' +
      '<text x="' + (left + bw * 0.35).toFixed(1) + '" y="' + (o.pad + innerH - bh - 5).toFixed(1) + '" fill="#ffffff90" font-size="9" text-anchor="middle">' + escape(it.v) + '</text>';
  }).join('');
  return chartFrame(o.label, (o.note ? '<p class="chart-note">' + escape(o.note) + '</p>' : '') + '<svg viewBox="0 0 ' + o.w + ' ' + o.h + '" role="img" aria-label="' + escape(o.label) + '">' + bars + '</svg>');
}

// Simulation de la campagne puis des cauchemars : une passe par zone, tous les monstres tués.
function simulateProgress(M, L) {
  const zones = [];
  let lvl = 1, xp = 0;
  const curves = M.curves || {};
  const playZone = (z, zl, actId, tierId) => {
    const pool = Object.entries(z.pool || {});
    const tw = pool.reduce((a, [, w]) => a + w, 0) || 1;
    const mult = (M.maps.find((m) => m.id === actId) || {}).mult || {};
    let avgXp = 0, avgLife = 0, avgDps = 0, avgSpd = 0;
    for (const [t, w] of pool) {
      const d = M.monsters[t]; if (!d) continue; const k = w / tw;
      avgXp += k * monXp(d.xp, zl);
      avgLife += k * monLife(d.boss ? d.life : lifeBase(d.life), zl) * (mult.hp || 1);
      avgDps += k * monDmg(d.dmg, zl) * (mult.dmg || 1) / (d.atkTime || 1);
      avgSpd += k * d.speed * (mult.speed || 1);
    }
    const tier = (M.tiers || []).find((t) => t.id === tierId) || { hp: 1, dmg: 1 };
    const packs = ((L[z.id] || {}).packs || []).length || z.packs || 28;
    const count = 4.2 * (1 + curveVal(curves, 'density', zl));
    const ec = eliteChances(curves, zl);
    const eliteXp = 1 + ec.magic * 1.2 + ec.rare / count * 4;
    const zxp = packs * count * avgXp * eliteXp + monXp((M.monsters[z.boss] || { xp: 100 }).xp, zl);
    const before = lvl;
    xp += zxp;
    while (lvl < MAX_LEVEL && xp >= xpToNext(lvl)) { xp -= xpToNext(lvl); lvl++; }
    zones.push({ id: z.id + (tierId ? ' C' + tierId : ''), zl, act: actId, before, after: lvl, frac: lvl + (lvl < MAX_LEVEL ? xp / xpToNext(lvl) : 0), xp: zxp,
      life: avgLife * (tier.hp || 1), dps: avgDps * (tier.dmg || 1), speed: avgSpd, count, packs });
  };
  const all = [];
  // campagne en cinq actes, dans l'ordre du jeu (campaign_order) ; cartes des Terres errantes (endgame_only) et en chantier (wip) exclues
  const order = Array.isArray(M.campaign_order) ? M.campaign_order.map(String) : [];
  const rank = (id) => { const i = order.indexOf(String(id)); return i < 0 ? 1e6 : i; };
  for (const map of (M.maps || []).filter((m) => !m.sandbox)) for (const z of map.levels || []) if (!z.endgame_only && !z.wip) all.push([z, map.id]);
  all.sort((a, b) => rank(a[0].id) - rank(b[0].id));
  all.forEach(([z, act]) => playZone(z, z.lvl, act, 0));
  for (const t of (M.tiers || []).filter((t) => t.id > 0)) all.forEach(([z, act], i) => playZone(z, Math.min(100, (t.lvlAdd || 58) + Math.round(0.8 * i)), act, t.id));
  return zones;
}

function curvesView() {
  const src = (id) => catalogue.sources.find((s) => s.id === id)?.data || {};
  const M = src('data/monsters.json'), L = src('data/levels.json');
  const tiers = Array.isArray(M.tiers) ? M.tiers : [];
  const curves = M.curves || {};
  const out = [];
  out.push('<p class="technical">' + ui('Formules recopiées du jeu', 'Formulas copied from the game') + ' (<code>xp_to_next</code>, <code>_mon_life</code>, <code>_mon_dmg</code>, <code>Data.curve</code>, <code>repeat_count</code>, <code>loot.drop_for</code>) ' + ui('et données de', 'and data from') + ' <code>data/monsters.json</code> ' + ui('(multiplicateurs d’acte, courbes, paliers). Survole un graphique pour lire les valeurs. La simulation suppose une passe par zone avec tous les monstres tués.', '(act multipliers, curves, tiers). Hover over a chart to read values. The simulation assumes one run per zone with all monsters killed.') + '</p>');

  // 1. Niveau du joueur vs niveau des zones
  const sim = simulateProgress(M, L);
  const bandColors = sim.map((z) => ACT_COLORS[z.act] || '#888');
  out.push(svgMulti([
    { name: ui('Niveau des zones', 'Zone level'), color: '#ff7a7a', points: sim.map((z) => ({ x: z.id, y: z.zl, tip: ui('zone niv. ', 'zone lv. ') + fr(z.zl) })) },
    { name: ui('Niveau du joueur (fin de zone)', 'Player level (end of zone)'), color: '#e8c46a', points: sim.map((z) => ({ x: z.id, y: z.frac, tip: ui('joueur ', 'player ') + fr(z.before) + ' → ' + fr(z.after) })) },
  ], { label: ui('Progression simulée : joueur vs zones (campagne en cinq actes puis paliers Cauchemar)', 'Simulated progression: player vs zones (five-act campaign, then Nightmare tiers)'), fmt: (v) => fr(v), bandColors, note: ui('Fond coloré = acte (I vert, II rouge, III bleu, IV jaune, V orange). Écart > 0 : le joueur est en avance.', 'Background color = act (I green, II red, III blue, IV yellow, V orange). Gap > 0: the player is ahead.') }));

  // 2. Niveaux gagnés par zone
  out.push(svgBars(sim.map((z) => ({ x: z.id.replace(' C', '·'), y: Math.max(0.01, z.frac - (sim[sim.indexOf(z) - 1]?.frac ?? 1)), v: '', color: ACT_COLORS[z.act], tip: z.id + ' : +' + fr(z.frac - (sim[sim.indexOf(z) - 1]?.frac ?? 1), 2) + ui(' niveau(x), ', ' level(s), ') + kfmt(z.xp) + ' XP' })),
    { label: ui('Niveaux gagnés par zone', 'Levels gained per zone'), note: ui('Une barre par zone (campagne puis cauchemars) : repère les zones où l’on monte trop vite ou trop lentement.', 'One bar per zone (campaign, then Nightmares): highlights zones where leveling is too fast or too slow.') }));

  // 3. XP par niveau (log)
  const xpPts = []; for (let l = 1; l < MAX_LEVEL; l++) xpPts.push({ x: l, y: xpToNext(l) });
  out.push(svgMulti([{ name: ui('XP requise', 'Required XP'), color: '#e8c46a', points: xpPts }], { label: ui('XP requise pour le niveau suivant (échelle logarithmique)', 'XP required for the next level (logarithmic scale)'), log: true, note: ui('Plus raide au-delà du niveau 55 (×1,07 par niveau).', 'Steeper beyond level 55 (×1.07 per level).') }));

  // 4. PV / DPS / vitesse moyens par zone
  const zoneSeries = (key, color, name, fmt) => ({ name, color, points: sim.map((z) => ({ x: z.id, y: z[key], tip: fmt(z[key]) })) });
  out.push(svgMulti([zoneSeries('life', '#ff7a7a', ui('PV moyens', 'Average HP'), (v) => kfmt(v))], { label: ui('PV moyens d’un monstre par zone (log)', 'Average monster HP per zone (log)'), log: true, bandColors }));
  out.push(svgMulti([zoneSeries('dps', '#7f9cff', ui('DPS moyen', 'Average DPS'), (v) => fr(v, 1))], { label: ui('Dégâts par seconde moyens d’un monstre par zone (log)', 'Average monster damage per second per zone (log)'), log: true, bandColors }));
  out.push(svgMulti([zoneSeries('speed', '#7fd44a', ui('Vitesse', 'Speed'), (v) => fr(v))], { label: ui('Vitesse moyenne des monstres par zone', 'Average monster speed per zone'), bandColors, fmt: (v) => fr(v) }));

  // 5. Densité et rareté selon le niveau de zone
  const dens = [], rare = [], magic = [];
  for (let l = 1; l <= MAX_LEVEL; l++) {
    const ec = eliteChances(curves, l);
    dens.push({ x: l, y: 4 * (1 + curveVal(curves, 'density', l)), tip: fr(4 * (1 + curveVal(curves, 'density', l)), 2) + ui(' monstres / groupe', ' monsters / pack') });
    rare.push({ x: l, y: ec.rare * 100, tip: fr(ec.rare * 100, 1) + ' %' });
    magic.push({ x: l, y: ec.magic * 100, tip: fr(ec.magic * 100, 1) + ' %' });
  }
  out.push(svgMulti([{ name: ui('Monstres par groupe (base 4)', 'Monsters per pack (base 4)'), color: '#e8c46a', points: dens }], { label: ui('Taille des groupes selon le niveau de zone', 'Pack size by zone level'), fmt: (v) => fr(v, 1), note: 'monsters.json → curves.density' }));
  out.push(svgMulti([{ name: ui('Groupe magique %', 'Magic pack %'), color: '#6aa8ff', points: magic }, { name: ui('Groupe rare %', 'Rare pack %'), color: '#ffd84a', points: rare }], { label: ui('Chance de groupe d’élite selon le niveau de zone', 'Elite pack chance by zone level'), fmt: (v) => fr(v, 0) + ' %' }));

  // 6. PV de base des monstres : brut vs resserré
  const mons = Object.entries(M.monsters || {}).filter(([, d]) => !d.boss && d.life < 1e6 && d.life > 0).sort((a, b) => a[1].life - b[1].life);
  out.push(svgMulti([
    { name: ui('PV de base (données)', 'Base HP (data)'), color: '#ffffff80', dash: true, points: mons.map(([k, d]) => ({ x: k, y: d.life })) },
    { name: ui('PV effectifs (30·(PV/30)^0,75)', 'Effective HP (30·(HP/30)^0.75)'), color: '#ff7a7a', points: mons.map(([k, d]) => ({ x: k, y: lifeBase(d.life), tip: fr(lifeBase(d.life), 1) })) },
  ], { label: ui('PV de base par monstre (hors boss)', 'Base HP per monster (excluding bosses)'), fmt: (v) => fr(v) }));

  // 7. Butin par palier
  out.push(svgMulti([
    { name: ui('Quantité d’objets %', 'Item quantity %'), color: '#7fd44a', points: tiers.map((t) => ({ x: t.name, y: Number(t.qty) || 0 })) },
    { name: ui('Rareté (MF) %', 'Rarity (MF) %'), color: '#ffd84a', points: tiers.map((t) => ({ x: t.name, y: Number(t.mf) || 0 })) },
    { name: ui('PV ×100', 'HP ×100'), color: '#ff7a7a', dash: true, points: tiers.map((t) => ({ x: t.name, y: (Number(t.hp) || 1) * 100 })) },
    { name: ui('Dégâts ×100', 'Damage ×100'), color: '#7f9cff', dash: true, points: tiers.map((t) => ({ x: t.name, y: (Number(t.dmg) || 1) * 100 })) },
  ], { label: ui('Paliers de difficulté : butin et monstres', 'Difficulty tiers: loot and monsters'), fmt: (v) => fr(v) }));

  // 8. Répétitions (Écho / Frappe multiple)
  const rep = [];
  for (let p = 0; p <= 300; p += 10) {
    const sure = Math.floor(p / 100), f = (p % 100) / 100;
    const e = (n) => (1 + n) * (1 + 0.05 * n);
    const mult = (1 - f) * e(sure) + f * e(sure + 1);
    rep.push({ x: p + ' %', y: mult, tip: '×' + fr(mult, 2) + ui(' dégâts par lancer', ' damage per cast') });
  }
  out.push(svgMulti([{ name: ui('Multiplicateur moyen', 'Average multiplier'), color: '#c58aff', points: rep }], { label: ui('Écho / Frappe multiple : dégâts moyens par lancer selon la chance de répétition', 'Echo / Multistrike: average damage per cast by repeat chance'), fmt: (v) => '×' + fr(v, 1), note: ui('Chaque répétition rejoue le coup et ajoute +5 % de dégâts à tout le lancer ; au-delà de 100 %, plusieurs répétitions.', 'Each repeat replays the hit and adds +5% damage to the entire cast; above 100%, multiple repeats occur.') }));

  return '<div class="charts">' + out.join('') + '</div>';
}

function openFocus(src) {
  let overlay = $('#focus');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'focus';
    overlay.className = 'focus-overlay';
    overlay.addEventListener('click', function () { overlay.hidden = true; });
    overlay.appendChild(document.createElement('img'));
    document.body.appendChild(overlay);
  }
  overlay.querySelector('img').src = src;
  overlay.hidden = false;
}


$('#detail').addEventListener('click', (event) => {
  const focusImg = event.target.closest('[data-focus]');
  if (focusImg) { openFocus(focusImg.src); return; }
});
function reference(value) {
  const target = byId.get(String(value));
  return target ? `<a class="cross-link" href="${href(target)}">${escape(target.section === 'stats' ? statName(target.id) : target.name)}</a>` : escape(value);
}
function table(value, depth = 0) {
  return `<table class="data-table"><tbody>${Object.entries(value).map(([key,v]) => `<tr><th>${escape(catalogue.statLabels[key] ? statName(key) : fieldNames[key] || key)}${(catalogue.statLabels[key] || fieldNames[key]) && fieldNames[key] !== key ? `<small>${escape(key)}</small>` : ''}</th><td>${renderValue(v,key,depth+1)}</td></tr>`).join('')}</tbody></table>`;
}
function renderValue(value, key = '', depth = 0) {
  if (value === null) return '<span class="value-null">null</span>';
  if (typeof value === 'boolean') return `<span class="value-bool">${value ? ui('Oui', 'Yes') : ui('Non', 'No')}</span>`;
  if (typeof value === 'number') return escape(catalogue.statLabels[key] ? statSentence(key,value) : number(value, { maximumFractionDigits: 20 }));
  if (typeof value === 'string') {
    if (['slot','kind'].includes(key)) return escape(catalogue.slotLabels[value] || catalogue.kindLabels[value] || value);
    if (/^#[0-9a-f]{6}$/i.test(value)) return `<span class="swatch"><svg viewBox="0 0 10 10" aria-hidden="true"><rect width="10" height="10" rx="2" fill="${escape(value)}"/></svg>${escape(value)}</span>`;
    if (['links','flags','mech','stat','id','skills','supports','start'].includes(key)) return reference(value);
    return escape(plain(value));
  }
  if (Array.isArray(value)) {
    if (!value.length) return `<span class="value-null">${ui('Aucun', 'None')}</span>`;
    if (key === 'tiers' && value.every(v => Array.isArray(v) && v.length === 3 && v.every(x => typeof x === 'number'))) return `<table class="tier-table"><thead><tr><th>Tier</th><th>${ui('Niv. objet min.', 'Min. item level')}</th><th>Min.</th><th>Max.</th></tr></thead><tbody>${value.map((v,i) => `<tr><td>T${value.length-i}</td>${v.map(n=>`<td>${number(n)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    if (value.every(v => v === null || typeof v !== 'object')) return `<div class="array">${value.map(v => `<span>${key === 'tags' ? escape(catalogue.tagLabels[v] || v) : renderValue(v,key,depth)}</span>`).join('')}</div>`;
    return value.map((v,i) => `<details${depth < 2 && value.length < 4 ? ' open' : ''}><summary>${escape(v?.name || v?.id || (v?.stat && v?.val != null ? statSentence(v.stat,v.val) : `${ui('Entrée', 'Entry')} ${number(i+1)}`))}</summary>${typeof v === 'object' && v !== null ? table(v,depth) : renderValue(v,key,depth+1)}</details>`).join('');
  }
  if (!Object.keys(value).length) return `<span class="value-null">${ui('Aucun', 'None')}</span>`;
  return depth > 1 ? `<details><summary>${number(Object.keys(value).length)} ${ui('propriétés', 'properties')}</summary>${table(value,depth)}</details>` : table(value,depth);
}
// Rubrique Guide (lib/guide.mjs) : pages rédigées, cartes et monstres liés aux fiches.
function guideText(text) {
  return escape(text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
}
function guideTarget(value) {
  const colon = value.indexOf(':');
  return colon > 0 && !value.startsWith('guide-')
    ? catalogue.entries.find(e => e.section === value.slice(0, colon) && e.id === value.slice(colon + 1))
    : catalogue.entries.find(e => e.section === 'guide' && e.id === value);
}
function guideLink(spec) {
  const value = String(spec);
  if (value.startsWith('#')) {
    const s = catalogue.sections.find(x => x.id === value.slice(1));
    return s ? `<a class="guide-chip" href="${escape(value)}">${ui('Rubrique', 'Section')} ${escape(s.name)}</a>` : '';
  }
  const target = guideTarget(value);
  if (!target) return '';
  const where = target.section === 'guide' ? '' : (catalogue.sections.find(x => x.id === target.section)?.name || target.section) + ' : ';
  return `<a class="guide-chip" href="${href(target)}">${escape(where + target.name)}</a>`;
}
function guideEntity(section, id, name) {
  const target = catalogue.entries.find(e => e.section === section && e.id === id);
  return target ? `<a class="cross-link" href="${href(target)}">${escape(name || target.name)}</a>` : escape(name || id);
}
function guideBlock(block) {
  if (!block) return '';
  if (block.t === 'h') return `<h3>${guideText(block.text)}</h3>`;
  if (block.t === 'p') return `<p class="guide-p">${guideText(block.text)}</p>`;
  if (block.t === 'list') return `<ul class="guide-list">${block.items.map(i => `<li>${guideText(i)}</li>`).join('')}</ul>`;
  if (block.t === 'links') { const links = block.items.map(guideLink).filter(Boolean); return links.length ? `<div class="guide-links">${links.join('')}</div>` : ''; }
  if (block.t === 'table') {
    const link = row => row.length > block.head.length ? row[row.length - 1] : '';
    return `<table class="data-table guide-table"><thead><tr>${block.head.map(h => `<th>${escape(h)}</th>`).join('')}</tr></thead><tbody>${block.rows.map(row => {
      const target = link(row);
      return `<tr>${row.slice(0, block.head.length).map((c, i) => `<td>${i === 1 && guideTarget(target) ? `<a class="cross-link" href="${href(guideTarget(target))}">${escape(c)}</a>` : guideText(c)}</td>`).join('')}</tr>`;
    }).join('')}</tbody></table>`;
  }
  if (block.t === 'maps') {
    return `<ol class="guide-maps${block.unordered ? ' unordered' : ''}">${block.rows.map(r => `<li class="guide-map">
      <div class="guide-map-head"><span class="guide-map-name">${escape(r.name)}</span>${block.noLevel ? '' : `<span class="guide-map-lvl">${ui('Niv.', 'Lv.')} ${typeof r.lvl === 'number' ? number(r.lvl) : escape(r.lvl)}</span>`}<span class="guide-map-id">${escape(r.id)}${r.original ? ' · ' + escape(r.original) + ui(' hors campagne', ' outside the campaign') : ''}</span></div>
      ${r.text ? `<p class="guide-p">${guideText(r.text)}</p>` : ''}
      <div class="guide-map-facts">${r.boss ? `<span><b>${ui('Gardien', 'Guardian')}</b> ${guideEntity('monsters', r.boss.id, r.boss.name)}</span>` : ''}<span><b>${ui('Monstres', 'Monsters')}</b> ${r.monsters.map(m => guideEntity('monsters', m.id, m.name)).join(', ') || '—'}</span></div>
    </li>`).join('')}</ol>`;
  }
  return '';
}
function guideView(entry) {
  const d = entry.data || {};
  return `<div class="entry-heading sec-guide">${icon(entry, true)}<div><h2>${escape(entry.name)}</h2><div class="technical">${escape(entry.parent || '')}</div></div></div>` +
    (entry.description ? `<p class="description">${guideText(entry.description)}</p>` : '') +
    `<div class="guide">${(d.blocks || []).map(guideBlock).join('')}</div>` +
    `<p class="guide-source">${ui('Référence dans le jeu :', 'In-game reference:')} ${escape(d.from || '')}. ${ui("Listes de cartes, niveaux, gardiens et monstres lues dans les données ; textes rédigés d'après le scénario et les notes de version.", 'Maps, levels, guardians and monsters are read from game data; text is based on the story and release notes.')}</p>`;
}
function detail(entry) {
  if (entry.section === 'guide') return guideView(entry);
  const data = entry.data;
  const tags = data?.tags || [];
  const description = entry.description || (typeof data === 'string' ? data : '');
  return `<div class="entry-heading sec-${escape(entry.section)}">${icon(entry,true)}<div><h2>${escape(entry.name)} ${badge(entry)}</h2><div class="technical">${escape(entry.id)}</div></div>${editor ? editor.button(entry) : ''}</div>` +
    (editor?.isEditing(entry) ? editor.form(entry) : '') +
    (entry.parent ? `<div class="technical">${escape(catalogue.slotLabels[entry.parent] || entry.parent)}</div>` : '') +
    (tags.length ? `<div class="tags">${tags.map(t=>`<span class="tag tag-${escape(t)}">${escape(catalogue.tagLabels[t] || t)}</span>`).join('')}</div>` : '') +
    (description ? `<p class="description">${escape(plain(description))}</p>` : '') +
    factSheet(entry) +
    `<h3>${ui('Données complètes', 'Full data')}</h3>${data && typeof data === 'object' ? table(data) : renderValue(data)}` +
    `<h3>Source</h3><details><summary>${ui('Voir les données brutes', 'View raw data')}</summary><pre class="raw">${escape(JSON.stringify(data,null,2))}</pre></details>` +
    '' +
    (entry.affixPools ? affixRolls(entry) : '') +
    '' +
   
    `<p class="source">${escape(entry.source)}${entry.pointer ? '<br>' + escape(entry.pointer) : ''}</p>`;
}
function route() {
  const hash = location.hash.slice(1), index = hash.indexOf('/');
  const next = (index < 0 ? hash : hash.slice(0,index)) || 'skills';
  if (next !== section) { filter = ''; limit = 120; $('#search').value = ''; }
  section = catalogue.sections.some(s=>s.id === next) || ['all','curves'].includes(next) ? next : 'skills';
  try { selected = index < 0 ? '' : decodeURIComponent(hash.slice(index+1)); } catch { selected = ''; }
  $('#heading').textContent = section === 'all' ? ui('Tout le contenu', 'All content') : section === 'curves' ? 'Progression' : catalogue.sections.find(s=>s.id === section)?.name || section;
  navigation(); prepareFacet(); renderList();
}
async function refresh() {
  if (requestActive) return;
  // Ne pas reconstruire une fiche en cours de modification.
  if (editor?.active()) return;
  requestActive = true;
  try {
    const response = await fetch({"en":"catalogue.en.json","es":"catalogue.es.json"}[document.documentElement?.lang] || 'catalogue.json',{cache:'no-store'});
    if (response.status === 304) { $('#error').hidden = true; $('#status').textContent = ui('Données à jour', 'Data up to date'); return; }
    const next = await response.json();
    if (!response.ok) throw Error(next.error || ui('Lecture des sources impossible', 'Unable to read game data'));
    catalogue = next;
    byId = new Map();
    for (const entry of catalogue.entries) if (!['other','rules','images'].includes(entry.section)) byId.set(entry.id,entry);
    $('#version').textContent = `${ui('VERSION', 'VERSION')} ${catalogue.gameVersion || ui('LOCALE', 'LOCAL')} · ${ui('DONNÉES DU JEU', 'GAME DATA')}`;
    $('#error').hidden = true; $('#status').textContent = ui('Données à jour', 'Data up to date');
    const resultScroll = $('.results').scrollTop, detailScroll = $('#detail').scrollTop;
    // Ne pas effacer une recherche pendant une actualisation automatique.
    const search = $('#search').value, priorSection = section, priorSelected = selected;
    route();
    if (priorSection === section) { $('#search').value = search; selected = priorSelected; renderList(); }
    $('.results').scrollTop = resultScroll; $('#detail').scrollTop = detailScroll;
  } catch (error) {
    $('#error').textContent = error.message; $('#error').hidden = false;
    $('#status').textContent = ui('Source indisponible', 'Data unavailable');
  } finally { requestActive = false; }
}
$('#search').addEventListener('input',()=>{limit=120;renderList();});
document.addEventListener('keydown', event => {
  const typing = event.target.closest && event.target.closest('input, textarea, select, [contenteditable]');
  if (event.key === 'Escape' && event.target === $('#search')) { $('#search').value = ''; limit = 120; renderList(); $('#search').blur(); return; }
  if (typing || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === '/') { event.preventDefault(); $('#search').focus(); return; }
  const step = event.key === 'ArrowDown' || event.key === 'j' ? 1 : event.key === 'ArrowUp' || event.key === 'k' ? -1 : 0;
  if (!step) return;
  const links = [...document.querySelectorAll('#results a.result')];
  const target = links[links.findIndex(a => a.classList.contains('active')) + step];
  if (target) { event.preventDefault(); location.hash = target.getAttribute('href'); }
});
$('#facet').addEventListener('change',event=>{filter=event.target.value;limit=120;renderList();});
$('#results').addEventListener('click',event=>{if(event.target.closest('.more')){limit+=120;renderList();}});
window.addEventListener('hashchange',event=>{
  if (editor?.active()) {
    if (editor.dirty() && !confirm('Abandonner les modifications non enregistrées ?')) { history.replaceState(null, '', event.oldURL); return; }
    editor.cancel();
  }
  if(catalogue)route();
});
document.addEventListener('error',event=>{
  if (!(event.target instanceof HTMLImageElement)) return;
  const image=event.target,parent=image.parentElement;
  if(parent.dataset.fallbackImage && !image.dataset.retried){image.dataset.retried='1';image.src=parent.dataset.fallbackImage;return;}
  image.remove();parent.textContent=parent.dataset.fallback || '◇';
},true);
await refresh();


