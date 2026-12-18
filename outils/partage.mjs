// Balises de partage (Open Graph, Twitter), adresse canonique et liens hreflang : aperçus Discord et réseaux, et langues
// de chaque page pour les moteurs de recherche. Bloc entre <!--partage--> et <!--/partage-->, remplacé à chaque génération.
// Les adresses sont celles que sert Cloudflare sans redirection : sans « .html » ni « index.html » (/createur, /en/, /news/).
export const URL_SITE = 'https://play-ashfall.com/';
export const LANGUES = ['fr', 'en', 'es', 'de', 'it', 'pt-BR', 'ru', 'ko'];
const dossier = L => (L === 'fr' ? '' : L + '/');
export const propre = page => page.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '');
export const adresse = (L, page) => URL_SITE + dossier(L) + propre(page);
// valeur d'attribut : les entités déjà présentes (&amp; &#39;) sont gardées
const attr = s => String(s).replace(/&(?![a-z]+;|#\d+;|#x[0-9a-f]+;)/gi, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function balisesPartage({ langue, page, titre, description, image = URL_SITE + 'media/og.jpg', type = 'website' }) {
  const lignes = [
    `<meta property="og:title" content="${attr(titre)}">`,
    `<meta property="og:site_name" content="Ashfall">`,
    description ? `<meta property="og:description" content="${attr(description)}">` : '',
    `<meta property="og:image" content="${attr(image)}">`,
    `<meta property="og:type" content="${type}">`,
    `<meta property="og:url" content="${adresse(langue, page)}">`,
    `<link rel="canonical" href="${adresse(langue, page)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    LANGUES.map(c => `<link rel="alternate" hreflang="${c}" href="${adresse(c, page)}">`).join('') +
      `<link rel="alternate" hreflang="x-default" href="${adresse('en', page)}">`
  ].filter(Boolean);
  return '<!--partage-->\n' + lignes.join('\n') + '\n<!--/partage-->';
}

// Pose (ou remplace) le bloc dans une page complète, après la description, à partir de son <title> et de sa description.
export function poserPartage(html, { langue, page, image, type }) {
  const titre = (/<title>([^<]*)<\/title>/.exec(html) || [])[1] || 'Ashfall';
  const description = (/<meta name="description" content="([^"]*)"/.exec(html) || [])[1] || '';
  const bloc = balisesPartage({ langue, page, titre, description, image, type });
  if (/<!--partage-->[\s\S]*?<!--\/partage-->/.test(html)) return html.replace(/<!--partage-->[\s\S]*?<!--\/partage-->/, () => bloc);
  const m = /<meta name="description"[^>]*>\n?/.exec(html) || /<\/title>\n?/.exec(html);
  const i = m.index + m[0].length;
  return html.slice(0, i) + bloc + '\n' + html.slice(i);
}
