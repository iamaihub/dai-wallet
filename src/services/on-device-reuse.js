/**
 * Replies the phone has already shown, keyed by wallet address.
 * The comparison is the same one matchRepetitive uses (node chat-history-search).
 * A score at or above 0.86 is offered before the estimate. Accepting it skips
 * payment. Declining continues to the estimate.
 */

const REUSE_MIN_SCORE = 0.86;
const REPLY_LOG_MAX = 200;

function normalizeText(s) {
  return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function tokenize(s) {
  return normalizeText(s).split(/[^a-z0-9@]+/).filter(t => t.length > 1);
}

function promptSimilarity(a, b) {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) return 0.92;
  const ta = new Set(tokenize(na));
  const tb = new Set(tokenize(nb));
  if (!ta.size || !tb.size) return 0;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter++;
  const union = ta.size + tb.size - inter;
  return union ? inter / union : 0;
}

function findStoredReply(entries, { wallet, prompt, minScore = REUSE_MIN_SCORE } = {}) {
  const query = String(prompt || '').trim();
  if (!wallet || query.length < 4) return null;
  let best = null;
  for (const row of entries || []) {
    if (!row || row.wallet !== wallet || !row.reply || !row.prompt) continue;
    const score = promptSimilarity(query, row.prompt);
    if (score < minScore) continue;
    if (!best || score > best.score) best = { ...row, score };
  }
  return best;
}

function rememberReply(entries, row) {
  const next = {
    wallet: row?.wallet || null,
    prompt: String(row?.prompt || ''),
    reply: String(row?.reply || ''),
    jobId: row?.jobId || null,
    maxOutputTokens: row?.maxOutputTokens ?? null,
    contextTokens: row?.contextTokens ?? null,
  };
  if (!next.wallet || !next.prompt || !next.reply) return Array.isArray(entries) ? entries : [];
  const kept = (Array.isArray(entries) ? entries : []).filter(e => !(
    e && e.wallet === next.wallet && next.jobId && e.jobId === next.jobId && e.prompt === next.prompt
  ));
  kept.push(next);
  return kept.slice(-REPLY_LOG_MAX);
}

/**
 * Ask only when a stored prompt scores high enough.
 * `ask` resolves true when the person accepts the stored reply.
 * `estimate` runs only when there is no match or the person declines.
 */
async function resolveStoredReply({ entries, wallet, prompt, ask, estimate, minScore = REUSE_MIN_SCORE }) {
  const match = findStoredReply(entries, { wallet, prompt, minScore });
  if (match) {
    const accepted = await ask(match);
    if (accepted) return { reused: true, estimated: false, match };
  }
  const quote = await estimate();
  return { reused: false, estimated: true, quote, match };
}

module.exports = {
  REUSE_MIN_SCORE,
  promptSimilarity,
  findStoredReply,
  rememberReply,
  resolveStoredReply,
};
