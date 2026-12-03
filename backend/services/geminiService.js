import { GoogleGenAI } from '@google/genai';
import { detectRealtimeIntent } from './realtimeDetector.js';

function getCurrentDateContext() {
  const now = new Date();
  const iso = now.toISOString().split('T')[0];
  const readable = now.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
  return { iso, readable };
}

export function buildSystemInstruction(useSearch = false) {
  const { iso, readable } = getCurrentDateContext();

  const coreInstruction = `You are Chitti AI, an intelligent, helpful, and articulate personal AI assistant.
Current date: ${readable} (${iso}).

CORE GUIDELINES:
- Provide clear, accurate, well-structured, and thoughtful responses across programming, mathematics, science, writing, career guidance, creative brainstorming, history, and current affairs.
- Use clean Markdown formatting (headings, bullet lists, tables, and fenced code blocks with language tags) whenever it improves readability.
- When writing code, provide complete, clean, idiomatic examples with concise explanations.
- Always be aware of today's date (${iso}). Distinguish clearly between historical/former officeholders and current/incumbent officeholders, and recognize leadership transitions and recent changes.
- Never blindly trust older training knowledge when asked about current officeholders, recent events, or facts that change over time.
- If you do not have verified current information for a time-sensitive fact, explicitly communicate uncertainty rather than presenting outdated information as current.`;

  if (!useSearch) {
    return coreInstruction;
  }

  return `${coreInstruction}

REAL-TIME WEB GROUNDING RULES (Google Search enabled on ${iso}):
- You have live Google Search grounding enabled for this turn. Always retrieve and rely on the most recent verified search results rather than older pre-training memory.
- Prioritize official government websites (e.g., .gov, .gov.in, .nic.in, kar.nic.in, karnataka.gov.in, pmindia.gov.in, presidentofindia.gov.in, pib.gov.in, newsonair.gov.in), official institutional portals, and reliable, established news organizations.
- Clearly distinguish PAST/HISTORICAL information from CURRENT information:
  * State who currently holds the office today (as of ${iso}) and when they assumed office.
  * When a leadership transition occurred, explicitly distinguish the former officeholder and their term dates from the current incumbent.
- NEVER confidently present outdated information as current.
- If the retrieved search results are missing, conflicting, or insufficient to verify the current status as of ${iso}, explicitly state what could and could not be verified.
- Keep your response concise, factual, and well-structured; clickable source citations will be rendered below your response.`;
}

const ALLOWED_MODELS = new Set([
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-3-flash-preview',
]);

// Map retired Gemini model IDs (e.g. from older saved conversations) to active equivalents
const LEGACY_MODEL_MAP = {
  'gemini-2.0-flash': 'gemini-2.5-flash-lite',
  'gemini-2.5-pro': 'gemini-3-flash-preview',
};

// Gemini models supporting native Google Search grounding via tools: [{ googleSearch: {} }]
const SEARCH_SUPPORTED_MODELS = new Set([
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-3-flash-preview',
]);

// Priority Tier 1: Official government, constitutional, legislative & public broadcast portals
const OFFICIAL_GOV_PATTERNS = [
  /\.gov(\.[a-z]{2})?$/i,
  /\.nic\.in$/i,
  /\.gov\.in$/i,
  /(pmindia\.gov\.in|presidentofindia\.gov\.in|pib\.gov\.in|india\.gov\.in|eci\.gov\.in|newsonair\.gov\.in|kla\.kar\.nic\.in|karnataka\.gov\.in|rbi\.org\.in|sansad\.in|parliament\.uk|whitehouse\.gov|un\.org|who\.int)$/i,
];

// Priority Tier 2: Established, reliable news & encyclopedic reference sources
const RELIABLE_NEWS_PATTERNS = [
  /(reuters\.com|apnews\.com|bbc\.com|bbc\.co\.uk|thehindu\.com|indianexpress\.com|hindustantimes\.com|deccanherald\.com|timesofindia\.indiatimes\.com|ndtv\.com|livemint\.com|ptinews\.com|ani\.in|wikipedia\.org|britannica\.com)$/i,
];

let aiClient = null;

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({ apiKey });
  }
  return aiClient;
}

export function resolveModel(requestedModel) {
  if (requestedModel && LEGACY_MODEL_MAP[requestedModel]) {
    return LEGACY_MODEL_MAP[requestedModel];
  }
  if (requestedModel && ALLOWED_MODELS.has(requestedModel)) {
    return requestedModel;
  }
  return process.env.GEMINI_DEFAULT_MODEL || 'gemini-2.5-flash';
}

function buildContents(history = [], currentPrompt) {
  const contents = history
    .filter((msg) => msg && msg.content && msg.content.trim())
    .map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    }));

  if (currentPrompt) {
    contents.push({
      role: 'user',
      parts: [{ text: currentPrompt }],
    });
  }

  return contents;
}

