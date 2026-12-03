import {
  generateChatResponse as defaultGeminiResponse,
  generateChatStream as defaultGeminiStream,
  generateConversationTitle as defaultGeminiTitle,
  resolveModel as resolveGeminiModel,
} from './geminiService.js';
import {
  generateGroqResponse as defaultGroqResponse,
  generateGroqStream as defaultGroqStream,
  generateGroqTitle as defaultGroqTitle,
  isGroqModel,
} from './groqService.js';
import { detectRealtimeIntent } from './realtimeDetector.js';

export function resolveModel(requestedModel) {
  if (isGroqModel(requestedModel)) {
    return requestedModel.trim();
  }
  return resolveGeminiModel(requestedModel);
}

export function resolveProviderForModel(model, explicitProvider = 'auto') {
  if (explicitProvider === 'groq' || explicitProvider === 'gemini') {
    return explicitProvider;
  }
  return isGroqModel(model) ? 'groq' : 'auto';
}

const NON_RETRYABLE_STATUS_CODES = new Set([400, 404, 422]);
const RETRYABLE_STATUS_CODES = new Set([429, 500, 502, 503, 504]);

const RETRYABLE_MESSAGE_PATTERNS = [
  /resource_exhausted/i,
  /rate\s*limit/i,
  /too\s*many\s*requests/i,
  /\bquota\b/i,
  /\b429\b/,
  /\bunavailable\b/i,
  /\boverloaded\b/i,
  /high\s*demand/i,
  /deadline_exceeded/i,
  /service\s*unavailable/i,
  /bad\s*gateway/i,
  /gateway\s*timeout/i,
  /fetch\s*failed/i,
  /network\s*error/i,
  /socket\s*hang\s*up/i,
  /empty\s*response/i,
];

const RETRYABLE_NETWORK_CODES = new Set([
  'ECONNRESET',
  'ETIMEDOUT',
  'ECONNREFUSED',
  'ENOTFOUND',
  'EAI_AGAIN',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
]);

/**
 * Strips any accidental API key strings and unwraps JSON error payloads before logging or returning errors.
 */
export function sanitizeErrorMessage(errOrMsg) {
  let raw = typeof errOrMsg === 'string' ? errOrMsg : errOrMsg?.message || 'Unknown error';
  if (raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.error?.message) {
        raw = parsed.error.message;
      } else if (parsed?.message) {
        raw = parsed.message;
      }
    } catch {
      // Keep original message if not valid JSON
    }
  }
  return raw
    .replace(/gsk_[A-Za-z0-9_-]+/g, '[REDACTED_KEY]')
    .replace(/AIza[A-Za-z0-9_-]+/g, '[REDACTED_KEY]');
}

function extractStatusCode(error) {
  const candidates = [
    error?.statusCode,
    error?.status,
    error?.code,
    error?.cause?.statusCode,
    error?.cause?.status,
  ];
  for (const val of candidates) {
    const num = Number(val);
    if (Number.isInteger(num) && num >= 100 && num <= 599) {
      return num;
    }
  }
  return null;
}

/**
 * Determines whether a Gemini failure is eligible for automatic Groq fallback.
 * Never retries ordinary user validation errors or invalid request errors (400/404/422).
 */
export function isEligibleForFallback(error) {
  if (!error || error.name === 'AbortError') return false;

  const statusCode = extractStatusCode(error);
  if (statusCode && NON_RETRYABLE_STATUS_CODES.has(statusCode)) {
    return false;
  }

  const msg = String(error?.message || '');
  if (/invalid_argument|invalid\s+request|malformed|required/i.test(msg)) {
    return false;
  }

  if (statusCode && RETRYABLE_STATUS_CODES.has(statusCode)) {
    return true;
  }

  const errCode = String(error?.code || error?.cause?.code || '');
  if (RETRYABLE_NETWORK_CODES.has(errCode)) {
    return true;
  }

  const statusText = String(error?.status || '');
  if (/^(RESOURCE_EXHAUSTED|UNAVAILABLE|DEADLINE_EXCEEDED|INTERNAL)$/i.test(statusText)) {
    return true;
  }

  return RETRYABLE_MESSAGE_PATTERNS.some((rx) => rx.test(msg));
}

function buildCombinedProviderError(geminiError, groqError) {
  const status = extractStatusCode(groqError) || extractStatusCode(geminiError) || 503;
  const err = new Error(
    `Both Gemini and fallback Groq providers are currently unavailable. Gemini: ${sanitizeErrorMessage(
      geminiError
    )} | Groq: ${sanitizeErrorMessage(groqError)}`
  );
  err.statusCode = status >= 400 && status < 600 ? status : 503;
  return err;
}

function buildGroundedUnavailableError(geminiError) {
  const status = extractStatusCode(geminiError) || 503;
  const err = new Error(
    status === 429
      ? 'Gemini rate limit reached while running real-time web search. Grounded queries require Gemini search and cannot fall back to ungrounded providers right now. Please try again shortly.'
      : `Real-time web search via Gemini failed: ${sanitizeErrorMessage(geminiError)}`
  );
  err.statusCode = status;
  return err;
}

/**
 * Creates a provider orchestrator. Supports dependency injection for deterministic testing.
 */
