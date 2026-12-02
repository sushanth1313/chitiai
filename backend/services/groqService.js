import Groq from 'groq-sdk';
import { buildSystemInstruction } from './geminiService.js';

export const DEFAULT_GROQ_MODEL = 'qwen/qwen3.8-27b';

const ALLOWED_GROQ_MODELS = new Set([
  'qwen/qwen3.8-27b',
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'allam-2-7b',
]);

let groqClient = null;
let groqClientKey = null;

function getClient() {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    const err = new Error('GROQ_API_KEY is not configured on the server.');
    err.statusCode = 500;
    throw err;
  }
  if (!groqClient || groqClientKey !== apiKey) {
    groqClient = new Groq({ apiKey });
    groqClientKey = apiKey;
  }
  return groqClient;
}

export function resolveGroqModel(requestedModel) {
  if (requestedModel && ALLOWED_GROQ_MODELS.has(requestedModel)) {
    return requestedModel;
  }
  const configured = (process.env.GROQ_MODEL || process.env.GROQ_DEFAULT_MODEL || '').trim();
  return configured || DEFAULT_GROQ_MODEL;
}

export function isGroqModel(modelId) {
  if (!modelId || typeof modelId !== 'string') return false;
  const trimmed = modelId.trim();
  return ALLOWED_GROQ_MODELS.has(trimmed) || trimmed === resolveGroqModel();
}

function buildGroqMessages(history = [], currentPrompt = '') {
  // Never advertise Google Search grounding to Groq since Groq runs without web search tools.
  const messages = [
    {
      role: 'system',
      content: buildSystemInstruction(false),
    },
  ];

  for (const msg of history) {
    if (!msg || !msg.content || !msg.content.trim()) continue;
    messages.push({
      role: msg.role === 'assistant' ? 'assistant' : 'user',
      content: msg.content,
    });
  }

  if (currentPrompt && currentPrompt.trim()) {
    messages.push({
      role: 'user',
      content: currentPrompt.trim(),
    });
  }

  return messages;
}

function buildCompletionParams(targetModel, messages, stream = false) {
  const params = {
    model: targetModel,
    messages,
    temperature: 0.7,
    stream,
  };

  // Reasoning-first models on Groq (gpt-oss-*) need low reasoning effort so tokens go to content.
  if (targetModel.includes('gpt-oss')) {
    params.reasoning_effort = 'low';
  }

  return params;
}

/**
 * Non-streaming fallback response generation using Groq.
 */
export async function generateGroqResponse({ history = [], message, model }) {
  const groq = getClient();
  const targetModel = resolveGroqModel(model);
  const messages = buildGroqMessages(history, message);

  const response = await groq.chat.completions.create(
    buildCompletionParams(targetModel, messages, false)
  );

  const text = response?.choices?.[0]?.message?.content?.trim() || '';
  if (!text) {
    throw new Error('Groq returned an empty response.');
  }

  return {
    text,
    model: targetModel,
    provider: 'groq',
    grounded: false,
    groundingVerified: false,
    detectionReason: 'groq_fallback',
    sources: [],
    searchQueries: [],
  };
}

/**
 * Streaming fallback response generation using Groq.
 * Normalizes chunks to `{ text }` to match the SSE streaming contract.
 */
export async function generateGroqStream({ history = [], message, model, signal }) {
  const groq = getClient();
  const targetModel = resolveGroqModel(model);
  const messages = buildGroqMessages(history, message);

  const rawStream = await groq.chat.completions.create(
    buildCompletionParams(targetModel, messages, true),
    signal ? { signal } : undefined
  );

  async function* normalizeGroqStream() {
    for await (const chunk of rawStream) {
      if (signal?.aborted) break;
      const delta = chunk?.choices?.[0]?.delta?.content || '';
      if (delta) {
        yield { text: delta };
      }
    }
  }

  return {
    stream: normalizeGroqStream(),
    model: targetModel,
    provider: 'groq',
    grounded: false,
    reason: 'groq_fallback',
  };
}

/**
 * Generates a concise 3-5 word title using Groq when Gemini title generation is unavailable.
 */
export async function generateGroqTitle(firstMessage) {
  const groq = getClient();
  const targetModel = resolveGroqModel();
  const response = await groq.chat.completions.create({
    model: targetModel,
    messages: [
      {
        role: 'user',
        content: `Generate a concise 3 to 5 word title summarizing this user message. Return ONLY the plain title with no quotes, no punctuation at the end, and no markdown:\n\n"${firstMessage.slice(0, 300)}"`,
      },
    ],
    temperature: 0.4,
    max_tokens: 24,
  });
  const raw = (response?.choices?.[0]?.message?.content || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\.$/, '');
  return raw ? raw.slice(0, 80) : '';
}
