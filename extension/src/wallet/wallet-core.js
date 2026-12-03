// Tiko Wallet — gerçek cüzdan çekirdeği.
//
// Uyguladığı standartlar:
//   * BIP-39  : 12/24 kelimelik kurtarma cümlesi, SHA-256 kontrol basamağı, PBKDF2-HMAC-SHA512 tohum
//   * SLIP-0010: ed25519 için sertleştirilmiş (hardened) HD anahtar türetme
//   * Solana  : m/44'/501'/account'/change' yolu, base58 adres
//
// Bağımlılık yoktur; yalnızca WebCrypto kullanır (tarayıcı ve Node 20+).
// Ağ çağrısı yapmaz, sırları hiçbir yere göndermez.

import { WORDLIST, WORD_INDEX } from "./wordlist.js";

const encoder = new TextEncoder();
const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const BASE58_MAP = new Map([...BASE58_ALPHABET].map((char, index) => [char, index]));

// ed25519 özel anahtarını PKCS#8 kabuğuna sarmak için sabit önek (RFC 8410).
const ED25519_PKCS8_PREFIX = new Uint8Array([48, 46, 2, 1, 0, 48, 5, 6, 3, 43, 101, 112, 4, 34, 4, 32]);

export class WalletError extends Error {
  constructor(message, code = "wallet_error") {
    super(message);
    this.name = "WalletError";
    this.code = code;
  }
}

export function requireWebCrypto() {
  const api = globalThis.crypto;
  if (!api || typeof api.getRandomValues !== "function" || !api.subtle) {
    throw new WalletError("Bu ortam güvenli kriptografi (WebCrypto) sunmuyor.", "no_webcrypto");
  }
  return api;
}

/* ----------------------------- kelime kontrolü ----------------------------- */

