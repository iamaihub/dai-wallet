import nacl from 'tweetnacl';
import * as Crypto from 'expo-crypto';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';

// DAI_DECIMALS must match the node (reward.js: 1 DAI = 1e9 μDAI)
export const DAI_DECIMALS = 1_000_000_000;

function hexToUint8(hex) {
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    arr[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return arr;
}

function uint8ToBase64(arr) {
  let str = '';
  for (let i = 0; i < arr.length; i++) str += String.fromCharCode(arr[i]);
  return btoa(str);
}

/**
 * Deterministically derive an ed25519 signing keypair from the wallet's private key.
 * signingPublicKey is the raw 32-byte public key in base64 (no PEM/DER encoding).
 * The node's Wallet.verifySignature handles both PEM and raw base64 keys.
 */
export async function deriveSigningKeypair(privateKeyHex) {
  const seedHex = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    privateKeyHex + ':dai-ed25519-signing-v1',
    { encoding: Crypto.CryptoEncoding.HEX }
  );
  const seed = hexToUint8(seedHex);
  const { publicKey, secretKey } = nacl.sign.keyPair.fromSeed(seed);

  // Raw base64 of the 32-byte ed25519 public key — node wraps it into SPKI DER internally
  const signingPublicKey = uint8ToBase64(publicKey);

  return { signingPublicKey, secretKey, publicKey };
}

/**
 * Sign arbitrary data with the nacl secretKey.
 * Matches how Node.js Wallet.sign works: signs UTF-8 bytes of the string representation.
 */
export function signData(data, secretKey) {
  const str = typeof data === 'string' ? data : JSON.stringify(data);
  const msgBytes = new TextEncoder().encode(str);
  const sigBytes = nacl.sign.detached(msgBytes, secretKey);
  return uint8ToBase64(sigBytes);
}

/**
 * Ed25519 signature plus ML-DSA-65 over the same UTF-8 message.
 * The ML-DSA seed is HKDF-SHA256 of the 32-byte ed25519 seed (the first half
 * of a nacl secretKey), info "dai-mldsa65-v1" — the same derivation as the node.
 */
export function signHybrid(data, secretKey) {
  const str = typeof data === 'string' ? data : JSON.stringify(data);
  const seed = secretKey.slice(0, 32);
  const mldsaSeed = hkdf(sha256, seed, new Uint8Array(0), new TextEncoder().encode('dai-mldsa65-v1'), 32);
  const keys = ml_dsa65.keygen(mldsaSeed);
  const msg = new TextEncoder().encode(str);
  return {
    signature: signData(str, secretKey),
    mldsaSignature: uint8ToBase64(ml_dsa65.sign(msg, keys.secretKey)),
    mldsaPublicKey: uint8ToBase64(keys.publicKey),
  };
}

/**
 * Build a signed job-payment proof for fee-required jobs (type 'skill'/'compute').
 *
 * txHash must match the node's computeJobPaymentHash():
 *   sha256(JSON.stringify({ jobId, requesterAddress, minerAddress, amount, nonce }))
 * — field order matters. `nonce` is the CONFIRMED nonce from /api/wallet/nonce
 * (not +1 — the node checks against walletManager.getNonce()).
 * `amount` is in μDAI and must equal the job's maxBudget.
 */
export async function buildJobPaymentTx({ jobId, requesterAddress, minerAddress, amount, nonce, currency, secretKey }) {
  // LOCKSTEP with node computeJobPaymentHash: `currency` joins the preimage as
  // the SIXTH key ONLY when non-DAI — DAI payments keep the historical hash.
  const payload = (currency && currency !== 'DAI')
    ? JSON.stringify({ jobId, requesterAddress, minerAddress, amount, nonce, currency })
    : JSON.stringify({ jobId, requesterAddress, minerAddress, amount, nonce });
  const txHash = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    payload,
    { encoding: Crypto.CryptoEncoding.HEX }
  );
  const signed = signHybrid(txHash, secretKey);
  return { txHash, ...signed };
}

// KEEP IN SYNC with the node src/core/openapi-instruction.js. An instruction is
// an OpenAPI 3 document with one path and one operation. It joins the hash
// after memo, and only when present.
const HTTP_METHODS = new Set(['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace']);
const OPENAPI_VERSION = /^3\.\d+\.\d+$/;

function rejectUnsafeString(s, what) {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c === 0x2028 || c === 0x2029) throw new Error(`openapi ${what} contains U+2028 or U+2029`);
    if (c >= 0xD800 && c <= 0xDBFF) {
      const d = s.charCodeAt(i + 1);
      if (d >= 0xDC00 && d <= 0xDFFF) { i++; continue; }
      throw new Error(`openapi ${what} has an unpaired surrogate`);
    }
    if (c >= 0xDC00 && c <= 0xDFFF) throw new Error(`openapi ${what} has an unpaired surrogate`);
  }
}

function utf8Size(s) {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xD800 && c <= 0xDBFF) { n += 4; i++; }
    else n += 3;
  }
  return n;
}

