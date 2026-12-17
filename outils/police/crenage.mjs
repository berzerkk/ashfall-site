// Crénage (espacement par paire) de la police Ashfall, calculé à partir des contours.
// Pour chaque paire de lettres, on mesure à chaque hauteur la distance entre le bord droit de la première
// et le bord gauche de la seconde, et on garde la plus petite. Deux lettres droites (H H) ont pour distance
// la somme de leurs approches : c'est la référence. Une paire plus ouverte (F A, T A, L T…) est rapprochée
// d'une partie de l'excédent ; une paire qui se touche presque est écartée.

const PAS = 8; // hauteur des tranches, en unités

// bords gauche et droit de l'encre pour chaque tranche horizontale (repère du contour, x depuis le bord gauche)
export function profil(contours) {
  const bords = new Map();
  let ymin = Infinity, ymax = -Infinity;
  contours.flat().forEach(([, y]) => { ymin = Math.min(ymin, y); ymax = Math.max(ymax, y); });
  for (let y = Math.ceil(ymin / PAS) * PAS; y <= ymax; y += PAS) {
    let g = Infinity, d = -Infinity;
    for (const b of contours) for (let i = 0; i < b.length; i++) {
      const [x0, y0] = b[i], [x1, y1] = b[(i + 1) % b.length];
      if ((y0 <= y) !== (y1 <= y)) { const x = x0 + (y - y0) / (y1 - y0) * (x1 - x0); g = Math.min(g, x); d = Math.max(d, x); }
    }
    if (g <= d) bords.set(y, [g, d]);
  }
  return bords;
}

// distance minimale entre deux lettres posées côte à côte (approches comprises)
export function ecart(pg, avanceG, apG, pd, apD) {
  let min = Infinity;
  for (const [y, [, dG]] of pg) {
    const b = pd.get(y); if (!b) continue;
    min = Math.min(min, avanceG - (apG + dG) + apD + b[0]);
  }
  return min;
}

// valeur de crénage d'une paire : négative pour rapprocher, positive pour écarter
export function crenage(min, { reference, part = 0.75, minimum = 30, max = 260 }) {
  if (!isFinite(min)) return 0;
  if (min < minimum) return Math.round(minimum - min);
  const exces = min - reference;
  if (exces <= 12) return 0;
  return -Math.min(max, Math.round(exces * part));
}

// table GPOS : une fonctionnalité « kern » (scripts DFLT et latn) avec une recherche de paires (type 2, format 1).
// C'est le format lu par les navigateurs et par Windows ; l'ancienne table « kern » est ignorée sur les polices OTF.
function tableGpos(paires) {
  const parG = new Map();
  for (const [g, d, v] of paires) { if (!parG.has(g)) parG.set(g, []); parG.get(g).push([d, v]); }
  const premiers = [...parG.keys()].sort((a, b) => a - b);
  // sous-table PairPos format 1
  const sets = premiers.map(g => { const l = parG.get(g).sort((a, b) => a[0] - b[0]); const b = Buffer.alloc(2 + 4 * l.length);
    b.writeUInt16BE(l.length, 0); l.forEach(([d, v], i) => { b.writeUInt16BE(d, 2 + 4 * i); b.writeInt16BE(v, 4 + 4 * i); }); return b; });
  const couv = Buffer.alloc(4 + 2 * premiers.length); couv.writeUInt16BE(1, 0); couv.writeUInt16BE(premiers.length, 2);
  premiers.forEach((g, i) => couv.writeUInt16BE(g, 4 + 2 * i));
  const tete = Buffer.alloc(10 + 2 * sets.length);
  let off = tete.length; tete.writeUInt16BE(1, 0); tete.writeUInt16BE(off, 2); off += couv.length;
  tete.writeUInt16BE(4, 4); tete.writeUInt16BE(0, 6); tete.writeUInt16BE(sets.length, 8);
  sets.forEach((b, i) => { tete.writeUInt16BE(off, 10 + 2 * i); off += b.length; });
  const sousTable = Buffer.concat([tete, couv, ...sets]);
  if (sousTable.length > 65535) throw new Error('trop de paires pour une seule sous-table');
  const lookup = Buffer.alloc(8); lookup.writeUInt16BE(2, 0); lookup.writeUInt16BE(0, 2); lookup.writeUInt16BE(1, 4); lookup.writeUInt16BE(8, 6);
  const lookupList = Buffer.alloc(4); lookupList.writeUInt16BE(1, 0); lookupList.writeUInt16BE(4, 2);
  const lookups = Buffer.concat([lookupList, lookup, sousTable]);
  const feature = Buffer.alloc(6); feature.writeUInt16BE(0, 0); feature.writeUInt16BE(1, 2); feature.writeUInt16BE(0, 4);
  const featureList = Buffer.alloc(8); featureList.writeUInt16BE(1, 0); featureList.write('kern', 2, 'latin1'); featureList.writeUInt16BE(8, 6);
  const features = Buffer.concat([featureList, feature]);
  const langSys = Buffer.alloc(8); langSys.writeUInt16BE(0, 0); langSys.writeUInt16BE(0xFFFF, 2); langSys.writeUInt16BE(1, 4); langSys.writeUInt16BE(0, 6);
  const script = Buffer.concat([Buffer.from([0, 4, 0, 0]), langSys]); // defaultLangSys à l'octet 4, aucune langue
  const scriptList = Buffer.alloc(2 + 6 * 2); scriptList.writeUInt16BE(2, 0);
  scriptList.write('DFLT', 2, 'latin1'); scriptList.writeUInt16BE(14, 6); scriptList.write('latn', 8, 'latin1'); scriptList.writeUInt16BE(14 + script.length, 12);
  const scripts = Buffer.concat([scriptList, script, script]);
  const entete = Buffer.alloc(10); entete.writeUInt32BE(0x00010000, 0);
  entete.writeUInt16BE(10, 4); entete.writeUInt16BE(10 + scripts.length, 6); entete.writeUInt16BE(10 + scripts.length + features.length, 8);
  return Buffer.concat([entete, scripts, features, lookups]);
}

