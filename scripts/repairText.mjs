/**
 * Hope & Wonder: the text rules the pipeline reuses (theme scoring and the editorial veto list).
 * Copied without change from the app's older "Signs of Repair" rules so the pipeline stands alone:
 * pure functions and word lists, no application code. Behaviour is pinned by the regression fixtures.
 */

const ALLOWED_REPAIR_THEME_IDS = [
  'discovery_for_life',
  'healing_and_medicine',
  'nature_returning',
  'culture_and_belonging',
  'repair_after_rupture',
  'protection_and_refuge',
];

/** Prefer uplift over conflict-adjacent material repair when building the final shortlist. */

const UPLIFT_THEME_IDS = [
  'discovery_for_life',
  'healing_and_medicine',
  'nature_returning',
  'culture_and_belonging',
];


const REPAIR_SIGNALS = [
  'aid',
  'approve',
  'breakthrough',
  'care',
  'conservation',
  'cooperation',
  'cure',
  'discovery',
  'evacuate',
  'healing',
  'humanitarian',
  'medical',
  'protect',
  'rebuild',
  'reconstruction',
  'recover',
  'recovery',
  'relief',
  'repair',
  'rescue',
  'restore',
  'return',
  'shelter',
  'survivor',
  'vaccine',
];

const HARM_ONLY_SIGNALS = [
  'airstrike',
  'attack',
  'bomb',
  'casualt',
  'cholera',
  'conflict',
  'dead',
  'death',
  'destroy',
  'drone',
  'epidemic',
  'explosion',
  'injured',
  'killed',
  'massacre',
  'military',
  'missile',
  'outbreak',
  'protest',
  'riot',
  'rocket',
  'strike',
  'violence',
  'war',
];

/** Conflict, catastrophe, and protest desk news — not repair without a clear outcome anchor. */
const NEGATIVE_NEWS_VETO =
  /\b(protest(?:ers|s)?|demonstration(?:s)?|march(?:es)? against|rally against|riot(?:ing|s)?|missile(?:s)?|rockets?|airstrike(?:s)?|drone strike(?:s)?|bombing(?:s)?|shelling|intercept(?:s|ed)? .{0,40}missile|fired at|war crime(?:s)?|invasion|siege(?:s)?|offensive(?:s)?|casualt(?:y|ies)|death toll|massacre|executed|sentenced to death|arrested for|charged with|sanctions? (?:on|against)|dispute(?:s)? over|crisis deepens|conflict enters|outbreak(?:s)?|epidemic|cholera|ebola|measles outbreak|cases (?:rise|surge|reported|top)|declares? (?:a |an )?(?:cholera|measles|ebola|outbreak|epidemic))\b/i;

/** Violence/casualty framing — reject unless a clear repair outcome is also present. */
const VIOLENCE_VETO =
  /\b(people have been killed|have been killed|were killed|was killed|killed in|death toll|massacre|airstrike|drone strike|bombing of|bombings|casualt|war crime)\b/i;

/** Diplomacy desk — never surface, even when signed or concrete. */
const DIPLOMATIC_PEACE_VETO =
  /\b(ceasefire|truce|peace (deal|agreement|treaty|talks|process|negotiation)|treaty|memorandum|reconciliation|sign(?:s|ed|ing)? (?:a |the )?(?:agreement|treaty|ceasefire|memorandum)|agree(?:s|d)? to (?:a )?(?:ceasefire|peace|truce)|release prisoners|prisoner swap|monitor a ceasefire|peace negotiations|accountability court)\b/i;

/** Immigration / border policy desk — not repair. */
const POLICY_DESK_VETO =
  /\b(asylum ban|border ban|migration ban|deportation policy|executive order.{0,48}(?:asylum|border|migration|deport))\b/i;

