// Tiko Wallet eklentisi — şifreli kasa.
//
// Kurtarma cümlesi yalnızca bu cihazda, kullanıcının şifresinden türetilen bir
// anahtarla AES-GCM kullanılarak şifreli saklanır. Hiçbir sunucuya gitmez.

import { WalletError, requireWebCrypto } from "../wallet/wallet-core.js";

export const VAULT_STORAGE_KEY = "tiko.vault.v1";
export const VAULT_VERSION = 1;
export const PBKDF2_ITERATIONS = 310000;
const AAD = "tiko-extension-vault-v1";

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

export function validatePassword(password) {
  const text = String(password ?? "");
  if (text.length < 8) return { ok: false, error: "Şifre en az 8 karakter olmalı." };
  if (!/[a-zA-Z]/.test(text) || !/\d/.test(text)) {
    return { ok: false, error: "Şifre hem harf hem rakam içermeli." };
  }
  return { ok: true, value: text };
}

async function deriveVaultKey(password, salt, iterations = PBKDF2_ITERATIONS) {
  const api = requireWebCrypto();
  const baseKey = await api.subtle.importKey("raw", encoder.encode(String(password)), "PBKDF2", false, ["deriveKey"]);
  return api.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptVault(secret, password) {
  const api = requireWebCrypto();
  const check = validatePassword(password);
  if (!check.ok) throw new WalletError(check.error, "bad_password");
  const mnemonic = String(secret?.mnemonic ?? "").trim();
  if (mnemonic === "") throw new WalletError("Şifrelenecek cümle bulunamadı.", "empty_secret");

  const salt = api.getRandomValues(new Uint8Array(16));
  const iv = api.getRandomValues(new Uint8Array(12));
  const key = await deriveVaultKey(check.value, salt);

  const payload = encoder.encode(
    JSON.stringify({
      mnemonic,
      solana: String(secret?.solana ?? ""),
      evm: String(secret?.evm ?? ""),
      createdAt: Number(secret?.createdAt) || Date.now()
    })
  );
  const ciphertext = await api.subtle.encrypt({ name: "AES-GCM", iv, additionalData: encoder.encode(AAD) }, key, payload);

  return {
    version: VAULT_VERSION,
    solana: String(secret?.solana ?? ""),
    evm: String(secret?.evm ?? ""),
    createdAt: Number(secret?.createdAt) || Date.now(),
    kdf: { name: "PBKDF2-SHA256", iterations: PBKDF2_ITERATIONS, salt: bytesToBase64(salt) },
    cipher: { name: "AES-GCM", iv: bytesToBase64(iv), data: bytesToBase64(new Uint8Array(ciphertext)) }
  };
}

export async function decryptVault(vault, password) {
  const api = requireWebCrypto();
  if (!vault || typeof vault !== "object") throw new WalletError("Kasa bulunamadı.", "no_vault");
  if (vault.version !== VAULT_VERSION) throw new WalletError("Kasa sürümü desteklenmiyor.", "bad_version");

  const iterations = Number(vault?.kdf?.iterations) || PBKDF2_ITERATIONS;
  const salt = base64ToBytes(vault?.kdf?.salt);
  const iv = base64ToBytes(vault?.cipher?.iv);
  const data = base64ToBytes(vault?.cipher?.data);
  const key = await deriveVaultKey(String(password ?? ""), salt, iterations);

  let plaintext;
  try {
    plaintext = await api.subtle.decrypt({ name: "AES-GCM", iv, additionalData: encoder.encode(AAD) }, key, data);
  } catch {
    throw new WalletError("Şifre hatalı.", "bad_password");
  }

  const parsed = JSON.parse(decoder.decode(plaintext));
  if (!parsed?.mnemonic) throw new WalletError("Kasa içeriği okunamadı.", "bad_vault");
  return {
    mnemonic: parsed.mnemonic,
    solana: parsed.solana ?? "",
    evm: parsed.evm ?? "",
    createdAt: parsed.createdAt ?? null
  };
}

export async function readVault() {
  const stored = await chrome.storage.local.get(VAULT_STORAGE_KEY);
  const vault = stored?.[VAULT_STORAGE_KEY];
  return vault && vault.version === VAULT_VERSION ? vault : null;
}

export async function writeVault(vault) {
  await chrome.storage.local.set({ [VAULT_STORAGE_KEY]: vault });
  return vault;
}

export async function removeVault() {
  await chrome.storage.local.remove(VAULT_STORAGE_KEY);
}

export async function hasVault() {
  return (await readVault()) !== null;
}
