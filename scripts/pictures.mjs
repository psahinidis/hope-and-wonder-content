/**
 * Meanwhile: one picture for each finished month (owner, 2026-12-12).
 *
 * The month's picture is, in order:
 *  1. ESA/Webb's Picture of the Month published that month (its own feed), or
 *  2. the lead image of a release already published in that month's collection, from a source
 *     whose images are CC BY 4.0 (ESA/Webb, ESA/Hubble, NOIRLab, ESO), wonder stories first.
 * Nothing qualifies → no picture, and the app shows no section. NASA images are not used: their
 * public-domain status has exceptions a rule can't read.
 *
 * Every picture keeps its full credit line, read from the source's own image page, and is refused
 * if that line asserts copyright. A month with a picture is never changed again by this step.
 * Adding one is a revision: version + 1, with a note, so phones replace their saved copy.
 */
import { get } from './feedParse.mjs';
import { storyFrom } from './livingWorld.mjs';

export const POTM_FEED = 'https://esawebb.org/images/potm/feed/';
const CC_BY_IMAGE_HOSTS = ['esawebb.org', 'esahubble.org', 'noirlab.edu', 'eso.org'];
const SOURCE_NAME = { 'esawebb.org': 'ESA/Webb', 'esahubble.org': 'ESA/Hubble', 'noirlab.edu': 'NOIRLab', 'eso.org': 'ESO' };
export const PICTURE_REVISION = { change: 'Added the month’s picture', why: 'Meanwhile shows one picture a month.' };

const decode = (s) => String(s || '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&');
const text = (html) => decode(String(html || '').replace(/<br\s*\/?>/gi, '; ').replace(/<\/p>\s*<p[^>]*>/gi, '; ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').replace(/\s*;\s*/g, '; ').replace(/^;\s*|;\s*$/g, '').trim();

export function siteOf(url) {
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
    return CC_BY_IMAGE_HOSTS.find((h) => host === h || host.endsWith(`.${h}`)) || null;
  } catch { return null; }
}

/** An image page's picture: title, https image URL and full credit line, or null when any is missing. */
export function parseImagePage(html, pageUrl) {
  const og = (name) => (html.match(new RegExp(`<meta property="og:${name}" content="([^"]*)"`, 'i')) || [])[1] || '';
  const title = decode(og('title')) || text((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1]);
  const image = og('image').replace(/^http:\/\//, 'https://');
  const credit = text((html.match(/<div class="credit">([\s\S]*?)<\/div>/i) || [])[1]);
  if (!title || !image || !credit || !siteOf(pageUrl) || !siteOf(image)) return null;
  if (/©|\(c\)|copyright|all rights reserved/i.test(credit)) return null;
  // Its description's opening, in the source's words (CC BY like the image), when there is one.
  const afterTitle = html.slice(Math.max(0, html.search(/<h1[^>]*>/i)));
  const opening = [...afterTitle.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => text(m[1])).find((p) => p.length > 80 && !/credit/i.test(p));
  const story = opening ? storyFrom(opening) : null;
  return { title, image, credit, page: pageUrl, ...(story ? { story } : {}) };
}

/** ESA/Webb's Picture of the Month items, as { title, link, month }. */
export function parsePotmFeed(xml) {
  return (String(xml).match(/<item>[\s\S]*?<\/item>/g) || []).map((block) => {
    const title = decode((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '').trim();
    const link = ((block.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '').trim();
    const date = Date.parse((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '');
    const day = Number.isNaN(date) ? null : new Date(date).toISOString().slice(0, 10);
    return { title, link, day, month: day ? day.slice(0, 7) : null };
  }).filter((row) => row.title && row.link && row.month);
}

/** The first image page linked from a release page (`/images/<id>a/`), resolved against the page. */
export function leadImageLink(html, releaseUrl) {
  const match = String(html).match(/href="((?:\/public)?\/images\/[a-z0-9-]+a\/)"/i);
  if (!match) return null;
  try { return new URL(match[1], releaseUrl).toString(); } catch { return null; }
}

const hasPicture = (collection) => (collection?.items || []).some((item) => item.status === 'published' && item.image?.url && item.image?.credit);

/**
 * Adds a picture to one month's collection (or makes a collection holding only the picture).
 * Pure apart from the `fetchPage` it is given. Returns the new collection, or null for no change.
 */
export async function pictureForMonth(month, collection, { potm = [], fetchPage, today }) {
  if (hasPicture(collection)) return null;
  const readImage = async (url) => {
    const res = await fetchPage(url);
    return res.status === 200 ? parseImagePage(res.text, url) : null;
  };

  let picture = null;
  let attachTo = null;
  const monthly = potm.find((row) => row.month === month && row.day);
  if (monthly) picture = await readImage(monthly.link.replace(/^http:\/\//, 'https://'));
  if (!picture && collection) {
    const order = { wonder: 0, discovery: 1 };
    const releases = collection.items
      .filter((item) => item.status === 'published' && siteOf(item.source?.url))
      .sort((a, b) => (order[a.category] ?? 2) - (order[b.category] ?? 2));
    for (const item of releases) {
      const res = await fetchPage(item.source.url);
      const link = res.status === 200 ? leadImageLink(res.text, item.source.url) : null;
      picture = link ? await readImage(link) : null;
      if (picture) { attachTo = item.id; break; }
    }
  }
  if (!picture) return null;

  const site = siteOf(picture.page);
  const image = { url: picture.image, credit: picture.credit, alt: picture.title, title: picture.title };
  const story = picture.story ? { story: { text: picture.story, source: { name: SOURCE_NAME[site], url: picture.page }, licence: 'CC BY 4.0' } } : {};
  const base = collection || { schema: 1, month, version: 0, publishedAt: today, items: [], revisions: [] };
  let items;
  let itemId;
  if (attachTo) {
    items = base.items.map((item) => (item.id === attachTo ? { ...item, image, ...story } : item));
    itemId = attachTo;
  } else {
    itemId = `${month}-picture`;
    items = [{
      id: itemId,
      status: 'published',
      category: 'wonder',
      headline: picture.title,
      summary: null,
      preliminary: false,
      eventDate: monthly.day,
      source: { name: SOURCE_NAME[site], url: picture.page },
      licence: 'CC BY 4.0',
      credit: SOURCE_NAME[site],
      image,
      ...story,
    }, ...base.items];
  }
  const version = (Number(base.version) || 0) + 1;
  return {
    ...base,
    version,
    items,
    revisions: [...(base.revisions || []), { version, at: today, itemId, ...PICTURE_REVISION }],
  };
}
