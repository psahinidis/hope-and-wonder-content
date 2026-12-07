/**
 * Hope & Wonder: deterministic guardrails and ranking (from the round-4 proof of concept, unchanged in behaviour).
 * No AI. Reuses the veto patterns (explainRepairRejection) and theme
 * scoring (classifyRepairText) from `repairText.mjs`. Round 4 adds: domain-aware distress and hype
 * rules, a requirement for a COMPLETED achievement or measured outcome, and
 * vetoes for funding, future demonstrations and work in progress.
 */
import { SOURCES } from './sources.mjs';

import { classifyRepairText, explainRepairRejection } from './repairText.mjs';

export const ALL_SOURCES = SOURCES;
export const MODE = Object.fromEntries(ALL_SOURCES.map((s) => [s.id, s.mode]));
export const MIN_SCORE = 10; // "excellent": a tier-1 source, a completed result in the title and a clear subject. Fixed; never lowered to fill a quota
export const MAX_ITEMS = 5;
const PER_CATEGORY = 2;
const PER_SOURCE = 2;

const KEEP_VETOES = new Set(['policy_desk_veto', 'diplomatic_peace_veto', 'negative_news_veto', 'violence_veto', 'conflict_humanitarian_veto', 'body_recovery_tragedy', 'security_mission_veto', 'personal_violence_veto', 'humanitarian_call_veto', 'trade_diplomacy_desk_veto', 'conflict_zone_veto', 'borrowed_repair_name', 'intention_announcement', 'vaccine_development_desk', 'harm_dominant']);

/** Subject domain decides which dramatic vocabulary is a red flag and which is just the universe. */
const DOMAINS = {
  astronomy: /\b(galax|black holes?|exoplanets?|telescopes?|webb|hubble|asteroids?|comets?|supernovae?|nebula|planets?|moons?|lunar|mars|jupiter|saturn|venus|mercury|neptune|uranus|pluto|universe|cosmic|cosmos|solar system|stars?|stellar|eclipse|aurora|spacecraft|orbit|meteor|craters?|gravitational|dark matter|big bang|quasars?|pulsars?|planetary|protoplanet|milky way)\b/i,
  deeptime: /\b(fossils?|dinosaurs?|ancient|archaeolog\w*|excavat\w*|mummy|neolithic|bronze age|medieval|paleontolog\w*|prehistoric|million[- ]year|ice age)\b/i,
};
export function domainOf(text) {
  if (DOMAINS.astronomy.test(text)) return 'astronomy';
  if (DOMAINS.deeptime.test(text)) return 'deeptime';
  return 'general';
}

