/**
 * Detects whether a user query requires real-time / recently updated web information
 * via Gemini's Google Search grounding tool.
 *
 * Preserves normal Gemini generation for pure coding, mathematics, creative writing,
 * and evergreen general knowledge while reliably catching current-affairs,
 * political officeholders, leadership transitions, and recent events.
 */

const TEMPORAL_PATTERNS = [
  /\b(today|tonight|yesterday|right now|current|currently|present|at present|as of now|incumbent|this week|this month|this year|nowadays)\b/i,
  /\b(latest|newest|most recent|recently|up[- ]to[- ]date|breaking|live|ongoing|upcoming|new)\b/i,
  /\b(2025|2026|2027|2028|2029|2030)\b/,
  /\b(news|headlines|current affairs|update|updates|announced|launched|released|resign|resigned|resigning|sworn in|appointed|elected|step down|stepped down|assumed office|took office|oath)\b/i,
  /\b(weather|forecast|temperature|aqi|stock price|share price|exchange rate|bitcoin price|gold rate|petrol price|inflation|gdp|repo rate)\b/i,
  /\b(score|match result|standings|world cup|ipl|olympics|election|elections|poll|winner|results)\b/i,
];

const OFFICE_TITLES =
  '(?:deputy\\s+chief\\s+minister|chief\\s+minister|deputy\\s+cm|cm|prime\\s+minister|pm|vice\\s+president|president|governor|lieutenant\\s+governor|chief\\s+justice|cji|speaker|home\\s+minister|finance\\s+minister|defence\\s+minister|defense\\s+minister|external\\s+affairs\\s+minister|minister|ceo|cfo|cto|chairman|chairperson|director|mayor|chancellor|rbi\\s+governor|secretary|ambassador|cabinet|mp|mla|head\\s+of\\s+(?:state|government))';

const OFFICE_AND_POSITION_PATTERNS = [
  new RegExp(
    `\\bwho\\s+(?:is|are)\\s+(?:the\\s+)?(?:current\\s+|present\\s+|new\\s+|incumbent\\s+|acting\\s+)?(?:[a-z]+(?:'s)?\\s+){0,3}${OFFICE_TITLES}\\b`,
    'i'
  ),
  new RegExp(
    `\\b(?:current|present|incumbent|new|serving)\\s+(?:[a-z]+\\s+){0,2}${OFFICE_TITLES}\\b`,
    'i'
  ),
  new RegExp(`\\b${OFFICE_TITLES}\\s+(?:of|for)\\s+[a-z]+`, 'i'),
  /\bwho\s+(?:leads|runs|heads|governs|is\s+leading|is\s+heading|is\s+governing)\b/i,
];

const LEADERSHIP_TRANSITION_PATTERNS = [
  /\bwhen\s+did\s+.{2,60}\b(?:become|assume|take\s+office|get\s+sworn|resign|step\s+down|leave)\b/i,
  /\b(?:did|has|have)\s+.{2,60}\b(?:resign|step\s+down|leave\s+office|become|assume\s+office|take\s+oath|get\s+sworn)\b/i,
  new RegExp(
    `\\bwho\\s+(?:was|were)\\s+(?:the\\s+)?(?:[a-z]+\\s+){0,3}${OFFICE_TITLES}\\s+(?:before|after|prior\\s+to|preceding|succeeding)\\b`,
    'i'
  ),
  /\bwho\s+(?:replaced|succeeded|preceded)\b/i,
  new RegExp(
    `\\b(?:former|previous|ex[- ]|outgoing|incoming)\\s+(?:[a-z]+\\s+){0,2}${OFFICE_TITLES}\\b`,
    'i'
  ),
  /\b(?:resignation|swearing[- ]in|oath[- ]taking|cabinet\s+reshuffle|power\s+transition|leadership\s+change)\b/i,
];

const TECH_VERSION_PATTERNS = [
  /\b(latest|current|newest|stable)\s+(version|release|build|sdk|model|update)\s+(of|for)\b/i,
  /\b(release date|changelog|pricing|api limits|benchmarks)\s+(of|for)\b/i,
];

const PURE_NON_REALTIME_PATTERNS = [
  /^(write|generate|debug|refactor|fix|optimize|convert|translate)\s+(a |an |the |this |my )?(code|function|script|component|class|algorithm|sql|regex|poem|story|essay|email|letter|cover letter)/i,
  /^(solve|calculate|compute|integrate|differentiate|factor|simplify|prove)\b/i,
];

const FOLLOWUP_PATTERNS = [
  /^(and |what about |how about |when did |where is |who replaced |who was |who is |since when|is that still|are they still|how long|what portfolios|which party|more details|sources\??)/i,
];

/**
 * @param {string} message - Current user message
 * @param {Array} history - Previous messages in the conversation
 * @returns {{ shouldSearch: boolean, reason: string }}
 */
export function detectRealtimeIntent(message = '', history = []) {
  const text = (message || '').trim();
  if (!text) return { shouldSearch: false, reason: 'empty' };

  // 1. Leadership & political officeholder queries (current or incumbent)
  if (OFFICE_AND_POSITION_PATTERNS.some((rx) => rx.test(text))) {
    return { shouldSearch: true, reason: 'office_or_leadership' };
  }

  // 2. Leadership transitions, predecessors, successors, and tenure dates
  if (LEADERSHIP_TRANSITION_PATTERNS.some((rx) => rx.test(text))) {
    return { shouldSearch: true, reason: 'leadership_transition' };
  }

  // 3. Technology releases, versions, pricing, or changelogs
  if (TECH_VERSION_PATTERNS.some((rx) => rx.test(text))) {
    return { shouldSearch: true, reason: 'tech_release_or_pricing' };
  }

  // 4. Preserve fast standard Gemini responses for pure coding/math/creative tasks
  const hasTemporal = TEMPORAL_PATTERNS.some((rx) => rx.test(text));
  if (!hasTemporal && PURE_NON_REALTIME_PATTERNS.some((rx) => rx.test(text))) {
    return { shouldSearch: false, reason: 'evergreen_task' };
  }

  // 5. General temporal / current affairs / news / live data markers
  if (hasTemporal) {
    return { shouldSearch: true, reason: 'temporal_or_current_events' };
  }

  // 6. Context-aware follow-up inside a grounded conversation
  const lastAssistant = [...history].reverse().find((m) => m.role === 'assistant');
  if (
    lastAssistant?.metadata?.grounded &&
    text.length < 140 &&
    FOLLOWUP_PATTERNS.some((rx) => rx.test(text))
  ) {
    return { shouldSearch: true, reason: 'grounded_followup' };
  }

  return { shouldSearch: false, reason: 'general_knowledge' };
}
