/**
 * The Almanac (owner, 2026-12-12): a month's Meanwhile is one picture from the living world
 * (livingWorld.mjs; ESA/Webb's picture only when none qualifies, pictures.mjs) and one piece of
 * progress (progress.mjs). Each finished month gets it once, as a revision; `almanac: 1` marks it
 * done, and a month marked done is never chosen again.
 */
export const ALMANAC_VERSION = 1;
export const ALMANAC_REVISION = { change: 'Added the month’s almanac', why: 'Meanwhile shows a picture from the living world and one piece of progress.' };

/**
 * Puts the month's picture and progress first in its collection. Pure.
 * @returns {object|null} the new collection, or null when there is nothing to publish
 */
export function applyAlmanac(month, collection, { living = null, progress = null, today }) {
  if (collection?.almanac >= ALMANAC_VERSION) return null;
  if (!collection && !living && !progress) return null;
  const base = collection || { schema: 1, month, version: 0, publishedAt: today, items: [], revisions: [] };
  const added = [living, progress].filter(Boolean);
  const ids = new Set(added.map((item) => item.id));
  const version = (Number(base.version) || 0) + 1;
  return {
    ...base,
    almanac: ALMANAC_VERSION,
    version,
    items: [...added, ...(base.items || []).filter((item) => !ids.has(item.id))],
    revisions: [...(base.revisions || []), ...(added.length ? added : [null]).map((item) => ({ version, at: today, itemId: item?.id || '', ...ALMANAC_REVISION }))],
  };
}
