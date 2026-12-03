// Tiko Wallet eklentisi — Solana yardımcıları.
//
// @solana/web3.js bağımlılığı olmadan, System Program transfer işlemini
// bayt düzeyinde kurar ve ed25519 ile imzalar.

import {
  base58Decode,
  base58Encode,
  signEd25519,
  signSerializedVersionedTransaction
} from "../wallet/wallet-core.js";
import { solRpc } from "./chains.js";

const SYSTEM_PROGRAM = "11111111111111111111111111111111";

function concatBytes(parts) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function compactU16(value) {
  let v = Number(value);
  const out = [];
  while (true) {
    let byte = v & 0x7f;
    v >>= 7;
    if (v > 0) byte |= 0x80;
    out.push(byte);
    if (v === 0) break;
  }
  return Uint8Array.from(out);
}

export function bytesToBase64(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToBytes(value) {
  const binary = atob(String(value ?? ""));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

function decodePublicKey(address) {
  const bytes = base58Decode(String(address || ""));
  if (bytes.length !== 32) throw new Error("Solana adresi geçersiz.");
  return bytes;
}

/** Yeni bir SPL transferi olmadan, yerel SOL gönderimi için işlem kurar. */
function buildTransferTransaction(fromKey, toKey, recentBlockhash, lamports) {
  const header = Uint8Array.from([1, 0, 1]);
  const keys = concatBytes([fromKey, toKey, decodePublicKey(SYSTEM_PROGRAM)]);
  const data = new Uint8Array(12);
  const view = new DataView(data.buffer);
  view.setUint32(0, 2, true); // SystemInstruction::Transfer
  view.setBigUint64(4, BigInt(lamports), true);

  const instruction = concatBytes([
    Uint8Array.from([2]), // system program hesap indeksi
    compactU16(2),
    Uint8Array.from([0, 1]), // from, to
    compactU16(data.length),
    data
  ]);

  const message = concatBytes([
    header,
    compactU16(3),
    keys,
    recentBlockhash,
    compactU16(1),
    instruction
  ]);

  return concatBytes([compactU16(1), new Uint8Array(64), message]);
}

/** SOL gönderir; imzayı (base58) döner. */
export async function sendSolTransfer(secretKey, fromAddress, toAddress, lamports) {
  if (!Number.isFinite(Number(lamports)) || Number(lamports) <= 0) throw new Error("Miktar sıfırdan büyük olmalı.");
  const fromKey = decodePublicKey(fromAddress);
  const toKey = decodePublicKey(toAddress);
  const blockhash = await solRpc("getLatestBlockhash", [{ commitment: "confirmed" }]);
  const recentBlockhash = decodePublicKey(blockhash?.value?.blockhash || "");
  const transaction = buildTransferTransaction(fromKey, toKey, recentBlockhash, lamports);
  const messageOffset = 1 + 64;
  const signature = await signEd25519(secretKey, transaction.subarray(messageOffset));
  transaction.set(signature, 1);

  const encoded = bytesToBase64(transaction);
  const result = await solRpc("sendTransaction", [encoded, { encoding: "base64", preflightCommitment: "confirmed" }]);
  if (typeof result !== "string") throw new Error("Solana ağı işlemi kabul etmedi.");
  return { signature: result };
}

/** dapp'ten gelen seri hâldeki (base64) işlemi imzalar. */
export async function signSerializedTransaction(secretKey, transactionBase64) {
  return signSerializedVersionedTransaction(secretKey, transactionBase64);
}

/** dapp'ten gelen işlemi imzalar ve ağa gönderir. */
export async function signAndSendSerialized(secretKey, transactionBase64) {
  const signed = await signSerializedVersionedTransaction(secretKey, transactionBase64);
  const signature = await solRpc("sendTransaction", [signed, { encoding: "base64", preflightCommitment: "confirmed" }]);
  if (typeof signature !== "string") throw new Error("Solana ağı işlemi kabul etmedi.");
  return signature;
}

export { base58Encode, base58Decode };
