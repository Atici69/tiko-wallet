// Tiko Wallet eklentisi — EVM (secp256k1) yardımcıları.

import { secp256k1 } from "../../vendor/secp256k1.mjs";
import { keccak_256 } from "../../vendor/sha3.mjs";
import { signEvmTransaction } from "../wallet/wallet-core.js";
import { chainByKey, evmRpc } from "./chains.js";

const encoder = new TextEncoder();

export function bytesToHex(bytes) {
  return "0x" + Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function hexToBytes(value) {
  const clean = String(value ?? "").replace(/^0x/i, "");
  if (clean.length % 2 !== 0) throw new Error("Hex verisi geçersiz.");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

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

function bigintTo32(value) {
  let v = BigInt(value);
  if (v < 0n) {
    // İkiye tümleyen (two's complement) temsili.
    v = (1n << 256n) + v;
  }
  const hexText = v.toString(16).padStart(64, "0");
  return hexToBytes(hexText.slice(-64));
}

function numberTo32(value) {
  return bigintTo32(BigInt(value));
}

function pad32(bytes) {
  if (bytes.length > 32) throw new Error("32 bayttan uzun değer.");
  const out = new Uint8Array(32);
  out.set(bytes, 32 - bytes.length);
  return out;
}

function signDigest(digest, privateKey) {
  const signature = secp256k1.sign(digest, privateKey, { lowS: true });
  const out = new Uint8Array(65);
  out.set(bigintTo32(signature.r), 0);
  out.set(bigintTo32(signature.s), 32);
  out[64] = 27 + signature.recovery;
  return bytesToHex(out);
}

/** EIP-191 personal_sign: "\x19Ethereum Signed Message:\n<len><mesaj>". */
export function hashPersonalMessage(messageBytes) {
  const prefix = encoder.encode(`\x19Ethereum Signed Message:\n${messageBytes.length}`);
  return keccak_256(concatBytes([prefix, messageBytes]));
}

export function personalSign(privateKey, messageBytes) {
  return signDigest(hashPersonalMessage(messageBytes), privateKey);
}

/* ------------------------------ EIP-712 ------------------------------ */

function typeDependencies(primaryType, types, found = new Set()) {
  if (!types[primaryType]) return found;
  for (const field of types[primaryType]) {
    const base = String(field.type).replace(/\[\d*\]$/, "");
    if (types[base] && base !== primaryType && !found.has(base)) {
      found.add(base);
      typeDependencies(base, types, found);
    }
  }
  return found;
}

export function encodeType(primaryType, types) {
  if (!types[primaryType]) throw new Error(`Bilinmeyen tip: ${primaryType}`);
  const fields = types[primaryType].map((f) => `${f.type} ${f.name}`).join(",");
  const deps = [...typeDependencies(primaryType, types)].filter((t) => t !== primaryType).sort();
  const rest = deps.map((dep) => `${dep}(${types[dep].map((f) => `${f.type} ${f.name}`).join(",")})`);
  return `${primaryType}(${fields})${rest.join("")}`;
}

function encodeValue(type, value, types) {
  const arrayMatch = /^(.*)\[(\d*)\]$/.exec(String(type));
  if (arrayMatch) {
    const inner = arrayMatch[1];
    if (!Array.isArray(value)) throw new Error(`${type} için dizi bekleniyordu.`);
    return keccak_256(concatBytes(value.map((item) => encodeValue(inner, item, types))));
  }
  if (types[type]) {
    return keccak_256(encodeData(type, value ?? {}, types));
  }
  switch (type) {
    case "string":
      return keccak_256(encoder.encode(String(value ?? "")));
    case "bytes":
      return keccak_256(hexToBytes(value ?? "0x"));
    case "bool":
      return numberTo32(value ? 1 : 0);
    case "address": {
      const address = hexToBytes(value ?? "");
      if (address.length !== 20) throw new Error("EIP-712 adresi geçersiz.");
      return pad32(address);
    }
    default:
      break;
  }
  if (/^u?int\d*$/.test(type)) return bigintTo32(BigInt(value ?? 0));
  if (/^bytes\d+$/.test(type)) {
    const size = Number(type.slice(5));
    const bytes = hexToBytes(value ?? "0x");
    if (bytes.length > size) throw new Error(`${type} için değer çok uzun.`);
    const out = new Uint8Array(size);
    out.set(bytes);
    return pad32(out);
  }
  throw new Error(`Desteklenmeyen EIP-712 tipi: ${type}`);
}

function encodeData(primaryType, data, types) {
  const parts = [keccak_256(encoder.encode(encodeType(primaryType, types)))];
  for (const field of types[primaryType]) {
    parts.push(encodeValue(field.type, data?.[field.name], types));
  }
  return concatBytes(parts);
}

export function hashStruct(primaryType, data, types) {
  return keccak_256(encodeData(primaryType, data, types));
}

function domainTypesFor(domain) {
  const fields = [];
  if (domain.name !== undefined) fields.push({ name: "name", type: "string" });
  if (domain.version !== undefined) fields.push({ name: "version", type: "string" });
  if (domain.chainId !== undefined) fields.push({ name: "chainId", type: "uint256" });
  if (domain.verifyingContract !== undefined) fields.push({ name: "verifyingContract", type: "address" });
  if (domain.salt !== undefined) fields.push({ name: "salt", type: "bytes32" });
  return fields;
}

/** eth_signTypedData_v4 yükünün 32 baytlık özetini üretir. */
export function hashTypedData(typed) {
  const types = { ...(typed?.types || {}) };
  types.EIP712Domain = types.EIP712Domain || domainTypesFor(typed?.domain || {});
  const domainSeparator = hashStruct("EIP712Domain", typed?.domain || {}, types);
  const primaryType = typed?.primaryType;
  if (!primaryType) throw new Error("primaryType eksik.");
  const structHash = hashStruct(primaryType, typed?.message || {}, types);
  return keccak_256(concatBytes([new Uint8Array([0x19, 0x01]), domainSeparator, structHash]));
}

export function signTypedData(privateKey, typed) {
  return signDigest(hashTypedData(typed), privateKey);
}

/* ------------------------------ işlem gönderme ------------------------------ */

function toQuantity(value) {
  return "0x" + BigInt(value).toString(16);
}

async function feeSuggestions(chainKey) {
  try {
    const history = await evmRpc(chainKey, "eth_feeHistory", ["0x5", "latest", [50]]);
    const baseFees = history?.baseFeePerGas || [];
    const baseFee = BigInt(baseFees[baseFees.length - 1] || "0x0");
    const rewards = history?.reward || [];
    const lastReward = rewards[rewards.length - 1]?.[0];
    const priority = lastReward ? BigInt(lastReward) : 1000000000n;
    return {
      maxPriorityFeePerGas: priority > 0n ? priority : 1000000000n,
      maxFeePerGas: baseFee * 2n + (priority > 0n ? priority : 1000000000n)
    };
  } catch {
    const gasPrice = BigInt(await evmRpc(chainKey, "eth_gasPrice", []));
    return { maxPriorityFeePerGas: gasPrice / 10n, maxFeePerGas: gasPrice };
  }
}

/**
 * EVM işlemini doldurur, imzalar ve ağa gönderir.
 * dapp'ten gelen kısmi alanları (to, value, data, gas, nonce) kabul eder.
 */
export async function sendEvmTransaction(chainKey, privateKey, from, request = {}) {
  const chain = chainByKey(chainKey);
  if (chain.kind !== "evm") throw new Error("Bu ağ EVM değil.");
  const to = String(request.to || "");
  if (to && !/^0x[0-9a-fA-F]{40}$/.test(to)) throw new Error("Alıcı adresi geçersiz (0x ile başlayan 40 karakter).");
  const data = request.data && request.data !== "0x" ? String(request.data) : "0x";
  const value = BigInt(request.value ?? 0);

  const nonceRaw = await evmRpc(chain.key, "eth_getTransactionCount", [from, "pending"]);
  const nonce = Number(BigInt(nonceRaw));

  let gasLimit;
  if (request.gas) {
    gasLimit = BigInt(request.gas);
  } else {
    const estimate = await evmRpc(chain.key, "eth_estimateGas", [
      { from, to: to || undefined, value: toQuantity(value), data }
    ]).catch(() => null);
    gasLimit = estimate ? (BigInt(estimate) * 12n) / 10n : to || data !== "0x" ? 120000n : 21000n;
  }

  let fees;
  if (request.maxFeePerGas) {
    fees = {
      maxFeePerGas: BigInt(request.maxFeePerGas),
      maxPriorityFeePerGas: BigInt(request.maxPriorityFeePerGas ?? request.maxFeePerGas)
    };
  } else if (request.gasPrice) {
    fees = { maxFeePerGas: BigInt(request.gasPrice), maxPriorityFeePerGas: BigInt(request.gasPrice) };
  } else {
    fees = await feeSuggestions(chain.key);
  }

  const tx = {
    chainId: chain.chainId,
    nonce,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
    maxFeePerGas: fees.maxFeePerGas,
    gasLimit,
    to,
    value,
    data
  };
  const raw = await signEvmTransaction(tx, privateKey);
  const hash = await evmRpc(chain.key, "eth_sendRawTransaction", [raw]);
  if (typeof hash !== "string" || !hash.startsWith("0x")) throw new Error("Ağ işlemi kabul etmedi.");
  return { hash, gasLimit, maxFeePerGas: fees.maxFeePerGas, nonce };
}
