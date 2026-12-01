import 'dotenv/config';
import {
  generateChatResponse,
  generateChatStream,
  extractGroundingMetadata,
} from '../services/geminiService.js';

if (!process.env.GEMINI_API_KEY) {
  console.error('ERROR: GEMINI_API_KEY is missing in backend/.env');
  process.exit(1);
}

const LIVE_TEST_SUITE = [
  {
    name: 'Q1: Current CM of Karnataka',
    prompt: 'Who is the current Chief Minister of Karnataka?',
    expectGrounded: true,
    expectedMatch: /shivakumar/i,
  },
  {
    name: 'Q2: Current Deputy CM of Karnataka',
    prompt: 'Who is the current Deputy Chief Minister of Karnataka?',
    expectGrounded: true,
    expectedMatch: /parameshwara/i,
  },
  {
    name: 'Q3: When D. K. Shivakumar became CM',
    prompt: 'When did D. K. Shivakumar become CM?',
    expectGrounded: true,
    expectedMatch: /june\s*3|3\s*june/i,
  },
  {
    name: 'Q4: Karnataka CM before D. K. Shivakumar',
    prompt: 'Who was Karnataka CM before D. K. Shivakumar?',
    expectGrounded: true,
    expectedMatch: /siddaramaiah/i,
  },
  {
    name: 'Q5: Current Prime Minister of India',
    prompt: 'Who is the current Prime Minister of India?',
    expectGrounded: true,
    expectedMatch: /narendra\s+modi/i,
  },
  {
    name: 'Q6: Current President of India',
    prompt: 'Who is the current President of India?',
    expectGrounded: true,
    expectedMatch: /droupadi\s+murmu/i,
  },
  {
    name: 'Control: Evergreen Coding Query (No Search)',
    prompt: 'Write a 3-line JavaScript function to reverse a string.',
    expectGrounded: false,
    expectedMatch: /function|=>/i,
  },
];

async function runTests() {
  console.log('=== Chitti AI Live Gemini Grounding Verification ===\n');
  let failures = 0;

  for (const test of LIVE_TEST_SUITE) {
    try {
      const res = await generateChatResponse({
        history: [],
        message: test.prompt,
        model: process.env.GEMINI_DEFAULT_MODEL || 'gemini-2.5-flash',
      });

      const groundingOk = res.grounded === test.expectGrounded;
      const contentOk = test.expectedMatch.test(res.text);
      const sourcesOk = !test.expectGrounded || res.sources.length > 0;
      const passed = groundingOk && contentOk && sourcesOk;

      if (!passed) failures += 1;

      console.log(`[${passed ? 'PASS' : 'FAIL'}] ${test.name}`);
      console.log(`  Grounded: ${res.grounded} (expected ${test.expectGrounded}) | Verified: ${res.groundingVerified} | Sources: ${res.sources.length}`);
      console.log(`  Answer: ${res.text.replace(/\s+/g, ' ').slice(0, 220)}...`);
      if (res.sources.length > 0) {
        console.log(
          `  Top Sources: ${res.sources
            .slice(0, 3)
            .map((s) => `${s.isOfficial ? '[OFFICIAL] ' : ''}${s.domain}`)
            .join(', ')}`
        );
      }
      console.log('');
    } catch (err) {
      failures += 1;
      console.error(`[ERROR] ${test.name}: ${err.message}\n`);
    }
  }

  // Verify SSE streaming + multi-turn context preservation
  console.log('--- Testing Streaming + Multi-Turn Grounded Context ---');
  try {
    const history = [
      { role: 'user', content: 'Who is the current Chief Minister of Karnataka?' },
      {
        role: 'assistant',
        content: 'D. K. Shivakumar is the current Chief Minister of Karnataka, having assumed office on June 3, 2026.',
        metadata: { grounded: true },
      },
    ];

    const { stream, grounded } = await generateChatStream({
      history,
      message: 'And who is his Deputy Chief Minister?',
      model: process.env.GEMINI_DEFAULT_MODEL || 'gemini-2.5-flash',
    });

    let streamedText = '';
    const urls = new Set();
    for await (const chunk of stream) {
      streamedText += chunk.text || '';
      const meta = extractGroundingMetadata(chunk);
      meta.sources.forEach((s) => urls.add(s.url));
    }

    const streamPass = grounded && /parameshwara/i.test(streamedText);
    if (!streamPass) failures += 1;
    console.log(`[${streamPass ? 'PASS' : 'FAIL'}] Streaming Multi-Turn Follow-up`);
    console.log(`  Grounded: ${grounded} | Sources: ${urls.size}`);
    console.log(`  Streamed Answer: ${streamedText.replace(/\s+/g, ' ').slice(0, 220)}...\n`);
  } catch (err) {
    failures += 1;
    console.error(`[ERROR] Streaming Test: ${err.message}\n`);
  }

  if (failures > 0) {
    console.error(`Completed with ${failures} failure(s).`);
    process.exit(1);
  }
  console.log('All live Gemini grounding and streaming tests passed!');
}

runTests();
