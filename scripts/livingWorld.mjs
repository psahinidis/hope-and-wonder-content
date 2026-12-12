/**
 * The Almanac's picture from the living world (owner, 2026-12-12): one of Wikimedia Commons'
 * Pictures of the Day from that month, kept only when it shows an animal, a plant or a wild place,
 * with a few sentences of its Wikipedia article as its story.
 *
 * How a day's picture qualifies, all read by machine:
 *  - its licence is CC BY, CC BY-SA, CC0 or public domain, and it names an author;
 *  - the file's structured data says what it depicts (P180), and that Wikidata item is a living
 *    thing (has a taxon name, P225) or a natural place (one of PLACE_TYPES);
 *  - nothing in its description is about war, weapons or death;
 *  - the depicted item has an English Wikipedia article, whose opening sentences become the story.
 * Living things come before places; within each, the earliest day of the month.
 */
export const COMMONS_API = 'https://commons.wikimedia.org/w/api.php';
const WIKIDATA = 'https://www.wikidata.org/wiki/Special:EntityData';
const WIKIPEDIA_SUMMARY = 'https://en.wikipedia.org/api/rest_v1/page/summary/';

/** Wikidata types that count as a natural place (instance of, P31). */
export const PLACE_TYPES = new Set([
  'Q46169', 'Q473972', 'Q179049', 'Q8502', 'Q46831', 'Q34038', 'Q23397', 'Q8072', 'Q35666', 'Q40080',
  'Q23442', 'Q4022', 'Q150784', 'Q4421', 'Q8514', 'Q39816', 'Q25391', 'Q35509', 'Q11292', 'Q39594',
  'Q107679', 'Q45776', 'Q170321', 'Q1286517', 'Q2042028',
]);
const DARK = /\b(war|wars|military|army|weapons?|guns?|battle|bomb\w*|soldiers?|cemetery|graves?|dead|death|killed|hunting|hunted|slaughter\w*|carcass)\b/i;
const OPEN_LICENCE = /^(cc[ -]by(?:-sa)?(?:[ -][\d.]+)?(?:\s+\w+)?|cc0|public domain)$/i;

const plain = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();
const daysOf = (month) => {
  const [y, m] = month.split('-').map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
};
const commonsPage = (pick) => pick.image.descriptionurl || `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(pick.file.replace(/ /g, '_'))}`;
const query = (params) => `${COMMONS_API}?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`;

/**
 * One or two sentences of the article's opening, at most about 300 characters, never cut mid-sentence.
 * Sentences that only classify or rename ("a moth of the family Sphingidae", "also known as …")
 * are passed over when the opening has anything else to say.
 */
const CLASSIFYING = /\b(family|genus|subfamily|order|taxonomic|taxon|described by|binomial|subspecies|synonyms?|also known as|commonly known as|sometimes referred to as|first described)\b/i;
export function storyFrom(extract) {
  const all = (plain(extract).match(/(?:[^.!?]|\.(?=\d))+(?:[.!?]+|$)/g) || []).map((x) => x.trim()).filter((x) => x.length > 1);
  const telling = all.filter((x) => !CLASSIFYING.test(x));
  const sentences = telling.length ? telling : all.slice(0, 1);
  let out = '';
  for (const sentence of sentences) {
    const next = `${out} ${sentence}`.trim();
    if (out && next.length > 300) break;
    out = next;
    if (out.length > 160) break;
  }
  return out.length >= 40 && out.length <= 360 ? out : null;
}

/** The licence and author of a file, or null when either is missing or the licence isn't open. */
export function fileTerms(extmetadata = {}) {
  const value = (key) => plain(extmetadata[key]?.value);
  const licence = value('LicenseShortName');
  const author = value('Artist');
  if (!licence || !author || !OPEN_LICENCE.test(licence)) return null;
  return { licence: /^public domain$/i.test(licence) ? 'Public domain' : licence.replace(/^cc/i, 'CC'), author: author.slice(0, 120) };
}

/** Is this Wikidata entity a living thing, a natural place, or neither? */
export function natureKind(entity) {
  const claims = entity?.claims || {};
  if (claims.P225?.length) return 'living';
  const types = (claims.P31 || []).map((c) => c.mainsnak?.datavalue?.value?.id).filter(Boolean);
  return types.some((t) => PLACE_TYPES.has(t)) ? 'place' : null;
}

/**
 * @param {string} month  YYYY-MM, a finished month
 * @param {{ getJson: (url: string) => Promise<any> }} deps  a JSON fetcher (null on failure)
 * @returns {Promise<object|null>}  a Hope item, or null when no day qualifies
 */
export async function livingWorldForMonth(month, { getJson }) {
  const days = daysOf(month);
  const potd = await getJson(query({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: days.map((d) => `Template:Potd/${d}`).join('|') }));
  const fileOfDay = {};
  for (const page of potd?.query?.pages || []) {
    const text = page.revisions?.[0]?.slots?.main?.content || '';
    const name = (text.match(/\{\{\s*Potd filename\s*\|\s*(?:1\s*=)?\s*([^|<}\n]+)/i) || [])[1];
    if (name) fileOfDay[page.title.slice(-10)] = name.trim();
  }
  const candidates = [];
  for (const day of days) {
    const file = fileOfDay[day];
    if (!file) continue;
    const info = await getJson(query({ action: 'query', prop: 'imageinfo|info', iiprop: 'url|extmetadata', iiurlwidth: '1280', titles: `File:${file}` }));
    const page = info?.query?.pages?.[0];
    const image = page?.imageinfo?.[0];
    if (!page?.pageid || !image?.thumburl) continue;
    const terms = fileTerms(image.extmetadata);
    const description = plain(image.extmetadata?.ImageDescription?.value).slice(0, 300);
    if (!terms || DARK.test(`${file} ${description}`)) continue;
    const media = await getJson(query({ action: 'wbgetentities', ids: `M${page.pageid}` }));
    const depicts = (media?.entities?.[`M${page.pageid}`]?.statements?.P180 || []).map((s) => s.mainsnak?.datavalue?.value?.id).filter(Boolean);
    for (const qid of depicts.slice(0, 3)) {
      const entity = (await getJson(`${WIKIDATA}/${qid}.json`))?.entities?.[qid];
      const kind = natureKind(entity);
      const article = entity?.sitelinks?.enwiki?.title;
      if (!kind || !article) continue;
      const summary = await getJson(`${WIKIPEDIA_SUMMARY}${encodeURIComponent(article.replace(/ /g, '_'))}`);
      const story = storyFrom(summary?.extract);
      if (!story) continue;
      candidates.push({ day, kind, file, image, terms, description, article: summary.title || article, story, articleUrl: summary.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(article.replace(/ /g, '_'))}` });
      break;
    }
    if (candidates.some((c) => c.kind === 'living')) break;
  }
  const pick = candidates.find((c) => c.kind === 'living') || candidates[0];
  if (!pick) return null;
  return {
    id: `${month}-living`,
    status: 'published',
    category: 'living',
    headline: pick.article,
    summary: null,
    preliminary: false,
    eventDate: pick.day,
    source: { name: 'Wikimedia Commons', url: commonsPage(pick) },
    licence: pick.terms.licence,
    credit: `${pick.terms.author}, Wikimedia Commons`,
    image: { url: pick.image.thumburl.replace(/\?.*$/, ''), credit: `${pick.terms.author}, Wikimedia Commons`, alt: pick.description || pick.article, title: pick.article },
    story: { text: pick.story, source: { name: 'Wikipedia', url: pick.articleUrl }, licence: 'CC BY-SA 4.0' },
  };
}
