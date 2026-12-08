const test = require('node:test');
const assert = require('node:assert/strict');
const { rememberReply, resolveStoredReply } = require('../src/services/on-device-reuse.js');

const WALLET = 'dai1example';

function logWith(prompt) {
  return rememberReply([], {
    wallet: WALLET,
    prompt,
    reply: 'Gas is low this morning.',
    jobId: 'job-stored',
    maxOutputTokens: 128,
    contextTokens: 512,
  });
}

test('accepting a stored reply at score >= 0.86 does not estimate', async () => {
  const entries = logWith('summarize ethereum gas fees');
  let estimates = 0;
  let asked = 0;
  const decision = await resolveStoredReply({
    entries,
    wallet: WALLET,
    prompt: 'please summarize ethereum gas fees',
    ask: async () => { asked += 1; return true; },
    estimate: async () => { estimates += 1; return { fees: { recommended: { raw: 1 } } }; },
  });
  assert.equal(asked, 1);
  assert.equal(estimates, 0);
  assert.equal(decision.reused, true);
  assert.equal(decision.estimated, false);
  assert.equal(decision.match.reply, 'Gas is low this morning.');
  assert.ok(decision.match.score >= 0.86);
});

test('declining a stored reply calls the estimate', async () => {
  const entries = logWith('summarize ethereum gas fees');
  let estimates = 0;
  const decision = await resolveStoredReply({
    entries,
    wallet: WALLET,
    prompt: 'summarize ethereum gas fees',
    ask: async () => false,
    estimate: async () => { estimates += 1; return { fees: { recommended: { raw: 9 } } }; },
  });
  assert.equal(estimates, 1);
  assert.equal(decision.reused, false);
  assert.equal(decision.estimated, true);
  assert.equal(decision.quote.fees.recommended.raw, 9);
});

test('a prompt below 0.86 estimates without asking', async () => {
  const entries = logWith('summarize ethereum gas fees');
  let asked = 0;
  let estimates = 0;
  const decision = await resolveStoredReply({
    entries,
    wallet: WALLET,
    prompt: 'what is the weather in paris',
    ask: async () => { asked += 1; return true; },
    estimate: async () => { estimates += 1; return { ok: true }; },
  });
  assert.equal(asked, 0);
  assert.equal(estimates, 1);
  assert.equal(decision.reused, false);
  assert.equal(decision.match, null);
});
