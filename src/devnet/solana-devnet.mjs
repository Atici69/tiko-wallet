const DEVNET_RPC = "https://api.devnet.solana.com";
const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export function isValidSolanaAddress(address) {
  if (typeof address !== "string" || address.length < 32 || address.length > 44) return false;
  let value = 0n;
  for (const char of address) {
    const digit = ALPHABET.indexOf(char);
    if (digit < 0) return false;
    value = value * 58n + BigInt(digit);
  }
  let bytes = 0;
  while (value > 0n) {
    value >>= 8n;
    bytes++;
  }
  for (const char of address) {
    if (char !== "1") break;
    bytes++;
  }
  return bytes === 32;
}

async function rpc(method, params, fetchImpl = globalThis.fetch) {
  if (typeof fetchImpl !== "function") throw new Error("Bu ortamda ağ isteği desteklenmiyor.");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetchImpl(DEVNET_RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: controller.signal
    });
    if (!response.ok) throw new Error("Solana Devnet şu anda yanıt vermiyor (HTTP " + response.status + ").");
    const payload = await response.json();
    if (payload.error) throw new Error(payload.error.message || "Devnet RPC isteği başarısız.");
    return payload.result;
  } catch (error) {
    if (error.name === "AbortError") throw new Error("Bağlantı zaman aşımına uğradı. Daha sonra tekrar dene.");
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export async function getDevnetAccount(address, fetchImpl = globalThis.fetch) {
  if (!isValidSolanaAddress(address)) throw new Error("Geçerli bir Solana açık adresi gir. Gizli anahtar veya kurtarma kelimesi girme.");
  const [balance, signatures] = await Promise.all([
    rpc("getBalance", [address, { commitment: "confirmed" }], fetchImpl),
    rpc("getSignaturesForAddress", [address, { limit: 5, commitment: "confirmed" }], fetchImpl)
  ]);
  if (!balance || !Number.isSafeInteger(balance.value) || balance.value < 0) {
    throw new Error("Devnet bakiye yanıtı beklenen biçimde değil.");
  }
  if (!Array.isArray(signatures)) throw new Error("Devnet işlem geçmişi yanıtı beklenen biçimde değil.");
  return {
    address,
    sol: balance.value / 1_000_000_000,
    lamports: balance.value,
    signatures: signatures.map(item => ({
      signature: String(item.signature || ""),
      confirmationStatus: String(item.confirmationStatus || "bilinmiyor"),
      err: item.err ?? null,
      blockTime: Number.isFinite(item.blockTime) ? item.blockTime : null
    }))
  };
}