/** Active conflict zones — do not surface unless a strong material repair anchor exists. */
const ACTIVE_CONFLICT_ZONE =
  /\b(Gaza Strip|Gaza's|West Bank|Israeli forces|Hamas|Ukraine war|Russian invasion|South Africa v\. Israel)\b/i;

/** Humanitarian/tragedy lines in conflict that borrow repair vocabulary without demonstrated repair. */
const CONFLICT_HUMANITARIAN_TRAGEDY =
  /\b(famine is already|refused a request to bring|power plant stops|immense needs of people|trickle in the face|war crime|airstrike|death toll|killed in)\b/i;

/** Body recovery / capsizing desk — not uplift even when NGOs or rescue appear in the line. */
const BODY_RECOVERY_TRAGEDY =
  /\b(recovers? \d+ bodies|\d+ bodies (?:are|were) recovered|bodies (?:are|were) recovered).{0,96}(migrant|Libya|Mediterranean|capsiz|shipwreck|drown)/i;

/** Future tense / planning desk — not demonstrated repair without a strong outcome anchor. */
const INTENTION_ANNOUNCEMENT =
  /\b(announces? plans? to|proposes? to (?:build|launch|deploy)|will (?:launch|deploy|begin|open)|expected to (?:launch|open|begin)|set to (?:open|launch|begin)|intends to|scheduled to (?:launch|open)|planning to (?:build|launch|restore))\b/i;

const RECOGNITION_ANCHOR =
  /\b(Nobel Prize|awarded the Nobel|wins the Nobel|named a Nobel laureate)\b/i;

/** UN/security deployments framed as order-restoration — not repair. */
const SECURITY_MISSION_VETO =
  /\b(UN-backed security mission|security mission to restore order|police units arrive in Haiti)\b/i;

/** Early-phase vaccine desk lines without deployment outcomes. */
const VACCINE_DEVELOPMENT_DESK =
  /\b(vaccines? (?:are )?in development around the world|possible COVID-19 vaccine on \d+ people|at least \d+ vaccines for COVID-19 are in development)\b/i;

/** Personal violence / shooting recovery — not public repair signal. */
const PERSONAL_VIOLENCE_VETO =
  /\b(was shot|shot in the|shooting in the|robbery attempt)\b/i;

/** Calls for aid or corridors — not achieved humanitarian outcomes. */
const HUMANITARIAN_CALL_VETO =
  /\b(calls? for humanitarian corridors?|call for humanitarian corridors?|calls? for (?:a )?humanitarian corridor)\b/i;

/** Trade / foreign-minister desk announcements — not repair outcomes. */
const TRADE_DIPLOMACY_DESK_VETO =
  /\b(foreign minister.{0,48}announces that the European Union|European Union and Argentina, Brazil, Paraguay and Uruguay achieved a)\b/i;

/** Outcome-forward material repair — science, care, nature, culture, rebuild, rescue. */
const STRONG_REPAIR_ANCHOR =
  /\b(rebuilt|rebuilding|reopened|reopening|evacuat(ed|ion) (?:safely|to safety|successfully)|rescued|rescue workers?|survivors? (?:were|are|pulled|found|rescued)|recovery (?:efforts|continues)|aid (?:reaches|delivered|arrives)|relief (?:reaches|delivered|arrives)|breakthrough in treating|vaccine(?:s)? (?:reaches|delivered|approved|campaign)|outbreak (?:contained|declared over|ends)|cases (?:fall|drop|decline|plummet)|eradicat(?:e|ed|ion)|population (?:rebounds|recovers|has recovered)|species (?:rebounds|recover|return)|protected (?:area|reserve|wildlife)|clinical trial (?:succeeds|shows|finds)|patients (?:recover|improved|discharged)|museum reopens|library reopens|festival returns|Nobel Prize in (?:Physiology or Medicine|Chemistry|Physics)|awarded the Nobel Prize in (?:Physiology or Medicine|Chemistry))\b/i;

/** Organizational names that borrow repair vocabulary without describing repair. */
const BORROWED_REPAIR_NAME =
  /\b(peace government|peace movement|humanitarian affairs|emergency relief coordinator|relief coordinator)\b/i;

const REPAIR_THEMES = [
  {
    id: 'repair_after_rupture',
    label: 'Repair after rupture',
    words: ['rebuild', 'reconstruction', 'repair', 'restore', 'return', 'reopen', 'recover', 'recovery', 'relief'],
    weight: 2.2,
  },
  {
    id: 'protection_and_refuge',
    label: 'Protection and refuge',
    words: ['aid', 'humanitarian', 'rescue', 'evacuate', 'shelter', 'protect', 'safe', 'relief', 'support'],
    weight: 2,
  },
  {
    id: 'healing_and_medicine',
    label: 'Healing and medicine',
    words: [
      'medical',
      'health',
      'hospital',
      'vaccine',
      'treatment',
      'cure',
      'clinical',
      'trial',
      'breakthrough',
      'therapy',
      'patients',
      'eradicate',
      'recover',
      'recovered',
    ],
    weight: 2.4,
  },
  {
    id: 'peace_and_accountability',
    label: 'Peace and accountability',
    words: ['peace', 'ceasefire', 'agreement', 'treaty', 'reconciliation', 'court', 'justice', 'accountability', 'rights'],
    weight: 1.5,
  },
  {
    id: 'nature_returning',
    label: 'Nature returning',
    words: [
      'conservation',
      'wildlife',
      'forest',
      'reef',
      'climate',
      'restore',
      'protected',
      'environment',
      'species',
      'biodiversity',
      'reforest',
      'endangered',
    ],
    weight: 2.2,
  },
  {
    id: 'discovery_for_life',
    label: 'Discovery for life',
    words: [
      'discovery',
      'scientists',
      'researchers',
      'research',
      'breakthrough',
      'first',
      'launch',
      'mission',
      'technology',
      'innovation',
      'astronom',
      'spacecraft',
      'prototype',
      'patent',
      'engineers',
    ],
    weight: 2.3,
  },
  {
    id: 'culture_and_belonging',
    label: 'Culture and belonging',
    words: ['ceremony', 'festival', 'museum', 'artist', 'music', 'award', 'community', 'heritage', 'reopen', 'library', 'archive'],
    weight: 1.9,
  },
];

/** Talks and meetings about peace — not the same as repair already happening. */
const DIPLOMATIC_PROCESS =
  /\b(meets? with|met with|holds? talks|holding talks|to discuss|discuss efforts|working to secure|efforts to secure|seeks? to secure)\b/i;

const CONCRETE_DIPLOMATIC_OUTCOME =
  /\b(sign(s|ed)? (a|the)|agree(s|d)? to (facilitat|release|deliver|establish|implement)|release(s|d)? prisoners|memorandum|treaty signed|ceasefire (takes effect|begins|holds)|aid (reaches|delivered|arrives)|relief (reaches|delivered|arrives))\b/i;


function stripText(value) {
  return String(value || '')
    .replace(/\[[^\]]+\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function countWordHits(text, words) {
  return words.reduce((sum, word) => {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`\\b${escaped}(?:s|es)?\\b`, 'i');
    return sum + (re.test(text) ? 1 : 0);
  }, 0);
}

function getRepairThemeScores(textValue) {
  const text = String(textValue || '').toLowerCase();
  return REPAIR_THEMES
    .map((theme) => {
      const count = countWordHits(text, theme.words);
      return {
        id: theme.id,
        label: theme.label,
        count,
        score: count * theme.weight,
      };
    })
    .filter((theme) => theme.count > 0)
    .sort((a, b) => b.score - a.score);
}

function isDiplomaticProcessOnly(raw) {
  return DIPLOMATIC_PROCESS.test(raw) && !CONCRETE_DIPLOMATIC_OUTCOME.test(raw);
}


function selectionScoreForItem(item) {
  const themeId = item.repairTheme?.id || '';
  let score = item.repairScore;
  if (UPLIFT_THEME_IDS.includes(themeId)) score *= 1.45;
  if (item.diplomaticProcessOnly) score *= 0.12;
  return score;
}

/**
 * @param {string} textValue
 * @returns {{ code: string, reason: string } | null}
 */
export function explainRepairRejection(textValue) {
  const raw = String(textValue || '').trim();
  if (raw.length < 45) {
    return { code: 'too_short', reason: 'Line shorter than minimum editorial length' };
  }
  if (raw.length > 320) {
    return { code: 'too_long', reason: 'Line longer than maximum editorial length' };
  }
  if (/^edit\b/i.test(raw)) {
    return { code: 'noise', reason: 'Navigation or edit link noise' };
  }

  const text = raw.toLowerCase();
  const repairHits = countWordHits(text, REPAIR_SIGNALS);
  const harmHits = countWordHits(text, HARM_ONLY_SIGNALS);
  const repairThemeScores = getRepairThemeScores(text);
  const themeScore = repairThemeScores.reduce((sum, theme) => sum + theme.score, 0);
  const topThemeId = repairThemeScores[0]?.id || '';
  const score = themeScore + repairHits * 1.8 - harmHits * 1.15;
  const plainHarm = harmHits > 0 && repairHits === 0;
  const violenceVeto = VIOLENCE_VETO.test(raw);
  const negativeNewsVeto = NEGATIVE_NEWS_VETO.test(raw);
  const diplomaticPeaceVeto = DIPLOMATIC_PEACE_VETO.test(raw);
  const strongRepairAnchor = STRONG_REPAIR_ANCHOR.test(raw);
  const borrowedRepairName = BORROWED_REPAIR_NAME.test(raw);
  const harmDominant = harmHits > 0 && (harmHits >= repairHits || themeScore < harmHits * 1.5);
  const diplomaticProcessOnly = isDiplomaticProcessOnly(raw);
  const policyDeskVeto = POLICY_DESK_VETO.test(raw);
  const conflictZone = ACTIVE_CONFLICT_ZONE.test(raw);
  const conflictHumanitarianTragedy = CONFLICT_HUMANITARIAN_TRAGEDY.test(raw);
  const bodyRecoveryTragedy = BODY_RECOVERY_TRAGEDY.test(raw);
  const allowedTheme = ALLOWED_REPAIR_THEME_IDS.includes(topThemeId);
  const upliftTheme = UPLIFT_THEME_IDS.includes(topThemeId);
  const meaningfulRepair =
    strongRepairAnchor
    || (upliftTheme && themeScore >= 2.4 && harmHits === 0 && repairHits >= 1)
    || (allowedTheme && themeScore >= 4.4 && harmHits === 0 && repairHits >= 2);

  if (policyDeskVeto) {
    return { code: 'policy_desk_veto', reason: 'Border, asylum, or migration policy desk' };
  }
  if (diplomaticPeaceVeto) {
    return { code: 'diplomatic_peace_veto', reason: 'Ceasefire, treaty, or diplomacy desk' };
  }
  if (negativeNewsVeto && !strongRepairAnchor) {
    return { code: 'negative_news_veto', reason: 'Conflict, catastrophe, or protest desk framing' };
  }
  if (violenceVeto && !strongRepairAnchor) {
    return { code: 'violence_veto', reason: 'Violence or casualty framing without repair outcome' };
  }
  if (conflictHumanitarianTragedy && !strongRepairAnchor) {
    return { code: 'conflict_humanitarian_veto', reason: 'Conflict-zone tragedy with borrowed relief language' };
  }
  if (bodyRecoveryTragedy && !strongRepairAnchor) {
    return { code: 'body_recovery_tragedy', reason: 'Body recovery or shipwreck tragedy with borrowed rescue language' };
  }
  if (INTENTION_ANNOUNCEMENT.test(raw) && !STRONG_REPAIR_ANCHOR.test(raw)) {
    return { code: 'intention_announcement', reason: 'Plan or future promise without demonstrated outcome' };
  }
  if (SECURITY_MISSION_VETO.test(raw)) {
    return { code: 'security_mission_veto', reason: 'Security deployment or order-restoration mission' };
  }
  if (VACCINE_DEVELOPMENT_DESK.test(raw) && !STRONG_REPAIR_ANCHOR.test(raw)) {
    return { code: 'vaccine_development_desk', reason: 'Vaccine research desk without deployed outcome' };
  }
  if (PERSONAL_VIOLENCE_VETO.test(raw) && !STRONG_REPAIR_ANCHOR.test(raw)) {
    return { code: 'personal_violence_veto', reason: 'Personal violence or shooting story' };
  }
  if (HUMANITARIAN_CALL_VETO.test(raw)) {
    return { code: 'humanitarian_call_veto', reason: 'Request for humanitarian access, not demonstrated relief' };
  }
  if (TRADE_DIPLOMACY_DESK_VETO.test(raw)) {
    return { code: 'trade_diplomacy_desk_veto', reason: 'Trade or diplomatic announcement without repair outcome' };
  }
  if (conflictZone && !strongRepairAnchor) {
    return { code: 'conflict_zone_veto', reason: 'Active conflict zone without demonstrated repair outcome' };
  }
  if (repairHits === 0) {
    return { code: 'no_repair_signals', reason: 'No repair vocabulary in line' };
  }
  if (plainHarm) {
    return { code: 'harm_only', reason: 'Harm vocabulary without repair signals' };
  }
  if (diplomaticProcessOnly) {
    return { code: 'diplomatic_process_only', reason: 'Talks or meetings without concrete repair outcome' };
  }
  if (!allowedTheme) {
    return {
      code: 'theme_not_eligible',
      reason: topThemeId ? `Primary theme “${topThemeId}” is not eligible` : 'No eligible repair theme matched',
    };
  }
  if (!meaningfulRepair) {
    return { code: 'weak_evidence', reason: 'Eligible theme but insufficient demonstrated repair evidence' };
  }
  if (harmDominant && !strongRepairAnchor) {
    return { code: 'harm_dominant', reason: 'Harm vocabulary outweighs repair evidence' };
  }
  if (borrowedRepairName && !strongRepairAnchor && harmHits > 0) {
    return { code: 'borrowed_repair_name', reason: 'Institutional relief name without material repair' };
  }
  if (score <= 0) {
    return { code: 'low_score', reason: 'Composite editorial score is not positive' };
  }
  return { code: 'editorial_gate', reason: 'Did not pass final keep gate' };
}

export function classifyRepairText(textValue) {
  const raw = String(textValue || '');
  const text = raw.toLowerCase();
  const repairHits = countWordHits(text, REPAIR_SIGNALS);
  const harmHits = countWordHits(text, HARM_ONLY_SIGNALS);
  const repairThemeScores = getRepairThemeScores(text);
  const themeScore = repairThemeScores.reduce((sum, theme) => sum + theme.score, 0);
  const topThemeId = repairThemeScores[0]?.id || '';
  const score = themeScore + repairHits * 1.8 - harmHits * 1.15;
  const plainHarm = harmHits > 0 && repairHits === 0;
  const violenceVeto = VIOLENCE_VETO.test(raw);
  const negativeNewsVeto = NEGATIVE_NEWS_VETO.test(raw);
  const diplomaticPeaceVeto = DIPLOMATIC_PEACE_VETO.test(raw);
  const strongRepairAnchor = STRONG_REPAIR_ANCHOR.test(raw);
  const borrowedRepairName = BORROWED_REPAIR_NAME.test(raw);
  const harmDominant = harmHits > 0 && (harmHits >= repairHits || themeScore < harmHits * 1.5);
  const diplomaticProcessOnly = isDiplomaticProcessOnly(raw);
  const policyDeskVeto = POLICY_DESK_VETO.test(raw);
  const conflictZone = ACTIVE_CONFLICT_ZONE.test(raw);
  const conflictHumanitarianTragedy = CONFLICT_HUMANITARIAN_TRAGEDY.test(raw);
  const bodyRecoveryTragedy = BODY_RECOVERY_TRAGEDY.test(raw);
  const intentionAnnouncement = INTENTION_ANNOUNCEMENT.test(raw);
  const securityMissionVeto = SECURITY_MISSION_VETO.test(raw);
  const vaccineDevelopmentDesk = VACCINE_DEVELOPMENT_DESK.test(raw);
  const personalViolenceVeto = PERSONAL_VIOLENCE_VETO.test(raw);
  const humanitarianCallVeto = HUMANITARIAN_CALL_VETO.test(raw);
  const tradeDiplomacyDeskVeto = TRADE_DIPLOMACY_DESK_VETO.test(raw);
  const allowedTheme = ALLOWED_REPAIR_THEME_IDS.includes(topThemeId);
  const upliftTheme = UPLIFT_THEME_IDS.includes(topThemeId);
  const meaningfulRepair =
    strongRepairAnchor
    || (upliftTheme && themeScore >= 2.4 && harmHits === 0 && repairHits >= 1)
    || (allowedTheme && themeScore >= 4.4 && harmHits === 0 && repairHits >= 2);
  const keep =
    repairHits > 0 &&
    allowedTheme &&
    meaningfulRepair &&
    !plainHarm &&
    !diplomaticProcessOnly &&
    !diplomaticPeaceVeto &&
    !negativeNewsVeto &&
    !policyDeskVeto &&
    score > 0 &&
    !(violenceVeto && !strongRepairAnchor) &&
    !(harmDominant && !strongRepairAnchor) &&
    !(borrowedRepairName && !strongRepairAnchor && harmHits > 0) &&
    !(conflictZone && !strongRepairAnchor) &&
    !(conflictHumanitarianTragedy && !strongRepairAnchor) &&
    !(bodyRecoveryTragedy && !strongRepairAnchor) &&
    !(intentionAnnouncement && !strongRepairAnchor) &&
    !securityMissionVeto &&
    !(vaccineDevelopmentDesk && !strongRepairAnchor) &&
    !(personalViolenceVeto && !strongRepairAnchor) &&
    !humanitarianCallVeto &&
    !tradeDiplomacyDeskVeto;
  const classified = {
    repairHits,
    harmHits,
    repairThemeScores,
    repairTheme: repairThemeScores[0] || null,
    repairScore: score,
    diplomaticProcessOnly,
    keep,
  };
  return { ...classified, selectionScore: selectionScoreForItem(classified) };
}

