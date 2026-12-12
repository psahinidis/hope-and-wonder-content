/**
 * The Almanac's progress clipping (owner, 2026-12-12): one Our World in Data insight a month
 * (CC BY), chosen by rule, shown as "then and now" or as one key figure with its sentence.
 *
 * The rule, looser by the owner's choice (regional improvements count):
 *  - progress is something getting better for everyone: a harm falling, or a good thing reaching
 *    more people. Never one group measured against another (sexes, rich and poor, countries);
 *  - mixed or troubling subjects are left out (loneliness, cancer, migration, births, "but … still");
 *  - one published that month comes first, worldwide before regional; when none was (owner: "rarely
 *    empty"), an earlier one no other month has shown, on a topic the last three months haven't had,
 *    newest first. Its own date is kept.
 * Every word shown is the source's own: its headline, and figures or a sentence read from its text.
 */
const GROUPS = /\b(men|women|boys|girls|males?|females?|gender|richer|poorer|rich|poor|low-income|high-income|middle-income|inequal\w*|gaps?|than (?:in|the)\b)/i;
const NEGATED = /\b(not|cannot|can't|hasn't|haven't|isn't|aren't|no longer|unevenly|fail\w*|stalled|slowed)\b/i;
const TROUBLE = /\b(lonel\w*|suicide|cancer|obes\w*|war|conflict|migra\w*|immigra\w*|fertility|births?|abortion|religio\w*|elections?|voters?|still|set to|projected|forecast)\b/i;
const HARMS = /\b(emissions?|pollut\w*|acid rain|ozone hole|deaths?|mortality|poverty|hunger|undernourish\w*|malaria|smoking|deforestation|sulfur|lead|child labou?r|extreme poverty|disease)\b/i;
const FALLING = /\b(fallen|fell|falling|declined|declining|dropped|halved|reduced|cut|stopped growing|shrunk|shrinking|eliminated|eradicated)\b/i;
const GOODS = /\b(literacy|read|reading|school\w*|vaccin\w*|immuni[sz]\w*|life expectancy|access to (?:electricity|clean water|sanitation)|clean water|sanitation|internet|solar|wind power|renewables?|protected areas?|recover\w*|rebuil\w*)\b/i;
const RISING = /\b(risen|rose|rising|increased|doubled|tripled|grown|now|today|almost|nearly|majority|more than half)\b/i;
const WORLDWIDE = /\b(world|global\w*|worldwide|everyone|humanity)\b/i;

const TOPICS = [
  ['health', /\b(deaths?|mortality|life expectancy|vaccin\w*|immuni[sz]\w*|malaria|disease|tetanus)\b/i],
  ['air', /\b(emissions?|pollut\w*|acid rain|ozone|sulfur|sulphur|lead)\b/i],
  ['poverty', /\b(poverty|hunger|undernourish\w*|yields?)\b/i],
  ['learning', /\b(literacy|read\w*|school\w*)\b/i],
  ['energy', /\b(solar|wind|renewables?|electricity)\b/i],
  ['connection', /\b(internet|phones?)\b/i],
];
/** A broad subject, so that months don't all tell the same kind of story. */
export const progressTopic = (headline) => (TOPICS.find(([, re]) => re.test(String(headline || ''))) || ['other'])[0];

/** Does this headline describe progress good for everyone? */
export function isProgress(headline) {
  const h = String(headline || '');
  if (GROUPS.test(h) || TROUBLE.test(h) || NEGATED.test(h)) return false;
  return (HARMS.test(h) && FALLING.test(h)) || (GOODS.test(h) && RISING.test(h));
}

const NUMBER = String.raw`(\d+ in \d+|\d+(?:\.\d+)?%|\d+(?:\.\d+)? (?:million|billion)\b)`;

/** A then-and-now pair read from the text ("In 1820, … 1 in 10 … Today, … 88%"), or null. */
export function thenAndNow(paragraphs) {
  const text = paragraphs.join(' ');
  const then = text.match(new RegExp(String.raw`\bIn (1[5-9]\d\d|20[0-2]\d),[^.]{0,120}?${NUMBER}`));
  const now = text.match(new RegExp(String.raw`\bToday,[^.]{0,160}?${NUMBER}`));
  if (!then || !now || then[2] === now[1]) return null;
  return { then: { label: then[1], value: then[2] }, now: { label: 'Today', value: now[1] } };
}

/**
 * The sentence that states the progress with a number, about the thing that improved, and its
 * figure ("57% → 25%" when it says "from 57% to 25%"); or null.
 */
export function keyFigure(paragraphs) {
  for (const sentence of paragraphs.join(' ').match(/[^.!?]+[.!?]+/g) || []) {
    const s = sentence.trim();
    const n = s.match(new RegExp(NUMBER));
    if (!n || s.length > 220 || GROUPS.test(s) || !(HARMS.test(s) || GOODS.test(s)) || !(FALLING.test(s) || RISING.test(s))) continue;
    const range = s.match(new RegExp(String.raw`from ${NUMBER} to ${NUMBER}`));
    return { value: range ? `${range[1]} → ${range[2]}` : n[1], text: s };
  }
  return null;
}

/** An insight page's title, date and body paragraphs (the post itself, not the related list). */
export function parseInsightPage(html) {
  const decode = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/\s+/g, ' ').trim();
  const title = decode((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '');
  const start = html.indexOf('standalone-post-body__blocks');
  if (!title || start < 0) return null;
  const body = html.slice(start, html.indexOf('</article>', start) > 0 ? html.indexOf('</article>', start) : start + 40000);
  const paragraphs = [...body.matchAll(/<p class="article-block__text">([\s\S]*?)<\/p>/g)].map((m) => decode(m[1])).filter(Boolean).slice(0, 8);
  // The dateline holds an icon, then the date: read the first "Month DD, YYYY" after it.
  const at = html.indexOf('data-insight-dateline');
  const dateline = at < 0 ? '' : (html.slice(at, at + 3000).match(/(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, \d{4}/) || [])[0] || '';
  const parsed = Date.parse(`${dateline} UTC`);
  const date = Number.isNaN(parsed) ? null : new Date(parsed).toISOString().slice(0, 10);
  return paragraphs.length ? { title, paragraphs, date } : null;
}

/**
 * @param {string} month  YYYY-MM
 * @param {{ candidates: {title: string, link: string, date: string|null}[],
 *           fetchPage: (url: string) => Promise<{status: number, text: string}>, used?: Set<string>,
 *           usedTopics?: string[] }} deps  links already shown; topics of the months just before, newest last
 * @returns {Promise<object|null>} a Hope item, or null when nothing qualifies
 */
export async function progressForMonth(month, { candidates, fetchPage, used = new Set(), usedTopics = [] }) {
  const read = [];
  for (const candidate of candidates.filter((c) => isProgress(c.title) && !used.has(c.link) && (!c.date || c.date < `${month}-32`))) {
    const res = await fetchPage(candidate.link);
    const page = res.status === 200 ? parseInsightPage(res.text) : null;
    if (page?.date && page.date < `${month}-32` && isProgress(page.title)) read.push({ link: candidate.link, ...page });
  }
  const worldwideFirst = (a, b) => Number(WORLDWIDE.test(b.title)) - Number(WORLDWIDE.test(a.title));
  const fresh = read.filter((p) => p.date.startsWith(month)).sort((a, b) => worldwideFirst(a, b) || a.date.localeCompare(b.date));
  // Older ones: a topic the last few months haven't had, then the newest.
  const recent = new Set(usedTopics.slice(-3));
  const older = read.filter((p) => !p.date.startsWith(month))
    .sort((a, b) => Number(recent.has(progressTopic(a.title))) - Number(recent.has(progressTopic(b.title))) || b.date.localeCompare(a.date));
  const page = fresh[0] || older[0];
  if (!page) return null;
  const figures = thenAndNow(page.paragraphs);
  const key = figures ? null : keyFigure(page.paragraphs);
  return {
    id: `${month}-progress`,
    status: 'published',
    category: 'progress',
    headline: page.title,
    summary: null,
    preliminary: false,
    eventDate: page.date,
    source: { name: 'Our World in Data', url: page.link },
    licence: 'CC BY',
    credit: 'Our World in Data',
    // Neither? The headline alone carries it: it is the source's own sentence.
    ...(figures ? { figures } : key ? { keyFigure: key } : {}),
  };
}

/** Insight links and dates for a month range, from the sitemap (backfill) or the feed (each run). */
export function parseSitemap(xml) {
  return [...String(xml).matchAll(/<url>\s*<loc>(https:\/\/ourworldindata\.org\/data-insights\/[^<]+)<\/loc>\s*<lastmod>/g)]
    .map((m) => ({ link: m[1], date: null, title: m[1].split('/').pop().replace(/-/g, ' ') }));
}
export function parseInsightFeed(xml) {
  return [...String(xml).matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
    title: ((e.match(/<title[^>]*>([\s\S]*?)<\/title>/) || [])[1] || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').trim(),
    link: (e.match(/<link[^>]*href="(https:\/\/ourworldindata\.org\/data-insights\/[^"]+)"/) || [])[1],
    date: ((e.match(/<(?:published|updated)>([^<]+)</) || [])[1] || '').slice(0, 10),
  })).filter((r) => r.title && r.link && r.date);
}
