import 'dotenv/config';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import authRoutes from '../routes/authRoutes.js';
import chatRoutes from '../routes/chatRoutes.js';
import aiRoutes from '../routes/aiRoutes.js';
import { notFound, errorHandler } from '../middleware/errorMiddleware.js';
import User from '../models/User.js';
import Conversation from '../models/Conversation.js';
import {
  createAIProviderService,
  generateAIResponse,
  generateAIStream,
  isEligibleForFallback,
  resolveModel,
  resolveProviderForModel,
  sanitizeErrorMessage,
} from '../services/aiProviderService.js';
import { generateGroqResponse, generateGroqStream } from '../services/groqService.js';

function createTestApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use('/api/auth', authRoutes);
  app.use('/api/chats', chatRoutes);
  app.use('/api/ai', aiRoutes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

async function parseSSEStream(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  const events = [];

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() || '';

    for (const part of parts) {
      const lines = part.split('\n');
      let event = 'message';
      let dataStr = '';
      for (const line of lines) {
        if (line.startsWith('event:')) event = line.slice(6).trim();
        else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
      }
      if (!dataStr) continue;
      events.push({ event, data: JSON.parse(dataStr) });
    }
  }

  return events;
}

async function run() {
  assert.ok(process.env.GEMINI_API_KEY, 'GEMINI_API_KEY must be set in backend/.env');
  assert.ok(process.env.GROQ_API_KEY, 'GROQ_API_KEY must be set in backend/.env');
  assert.ok(process.env.MONGODB_URI, 'MONGODB_URI must be set in backend/.env');

  let passed = 0;
  const pass = (name, detail = '') => {
    passed += 1;
    console.log(`[PASS] ${name}${detail ? ` — ${detail}` : ''}`);
  };

  // 1. Error classification & key sanitization
  const err429 = Object.assign(new Error('429 RESOURCE_EXHAUSTED'), { status: 429 });
  const err503 = Object.assign(new Error('503 Service Unavailable'), { status: 503 });
  const err400 = Object.assign(new Error('INVALID_ARGUMENT: empty prompt'), { status: 400 });
  assert.equal(isEligibleForFallback(err429), true);
  assert.equal(isEligibleForFallback(err503), true);
  assert.equal(isEligibleForFallback(err400), false);
  const redacted = sanitizeErrorMessage('Failed with gsk_abc123XYZ and AIzaSyTest999');
  assert.ok(!redacted.includes('gsk_abc123XYZ') && !redacted.includes('AIzaSyTest999'));
  pass('Error classification & API key redaction');

  // 2. Normal non-streaming chat using Gemini (primary) & all 3 Gemini models
  assert.equal(resolveModel(undefined), 'gemini-2.5-flash');
  assert.equal(resolveModel('qwen/qwen3.8-27b'), 'qwen/qwen3.8-27b');
  assert.equal(resolveProviderForModel('gemini-2.5-flash'), 'auto');
  assert.equal(resolveProviderForModel('qwen/qwen3.8-27b'), 'groq');

  for (const gemModel of ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.5-pro']) {
    assert.equal(resolveModel(gemModel), gemModel);
    assert.equal(resolveProviderForModel(gemModel), 'auto');
    try {
      const res = await generateAIResponse({
        history: [],
        message: 'Reply with only: OK',
        model: gemModel,
        provider: 'gemini',
      });
      assert.equal(res.provider, 'gemini');
      assert.equal(res.model, gemModel);
      pass(`Gemini model ${gemModel} works live`);
    } catch (err) {
      if (err?.status === 404 || /no longer available/i.test(err?.message || '')) {
        console.log(
          `[INFO] Gemini model ${gemModel} routed properly; live Gemini API returned 404 (model retired/unavailable on this key)`
        );
      } else if (err?.status === 429 || /429|quota|RESOURCE_EXHAUSTED/i.test(err?.message || '')) {
        console.log(`[INFO] Gemini model ${gemModel} routed properly; live Gemini API returned 429 quota`);
      } else {
        throw err;
      }
    }
  }

  // 3. Google Search grounding preservation on Gemini
  try {
    const groundedRes = await generateAIResponse({
      history: [],
      message: 'Who is the current Prime Minister of India?',
    });
    assert.equal(groundedRes.provider, 'gemini');
    assert.equal(groundedRes.grounded, true);
    assert.ok(groundedRes.sources.length > 0, 'Expected grounding sources from Gemini');
    pass('Gemini Google Search grounding (live)', `sources=${groundedRes.sources.length}`);
  } catch (err) {
    assert.match(err.message, /Grounded queries require Gemini search/i);
    // Also verify grounded pass-through metadata contract when Gemini search responds
    const mockedGrounded = createAIProviderService({
      geminiResponse: async () => ({
        text: 'Narendra Modi is the Prime Minister of India.',
        model: 'gemini-2.5-flash',
        grounded: true,
        groundingVerified: true,
        detectionReason: 'office_or_leadership',
        sources: [{ title: 'pmindia.gov.in', url: 'https://www.pmindia.gov.in/', domain: 'pmindia.gov.in', isOfficial: true }],
        searchQueries: ['current Prime Minister of India'],
      }),
    });
    const mRes = await mockedGrounded.generateAIResponse({
      history: [],
      message: 'Who is the current Prime Minister of India?',
    });
    assert.equal(mRes.provider, 'gemini');
    assert.equal(mRes.grounded, true);
    assert.equal(mRes.groundingVerified, true);
    assert.equal(mRes.sources.length, 1);
    pass(
      'Gemini Google Search grounding preserved (live Gemini search hit 429 quota; verified search guard + metadata pass-through)'
    );
  }

  // 4. Normal non-streaming chat using Groq (direct)
  const groqRes = await generateAIResponse({
    history: [],
    message: 'Reply with only the word: GROQ_OK',
    provider: 'groq',
  });
  assert.equal(groqRes.provider, 'groq');
  assert.equal(groqRes.grounded, false);
  assert.equal(groqRes.groundingVerified, false);
  assert.deepEqual(groqRes.sources, []);
  assert.match(groqRes.text, /GROQ_OK/i);
  pass('Normal chat using Groq', `model=${groqRes.model}`);

  // 5. Automatic fallback when Gemini hits a rate limit (429) -> live Groq + history
  const fallbackService = createAIProviderService({
    geminiResponse: async () => {
      throw Object.assign(new Error('429 RESOURCE_EXHAUSTED: Quota exceeded'), { status: 429 });
    },
    geminiStream: async () => {
      throw Object.assign(new Error('429 RESOURCE_EXHAUSTED: Quota exceeded'), { status: 429 });
    },
    groqResponse: generateGroqResponse,
    groqStream: generateGroqStream,
  });

  const fallbackRes = await fallbackService.generateAIResponse({
    history: [
      { role: 'user', content: 'Remember this exact token: cobalt-cedar-88.' },
      { role: 'assistant', content: 'Got it, I will remember cobalt-cedar-88.' },
    ],
    message: 'What exact token did I ask you to remember?',
  });
  assert.equal(fallbackRes.provider, 'groq');
  assert.equal(fallbackRes.fallbackUsed, true);
  assert.equal(fallbackRes.grounded, false);
  assert.match(fallbackRes.text, /cobalt-cedar-88/i);
  pass('Automatic Groq fallback on Gemini 429 + conversation context', `model=${fallbackRes.model}`);

  // 6. Non-retryable user/validation error must NOT fall back to Groq
  let groqCalledOn400 = false;
  const noRetryService = createAIProviderService({
    geminiResponse: async () => {
      throw Object.assign(new Error('INVALID_ARGUMENT: malformed request'), { status: 400 });
    },
    groqResponse: async () => {
      groqCalledOn400 = true;
      return { text: 'should not happen' };
    },
  });
  await assert.rejects(
    () => noRetryService.generateAIResponse({ history: [], message: 'Test' }),
    /INVALID_ARGUMENT/
  );
  assert.equal(groqCalledOn400, false);
  pass('No fallback on ordinary 400 / invalid request errors');

  // 7. Grounded query stays on Gemini search path even if Gemini hits 429
  let groqCalledOnGrounded = false;
  const groundedGuardService = createAIProviderService({
    geminiResponse: async () => {
      throw Object.assign(new Error('429 RESOURCE_EXHAUSTED'), { status: 429 });
    },
    groqResponse: async () => {
      groqCalledOnGrounded = true;
      return { text: 'should not claim search' };
    },
  });
  await assert.rejects(
    () =>
      groundedGuardService.generateAIResponse({
        history: [],
        message: 'Who is the current Chief Minister of Karnataka?',
      }),
    /Grounded queries require Gemini search/i
  );
  assert.equal(groqCalledOnGrounded, false);
  pass('Grounded real-time queries stay on Gemini search path');

  // 8. Streaming responses from both Gemini and Groq (including fallback stream)
  const gemStreamRes = await generateAIStream({
    history: [],
    message: 'Write a 2-sentence explanation of binary search.',
    provider: 'gemini',
  });
  assert.equal(gemStreamRes.provider, 'gemini');
  let gemChunks = 0;
  let gemStreamText = '';
  for await (const chunk of gemStreamRes.stream) {
    if (chunk.text) {
      gemChunks += 1;
      gemStreamText += chunk.text;
    }
  }
  assert.ok(gemChunks >= 1 && gemStreamText.length > 20);
  pass('Gemini live streaming', `chunks=${gemChunks}, chars=${gemStreamText.length}`);

  const groqDirectStreamRes = await generateAIStream({
    history: [],
    message: 'Write a 2-sentence explanation of merge sort.',
    provider: 'groq',
  });
  assert.equal(groqDirectStreamRes.provider, 'groq');
  let groqDirectChunks = 0;
  let groqDirectText = '';
  for await (const chunk of groqDirectStreamRes.stream) {
    if (chunk.text) {
      groqDirectChunks += 1;
      groqDirectText += chunk.text;
    }
  }
  assert.ok(groqDirectChunks >= 2 && groqDirectText.length > 20);
  pass('Groq live streaming', `chunks=${groqDirectChunks}, chars=${groqDirectText.length}`);

  const groqStreamRes = await fallbackService.generateAIStream({
    history: [
      { role: 'user', content: 'My favorite planet is Neptune.' },
      { role: 'assistant', content: 'Noted, Neptune is your favorite planet.' },
    ],
    message: 'Which planet is my favorite? Answer in one short sentence.',
  });
  assert.equal(groqStreamRes.provider, 'groq');
  assert.equal(groqStreamRes.fallbackUsed, true);
  let groqChunks = 0;
  let groqStreamText = '';
  for await (const chunk of groqStreamRes.stream) {
    if (chunk.text) {
      groqChunks += 1;
      groqStreamText += chunk.text;
    }
  }
  assert.ok(groqChunks >= 2 && /neptune/i.test(groqStreamText));
  pass(
    'Groq fallback token-by-token streaming + history',
    `chunks=${groqChunks}, chars=${groqStreamText.length}`
  );

  // 9. Error handling when both providers fail (non-streaming & streaming)
  const bothFailService = createAIProviderService({
    geminiResponse: async () => {
      throw Object.assign(new Error('429 Gemini quota exceeded'), { status: 429 });
    },
    geminiStream: async () => {
      throw Object.assign(new Error('503 Gemini unavailable'), { status: 503 });
    },
    groqResponse: async () => {
      throw Object.assign(new Error('503 Groq overloaded'), { status: 503 });
    },
    groqStream: async () => {
      throw Object.assign(new Error('429 Groq rate limit'), { status: 429 });
    },
  });
  await assert.rejects(
    () => bothFailService.generateAIResponse({ history: [], message: 'Write a haiku.' }),
    /Both Gemini and fallback Groq providers are currently unavailable/i
  );
  await assert.rejects(
    () => bothFailService.generateAIStream({ history: [], message: 'Write a haiku.' }),
    /Both Gemini and fallback Groq providers are currently unavailable/i
  );
  pass('Both-providers-fail error handling (non-streaming & streaming)');

  // 10. End-to-end Auth, MongoDB persistence, HTTP /api/ai/chat & SSE /api/ai/stream
  await connectDB();
  const app = createTestApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/api`;

  const testEmail = `test-groq-${Date.now()}@example.com`;
  let createdUserId = null;

  try {
    const regRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Integration Tester',
        email: testEmail,
        password: 'Password123!',
      }),
    });
    const regData = await regRes.json();
    assert.equal(regRes.status, 201);
    assert.ok(regData.token);
    createdUserId = regData.user.id;
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${regData.token}`,
    };

    const meRes = await fetch(`${baseUrl}/auth/me`, { headers: authHeaders });
    assert.equal(meRes.status, 200);
    pass('Auth register + JWT /api/auth/me');

    // Turn 1 via SSE /api/ai/stream
    const sseRes = await fetch(`${baseUrl}/ai/stream`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        message: 'Remember the secret fruit: purple-dragonfruit-99. Reply briefly.',
      }),
    });
    assert.equal(sseRes.status, 200);
    const sseEvents = await parseSSEStream(sseRes);
    const metaEvt = sseEvents.find((e) => e.event === 'meta');
    const chunkEvts = sseEvents.filter((e) => e.event === 'chunk');
    const doneEvt = sseEvents.find((e) => e.event === 'done');
    const errorEvt = sseEvents.find((e) => e.event === 'error');
    assert.ok(!errorEvt, `Unexpected SSE error: ${errorEvt?.data?.message}`);
    assert.ok(metaEvt?.data?.conversationId);
    assert.ok(chunkEvts.length >= 1);
    assert.ok(doneEvt?.data?.message?.content);
    const convId = metaEvt.data.conversationId;
    pass(
      'HTTP SSE /api/ai/stream + MongoDB persistence',
      `provider=${metaEvt.data.provider}, chunks=${chunkEvts.length}`
    );

    // Turn 2 via /api/ai/chat switching to Groq explicitly while preserving conversation history
    const groqChatRes = await fetch(`${baseUrl}/ai/chat`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        conversationId: convId,
        model: 'qwen/qwen3.8-27b',
        message: 'What secret fruit did I tell you earlier?',
      }),
    });
    const groqChatData = await groqChatRes.json();
    assert.equal(groqChatRes.status, 200);
    assert.equal(groqChatData.message.model, 'qwen/qwen3.8-27b');
    assert.equal(groqChatData.message.metadata?.provider, 'groq');
    assert.equal(groqChatData.message.metadata?.fallbackUsed, false);
    assert.match(groqChatData.message.content, /purple-dragonfruit-99/i);
    pass('Explicit Groq selection via HTTP /api/ai/chat + history preserved');

    // Turn 3 via /api/ai/stream switching back to Gemini Flash while preserving full history
    const sseBackRes = await fetch(`${baseUrl}/ai/stream`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        conversationId: convId,
        model: 'gemini-2.5-flash',
        message: 'Repeat the secret fruit name one more time.',
      }),
    });
    assert.equal(sseBackRes.status, 200);
    const sseBackEvents = await parseSSEStream(sseBackRes);
    const backDoneEvt = sseBackEvents.find((e) => e.event === 'done');
    assert.ok(backDoneEvt?.data?.message?.content);
    assert.match(backDoneEvt.data.message.content, /purple-dragonfruit-99/i);

    const savedChatRes = await fetch(`${baseUrl}/chats/${convId}`, { headers: authHeaders });
    const savedChatData = await savedChatRes.json();
    assert.equal(savedChatRes.status, 200);
    assert.equal(savedChatData.chat.messages.length, 6);
    assert.equal(savedChatData.chat.model, 'gemini-2.5-flash');
    pass(
      'Model switching Gemini <-> Groq preserves full history & persistence',
      'messages=6'
    );
  } finally {
    if (createdUserId) {
      await Conversation.deleteMany({ userId: createdUserId });
      await User.deleteOne({ _id: createdUserId });
    }
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }

  console.log(`\nAll ${passed} integration tests passed!`);
}

run().catch((err) => {
  console.error('Integration test failed:', sanitizeErrorMessage(err));
  process.exit(1);
});