export function normalizeMnemonic(input) {
  return String(input ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u2019`]/g, "'")
    .split(/\s+/)
    .filter(Boolean)
    .join(" ");
}

export function checkMnemonicWords(input) {
  const normalized = normalizeMnemonic(input);
  const words = normalized === "" ? [] : normalized.split(" ");
  const unknownWords = [...new Set(words.filter((word) => !WORD_INDEX.has(word)))];
  const errors = [];

  if (words.length === 0) {
    errors.push("Kurtarma cümlesi boş.");
  } else if (words.length !== 12 && words.length !== 24) {
    errors.push(`Cümle 12 ya da 24 kelime olmalı (şu an ${words.length}).`);
  }

  if (unknownWords.length > 0) {
    errors.push(`BIP-39 listesinde olmayan kelime: ${unknownWords.join(", ")}.`);
  }

  return { words, wordCount: words.length, unknownWords, errors, ok: errors.length === 0 };
}

/* ----------------------------- BIP-39 ----------------------------- */

export async function sha256(bytes) {
  const api = requireWebCrypto();
  const digest = await api.subtle.digest("SHA-256", bytes);
  return new Uint8Array(digest);
}

/** Entropiden kurtarma cümlesi üretir. 16 bayt = 12 kelime, 32 bayt = 24 kelime. */
export async function entropyToMnemonic(entropy) {
  const bytes = entropy instanceof Uint8Array ? entropy : new Uint8Array(entropy);
  if (![16, 20, 24, 28, 32].includes(bytes.length)) {
    throw new WalletError("Entropi 16, 20, 24, 28 veya 32 bayt olmalı.", "bad_entropy");
  }

  const hash = await sha256(bytes);
  const checksumBits = bytes.length / 4;
  const totalBits = bytes.length * 8 + checksumBits;
  const words = [];

  for (let wordIndex = 0; wordIndex < totalBits / 11; wordIndex += 1) {
    let index = 0;
    for (let bit = 0; bit < 11; bit += 1) {
      const position = wordIndex * 11 + bit;
      const byteIndex = position >> 3;
      const bitInByte = 7 - (position & 7);
      const source = byteIndex < bytes.length ? bytes[byteIndex] : hash[byteIndex - bytes.length];
      index = (index << 1) | ((source >> bitInByte) & 1);
    }
    words.push(WORDLIST[index]);
  }

  return words.join(" ");
}

/** Cümleden entropiyi geri çıkarır ve kontrol basamağını doğrular. */
export async function mnemonicToEntropy(input) {
  const check = checkMnemonicWords(input);
  if (!check.ok) {
    throw new WalletError(check.errors.join(" "), check.unknownWords.length > 0 ? "unknown_word" : "bad_word_count");
  }

  const indices = check.words.map((word) => WORD_INDEX.get(word));
  const totalBits = indices.length * 11;
  const checksumBits = totalBits / 33;
  const entropyBits = totalBits - checksumBits;

  const bitArray = [];
  for (const index of indices) {
    for (let bit = 10; bit >= 0; bit -= 1) bitArray.push((index >> bit) & 1);
  }

  const entropy = new Uint8Array(entropyBits / 8);
  for (let i = 0; i < entropyBits; i += 1) {
    if (bitArray[i]) entropy[i >> 3] |= 0x80 >> (i & 7);
  }

  const hash = await sha256(entropy);
  for (let i = 0; i < checksumBits; i += 1) {
    const expected = (hash[i >> 3] >> (7 - (i & 7))) & 1;
    if (bitArray[entropyBits + i] !== expected) {
      throw new WalletError(
        "Kurtarma cümlesi geçersiz: kelimeler listede var ama kontrol basamağı uyuşmuyor.",
        "bad_checksum"
      );
    }
  }

  return entropy;
}

export async function verifyMnemonic(input) {
  const check = checkMnemonicWords(input);
  if (!check.ok) {
    return {
      ok: false,
      code: check.unknownWords.length > 0 ? "unknown_word" : "bad_word_count",
      error: check.errors.join(" ")
    };
  }
  try {
    await mnemonicToEntropy(check.words.join(" "));
    return { ok: true };
  } catch (error) {
    return { ok: false, code: error.code ?? "bad_mnemonic", error: error.message };
  }
}

/** Yeni rastgele cümle üretir (12 veya 24 kelime). */
export async function generateMnemonic({ words = 12, random } = {}) {
  if (words !== 12 && words !== 24) {
    throw new WalletError("Cümle 12 ya da 24 kelime olabilir.", "bad_word_count");
  }
  const api = requireWebCrypto();
  const source = typeof random === "function" ? random : api.getRandomValues.bind(api);
  const entropy = new Uint8Array(words === 12 ? 16 : 32);
  source(entropy);
  return entropyToMnemonic(entropy);
}

/** BIP-39 tohumu: PBKDF2-HMAC-SHA512, 2048 tur, 64 bayt. */
export async function mnemonicToSeed(mnemonic, passphrase = "") {
  const api = requireWebCrypto();
  const password = normalizeMnemonic(mnemonic);
  if (password === "") throw new WalletError("Kurtarma cümlesi boş.", "empty_mnemonic");

  const baseKey = await api.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await api.subtle.deriveBits(
    { name: "PBKDF2", salt: encoder.encode(`mnemonic${passphrase}`), iterations: 2048, hash: "SHA-512" },
    baseKey,
    512
  );
  return new Uint8Array(bits);
}

/* ----------------------------- SLIP-0010 ----------------------------- */

async function hmacSha512(keyBytes, messageBytes) {
  const api = requireWebCrypto();
  const key = await api.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const signature = await api.subtle.sign("HMAC", key, messageBytes);
  return new Uint8Array(signature);
}

/** Yolu ayrıştırır; ed25519 için tüm adımlar sertleştirilmiş olmak zorundadır. */
export function parseHardenedPath(path) {
  const text = String(path ?? "").trim();
  if (!text.startsWith("m/")) {
    throw new WalletError("Yol 'm/' ile başlamalı.", "bad_path");
  }

  const segments = text.slice(2).split("/").filter((segment) => segment !== "");
  if (segments.length === 0) throw new WalletError("Yol en az bir adım içermeli.", "bad_path");

  return segments.map((segment) => {
    const match = /^(\d+)(['hH])$/.exec(segment);
    if (!match) {
      throw new WalletError(`Yol adımı sertleştirilmiş olmalı (örn. 0'): ${segment}`, "bad_path");
    }
    const value = Number(match[1]);
    if (!Number.isSafeInteger(value) || value < 0 || value >= 0x80000000) {
      throw new WalletError(`Yol adımı geçersiz: ${segment}`, "bad_path");
    }
    return value;
  });
}

