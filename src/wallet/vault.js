// Tiko Wallet — cihazdaki şifreli kasa.
//
// Kurtarma cümlesi yalnızca kullanıcının cihazında, PIN ile türetilmiş bir anahtarla
// AES-GCM kullanılarak şifrelenmiş halde tutulur. Sunucuya hiçbir şey gitmez.
//
// Not: Bu bir yerel kasa katmanıdır; PIN kaybolursa kasa açılamaz.
// Kurtarma cümlesi kaybolursa fonlar kurtarılamaz — bu tasarım gereğidir.

import { WalletError, requireWebCrypto } from "./wallet-core.js";

export const VAULT_STORAGE_KEY = "tiko.wallet.v1";
export const VAULT_VERSION = 1;
export const PBKDF2_ITERATIONS = 310000;
const AAD = "tiko-wallet-vault-v1";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToBytes(value) {
  const binary = atob(String(value ?? ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function validatePin(pin) {
  const text = String(pin ?? "").trim();
  if (!/^\d{6,8}$/.test(text)) {
    return { ok: false, error: "PIN 6-8 haneli rakam olmalı." };
  }
  if (/^(\d)\1+$/.test(text)) {
    return { ok: false, error: "PIN aynı rakamın tekrarı olmamalı." };
  }
  return { ok: true, value: text };
}

async function deriveVaultKey(pin, salt, iterations = PBKDF2_ITERATIONS) {
  const api = requireWebCrypto();
  const baseKey = await api.subtle.importKey("raw", encoder.encode(String(pin)), "PBKDF2", false, ["deriveKey"]);
  return api.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

/** Kurtarma cümlesini PIN ile şifreleyip saklanabilir bir kasa nesnesi döndürür. */
export async function encryptVault(secret, pin) {
  const api = requireWebCrypto();
  const check = validatePin(pin);
  if (!check.ok) throw new WalletError(check.error, "bad_pin");
  const mnemonic = String(secret?.mnemonic ?? "").trim();
  if (mnemonic === "") throw new WalletError("Şifrelenecek cümle bulunamadı.", "empty_secret");

  const salt = api.getRandomValues(new Uint8Array(16));
  const iv = api.getRandomValues(new Uint8Array(12));
  const key = await deriveVaultKey(check.value, salt);

  const payload = encoder.encode(JSON.stringify({ mnemonic, address: String(secret?.address ?? ""), createdAt: Number(secret?.createdAt) || Date.now() }));
  const ciphertext = await api.subtle.encrypt({ name: "AES-GCM", iv, additionalData: encoder.encode(AAD) }, key, payload);

  return {
    version: VAULT_VERSION,
    address: String(secret?.address ?? ""),
    createdAt: Number(secret?.createdAt) || Date.now(),
    kdf: { name: "PBKDF2-SHA256", iterations: PBKDF2_ITERATIONS, salt: bytesToBase64(salt) },
    cipher: { name: "AES-GCM", iv: bytesToBase64(iv), data: bytesToBase64(new Uint8Array(ciphertext)) }
  };
}

/** Kasayı PIN ile çözer. Yanlış PIN'de bad_pin hatası fırlatır. */
export async function decryptVault(vault, pin) {
  const api = requireWebCrypto();
  if (!vault || typeof vault !== "object") throw new WalletError("Kasa bulunamadı.", "no_vault");
  if (vault.version !== VAULT_VERSION) throw new WalletError("Kasa sürümü desteklenmiyor.", "bad_version");

  const iterations = Number(vault?.kdf?.iterations) || PBKDF2_ITERATIONS;
  const salt = base64ToBytes(vault?.kdf?.salt);
  const iv = base64ToBytes(vault?.cipher?.iv);
  const data = base64ToBytes(vault?.cipher?.data);
  const key = await deriveVaultKey(String(pin ?? "").trim(), salt, iterations);

  let plaintext;
  try {
    plaintext = await api.subtle.decrypt({ name: "AES-GCM", iv, additionalData: encoder.encode(AAD) }, key, data);
  } catch {
    throw new WalletError("PIN hatalı ya da kasa bozulmuş.", "bad_pin");
  }

  const parsed = JSON.parse(decoder.decode(plaintext));
  if (!parsed?.mnemonic) throw new WalletError("Kasa içeriği okunamadı.", "bad_vault");
  return { mnemonic: parsed.mnemonic, address: parsed.address ?? "", createdAt: parsed.createdAt ?? null };
}

/* ----------------------------- yerel saklama ----------------------------- */

function storage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function hasVault() {
  return readVault() !== null;
}

export function readVault() {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(VAULT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.version === VAULT_VERSION ? parsed : null;
  } catch {
    return null;
  }
}

export function writeVault(vault) {
  const store = storage();
  if (!store) throw new WalletError("Tarayıcı yerel depolamaya izin vermiyor.", "no_storage");
  store.setItem(VAULT_STORAGE_KEY, JSON.stringify(vault));
  return vault;
}

export function removeVault() {
  const store = storage();
  if (!store) return;
  store.removeItem(VAULT_STORAGE_KEY);
}