export function createAIProviderService(deps = {}) {
  const geminiResponse = deps.geminiResponse || defaultGeminiResponse;
  const geminiStream = deps.geminiStream || defaultGeminiStream;
  const geminiTitle = deps.geminiTitle || defaultGeminiTitle;
  const groqResponse = deps.groqResponse || defaultGroqResponse;
  const groqStream = deps.groqStream || defaultGroqStream;
  const groqTitle = deps.groqTitle || defaultGroqTitle;

  async function generateAIResponse({ history = [], message, model, provider = 'auto' }) {
    const effectiveProvider = resolveProviderForModel(model, provider);

    if (effectiveProvider === 'groq') {
      const res = await groqResponse({ history, message, model });
      return { ...res, fallbackUsed: false };
    }

    const { shouldSearch } = detectRealtimeIntent(message, history);

    try {
      const res = await geminiResponse({ history, message, model });
      return {
        ...res,
        provider: 'gemini',
        fallbackUsed: false,
      };
    } catch (geminiError) {
      if (effectiveProvider === 'gemini' || !isEligibleForFallback(geminiError)) {
        throw geminiError;
      }

      // Preserve Requirement 5: keep grounded current-info queries on the Gemini search path.
      // If a Gemini model hits search quota/transient 503, retry with search-capable gemini-2.5-flash-lite before failing.
      if (shouldSearch) {
        const resolved = resolveModel(model);
        if (resolved !== 'gemini-2.5-flash-lite') {
          try {
            const searchRes = await geminiResponse({
              history,
              message,
              model: 'gemini-2.5-flash-lite',
            });
            return {
              ...searchRes,
              provider: 'gemini',
              fallbackUsed: false,
            };
          } catch (searchRetryErr) {
            throw buildGroundedUnavailableError(searchRetryErr);
          }
        }
        throw buildGroundedUnavailableError(geminiError);
      }

      console.warn(
        `[AI Provider] Gemini failed (${sanitizeErrorMessage(geminiError)}). Falling back to Groq.`
      );

      try {
        const res = await groqResponse({ history, message });
        return {
          ...res,
          fallbackUsed: true,
        };
      } catch (groqError) {
        throw buildCombinedProviderError(geminiError, groqError);
      }
    }
  }

  /**
   * Primes the underlying async stream until the first meaningful chunk (or completion)
   * so pre-output rate limits / transient errors can fall back to Groq before any SSE
   * meta or chunk events are emitted, preventing duplicate responses.
   */
  async function openAndPrimeStream(openFn, args) {
    const result = await openFn(args);
    const iterator = result.stream[Symbol.asyncIterator]();
    const buffered = [];

    while (true) {
      const step = await iterator.next();
      if (step.done) {
        if (buffered.length === 0) {
          throw new Error(`${result.provider || 'Provider'} returned an empty response.`);
        }
        break;
      }
      buffered.push(step.value);
      if (step.value?.text) {
        break;
      }
    }

    async function* replayingStream() {
      for (const item of buffered) {
        yield item;
      }
      while (true) {
        const next = await iterator.next();
        if (next.done) break;
        yield next.value;
      }
    }

    return {
      ...result,
      stream: replayingStream(),
    };
  }

  async function generateAIStream({ history = [], message, model, signal, provider = 'auto' }) {
    const effectiveProvider = resolveProviderForModel(model, provider);

    if (effectiveProvider === 'groq') {
      const res = await openAndPrimeStream(groqStream, { history, message, model, signal });
      return { ...res, fallbackUsed: false };
    }

    const { shouldSearch } = detectRealtimeIntent(message, history);

    try {
      const res = await openAndPrimeStream(geminiStream, { history, message, model });
      return {
        ...res,
        provider: 'gemini',
        fallbackUsed: false,
      };
    } catch (geminiError) {
      if (
        signal?.aborted ||
        effectiveProvider === 'gemini' ||
        !isEligibleForFallback(geminiError)
      ) {
        throw geminiError;
      }

      if (shouldSearch) {
        const resolved = resolveModel(model);
        if (resolved !== 'gemini-2.5-flash-lite') {
          try {
            const searchStreamRes = await openAndPrimeStream(geminiStream, {
              history,
              message,
              model: 'gemini-2.5-flash-lite',
            });
            return {
              ...searchStreamRes,
              provider: 'gemini',
              fallbackUsed: false,
            };
          } catch (searchRetryErr) {
            throw buildGroundedUnavailableError(searchRetryErr);
          }
        }
        throw buildGroundedUnavailableError(geminiError);
      }

      console.warn(
        `[AI Provider] Gemini stream failed before output (${sanitizeErrorMessage(
          geminiError
        )}). Falling back to Groq.`
      );

      try {
        const res = await openAndPrimeStream(groqStream, { history, message, signal });
        return {
          ...res,
          fallbackUsed: true,
        };
      } catch (groqError) {
        throw buildCombinedProviderError(geminiError, groqError);
      }
    }
  }

  async function generateConversationTitle(firstMessage, { preferGroq = false } = {}) {
    if (!preferGroq) {
      try {
        const title = await geminiTitle(firstMessage);
        if (title && title !== 'New Conversation') {
          return title;
        }
      } catch {
        // Fall through to Groq title generation
      }
    }

    try {
      const groqTitleText = await groqTitle(firstMessage);
      if (groqTitleText) return groqTitleText;
    } catch {
      // Fall through to deterministic snippet
    }

    const fallback = firstMessage.trim().split(/\s+/).slice(0, 6).join(' ');
    return fallback.length > 50 ? `${fallback.slice(0, 50)}...` : fallback || 'New Conversation';
  }

  return {
    generateAIResponse,
    generateAIStream,
    generateConversationTitle,
  };
}

const defaultService = createAIProviderService();

export const generateAIResponse = defaultService.generateAIResponse;
export const generateAIStream = defaultService.generateAIStream;
export const generateConversationTitle = defaultService.generateConversationTitle;