export async function deriveEd25519Slip10(seed, path) {
  const indices = parseHardenedPath(path);
  const seedBytes = seed instanceof Uint8Array ? seed : new Uint8Array(seed);
  if (seedBytes.length < 16) throw new WalletError("Tohum en az 16 bayt olmalı.", "bad_seed");

  let block = await hmacSha512(encoder.encode("ed25519 seed"), seedBytes);
  let key = block.slice(0, 32);
  let chainCode = block.slice(32);

  for (const index of indices) {
    const data = new Uint8Array(37);
    data[0] = 0x00;
    data.set(key, 1);
    const hardened = (index + 0x80000000) >>> 0;
    data[33] = (hardened >>> 24) & 0xff;
    data[34] = (hardened >>> 16) & 0xff;
    data[35] = (hardened >>> 8) & 0xff;
    data[36] = hardened & 0xff;

    block = await hmacSha512(chainCode, data);
    key = block.slice(0, 32);
    chainCode = block.slice(32);
  }

  return { key, chainCode };
}

/* ----------------------------- base58 ----------------------------- */

export function base58Encode(bytes) {
  const input = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let zeros = 0;
  while (zeros < input.length && input[zeros] === 0) zeros += 1;

  // Tümü sıfırsa sayı 0'dır: base58 gösterimi yalnızca baştaki '1'lerden oluşur.
  let output = "1".repeat(zeros);
  if (zeros === input.length) return output;

  const digits = [0];
  for (let i = zeros; i < input.length; i += 1) {
    let carry = input[i];
    for (let j = 0; j < digits.length; j += 1) {
      carry += digits[j] << 8;
      digits[j] = carry % 58;
      carry = (carry / 58) | 0;
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = (carry / 58) | 0;
    }
  }

  for (let i = digits.length - 1; i >= 0; i -= 1) output += BASE58_ALPHABET[digits[i]];
  return output;
}