function getSourceReliabilityScore(domain = '', title = '') {
  const target = `${domain} ${title}`.toLowerCase();
  if (OFFICIAL_GOV_PATTERNS.some((rx) => rx.test(domain) || rx.test(target))) {
    return 3; // Official government / constitutional source
  }
  if (RELIABLE_NEWS_PATTERNS.some((rx) => rx.test(domain) || rx.test(target))) {
    return 2; // Established news / reference source
  }
  if (/\.edu(\.[a-z]{2})?$|\.org$/i.test(domain)) {
    return 1; // Academic / non-profit source
  }
  return 0;
}

/**
 * Extracts, deduplicates, and prioritizes official government & reliable news sources
 * from Gemini's native groundingMetadata.
 */
export function extractGroundingMetadata(candidateOrResponse) {
  const candidate =
    candidateOrResponse?.candidates?.[0] || candidateOrResponse;
  const meta = candidate?.groundingMetadata;

  if (!meta) {
    return { sources: [], searchQueries: [] };
  }

  const searchQueries = Array.isArray(meta.webSearchQueries)
    ? meta.webSearchQueries.filter(Boolean)
    : [];

  const chunks = Array.isArray(meta.groundingChunks) ? meta.groundingChunks : [];
  const seen = new Set();
  const scoredSources = [];

  for (const chunk of chunks) {
    const web = chunk?.web;
    if (!web?.uri) continue;
    const url = web.uri.trim();
    if (seen.has(url)) continue;
    seen.add(url);

    let domain = '';
    try {
      domain = new URL(url).hostname.replace(/^www\./, '');
    } catch {
      domain = web.title || 'source';
    }

    const title = (web.title || domain).trim();
    const score = getSourceReliabilityScore(domain, title);
    const isOfficial = score >= 3;

    scoredSources.push({
      score,
      source: {
        title,
        url,
        domain,
        isOfficial,
      },
    });
  }

  // Sort official government portals first, then reliable news, then general sources
  scoredSources.sort((a, b) => b.score - a.score);

  return {
    sources: scoredSources.slice(0, 8).map((item) => item.source),
    searchQueries,
  };
}

/**
 * Non-streaming response generation with automatic Google Search grounding.
 */
export async function generateChatResponse({ history, message, model }) {
  const ai = getClient();
  const targetModel = resolveModel(model);
  const contents = buildContents(history, message);

  const { shouldSearch, reason } = detectRealtimeIntent(message, history);
  const useSearch = shouldSearch && SEARCH_SUPPORTED_MODELS.has(targetModel);

  const config = {
    systemInstruction: buildSystemInstruction(useSearch),
    temperature: useSearch ? 0.2 : 0.7,
    ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
  };

  const response = await ai.models.generateContent({
    model: targetModel,
    contents,
    config,
  });

  const text = response.text || '';
  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }

  const grounding = useSearch
    ? extractGroundingMetadata(response)
    : { sources: [], searchQueries: [] };

  return {
    text,
    model: targetModel,
    grounded: useSearch,
    groundingVerified:
      useSearch &&
      (grounding.sources.length > 0 || grounding.searchQueries.length > 0),
    detectionReason: reason,
    sources: grounding.sources,
    searchQueries: grounding.searchQueries,
  };
}

/**
 * Streaming response generation with automatic Google Search grounding.
 */
export async function generateChatStream({ history, message, model }) {
  const ai = getClient();
  const targetModel = resolveModel(model);
  const contents = buildContents(history, message);

  const { shouldSearch, reason } = detectRealtimeIntent(message, history);
  const useSearch = shouldSearch && SEARCH_SUPPORTED_MODELS.has(targetModel);

  const config = {
    systemInstruction: buildSystemInstruction(useSearch),
    temperature: useSearch ? 0.2 : 0.7,
    ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
  };

  const stream = await ai.models.generateContentStream({
    model: targetModel,
    contents,
    config,
  });

  return { stream, model: targetModel, grounded: useSearch, reason };
}

/**
 * Generates a concise 3-5 word title from the first user query.
 */
export async function generateConversationTitle(firstMessage) {
  try {
    const ai = getClient();
    const targetModel = resolveModel('gemini-2.5-flash');
    const response = await ai.models.generateContent({
      model: targetModel,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Generate a concise 3 to 5 word title summarizing this user message. Return ONLY the plain title with no quotes, no punctuation at the end, and no markdown:\n\n"${firstMessage.slice(0, 300)}"`,
            },
          ],
        },
      ],
      config: {
        temperature: 0.4,
        maxOutputTokens: 24,
      },
    });
    const raw = (response.text || '').trim().replace(/^["']|["']$/g, '').replace(/\.$/, '');
    if (raw) return raw.slice(0, 80);
  } catch (err) {
    console.warn('Title generation fallback used:', err.message);
  }
  const fallback = firstMessage.trim().split(/\s+/).slice(0, 6).join(' ');
  return fallback.length > 50 ? `${fallback.slice(0, 50)}...` : fallback || 'New Conversation';
}