const HUMAN_HARM = /\b(killed|kills|killing|victims?|tragedy|tragic|massacre|abuse[sd]?|assault|trafficking|suicide|overdose|shooting|terror\w*|bomb\w*|invasion|refugees?|famine|outbreak|epidemic|pandemic|lawsuit|sued|injur\w*|fatal\w*|casualt\w*|hostages?|genocide|torture|hunger|malnutrition|burden|suffering|struggl\w*|trauma\w*|addiction)\b/i;
const EARTH_DRAMA = /\b(dies|died|death|dead|disasters?|wildfires?|hurricanes?|earthquakes?|floods?|flooding|crisis|collapse[sd]?|threat(s|ens|ened)?|warn(s|ing|ed)?|alarm\w*|plummet\w*|toxic|pollut\w*|mass extinction|crash(es|ed)?|shut ?down)\b/i;
const HYPE = /\b(could|may|might|can|promis\w*|poised to|set to|hope[sd]? to|potential(ly)?|revolution\w*|game[- ]chang\w*|miracle|holy grail|dream|breakthrough|unprecedented|stunning|shocking|mind[- ]blowing|incredible|astonishing|finally|never before|scientists? (say|believe|think|predict)|experts? (say|warn)|new hope|paves? the way|opens? the door|one day|future of)\b/i;
const SOFT_DRAMA_OK_IN_SPACE = /\b(secret|mystery|puzzl\w*|chaotic|violent|mysterious)\b/i;
const FUNDING = /(\$\s?\d|\b\d[\d.,]*\s?(million|billion)\b|\bfunding\b|\bgrants?\b|\binvest\w*|\binitiative\b|\bpledge\w*|\bcommitments?\b|\bprogramme\b|\bfund\b|\bawards?\b|\bsmall business\b|\bsolicitation\b)/i;
const IN_PROGRESS = /\b(develop(s|ing)?|build(s|ing)?|test(s|ing)?|demonstrat\w*|continu\w*|advanc(es|ing) (with|toward)|progress (on|toward|with)|prepar\w*|ahead of|upcoming|will|plans?|aims?|to (cover|test|demonstrate|explore|study|search|build|develop|prepare|launch|send|fly|investigate|help|support|enable|measure)|selects?|seeks?|invites?|mission to|ready for|set for|working on|explor(es|ing)|studies|weigh(s)? in|looks? for|looking for|reflects)\b/i;
const POLITICS = /\b(election|elected|president|prime minister|congress|senate|parliament|minister|legislat\w*|tariff|sanction\w*|republican|democrat\w*|trump|biden|putin|referendum|white house|government shutdown)\b/i;
const NOT_A_STORY = /(\b(podcast|newsletter|quiz|webinar|livestream|watch live|photos? of the (week|day)|image of the (week|day)|opinion|editorial|obituary|book review|job|vacanc\w*|call for (papers|applications)|applications? (open|now)|register now|workshop|conference|how to|explained|apod:|night sky|what'?s up|skywatching|sky tips|welcomes|celebrat\w*|briefing|correction:|retraction)\b|\?$|\((artist|illustration|image|photo|video|concept)[^)]*\))/i;
const COMMENTARY = /\b(should|must|needs? to|demands?|urges?|calls? for|lessons?|don'?t|governance|golden chance|squander|essay)\b/i;
const COMMERCIAL = /\b(stock|shares|ipo|earnings|quarterly|acquisition|merger|valuation|olympic|world cup|premier league|championship|nfl|nba|tournament|box office)\b/i;
const PREPRINT = /\b(preprint|arxiv|biorxiv|medrxiv|not yet peer[- ]reviewed)\b/i;
const DISTURBING = /\b(sex(ual)?|rape|porn|self[- ]harm|eating disorder|doomsday|apocalypse|bioweapon|nuclear (weapon|war)|ai (risk|doom|threat)|climate (crisis|emergency|breakdown|anxiety))\b/i;
const INCIDENT = /\b(data (leak|breach)|breach|hack(ed|ers)?|cyber)\b/i;

/** A completed, observed or measured result: the thing has happened. */
const COMPLETED = /\b(found|finds|discover(s|ed|y|ies)|reveal(s|ed)|detect(s|ed)|confirm(s|ed)|measur(es|ed)|observ(es|ed)|identif(ies|ied)|maps?|mapped|captur(es|ed)|spot(s|ted)|solv(es|ed)|returns?|returned|recover(s|ed|y)|restor(es|ed|ation)|rebound(s|ed)|comeback|rises?|rose|risen|grew|doubled|tripled|increas(es|ed)|fell|fallen|dropped|reduc(es|ed)|eradicat(es|ed)|approv(es|ed)|complet(es|ed)|successfully|oldest|earliest|first (ever )?(time|image|detection|direct|evidence|observation|measurement)|record|named|described|new[- ]to[- ]science|new species|rediscover\w*|born|hatch(es|ed)|nest(s|ed)|breed\w*|reintroduc\w*|surviv(es|ed)|thriv(es|ed|ing)|views?|viewed|shows?|showed|sees?|saw|uncover(s|ed)|unveil(s|ed)|trac(es|ed)|weigh(s|ed)|dated|decod(es|ed)|decipher(s|ed))\b/i;
const MEASURED = /(\d[\d.,]*\s?(%|percent|per cent|-fold|times|years?|light[- ]years?|km|miles|tonnes|species|cases|million|billion|days|hours)|\b(doubled|tripled|halved)\b)/i;
const OUTCOME_STRONG = /\b(recover(s|ed|y)|restor(es|ed|ation)|comeback|rebound(s|ed)|eradicat(es|ed)|approv(es|ed)|reintroduc\w*|rediscover\w*|first (ever )?(time|image|detection|direct|evidence|observation|measurement)|oldest|earliest|new[- ]to[- ]science|new species)\b/i;

const CATS = {
  wonder: /\b(galax|black holes?|exoplanets?|telescopes?|webb|hubble|asteroids?|comets?|supernovae?|nebula|planets?|moons?|lunar|mars|universe|cosmic|solar system|stars?|stellar|eclipse|fossils?|dinosaurs?|ancient|archaeolog\w*|excavat\w*|new species|new[- ]to[- ]science|deep[- ]sea|neutrino|quantum|particle|dark matter|crater)\b/i,
  ecology: /\b(species|wildlife|conservation|reef|coral|forest|rewild\w*|restor(e|ed|ation|ing)|endangered|habitat|biodiversity|whale|turtles?|elephants?|rhinos?|tigers?|lynx|wolf|wolves|birds?|pollinators?|bees?|wetlands?|reintroduc\w*|recover(y|ed|ing)|protected area|marine reserve|national park|mangrove|seagrass|rivers?|salmon|sharks?|orangutan|gorilla|panda|bison|beaver|frogs?|amphibians?|reforest\w*|rainforest|ocean|ecosystem|peatland|anteaters?|cats?)\b/i,
  medicine: /\b(vaccin\w*|clinical trial|therap(y|ies)|treatment|malaria|hiv|antibiotic|approved|approves|diagnos\w*|surgery|gene therapy|cures?|cured|patients?|eradicat\w*|transplant|hearing|stroke|diabetes|tuberculosis|screening|drug|medicine|medical|immun\w*|life expectancy|child mortality|maternal)\b/i,
  engineering: /\b(batter(y|ies)|solar|wind (farm|turbine|power)|fusion|reactor|bridge|material|prototype|robot|rocket|desalinat\w*|recycl\w*|clean energy|renewable|hydrogen|semiconductor|water purif\w*|carbon capture|satellite|engineers?|invent\w*)\b/i,
  progress: /\b(fell|fallen|dropped|rose|risen|increase[sd]?|improv(e|ed|ement)|access to|coverage|literacy|poverty|life expectancy|mortality|renewable share|citizen science|volunteers|since \d{4})\b/i,
};

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const STOP = new Set('the a an of in on for to and or with from by at as is are was were be been this that these those new how why what who after before about into over under more less than their its it we our you your has have had not but can will just also'.split(' '));
const tokens = (s) => new Set(norm(s).split(' ').filter((w) => w.length > 2 && !STOP.has(w)));
export const jaccard = (a, b) => { let i = 0; for (const x of a) if (b.has(x)) i += 1; return i / (a.size + b.size - i || 1); };
const firstSentences = (s, n = 220) => String(s || '').slice(0, n);

function category(text) {
  const scores = Object.entries(CATS).map(([name, re]) => [name, (text.match(new RegExp(re.source, 'gi')) || []).length]).sort((a, b) => b[1] - a[1]);
  return scores[0][1] > 0 ? { category: scores[0][0], hits: scores[0][1] } : { category: null, hits: 0 };
}

/** Returns { reject, why } or { cat, score, domain }. */
export function evaluate(item) {
  const mode = MODE[item.source];
  if (mode === 'excluded') return { reject: 'reuse_terms', why: 'Source terms do not allow reuse beyond linking' };
  const title = item.title;
  const body = `${title}. ${firstSentences(item.summary)}`;
  const domain = domainOf(body);
  if (item.source === 'nature' && /\/articles\/d41586/.test(item.link)) return { reject: 'nature_news_or_comment', why: 'Nature news, comment or editorial' };
  if (item.kind === 'journal') return { reject: 'technical_research', why: 'Journal paper: no plain-language summary in the feed' };
  if (NOT_A_STORY.test(title)) return { reject: 'not_a_story', why: 'Podcast, briefing, caption, correction, event or service content' };
  if (POLITICS.test(body)) return { reject: 'politics', why: 'Political content' };
  if (HUMAN_HARM.test(body)) return { reject: 'human_harm', why: 'Human harm or suffering in the subject' };
  if (domain === 'general' && EARTH_DRAMA.test(body)) return { reject: 'distress', why: 'Distressing framing (not applied to astronomy and deep time)' };
  if (DISTURBING.test(body) || INCIDENT.test(body)) return { reject: 'disturbing_subject', why: 'Disturbing subject matter' };
  if (COMMERCIAL.test(body)) return { reject: 'commercial_or_sport', why: 'Commercial, sport or entertainment' };
  if (PREPRINT.test(body)) return { reject: 'preprint', why: 'Preprint or not peer reviewed' };
  if (COMMENTARY.test(title)) return { reject: 'commentary', why: 'Commentary or advocacy rather than a development' };
  if (FUNDING.test(title) || FUNDING.test(firstSentences(item.summary, 140))) return { reject: 'funding', why: 'Funding, programme or initiative announcement' };
  if (HYPE.test(title) || (domain === 'general' && SOFT_DRAMA_OK_IN_SPACE.test(title))) return { reject: 'hype_or_speculation', why: 'Hedged, speculative or hyped wording' };
  if (IN_PROGRESS.test(title)) return { reject: 'future_or_in_progress', why: 'A plan, test, demonstration or work in progress, not a result' };
  const existing = explainRepairRejection(body.slice(0, 320));
  if (existing && KEEP_VETOES.has(existing.code) && !(domain !== 'general' && existing.code === 'harm_dominant')) return { reject: `existing:${existing.code}`, why: existing.reason };
  if (!COMPLETED.test(`${title}. ${firstSentences(item.summary, 160)}`)) return { reject: 'no_completed_result', why: 'No completed discovery, measured outcome or observed result stated' };
  const { category: cat, hits } = category(body);
  if (!cat) return { reject: 'no_topic', why: 'No qualifying subject area' };
  const classified = classifyRepairText(body.slice(0, 320));
  let score = 0;
  score += item.tier === 1 ? 3 : 1;
  score += mode === 'summary' ? 1 : 0;
  score += Math.min(3, hits);
  score += COMPLETED.test(title) ? 3 : 1.5;
  score += MEASURED.test(body) ? 1.5 : 0;
  score += OUTCOME_STRONG.test(title) ? 1.5 : 0;
  score += Math.max(0, Math.min(2, (classified.repairScore || 0) / 4));
  score -= title.length < 35 || title.length > 150 ? 1.5 : 0;
  return { cat, score, domain };
}

export function selectMonth(items) {
  const funnel = { candidates: items.length };
  const rejected = [];
  const live = [];
  for (const item of items) {
    const r = evaluate(item);
    if (r.reject) rejected.push({ ...item, ...r }); else live.push({ ...item, ...r });
  }
  live.sort((a, b) => b.score - a.score);
  const clusters = [];
  for (const item of live) {
    const t = tokens(item.title);
    const home = clusters.find((c) => jaccard(c.tokens, t) >= 0.45);
    if (home) home.members.push(item); else clusters.push({ tokens: t, lead: item, members: [item] });
  }
  const ranked = clusters.map((c) => {
    const sources = new Set(c.members.map((m) => m.source));
    return { ...c.lead, alsoReportedBy: [...sources].filter((s) => s !== c.lead.source), score: c.lead.score + Math.min(3, (sources.size - 1) * 1.5) };
  }).sort((a, b) => b.score - a.score);
  const selected = [];
  const skipped = [];
  const counts = { cat: {}, src: {} };
  for (const item of ranked) {
    if (item.score < MIN_SCORE) { skipped.push({ ...item, why: `Below the fixed threshold (${item.score.toFixed(1)} < ${MIN_SCORE})` }); continue; }
    if (selected.length >= MAX_ITEMS) { skipped.push({ ...item, why: 'Beyond the five' }); continue; }
    if ((counts.cat[item.cat] || 0) >= PER_CATEGORY) { skipped.push({ ...item, why: `Balance: already ${PER_CATEGORY} in ${item.cat}` }); continue; }
    if ((counts.src[item.source] || 0) >= PER_SOURCE) { skipped.push({ ...item, why: `Balance: already ${PER_SOURCE} from ${item.sourceName}` }); continue; }
    selected.push(item);
    counts.cat[item.cat] = (counts.cat[item.cat] || 0) + 1;
    counts.src[item.source] = (counts.src[item.source] || 0) + 1;
  }
  const byReason = {};
  for (const r of rejected) byReason[r.reject] = (byReason[r.reject] || 0) + 1;
  Object.assign(funnel, { vetoed: rejected.length, afterVetoes: live.length, afterDedupe: ranked.length, selected: selected.length });
  return { funnel, byReason, selected, skipped, rejected };
}
