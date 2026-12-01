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

/* ----------------------------- metin yardımcıları ----------------------------- */

export function normalizeMnemonic(input) {
  return String(input ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[.,;:!?()[\]{}"']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function splitMnemonic(input) {
  const normalized = normalizeMnemonic(input);
  return normalized === "" ? [] : normalized.split(" ");
}

/** Senkron ön kontrol: kelime sayısı ve listede olup olmadığı. Kontrol basamağı için verifyMnemonic kullan. */
export function checkMnemonicWords(input) {
  const words = splitMnemonic(input);
  const wordCount = words.length;
  const unknownWords = [...new Set(words.filter((word) => !WORD_INDEX.has(word)))];
  const errors = [];

  if (wordCount !== 12 && wordCount !== 24) {
    errors.push(`Kurtarma cümlesi 12 ya da 24 kelime olmalı (şu an ${wordCount}).`);
  }
  if (unknownWords.length > 0) {
    errors.push(`Listede olmayan kelime: ${unknownWords.join(", ")}`);
  }

  return { words, wordCount, unknownWords, errors, ok: errors.length === 0 };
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

/** Kurtarma cümlesini doğrular ve entropisini döndürür. Geçersizse hata fırlatır. */
export async function mnemonicToEntropy(mnemonic) {
  const check = checkMnemonicWords(mnemonic);
  if (!check.ok) throw new WalletError(check.errors.join(" "), "bad_mnemonic");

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
      throw new WalletError("Kurtarma cümlesi geçersiz: kelimeler listede var ama kontrol basamağı uyuşmuyor.", "bad_checksum");
    }
  }

  return entropy;
}

export async function verifyMnemonic(input) {
  try {
    await mnemonicToEntropy(input);
    return { ok: true };
  } catch (error) {
    return { ok: false, code: error.code ?? "bad_mnemonic", error: error.message };
  }
}

/** Kriptografik olarak güvenli rastgelelikle yeni kurtarma cümlesi üretir. */
export async function generateMnemonic({ words = 12, random } = {}) {
  if (words !== 12 && words !== 24) {
    throw new WalletError("12 veya 24 kelime seçilebilir.", "bad_word_count");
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
  const password = normalizeMnemonic(mnemonic).normalize("NFKD");
  if (password === "") throw new WalletError("Kurtarma cümlesi boş olamaz.", "empty_mnemonic");
  const salt = `mnemonic${String(passphrase).normalize("NFKD")}`;

  const baseKey = await api.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await api.subtle.deriveBits(
    { name: "PBKDF2", salt: encoder.encode(salt), iterations: 2048, hash: "SHA-512" },
    baseKey,
    512
  );
  return new Uint8Array(bits);
}

/* ----------------------------- SLIP-0010 (ed25519) ----------------------------- */

async function hmacSha512(keyBytes, dataBytes) {
  const api = requireWebCrypto();
  const key = await api.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const signature = await api.subtle.sign("HMAC", key, dataBytes);
  return new Uint8Array(signature);
}

export function parseHardenedPath(path) {
  const text = String(path ?? "").trim();
  if (!text.startsWith("m/")) throw new WalletError(`Geçersiz yol: ${text}`, "bad_path");
  const segments = text.slice(2).split("/");
  return segments.map((segment) => {
    if (!/^\d+'$/.test(segment)) {
      throw new WalletError(`ed25519 yalnızca sertleştirilmiş adım destekler: ${segment}`, "bad_path");
    }
    const index = Number(segment.slice(0, -1));
    if (index > 0x7fffffff) throw new WalletError(`Yol adımı çok büyük: ${segment}`, "bad_path");
    return index;
  });
}

/** SLIP-0010 ed25519 türetme. Tüm adımlar sertleştirilmiş olmalıdır. */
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

  let output = "1".repeat(zeros);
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
  if (!(secretKey instanceof Uint8Array) || secretKey.length !== 32) {
    throw new WalletError("ed25519 özel anahtarı 32 bayt olmalı.", "bad_secret_key");
  }

  const pkcs8 = new Uint8Array(ED25519_PKCS8_PREFIX.length + secretKey.length);
  pkcs8.set(ED25519_PKCS8_PREFIX, 0);
  pkcs8.set(secretKey, ED25519_PKCS8_PREFIX.length);

  let key;
  try {
    key = await api.subtle.importKey("pkcs8", pkcs8, { name: "Ed25519" }, true, ["sign"]);
  } catch {
    throw new WalletError(
      "Bu tarayıcı ed25519 anahtarlarını desteklemiyor. Chrome 113+, Edge 113+, Safari 17+ veya Firefox 130+ dene.",
      "no_ed25519"
    );
  }

  const jwk = await api.subtle.exportKey("jwk", key);
  if (!jwk?.x) throw new WalletError("Açık anahtar okunamadı.", "no_public_key");
  return base64UrlToBytes(jwk.x);
}

export function solanaPath(account = 0, change = 0) {
  return `m/44'/501'/${Number(account)}'/${Number(change)}'`;
}

/** Tohumdan Solana hesabı türetir (Phantom/Solflare ile aynı yol). */
export async function deriveSolanaAccount(seed, { account = 0, change = 0 } = {}) {
  const path = solanaPath(account, change);
  const { key } = await deriveEd25519Slip10(seed, path);
  const publicKey = await ed25519PublicKey(key);

  const secretKey = new Uint8Array(64);
  secretKey.set(key, 0);
  secretKey.set(publicKey, 32);

  return { path, secretKey, publicKey, address: base58Encode(publicKey) };
}

/** Yeni cüzdan: cümle + tohum + ilk hesap. */
export async function createWallet({ words = 12, account = 0 } = {}) {
  const mnemonic = await generateMnemonic({ words });
  const seed = await mnemonicToSeed(mnemonic);
  const derived = await deriveSolanaAccount(seed, { account });
  return { mnemonic, seed, ...derived };
}

/** Var olan cümleden cüzdanı geri yükler. */
export async function restoreWallet(mnemonic, { account = 0 } = {}) {
  const check = await verifyMnemonic(mnemonic);
  if (!check.ok) throw new WalletError(check.error, check.code);
  const normalized = normalizeMnemonic(mnemonic);
  const seed = await mnemonicToSeed(normalized);
  const derived = await deriveSolanaAccount(seed, { account });
  return { mnemonic: normalized, seed, ...derived };
}

/** Doğrulama ekranı için rastgele kelime konumları seçer. */
export function pickVerificationWords(mnemonic, count = 3, random) {
  const words = splitMnemonic(mnemonic);
  if (count > words.length) throw new WalletError("Doğrulama için kelime sayısı yetersiz.", "bad_verification_count");
  const api = requireWebCrypto();
  const source = typeof random === "function" ? random : api.getRandomValues.bind(api);

  const positions = new Set();
  let guard = 0;
  while (positions.size < count && guard < 500) {
    const buffer = new Uint32Array(1);
    source(buffer);
    positions.add(buffer[0] % words.length);
    guard += 1;
  }

  return [...positions]
    .sort((a, b) => a - b)
    .map((index) => ({ index, word: words[index] }));
}

export { WORDLIST, WORD_INDEX };
