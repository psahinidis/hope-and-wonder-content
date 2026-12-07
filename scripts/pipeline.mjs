/**
 * Hope & Wonder: the NARROW pipeline (from the closeout proof of concept). High-confidence wonder and discovery only.
 *
 *   source + release-type allowlist (confirmed reuse)  →  subject must be one of five
 *   →  strict exclusions  →  rank  →  ARTICLE-LEVEL CHECK REQUIRED before selection
 *
 * No quota, no fallback: a story that fails any gate is simply not selected. Zero is a valid month.
 * node strict.mjs <items.json> <out.json> <month,month,...> [--no-fetch]
 */
import fs from 'node:fs';
import { get } from './feedParse.mjs';
import { evaluate as broadEvaluate, domainOf, jaccard } from './rules.mjs';

/** What may be considered at all. `reuse` is what was read from the source's own pages. */
export const ALLOW = [
  { id: 'esawebb', url: /esawebb\.org\/news\/weic\d+/, types: ['Science Release', 'Photo Release'], reuse: 'CC BY 4.0 (esawebb.org/copyright, read 2026-12-06)' },
  { id: 'esahubble', url: /esahubble\.org\/news\/heic\d+/, types: ['Science Release', 'Photo Release'], reuse: 'CC BY 4.0 (esahubble.org/copyright, read 2026-12-06)' },
  { id: 'noirlab', url: /noirlab\.edu\/public\/news\/noirlab\d+/, types: ['Science Release', 'Photo Release'], reuse: 'CC BY 4.0 for press releases (noirlab.edu/public/copyright, read)' },
  { id: 'eso', url: /eso\.org\/public\/news\/eso\d+/, types: null, reuse: 'CC BY 4.0 for press releases (eso.org/public/outreach/copyright, read)' },
  { id: 'nasa', url: /science\.nasa\.gov\/(missions|universe|solar-system)\//, notUrl: /skywatching|webinar|apod|solicitation/, types: null, reuse: 'Generally not subject to copyright; factual use (nasa.gov media guidelines, read)' },
  { id: 'nasascience', url: /science\.nasa\.gov\/(missions|universe|solar-system)\//, notUrl: /skywatching|webinar|apod|solicitation/, types: null, reuse: 'as NASA' },
  { id: 'mongabay', url: /news\.mongabay\.com\/20\d\d\/\d\d\//, types: null, topic: 'ecology', licenceOnPage: true, reuse: 'Only when the article page itself carries a Creative Commons licence; headline and link only' },
];

const SUBJECTS = {
  astronomical_discovery: /\b(discover\w*|find|finds|found|reveal\w*|detect\w*|confirm\w*|measur\w*|observ\w*|identif\w*|spot\w*|solv\w*|captur\w*|map\w*|trac\w*|weigh\w*|uncover\w*|show|shows)\b/i,
  natural_phenomenon: /\b(nebula|aurora|eclipse|supernova|remnant|galax\w*|cluster|comet|crater|ring|storm|star[- ]forming|stellar)\b/i,
  new_species: /\b(new[- ]to[- ]science|new species|newly (described|discovered)|described as new|rediscover\w*)\b/i,
  ecological_recovery: /\b(recover(y|ed|ing)|comeback|rebound\w*|return(s|ed)? to|reintroduc\w*|no longer (endangered|threatened)|population.{0,20}(grown|grew|increase\w*|rebound\w*)|first time in)\b/i,
  completed_achievement: /\b((successfully|completes?|completed) (launch|landing|land|deploy|deployment|flight|mission|observation)|first (ever )?(image|detection|direct|measurement|observation)|oldest|farthest|most distant|record[- ]breaking|record)\b/i,
};
const ECOLOGY = /\b(species|wildlife|conservation|forest|reef|coral|habitat|biodiversity|whale|turtles?|elephants?|rhino\w*|tigers?|lynx|wolf|wolves|birds?|vultures?|numbats?|frogs?|amphibians?|fish|sharks?|primates?|monkeys?|orangutan|gorilla|panda|otters?|seals?|penguins?|owls?|bats?|geckos?|lizards?|snakes?|rewild\w*|mangrove|seagrass|wetlands?|population)\b/i;

// Strict exclusions, applied to the headline and the opening: ambiguous statistics, politics,
// disease burden, funding, interviews about future work, speculative benefits, distressing subjects.
const STRICT = [
  ['ambiguous_statistic', /\b(per (person|capita)|share of|rate of|statistics?|data (shows?|insight)|index|ranking|percent|\d+%)\b/i],
  ['politics', /\b(election|president|prime minister|congress|senate|parliament|government|ministry|minister|policy|treaty|sanction\w*|tariff|legislat\w*|cop\d+|summit|pledge)\b/i],
  ['disease_or_health_burden', /\b(measles|malaria|cancer|virus|viral|disease|outbreak|infection|epidemic|pandemic|vaccin\w*|hiv|tuberculosis|patients?|hospital|mortality|illness|sick|health)\b/i],
  ['funding_or_programme', /(\$\s?\d|\b\d[\d.,]*\s?(million|billion)\b|\bfunding\b|\bgrants?\b|\binvest\w*|\binitiative\b|\bprogramme\b|\bproposals?\b|\bawards?\b|\bselects?\b|\bpartners?\b|\bcontracts?\b)/i],
  ['interview_or_future_work', /(\bq&a\b|\binterview\b|\bconversation with\b|\bpodcast\b|\bwill\b|\bplans?\b|\baims?\b|\bto (test|demonstrate|explore|study|search|build|develop|launch|send|investigate)\b|\bupcoming\b|\bnext\b|\bmission to\b|\bfuture\b|\bahead of\b)/i],
  ['speculative_benefit', /\b(could|may|might|can|potential\w*|promis\w*|hope[sd]?|poised|set to|revolution\w*|game[- ]chang\w*|breakthrough|unprecedented|stunning|paves?|opens? the door|one day)\b/i],
  ['distressing_subject', /\b(killed|victims?|tragedy|tragic|death|dead|dies|died|disaster\w*|crisis|threat\w*|warn\w*|collapse\w*|toxic|pollut\w*|abuse|war\b|attack\w*|famine|hunger|suffering|struggl\w*|harm\w*|loss of|declin\w*|lags?|concerns?|crash\w*)\b/i],
];
// In astronomy "dead star", "collision", "crash course" are the universe, not distress.
const SPACE_OK = new Set(['distressing_subject']);

const SOURCE_OF = Object.fromEntries(ALLOW.map((a) => [a.id, a]));
const TYPE_PREFIX = /^(Science Release|Photo Release|Organisation Release|Organization Release|Announcement|Press Release|Statement)\s*:\s*/i;
export const stripType = (t) => t.replace(TYPE_PREFIX, '').trim();
const typeOf = (t) => (t.match(TYPE_PREFIX) || [])[1] || null;

/** Gate 1: allowlist of source and release type. */
export function allowed(item) {
  const a = SOURCE_OF[item.source];
  if (!a) return { ok: false, why: 'source not on the allowlist' };
  if (!a.url.test(item.link)) return { ok: false, why: 'release type not on the allowlist (URL pattern)' };
  if (a.notUrl && a.notUrl.test(item.link)) return { ok: false, why: 'excluded content type (skywatching, webinar, image of the day, solicitation)' };
  const type = typeOf(item.title);
  if (a.types && type && !a.types.some((t) => t.toLowerCase() === type.toLowerCase())) return { ok: false, why: `release type "${type}" not on the allowlist` };
  if (a.types && !type) return { ok: false, why: 'no recognised release type in the headline' };
  if (a.topic === 'ecology' && !ECOLOGY.test(item.title)) return { ok: false, why: 'not about wildlife or ecology' };
  return { ok: true, allow: a };
}

/** Gate 2: subject, strict exclusions, then the broad guardrails (which also reject hype, funding, politics). */
export function screen(item) {
  const gate = allowed(item);
  if (!gate.ok) return { reject: 'allowlist', why: gate.why };
  const title = stripType(item.title);
  const text = `${title}. ${String(item.summary || '').slice(0, 220)}`;
  const domain = domainOf(text);
  for (const [code, re] of STRICT) {
    if (domain !== 'general' && SPACE_OK.has(code)) continue;
    if (re.test(title) || (code !== 'speculative_benefit' && re.test(String(item.summary || '').slice(0, 200)))) return { reject: code, why: `strict exclusion: ${code}` };
  }
  const subjects = Object.entries(SUBJECTS).filter(([name, re]) => {
    if (name === 'astronomical_discovery' || name === 'natural_phenomenon') return domain === 'astronomy' && re.test(title);
    return re.test(title);
  }).map(([n]) => n);
  if (!subjects.length) return { reject: 'out_of_scope', why: 'not one of: astronomical discovery, natural phenomenon, new species, documented recovery, completed achievement' };
  if (item.source === 'mongabay' && !(subjects.includes('new_species') || subjects.includes('ecological_recovery'))) return { reject: 'out_of_scope', why: 'ecology stories only when a new species or a documented recovery' };
  const broad = broadEvaluate({ ...item, title, kind: item.kind === 'journal' ? 'agency' : item.kind });
  if (broad.reject && !['reuse_terms'].includes(broad.reject)) return { reject: `broad:${broad.reject}`, why: broad.why };
  return { subjects, domain, score: (broad.score || 0) + subjects.length * 0.5, title };
}

const strip = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<nav[\s\S]*?<\/nav>|<footer[\s\S]*?<\/footer>|<header[\s\S]*?<\/header>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#8217;|&rsquo;/g, '’').replace(/\s+/g, ' ').trim();
const meta = (html, re) => (html.match(re) || [])[1] || '';
const tok = (s) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w.length > 2));
const PAYWALL = /(subscribe to (read|continue)|sign in to read|log in to read|already a subscriber)/i;
const HARM = /\b(killed|victims?|injur\w*|fatal\w*|casualt\w*|abuse[sd]?|assault|suicide|tragedy|hostages?|torture|measles|outbreak|epidemic|famine)\b/i;
const HYPE = /\b(revolution\w*|game[- ]chang\w*|miracle|holy grail|breakthrough|unprecedented|could cure|promises? to|cure for)\b/i;
const FUNDS = /(\$\s?\d[\d.,]*\s?(million|billion)?|\bfunding\b|\bgrant\b)/i;
const COMPLETED = /\b(found|discover\w*|reveal\w*|detect\w*|confirm\w*|measur\w*|observ\w*|identif\w*|captur\w*|image[sd]?|recover\w*|return\w*|rediscover\w*|described|new species|nest\w*|first|oldest|farthest|solved|shows?|showed|trac\w*|weigh\w*|map\w*)\b/i;

/** Gate 3: fetch the article and check it against its own headline. Unreachable = not verified = not selected. */
export async function articleCheck(item, allow) {
  const res = await get(item.link, { timeout: 25000, ua: 'Mozilla/5.0 (compatible; hope-poc/0.1)' });
  const rec = { status: res.status, checks: {} };
  if (res.status !== 200) return { ...rec, verified: false, note: `unreachable (${res.status || res.error})` };
  const html = res.text;
  const title = stripType(item.title);
  const pageTitle = stripType(strip(meta(html, /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i) || meta(html, /<title[^>]*>([\s\S]*?)<\/title>/i)));
  const published = meta(html, /(?:article:published_time|datePublished)["']?\s*(?:content=|:)\s*["']?(\d{4}-\d{2}-\d{2})/i) || meta(html, /"datePublished"\s*:\s*"(\d{4}-\d{2}-\d{2})/i) || meta(html, /<time[^>]+datetime=["'](\d{4}-\d{2}-\d{2})/i);
  const text = strip(html);
  const at = text.indexOf(title.slice(0, 24));
  const opening = text.slice(Math.max(0, at), Math.max(0, at) + 2000);
  rec.checks.titleMatches = jaccard(tok(pageTitle), tok(title)) >= 0.5 || pageTitle.toLowerCase().includes(title.slice(0, 28).toLowerCase());
  rec.checks.dateNear = published ? Math.abs(Date.parse(published) - Date.parse(item.date)) <= 5 * 86400000 : null;
  rec.checks.noHumanHarm = !HARM.test(opening);
  rec.checks.noHype = !HYPE.test(opening);
  rec.checks.noFunding = !FUNDS.test(opening.slice(0, 700));
  rec.checks.completedResultEarly = COMPLETED.test(opening.slice(0, 900));
  rec.checks.notPaywalled = !PAYWALL.test(text.slice(0, 3000)) && text.length > 800;
  rec.checks.licenceOnPage = /(creativecommons\.org\/licenses\/[a-z-]+\/[\d.]+|public domain)/i.test(html);
  if (allow.licenceOnPage) rec.checks.licenceRequiredAndPresent = rec.checks.licenceOnPage;
  rec.pageDate = published || null;
  rec.opening = opening.slice(0, 240);
  const required = ['titleMatches', 'noHumanHarm', 'noHype', 'noFunding', 'completedResultEarly', 'notPaywalled', ...(allow.licenceOnPage ? ['licenceRequiredAndPresent'] : [])];
  const failed = required.filter((k) => !rec.checks[k]);
  if (rec.checks.dateNear === false) failed.push('dateNear');
  return { ...rec, verified: failed.length === 0, failed };
}

const MIN_SCORE = 9;
export async function run(items, months, { fetch = true } = {}) {
  const result = {};
  for (const month of months) {
    const pool = items.filter((i) => (i.date || '').startsWith(month));
    const funnel = { candidates: pool.length };
    const reasons = {};
    const passed = [];
    for (const item of pool) {
      const r = screen(item);
      if (r.reject) { reasons[r.reject] = (reasons[r.reject] || 0) + 1; continue; }
      passed.push({ ...item, ...r });
    }
    passed.sort((a, b) => b.score - a.score);
    const clusters = [];
    for (const item of passed) {
      const t = tok(item.title);
      const home = clusters.find((c) => jaccard(c.tok, t) >= 0.45);
      if (home) home.members.push(item); else clusters.push({ tok: t, lead: item, members: [item] });
    }
    funnel.passedScreen = passed.length; funnel.afterDedupe = clusters.length;
    const selected = []; const articleRejected = [];
    for (const c of clusters) {
      const item = c.lead;
      if (item.score < MIN_SCORE) continue;
      if (selected.length >= 5) break;
      const allow = SOURCE_OF[item.source];
      if (!fetch) { selected.push({ ...item, check: null }); continue; }
      const check = await articleCheck(item, allow);
      if (check.verified) selected.push({ ...item, check }); else articleRejected.push({ ...item, check });
    }
    funnel.selected = selected.length; funnel.failedArticleCheck = articleRejected.length;
    result[month] = { funnel, reasons, selected, articleRejected };
  }
  return result;
}