export function base58Decode(text) {
  const input = String(text ?? "");
  if (input === "") return new Uint8Array(0);

  let zeros = 0;
  while (zeros < input.length && input[zeros] === "1") zeros += 1;

  const bytes = [];
  for (let i = zeros; i < input.length; i += 1) {
    const value = BASE58_MAP.get(input[i]);
    if (value === undefined) throw new WalletError(`base58 dışı karakter: ${input[i]}`, "bad_base58");
    let carry = value;
    for (let j = 0; j < bytes.length; j += 1) {
      carry += bytes[j] * 58;
      bytes[j] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }

  const output = new Uint8Array(zeros + bytes.length);
  for (let i = 0; i < bytes.length; i += 1) output[output.length - 1 - i] = bytes[i];
  return output;
}

/* ----------------------------- ed25519 / Solana ----------------------------- */

function base64UrlToBytes(value) {
  const base64 = String(value).replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** 32 baytlık ed25519 özel anahtarından 32 baytlık açık anahtarı üretir. */
export async function ed25519PublicKey(secretKey) {
  const api = requireWebCrypto();
  const secret = secretKey instanceof Uint8Array ? secretKey : new Uint8Array(secretKey);
  if (secret.length !== 32) throw new WalletError("ed25519 özel anahtarı 32 bayt olmalı.", "bad_key");

  const pkcs8 = new Uint8Array(ED25519_PKCS8_PREFIX.length + secret.length);
  pkcs8.set(ED25519_PKCS8_PREFIX, 0);
  pkcs8.set(secret, ED25519_PKCS8_PREFIX.length);

  let key;
  try {
    // extractable: açık anahtarı JWK üzerinden okumak için gerekli.
    key = await api.subtle.importKey("pkcs8", pkcs8, { name: "Ed25519" }, true, ["sign"]);
  } catch {
    throw new WalletError(
      "Bu ortam ed25519 anahtarlarını desteklemiyor. Güncel bir tarayıcı ya da Node 20+ gerekir.",
      "no_ed25519"
    );
  }

  const jwk = await api.subtle.exportKey("jwk", key);
  return base64UrlToBytes(jwk.x);
}

export function solanaPath(account = 0, change = 0) {
  return `m/44'/501'/${account}'/${change}'`;
}

/** Solana hesabı: SLIP-0010 ed25519 + base58 adres. */
export async function deriveSolanaAccount(seed, { account = 0, change = 0 } = {}) {
  const path = solanaPath(account, change);
  const { key } = await deriveEd25519Slip10(seed, path);
  const publicKey = await ed25519PublicKey(key);

  const secretKey = new Uint8Array(64);
  secretKey.set(key, 0);
  secretKey.set(publicKey, 32);

  return { path, secretKey, publicKey, address: base58Encode(publicKey) };
}

/* ----------------------------- Solana işlem imzalama ----------------------------- */

function bytesToBase64(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(value) {
  const binary = atob(String(value || ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function readCompactU16(bytes, offset) {
  let value = 0;
  let shift = 0;
  let index = offset;
  // En fazla 3 bayt (Solana compact-u16).
  for (let i = 0; i < 3; i += 1) {
    const byte = bytes[index++];
    if (byte === undefined) throw new WalletError("İşlem verisi eksik.", "bad_transaction");
    value |= (byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return { value, size: index - offset };
    shift += 7;
  }
  throw new WalletError("İşlem imza sayısı okunamadı.", "bad_transaction");
}

/** 32 baytlık ed25519 özel anahtarıyla ham baytları imzalar (64 bayt döner). */
export async function signEd25519(secretKey, messageBytes) {
  const api = requireWebCrypto();
  let secret = secretKey instanceof Uint8Array ? secretKey : new Uint8Array(secretKey);
  // Solana anahtarı 64 bayt (32 özel + 32 açık) olabilir; ilk 32 bayt yeterli.
  if (secret.length === 64) secret = secret.slice(0, 32);
  if (secret.length !== 32) throw new WalletError("ed25519 özel anahtarı 32 bayt olmalı.", "bad_key");

  const pkcs8 = new Uint8Array(ED25519_PKCS8_PREFIX.length + secret.length);
  pkcs8.set(ED25519_PKCS8_PREFIX, 0);
  pkcs8.set(secret, ED25519_PKCS8_PREFIX.length);

  const key = await api.subtle.importKey("pkcs8", pkcs8, { name: "Ed25519" }, false, ["sign"]);
  const signature = await api.subtle.sign("Ed25519", key, messageBytes);
  return new Uint8Array(signature);
}

/**
 * Jupiter gibi servislerin döndürdüğü, imza yeri boş bırakılmış Solana işlemini imzalar.
 * İşlem base64 formatındadır: [imza sayısı][imzalar][mesaj].
 * Ücret ödeyen (fee payer) bizim hesabımız olduğu için ilk imza yuvası doldurulur.
 */
export async function signSolanaTransaction(secretKey, transactionBase64) {
  const bytes = base64ToBytes(transactionBase64);
  if (bytes.length < 64) throw new WalletError("İşlem çok kısa.", "bad_transaction");

  const count = readCompactU16(bytes, 0);
  if (count.value < 1) throw new WalletError("İşlemde imza yuvası yok.", "bad_transaction");

  const signaturesStart = count.size;
  const messageStart = signaturesStart + count.value * 64;
  if (messageStart >= bytes.length) throw new WalletError("İşlem mesajı okunamadı.", "bad_transaction");

  const message = bytes.subarray(messageStart);
  const signature = await signEd25519(secretKey, message);

  // İlk imza yuvası = fee payer (bizim hesap).
  bytes.set(signature, signaturesStart);
  return bytesToBase64(bytes);
}

/* ----------------------------- EVM (secp256k1) ----------------------------- */

let noblePromise = null;
async function loadNoble() {
  if (!noblePromise) {
    noblePromise = Promise.all([
      import("../../vendor/secp256k1.mjs"),
      import("../../vendor/sha3.mjs")
    ]).then(([curves, sha3]) => ({ secp256k1: curves.secp256k1, keccak256: sha3.keccak_256 }));
  }
  return noblePromise;
}

function bytesToHex(bytes) {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex) {
  const clean = String(hex ?? "").replace(/^0x/, "");
  if (clean.length % 2) throw new WalletError("Hex uzunluğu geçersiz.", "bad_hex");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

const SECP256K1_N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;

function bigTo32Bytes(value) {
  let hex = value.toString(16);
  if (hex.length > 64) hex = hex.slice(-64);
  hex = hex.padStart(64, "0");
  return hexToBytes(hex);
}

async function deriveBip32(seed, segments) {
  let block = await hmacSha512(encoder.encode("Bitcoin seed"), seed);
  let key = block.slice(0, 32);
  let chain = block.slice(32);
  const { secp256k1 } = await loadNoble();

  for (const index of segments) {
    const hardened = index >= 0x80000000;
    const data = new Uint8Array(37);
    if (hardened) {
      data[0] = 0x00;
      data.set(key, 1);
    } else {
      const pub = secp256k1.getPublicKey(key, true);
      data.set(pub, 0);
    }
    const idx = index >>> 0;
    data[33] = (idx >>> 24) & 0xff;
    data[34] = (idx >>> 16) & 0xff;
    data[35] = (idx >>> 8) & 0xff;
    data[36] = idx & 0xff;
    block = await hmacSha512(chain, data);
    // BIP32: çocuk anahtar = (IL + ebeveyn anahtar) mod n
    const il = BigInt("0x" + bytesToHex(block.slice(0, 32)));
    const parent = BigInt("0x" + bytesToHex(key));
    key = bigTo32Bytes((il + parent) % SECP256K1_N);
    chain = block.slice(32);
  }
  return key;
}

export function evmPath(account = 0, index = 0) {
  return `m/44'/60'/${account}'/0/${index}`;
}

function checksumAddress(addressHex) {
  const lower = addressHex.toLowerCase();
  return "0x" + lower.split("").map((char, i) => {
    if (!/[a-f]/.test(char)) return char;
    const hash = keccakCache[lower + i];
    return hash === undefined ? char : hash;
  }).join("");
}

const keccakCache = {};

/** EVM hesabı: BIP-44 secp256k1 özel anahtarı + 0x adres. */
export async function deriveEvmAccount(seed, { account = 0, index = 0 } = {}) {
  const path = evmPath(account, index);
  const segments = [44 + 0x80000000, 60 + 0x80000000, account + 0x80000000, 0, index];
  const privateKey = await deriveBip32(seed, segments);
  const { secp256k1, keccak256 } = await loadNoble();
  const pub = secp256k1.getPublicKey(privateKey, false);
  const hash = keccak256(pub.slice(1));
  const addressHex = bytesToHex(hash.slice(-20));
  return {
    path,
    privateKey,
    address: "0x" + addressHex,
    publicKey: pub
  };
}

/* ---- RLP / EIP-1559 imzalama ---- */

function bigToMinimalBytes(value) {
  let v = BigInt(value);
  if (v === 0n) return new Uint8Array(0);
  let hex = v.toString(16);
  if (hex.length % 2) hex = "0" + hex;
  return hexToBytes(hex);
}

function concatBytes(parts) {
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) { out.set(part, offset); offset += part.length; }
  return out;
}

function rlpEncode(item) {
  if (item instanceof Uint8Array) {
    if (item.length === 1 && item[0] < 0x80) return item;
    if (item.length <= 55) return concatBytes([new Uint8Array([0x80 + item.length]), item]);
    const len = bigToMinimalBytes(item.length);
    return concatBytes([new Uint8Array([0xb7 + len.length]), len, item]);
  }
  const payload = concatBytes(item.map(rlpEncode));
  if (payload.length <= 55) return concatBytes([new Uint8Array([0xc0 + payload.length]), payload]);
  const len = bigToMinimalBytes(payload.length);
  return concatBytes([new Uint8Array([0xf7 + len.length]), len, payload]);
}

/** EIP-1559 (type 2) işlemi imzalar ve ham hex döner. */
export async function signEvmTransaction(tx, privateKey) {
  const { secp256k1, keccak256 } = await loadNoble();
  const toBytes = tx.to ? hexToBytes(tx.to) : new Uint8Array(0);
  const dataBytes = tx.data ? hexToBytes(tx.data) : new Uint8Array(0);

  const fields = [
    bigToMinimalBytes(tx.chainId),
    bigToMinimalBytes(tx.nonce),
    bigToMinimalBytes(tx.maxPriorityFeePerGas),
    bigToMinimalBytes(tx.maxFeePerGas),
    bigToMinimalBytes(tx.gasLimit),
    toBytes,
    bigToMinimalBytes(tx.value || 0),
    dataBytes,
    []
  ];
  const unsigned = rlpEncode(fields);
  const preimage = concatBytes([new Uint8Array([0x02]), unsigned]);
  const hash = keccak256(preimage);
  const sig = secp256k1.sign(hash, privateKey, { lowS: true });
  const r = bigToMinimalBytes(sig.r);
  const s = bigToMinimalBytes(sig.s);
  const yParity = bigToMinimalBytes(sig.recovery);
  const signedFields = [
    ...fields.slice(0, 8),
    [],
    yParity,
    r,
    s
  ];
  const signed = rlpEncode(signedFields);
  const raw = concatBytes([new Uint8Array([0x02]), signed]);
  return "0x" + bytesToHex(raw);
}

/* ----------------------------- cüzdan ----------------------------- */

/** Yeni cüzdan: cümle + tohum + ilk hesap. */
export async function createWallet({ words = 12, account = 0 } = {}) {
  const mnemonic = await generateMnemonic({ words });
  const seed = await mnemonicToSeed(mnemonic);
  const derived = await deriveSolanaAccount(seed, { account });
  return { mnemonic, seed, ...derived };
}

/** Var olan cümleden cüzdanı geri kurar. */
export async function restoreWallet(mnemonic, { account = 0 } = {}) {
  const check = await verifyMnemonic(mnemonic);
  if (!check.ok) throw new WalletError(check.error, check.code);
  const normalized = checkMnemonicWords(mnemonic).words.join(" ");
  const seed = await mnemonicToSeed(normalized);
  const derived = await deriveSolanaAccount(seed, { account });
  return { mnemonic: normalized, seed, ...derived };
}

/** Doğrulama ekranı için rastgele kelime konumları seçer. */
export function pickVerificationWords(mnemonic, count = 3, random) {
  const words = normalizeMnemonic(mnemonic).split(" ").filter(Boolean);
  if (words.length === 0) throw new WalletError("Doğrulanacak cümle boş.", "empty_mnemonic");

  const wanted = Math.min(Math.max(Number(count) || 3, 1), words.length);
  const api = requireWebCrypto();
  const source = typeof random === "function" ? random : api.getRandomValues.bind(api);

  const chosen = new Set();
  const buffer = new Uint8Array(1);
  let guard = 0;

  while (chosen.size < wanted && guard < 10000) {
    source(buffer);
    chosen.add(buffer[0] % words.length);
    guard += 1;
  }

  return [...chosen]
    .sort((a, b) => a - b)
    .map((index) => ({ index, word: words[index] }));
}

export async function signSerializedVersionedTransaction(secretKey, transactionBase64) {
  const txBytes = base64ToBytes(transactionBase64);
  const { value: numSigs, size } = readCompactU16(txBytes, 0);
  const sigsOffset = size;
  const messageOffset = sigsOffset + numSigs * 64;
  const messageBytes = txBytes.slice(messageOffset);
  const requiredSigners = messageBytes.length ? messageBytes[0] : 0;
  const sigs = [];
  for (let i = 0; i < numSigs; i += 1) {
    sigs.push(txBytes.slice(sigsOffset + i * 64, sigsOffset + (i + 1) * 64));
  }
  // Eksik slot varsa sıfırla doldur.
  while (sigs.length < requiredSigners) sigs.push(new Uint8Array(64));
  // Kullanıcı (fee payer) imzası slot 0.
  const signature = await signEd25519(secretKey, messageBytes);
  sigs[0] = signature;
  function writeCompactU16(value) {
    const out = [];
    let v = value;
    while (true) {
      let byte = v & 0x7f;
      v >>= 7;
      if (v > 0) byte |= 0x80;
      out.push(byte);
      if (v === 0) break;
    }
    return new Uint8Array(out);
  }
  const countBytes = writeCompactU16(sigs.length);
  const totalSigBytes = sigs.length * 64;
  const out = new Uint8Array(countBytes.length + totalSigBytes + messageBytes.length);
  out.set(countBytes, 0);
  for (let i = 0; i < sigs.length; i += 1) out.set(sigs[i], countBytes.length + i * 64);
  out.set(messageBytes, countBytes.length + totalSigBytes);
  return bytesToBase64(out);
}

export async function signVersionedTransaction(secretKey, messageBase64, nonUserSigs = []) {
  const messageBytes = base64ToBytes(messageBase64);
  function writeCompactU16(value) {
    const out = [];
    let v = value;
    while (true) {
      let byte = v & 0x7f;
      v >>= 7;
      if (v > 0) byte |= 0x80;
      out.push(byte);
      if (v === 0) break;
    }
    return new Uint8Array(out);
  }
  const sigCount = 1 + (nonUserSigs || []).length;
  const countBytes = writeCompactU16(sigCount);
  const totalSigBytes = sigCount * 64;
  const txBytes = new Uint8Array(countBytes.length + totalSigBytes + messageBytes.length);
  txBytes.set(countBytes, 0);
  for (let i = 0; i < (nonUserSigs || []).length; i += 1) {
    const sig = base58Decode(nonUserSigs[i]);
    txBytes.set(sig, countBytes.length + 64 * (i + 1));
  }
  txBytes.set(messageBytes, countBytes.length + totalSigBytes);
  const signature = await signEd25519(secretKey, messageBytes);
  txBytes.set(signature, countBytes.length);
  return bytesToBase64(txBytes);
}

export { WORDLIST, WORD_INDEX };
