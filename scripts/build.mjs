/**
 * Hope & Wonder: collect, select, preserve. Run by the scheduled workflow (and by hand).
 *
 *   node scripts/hope/build.mjs                     collect live feeds, finalize ended months
 *   node scripts/hope/build.mjs --items a.json b.json   backfill from collected items (no live fetch)
 *   node scripts/hope/build.mjs --almanac-only      only add the almanac (picture, progress) to ended months
 *   add --dry to write nothing; --now YYYY-MM-DD to pretend it is another day
 *
 * Output: public/hope/YYYY-MM.json (served with the site, kept in git as the archive) and
 * content/hope/harvest/YYYY-MM.json (candidates that passed the screen, so a story survives
 * the feed forgetting it). A published month is never reselected: history stays stable.
 * The only automatic change to a published month is a withdrawal when its page is gone (404/410).
 * No AI, no cost, no owner step.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { parseFeed, get } from './feedParse.mjs';
import { SOURCES } from './sources.mjs';
import { ALLOW, run, screen, stripType } from './pipeline.mjs';
import { POTM_FEED, parsePotmFeed, pictureForMonth } from './pictures.mjs';
import { livingWorldForMonth } from './livingWorld.mjs';
import { parseInsightFeed, parseSitemap, progressForMonth, progressTopic } from './progress.mjs';
import { ALMANAC_VERSION, applyAlmanac } from './almanac.mjs';

const INSIGHT_FEED = 'https://ourworldindata.org/atom-data-insights.xml';
const INSIGHT_SITEMAP = 'https://ourworldindata.org/sitemap.xml';
import { HOPE_SCHEMA, isPreliminary, normalizeHopeCollection, plainText } from '../lib/hopeSchema.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT, 'hope');
const HARVEST_DIR = path.join(ROOT, 'harvest');
const args = process.argv.slice(2);
const DRY = args.includes('--dry');
const nowArg = args.includes('--now') ? args[args.indexOf('--now') + 1] : null;
const TODAY = nowArg || new Date().toISOString().slice(0, 10);
const THIS_MONTH = TODAY.slice(0, 7);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);

const CATEGORY_OF = { astronomical_discovery: 'discovery', natural_phenomenon: 'wonder', new_species: 'species', ecological_recovery: 'recovery', completed_achievement: 'achievement' };
const sourceById = Object.fromEntries(SOURCES.map((s) => [s.id, s]));

function readJson(file, fallback = null) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; } }
function writeJson(file, value) {
  if (DRY) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

async function collectLive() {
  const items = [];
  const cutoff = new Date(Date.parse(TODAY) - 50 * 86400000).toISOString().slice(0, 10);
  for (const src of SOURCES) {
    const first = await get(src.url);
    if (first.status !== 200) { log(`  ${src.id}: feed ${first.status || first.error}`); continue; }
    const add = (rows) => rows.forEach((r) => items.push({ source: src.id, sourceName: src.name, tier: src.tier, mode: src.mode, kind: src.kind, ...r }));
    add(parseFeed(first.text));
    if (src.paged) {
      for (let p = 2; p <= 40; p += 1) {
        const page = await get(`${src.url}?paged=${p}`);
        if (page.status !== 200) break;
        const rows = parseFeed(page.text);
        if (!rows.length) break;
        add(rows);
        const oldest = rows.map((r) => r.date).filter(Boolean).sort()[0];
        if (oldest && oldest < cutoff) break;
        await sleep(250);
      }
    }
  }
  const byLink = new Map();
  for (const i of items) { const key = i.link.replace(/#.*$/, ''); if (!byLink.has(key)) byLink.set(key, { ...i, link: key }); }
  return [...byLink.values()];
}

/** Sentences, not splitting after initials or abbreviations ("Vera C. Rubin", "U.S.", "Dr."). */
export function splitSentences(text) {
  const out = [];
  let start = 0;
  const boundary = /[.!?]["”’)]?\s+(?=[A-Z“"‘(])/g;
  for (let m = boundary.exec(text); m; m = boundary.exec(text)) {
    const before = text.slice(start, m.index + 1);
    if (/(?:^|[\s(])(?:[A-Z]|U\.S|Dr|Mr|Mrs|Ms|St|vs|No|Fig|Inc|Ltd)\.$/.test(before)) continue;
    out.push(before.trim());
    start = m.index + m[0].length;
  }
  const rest = text.slice(start).trim();
  if (rest) out.push(rest);
  return out;
}

/** The source's own opening: its first one or two whole sentences, at most about 280 characters. */
export function shortSummary(text) {
  const clean = plainText(text, 2000);
  const sentences = splitSentences(clean);
  let out = '';
  for (const sentence of sentences) {
    if (out && (out + ' ' + sentence).length > 280) break;
    out = out ? `${out} ${sentence}` : sentence;
    if (out.length >= 140) break;
  }
  return plainText(out || clean, 300);
}

function itemFromSelection(month, sel) {
  const src = sourceById[sel.source];
  const category = CATEGORY_OF[sel.subjects[0]] || 'discovery';
  const headline = stripType(sel.title);
  const summary = src.mode === 'summary' && sel.summary ? shortSummary(sel.summary) : null;
  return {
    id: `${month}-${crypto.createHash('sha1').update(sel.link).digest('hex').slice(0, 8)}`,
    status: 'published',
    category,
    headline,
    summary,
    preliminary: isPreliminary(`${headline}. ${summary || ''}`),
    eventDate: sel.date || null,
    source: { name: src.name, url: sel.link.replace(/^http:\/\//, 'https://') },
    licence: src.licence,
    credit: src.name,
  };
}

async function finalizeMonth(month, pool) {
  const file = path.join(PUBLIC_DIR, `${month}.json`);
  if (fs.existsSync(file)) { log(`  ${month}: already published, left as is`); return null; }
  const result = (await run(pool, [month]))[month];
  log(`  ${month}: ${JSON.stringify(result.funnel)}`);
  const items = result.selected.map((s) => itemFromSelection(month, s));
  if (!items.length) { log(`  ${month}: nothing qualified; no file (zero is fine)`); return null; }
  const collection = normalizeHopeCollection({ schema: HOPE_SCHEMA, month, version: 1, publishedAt: TODAY, items, revisions: [] }, month);
  if (!collection || collection.items.length !== items.length) throw new Error(`${month}: output failed its own schema check`);
  collection.publishedBy = 'auto';
  writeJson(file, collection);
  log(`  ${month}: published ${items.length} stor${items.length === 1 ? 'y' : 'ies'}`);
  return collection;
}

/** A story whose page has been removed is withdrawn; nothing else changes automatically. */
async function checkWithdrawals() {
  if (!fs.existsSync(PUBLIC_DIR)) return;
  let checked = 0;
  for (const name of fs.readdirSync(PUBLIC_DIR).filter((f) => /^\d{4}-\d{2}\.json$/.test(f)).sort().reverse()) {
    if (checked > 60) break;
    const month = name.slice(0, 7);
    const file = path.join(PUBLIC_DIR, name);
    const raw = readJson(file);
    const col = normalizeHopeCollection(raw, month);
    if (!col) { log(`  ${month}: file did not validate; not touched`); continue; }
    let changed = false;
    for (const item of raw.items) {
      if (item.status !== 'published') continue;
      checked += 1;
      const res = await get(item.source.url, { timeout: 20000, ua: 'Mozilla/5.0 (compatible; InnerHelmHope/1.0)' });
      if (res.status === 404 || res.status === 410) {
        item.status = 'withdrawn';
        item.withdrawn = { at: TODAY, reason: 'The source page was removed.' };
        delete item.summary;
        raw.revisions = [...(raw.revisions || []), { version: raw.version + 1, at: TODAY, itemId: item.id, change: 'Withdrawn', why: 'The source page was removed.' }];
        raw.version += 1;
        changed = true;
        log(`  ${month}: withdrew ${item.id} (page ${res.status})`);
      }
      await sleep(200);
    }
    if (changed) writeJson(file, raw);
  }
}

/**
 * Meanwhile, the Almanac (see almanac.mjs): for every ended month not yet done, a picture from the
 * living world (ESA/Webb's when none qualifies) and one piece of progress.
 */
async function addAlmanac() {
  const ua = 'InnerHelmHope/1.0 (Hope & Wonder public content pipeline; contact via its repository)';
  const fetchPage = async (url) => { await sleep(/wiki(media|pedia|data)\.org/.test(url) ? 900 : 250); return get(url, { timeout: 20000, ua }); };
  const pageCache = new Map();
  const cachedPage = (url) => { if (!pageCache.has(url)) pageCache.set(url, fetchPage(url)); return pageCache.get(url); };
  // A source that is down or limiting us must not count as "nothing qualified": the month would be
  // marked done and never retried. So: wait out rate limits, treat 404 as absent, and fail the month otherwise.
  const getJson = async (url) => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const res = await fetchPage(url);
      if (res.status === 200) { try { return JSON.parse(res.text); } catch { throw new Error(`Not JSON: ${url}`); } }
      if (res.status === 404) return null;
      if (res.status !== 429 && res.status < 500 && res.status !== 0) throw new Error(`HTTP ${res.status}: ${url}`);
      await sleep(5000 * (attempt + 1));
    }
    throw new Error(`Gave up after retries: ${url}`);
  };
  const potmFeed = await get(POTM_FEED);
  const potm = potmFeed.status === 200 ? parsePotmFeed(potmFeed.text) : [];
  // Insights: the feed has dates for recent ones; the sitemap lists the rest, dated by their own pages.
  const insightFeed = await get(INSIGHT_FEED, { ua });
  const sitemap = await get(INSIGHT_SITEMAP, { ua });
  const byLink = new Map();
  for (const row of [...parseSitemap(sitemap.text || ''), ...parseInsightFeed(insightFeed.text || '')]) byLink.set(row.link, row);
  const candidates = [...byLink.values()];
  log(`  ${candidates.length} insights listed; Picture of the Month feed: ${potm.length} items`);

  const months = [];
  for (let d = new Date(Date.UTC(2026, 0, 1)); d.toISOString().slice(0, 7) < THIS_MONTH; d.setUTCMonth(d.getUTCMonth() + 1)) months.push(d.toISOString().slice(0, 7));
  // Progress already shown anywhere is never shown again, whichever month showed it.
  const usedLinks = new Set();
  const usedTopics = [];
  for (const month of months) {
    const shown = (readJson(path.join(PUBLIC_DIR, `${month}.json`))?.items || []).find((item) => item.category === 'progress');
    if (shown) usedLinks.add(shown.source.url);
  }
  for (const month of months) {
    const file = path.join(PUBLIC_DIR, `${month}.json`);
    const raw = readJson(file);
    if (raw && !normalizeHopeCollection(raw, month)) { log(`  ${month}: file did not validate; not touched`); continue; }
    const shown = (raw?.items || []).find((item) => item.category === 'progress');
    if (raw?.almanac >= ALMANAC_VERSION) {
      if (shown) usedTopics.push(progressTopic(shown.headline));
      continue;
    }
    let living;
    try { living = await livingWorldForMonth(month, { getJson }); } catch (error) { log(`  ${month}: living world unavailable (${error.message}); left for the next run`); continue; }
    const progress = await progressForMonth(month, { candidates, fetchPage: cachedPage, used: usedLinks, usedTopics });
    const withSpace = !living ? await pictureForMonth(month, raw, { potm, fetchPage, today: TODAY }) : null;
    const next = applyAlmanac(month, withSpace || raw, { living, progress, today: TODAY });
    if (!next) { log(`  ${month}: nothing to add`); continue; }
    const valid = normalizeHopeCollection(next, month);
    if (!valid || valid.items.length !== next.items.length) throw new Error(`${month}: the almanac failed the schema check`);
    writeJson(file, next);
    if (progress) { usedLinks.add(progress.source.url); usedTopics.push(progressTopic(progress.headline)); }
    log(`  ${month}: ${living ? `living world: ${living.headline}` : 'no living-world picture'}; ${progress ? `progress: ${progress.headline}` : 'no progress'}`);
  }
}

const monthsOf = (items) => [...new Set(items.map((i) => (i.date || '').slice(0, 7)).filter((m) => /^\d{4}-\d{2}$/.test(m)))].sort();

async function main() {
  if (args.includes('--almanac-only')) { log('Adding the almanac'); await addAlmanac(); log('Done'); return; }
  const itemsFlag = args.indexOf('--items');
  let items;
  let backfill = false;
  if (itemsFlag >= 0) {
    backfill = true;
    items = args.slice(itemsFlag + 1).filter((a) => !a.startsWith('--') && a.endsWith('.json')).flatMap((f) => readJson(path.resolve(f), []));
    log(`Backfill from ${items.length} collected items`);
  } else {
    log('Collecting live feeds');
    items = await collectLive();
    log(`  ${items.length} items`);
  }

  // Harvest: keep what passed the screen, month by month, so a story outlives the feed.
  const harvestByMonth = {};
  for (const item of items) {
    const month = (item.date || '').slice(0, 7);
    if (!month || screen(item).reject) continue;
    (harvestByMonth[month] ||= []).push({ source: item.source, sourceName: item.sourceName, tier: item.tier, mode: item.mode, kind: item.kind, title: item.title, link: item.link, date: item.date, summary: String(item.summary || '').slice(0, 400) });
  }
  const pools = {};
  for (const month of monthsOf(items)) {
    const file = path.join(HARVEST_DIR, `${month}.json`);
    const stored = readJson(file, []);
    const merged = new Map(stored.map((s) => [s.link, s]));
    for (const h of harvestByMonth[month] || []) merged.set(h.link, h);
    pools[month] = [...merged.values()];
    if (!backfill && month >= '2026-01') writeJson(file, pools[month]);
  }

  const ended = Object.keys(pools).filter((m) => m < THIS_MONTH).sort();
  const targets = backfill ? ended : ended.slice(-2);
  log(`Finalizing ended months: ${targets.join(', ') || 'none'}`);
  for (const month of targets) await finalizeMonth(month, pools[month]);
  if (!backfill) { log('Checking published stories for removed pages'); await checkWithdrawals(); }
  if (!backfill) { log('Adding the almanac'); await addAlmanac(); }
  log('Done');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((error) => { console.error(error); process.exit(1); });
}