function canonicalize(value, depth = 0) {
  if (depth > 32) throw new Error('openapi document is too deep');
  if (value === null) return 'null';
  if (typeof value === 'string') {
    rejectUnsafeString(value, 'string');
    return JSON.stringify(value);
  }
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('openapi number must be finite');
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return '[' + value.map(v => canonicalize(v, depth + 1)).join(',') + ']';
  if (value && typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return '{' + keys.map(k => {
      rejectUnsafeString(k, 'key');
      if (value[k] === undefined) throw new Error('openapi contains a non-JSON value');
      return JSON.stringify(k) + ':' + canonicalize(value[k], depth + 1);
    }).join(',') + '}';
  }
  throw new Error('openapi contains a non-JSON value');
}

export function normalizeOpenapiInstruction(value) {
  if (value == null || value === '') return null;
  let doc = value;
  if (typeof value === 'string') {
    try { doc = JSON.parse(value); }
    catch { throw new Error('openapi must be a JSON object'); }
  }
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) throw new Error('openapi must be a JSON object');
  if (typeof doc.openapi !== 'string' || !OPENAPI_VERSION.test(doc.openapi)) {
    throw new Error('openapi version must be 3.x.y');
  }
  const info = doc.info;
  if (!info || typeof info !== 'object' || Array.isArray(info)) throw new Error('openapi info is required');
  if (typeof info.title !== 'string' || info.title.trim() === '') throw new Error('openapi info.title is required');
  if (typeof info.version !== 'string' || info.version.trim() === '') throw new Error('openapi info.version is required');
  const paths = doc.paths;
  if (!paths || typeof paths !== 'object' || Array.isArray(paths)) throw new Error('openapi paths is required');
  const pathKeys = Object.keys(paths);
  if (pathKeys.length !== 1) throw new Error('openapi instruction must have exactly one path');
  const item = paths[pathKeys[0]];
  if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error('openapi path item must be an object');
  const ops = Object.keys(item).filter(k => HTTP_METHODS.has(k));
  if (ops.length !== 1) throw new Error('openapi instruction must have exactly one operation');
  const op = item[ops[0]];
  if (!op || typeof op !== 'object' || Array.isArray(op)) throw new Error('openapi operation must be an object');
  if (typeof op.operationId !== 'string' || op.operationId.trim() === '') throw new Error('openapi operationId is required');
  if (doc.servers != null) {
    if (!Array.isArray(doc.servers)) throw new Error('openapi servers must be an array');
    for (const server of doc.servers) {
      if (!server || typeof server !== 'object' || Array.isArray(server) || typeof server.url !== 'string' || server.url === '') {
        throw new Error('openapi servers entries must include a url');
      }
    }
  }
  const canonical = canonicalize(doc);
  if (utf8Size(canonical) > 8192) throw new Error('openapi instruction exceeds 8192 bytes');
  return JSON.parse(canonical);
}

/**
 * Build a signed DAITransaction ready for POST /api/tx/submit.
 *
 * amount is in display DAI units (e.g. 1.5); converted internally to μDAI.
 * nonce must be currentConfirmedNonce + 1.
 * `openapi` is an OpenAPI 3 instruction for another agent. Omit it for a plain transfer.
 */
export async function buildSignedTransaction({ from, to, amount, fee = 0, nonce, memo = '', currency = 'DAI', openapi, secretKey, signingPublicKey }) {
  // Per-asset decimals: DAI ×1e9 (μDAI), stablecoins ×100 (2dp raw units).
  const decimals = (!currency || currency === 'DAI') ? 9 : 2;
  const amountMicro = Math.round(parseFloat(amount) * 10 ** decimals);
  const timestamp = Date.now();
  const instruction = normalizeOpenapiInstruction(openapi);

  // txHash must match DAITransaction._computeHash() on the node. LOCKSTEP rule:
  // `openapi` joins after memo only when present. `currency` joins last, and
  // only when non-DAI. A plain DAI transfer hashes exactly as before.
  const isStable = currency && currency !== 'DAI';
  let payload = JSON.stringify({ from, to, amount: amountMicro, fee, nonce, timestamp, memo });
  if (instruction) payload = payload.slice(0, -1) + ',"openapi":' + canonicalize(instruction) + '}';
  if (isStable) payload = payload.slice(0, -1) + ',"currency":' + JSON.stringify(currency) + '}';
  const txHash = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    payload,
    { encoding: Crypto.CryptoEncoding.HEX }
  );

  const signed = signHybrid(txHash, secretKey);

  // signingPublicKey is required by DAITransaction.verify() on the node.
  // mldsaSignature / mldsaPublicKey pin this address on the first spend.
  return {
    from, to, amount: amountMicro, fee, nonce, timestamp, memo,
    ...(instruction ? { openapi: instruction } : {}),
    ...(isStable ? { currency } : {}),
    txHash, signingPublicKey, ...signed,
  };
}