// table « kern » (format 0) et insertion dans un fichier OpenType existant
function tableKern(paires) { // paires : [[gauche, droite, valeur]] (indices de glyphes)
  paires.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const n = paires.length, buf = Buffer.alloc(4 + 14 + 6 * n);
  let p = 0; const u16 = v => { buf.writeUInt16BE(v, p); p += 2; };
  u16(0); u16(1);                    // version, nombre de sous-tables
  u16(0); u16(14 + 6 * n); u16(1);   // sous-table : version, longueur, couverture (horizontal, format 0)
  let es = 0; while ((2 << es) <= n) es++; const sr = (1 << es) * 6;
  u16(n); u16(sr); u16(es); u16(n * 6 - sr);
  for (const [g, d, v] of paires) { u16(g); u16(d); buf.writeInt16BE(v, p); p += 2; }
  return buf;
}
function somme(buf) { let s = 0; for (let i = 0; i < buf.length; i += 4) s = (s + (buf.readUInt32BE(i))) >>> 0; return s; }
function aligne(buf) { return buf.length % 4 ? Buffer.concat([buf, Buffer.alloc(4 - (buf.length % 4))]) : buf; }

export function ajouterKern(otf, paires) {
  const n = otf.readUInt16BE(4), tables = [];
  for (let i = 0; i < n; i++) {
    const r = 12 + 16 * i, tag = otf.toString('latin1', r, r + 4), off = otf.readUInt32BE(r + 8), len = otf.readUInt32BE(r + 12);
    if (tag !== 'kern' && tag !== 'GPOS') tables.push({ tag, data: Buffer.from(otf.subarray(off, off + len)) });
  }
  tables.push({ tag: 'GPOS', data: tableGpos(paires) });
  tables.sort((a, b) => (a.tag < b.tag ? -1 : 1));
  const head = tables.find(t => t.tag === 'head'); head.data.writeUInt32BE(0, 8); // checkSumAdjustment remis à zéro
  const nt = tables.length; let es = 0; while ((2 << es) <= nt) es++;
  const entete = Buffer.alloc(12 + 16 * nt);
  otf.copy(entete, 0, 0, 4); entete.writeUInt16BE(nt, 4); entete.writeUInt16BE((1 << es) * 16, 6);
  entete.writeUInt16BE(es, 8); entete.writeUInt16BE(nt * 16 - (1 << es) * 16, 10);
  let off = entete.length; const corps = [];
  tables.forEach((t, i) => {
    const r = 12 + 16 * i, a = aligne(t.data);
    entete.write(t.tag, r, 'latin1'); entete.writeUInt32BE(somme(a), r + 4);
    entete.writeUInt32BE(off, r + 8); entete.writeUInt32BE(t.data.length, r + 12);
    t.off = off; corps.push(a); off += a.length;
  });
  const sortie = Buffer.concat([entete, ...corps]);
  sortie.writeUInt32BE((0xB1B0AFBA - somme(sortie)) >>> 0, head.off + 8);
  return sortie;
}
