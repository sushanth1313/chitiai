import assert from 'node:assert/strict';
import { detectRealtimeIntent } from '../services/realtimeDetector.js';

const testCases = [
  // Required current-affairs test suite (all must trigger Google Search grounding)
  { q: 'Who is the current Chief Minister of Karnataka?', expected: true },
  { q: 'Who is the current Deputy Chief Minister of Karnataka?', expected: true },
  { q: 'When did D. K. Shivakumar become CM?', expected: true },
  { q: 'Who was Karnataka CM before D. K. Shivakumar?', expected: true },
  { q: 'Who is the current Prime Minister of India?', expected: true },
  { q: 'Who is the current President of India?', expected: true },

  // Additional leadership / transition / tech release edge cases
  { q: 'Who is Karnataka CM?', expected: true },
  { q: 'Who is the Deputy CM of Karnataka?', expected: true },
  { q: 'Did Siddaramaiah resign as Chief Minister?', expected: true },
  { q: 'What is the latest stable version of React?', expected: true },

  // Evergreen controls (must remain fast standard Gemini without search)
  { q: 'Write a binary search function in Python', expected: false },
  { q: 'Solve 3x^2 - 5x + 2 = 0', expected: false },
  { q: 'Explain photosynthesis simply', expected: false },
  { q: 'Write a short poem about rain', expected: false },
];

let passed = 0;
for (const tc of testCases) {
  const result = detectRealtimeIntent(tc.q, []);
  assert.equal(
    result.shouldSearch,
    tc.expected,
    `Failed for "${tc.q}": expected shouldSearch=${tc.expected}, got ${JSON.stringify(result)}`
  );
  passed += 1;
  console.log(`PASS | search=${String(result.shouldSearch).padEnd(5)} | reason=${result.reason.padEnd(26)} | ${tc.q}`);
}

// Multi-turn follow-up context test
const groundedHistory = [
  { role: 'user', content: 'Who is the current Chief Minister of Karnataka?' },
  {
    role: 'assistant',
    content: 'D. K. Shivakumar is the current Chief Minister of Karnataka.',
    metadata: { grounded: true },
  },
];
const followUp = detectRealtimeIntent('Which party does he belong to and what portfolios?', groundedHistory);
assert.equal(followUp.shouldSearch, true, 'Expected grounded follow-up to stay grounded');
passed += 1;
console.log(`PASS | search=true  | reason=${followUp.reason.padEnd(26)} | (multi-turn grounded follow-up)`);

console.log(`\nAll ${passed} realtimeDetector unit tests passed.`);
