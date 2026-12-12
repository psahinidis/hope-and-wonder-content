/**
 * Hope & Wonder: the monthly collection file and how it is checked.
 *
 * One public file per month, `hope/YYYY-MM.json`, written by the scheduled job
 * (scripts/hope) and read by the app. This module is the single contract: the job
 * validates what it writes with it, and the app validates what it receives with it.
 * Everything is plain text; links must be https and on a known source's host.
 */

export const HOPE_SCHEMA = 1;
export const HOPE_MAX_ITEMS = 10;
export const HOPE_CATEGORIES = Object.freeze(['discovery', 'wonder', 'species', 'recovery', 'achievement', 'living', 'progress']);
export const HOPE_CATEGORY_LABEL = Object.freeze({ discovery: 'Discovery', wonder: 'Wonder', species: 'New species', recovery: 'Recovery', achievement: 'Achievement', living: 'Living world', progress: 'Progress' });

/** Hosts a story link may point to (the sources on the allowlist, and their subdomains). */
export const HOPE_LINK_HOSTS = Object.freeze(['nasa.gov', 'esawebb.org', 'esahubble.org', 'noirlab.edu', 'eso.org', 'mongabay.com', 'wikimedia.org', 'wikipedia.org', 'ourworldindata.org']);

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES = ['published', 'withdrawn'];

/** Wording that marks a result as early or uncertain, kept visible rather than hidden. */
const PRELIMINARY = /\b(suggest\w*|candidate|possible|possibly|probable|probably|may|might|appears?|seems?|tentative|preliminary|unclear|hint\w*|evidence for|likely)\b/i;
export const isPreliminary = (text) => PRELIMINARY.test(String(text || ''));

export function plainText(value, max) {
  const text = String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\p{Cc}/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!max || text.length <= max) return text;
  const cut = text.slice(0, max);
  const at = cut.lastIndexOf(' ');
  return `${cut.slice(0, at > max * 0.6 ? at : max).replace(/[,;:\s]+$/, '')}…`;
}

/** An https URL on an allowed host, or null. */
export function safeLink(value) {
  try {
    const url = new URL(String(value));
    if (url.protocol !== 'https:') return null;
    const host = url.hostname.toLowerCase();
    return HOPE_LINK_HOSTS.some((h) => host === h || host.endsWith(`.${h}`)) ? url.toString() : null;
  } catch {
    return null;
  }
}

function normalizeItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = plainText(raw.id, 80);
  const status = STATUSES.includes(raw.status) ? raw.status : null;
  const headline = plainText(raw.headline, 200);
  const url = safeLink(raw.source?.url);
  const sourceName = plainText(raw.source?.name, 60);
  if (!id || !status || !headline || !url || !sourceName) return null;
  const item = {
    id,
    status,
    category: HOPE_CATEGORIES.includes(raw.category) ? raw.category : 'discovery',
    headline,
    summary: raw.summary ? plainText(raw.summary, 400) || null : null,
    preliminary: raw.preliminary === true,
    eventDate: DAY.test(String(raw.eventDate || '')) ? raw.eventDate : null,
    source: { name: sourceName, url },
    licence: plainText(raw.licence, 100),
    credit: plainText(raw.credit || sourceName, 100),
  };
  // A picture is shown only with a link on a known source host and its own credit line.
  const imageUrl = safeLink(raw.image?.url);
  const imageCredit = plainText(raw.image?.credit, 300);
  if (imageUrl && imageCredit) {
    item.image = { url: imageUrl, credit: imageCredit, alt: plainText(raw.image?.alt || raw.headline, 200) };
    const imageTitle = raw.image?.title ? plainText(raw.image.title, 160) : '';
    if (imageTitle) item.image.title = imageTitle;
    const caption = raw.image?.caption ? plainText(raw.image.caption, 220) : '';
    if (caption) item.image.caption = caption;
  }
  // The Almanac (2026-12-12): a picture's few sentences of story, in its source's own words and under its own licence.
  const storyText = raw.story?.text ? plainText(raw.story.text, 360) : '';
  const storyUrl = safeLink(raw.story?.source?.url);
  const storySource = plainText(raw.story?.source?.name, 60);
  if (storyText && storyUrl && storySource) item.story = { text: storyText, source: { name: storySource, url: storyUrl }, licence: plainText(raw.story?.licence, 60) };
  // Progress shown at a glance: a then-and-now pair, or one key figure with its sentence.
  const figure = (f) => {
    const label = plainText(f?.label, 24);
    const value = plainText(f?.value, 16);
    return label && value ? { label, value } : null;
  };
  const then = figure(raw.figures?.then);
  const now = figure(raw.figures?.now);
  if (then && now) item.figures = { then, now };
  const keyValue = plainText(raw.keyFigure?.value, 16);
  const keyText = plainText(raw.keyFigure?.text, 260);
  if (keyValue && keyText) item.keyFigure = { value: keyValue, text: keyText };
  if (status === 'withdrawn') item.withdrawn = { at: DAY.test(String(raw.withdrawn?.at || '')) ? raw.withdrawn.at : null, reason: plainText(raw.withdrawn?.reason, 200) };
  return item;
}

function normalizeRevision(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const version = Number(raw.version);
  if (!Number.isInteger(version) || version < 1) return null;
  return {
    version,
    at: DAY.test(String(raw.at || '')) ? raw.at : null,
    itemId: plainText(raw.itemId, 80),
    change: plainText(raw.change, 240),
    why: plainText(raw.why, 240),
  };
}

/**
 * @param {unknown} raw  parsed JSON
 * @param {string} monthKey  the month it must be for
 * @returns {null | { schema: 1, month: string, version: number, publishedAt: string|null, items: object[], revisions: object[] }}
 */
export function normalizeHopeCollection(raw, monthKey) {
  if (!raw || typeof raw !== 'object' || raw.schema !== HOPE_SCHEMA) return null;
  if (!MONTH.test(String(monthKey)) || raw.month !== monthKey) return null;
  const version = Number(raw.version);
  if (!Number.isInteger(version) || version < 1) return null;
  const items = (Array.isArray(raw.items) ? raw.items : []).map(normalizeItem).filter(Boolean).slice(0, HOPE_MAX_ITEMS);
  const seen = new Set();
  const unique = items.filter((item) => (seen.has(item.id) ? false : seen.add(item.id)));
  return {
    schema: HOPE_SCHEMA,
    month: monthKey,
    version,
    publishedAt: DAY.test(String(raw.publishedAt || '')) ? raw.publishedAt : null,
    items: unique,
    revisions: (Array.isArray(raw.revisions) ? raw.revisions : []).map(normalizeRevision).filter(Boolean).slice(0, 40),
  };
}

/** What a reader sees: withdrawn items disappear from the reading view; their history stays in `revisions`. */
export const visibleHopeItems = (collection) => (collection?.items || []).filter((item) => item.status === 'published');
