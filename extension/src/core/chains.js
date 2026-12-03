// Tiko Wallet eklentisi — ağ tanımları ve RPC yardımcıları.

export const SOL_CHAIN = {
  key: "SOL",
  kind: "solana",
  name: "Solana",
  symbol: "SOL",
  decimals: 9,
  rpc: "https://solana-rpc.publicnode.com",
  explorer: "https://solscan.io"
};

export const EVM_CHAINS = {
  ETH: {
    key: "ETH",
    kind: "evm",
    name: "Ethereum",
    symbol: "ETH",
    decimals: 18,
    chainId: 1,
    rpc: "https://eth.llamarpc.com",
    explorer: "https://etherscan.io"
  },
  BASE: {
    key: "BASE",
    kind: "evm",
    name: "Base",
    symbol: "ETH",
    decimals: 18,
    chainId: 8453,
    rpc: "https://mainnet.base.org",
    explorer: "https://basescan.org"
  },
  ARB: {
    key: "ARB",
    kind: "evm",
    name: "Arbitrum",
    symbol: "ETH",
    decimals: 18,
    chainId: 42161,
    rpc: "https://arb1.arbitrum.io/rpc",
    explorer: "https://arbiscan.io"
  },
  POLY: {
    key: "POLY",
    kind: "evm",
    name: "Polygon",
    symbol: "POL",
    decimals: 18,
    chainId: 137,
    rpc: "https://polygon-rpc.com",
    explorer: "https://polygonscan.com"
  },
  OP: {
    key: "OP",
    kind: "evm",
    name: "Optimism",
    symbol: "ETH",
    decimals: 18,
    chainId: 10,
    rpc: "https://mainnet.optimism.io",
    explorer: "https://optimistic.etherscan.io"
  },
  AVAX: {
    key: "AVAX",
    kind: "evm",
    name: "Avalanche",
    symbol: "AVAX",
    decimals: 18,
    chainId: 43114,
    rpc: "https://api.avax.network/ext/bc/C/rpc",
    explorer: "https://snowtrace.io"
  },
  BNB: {
    key: "BNB",
    kind: "evm",
    name: "BNB Chain",
    symbol: "BNB",
    decimals: 18,
    chainId: 56,
    rpc: "https://bsc-dataseed.binance.org",
    explorer: "https://bscscan.com"
  }
};

export const CHAINS = { SOL: SOL_CHAIN, ...EVM_CHAINS };
export const CHAIN_KEYS = Object.keys(CHAINS);

export function chainByKey(key) {
  return CHAINS[String(key || "").toUpperCase()] || SOL_CHAIN;
}

export function chainByChainId(chainId) {
  const wanted = Number(chainId);
  return Object.values(EVM_CHAINS).find((chain) => chain.chainId === wanted) || null;
}

export async function solRpc(method, params = []) {
  const res = await fetch(SOL_CHAIN.rpc, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(20000)
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.message || "Solana RPC hatası");
  return json.result;
}

export async function evmRpc(chainKey, method, params = []) {
  const chain = chainByKey(chainKey);
  if (chain.kind !== "evm") throw new Error("Bu ağ EVM değil.");
  const res = await fetch(chain.rpc, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(20000)
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.message || "EVM RPC hatası");
  return json.result;
}

/** Solana lamport / EVM wei cinsinden ham bakiyeyi okur. */
export async function fetchNativeBalance(chainKey, addresses) {
  const chain = chainByKey(chainKey);
  if (chain.kind === "solana") {
    const result = await solRpc("getBalance", [addresses.solana, { commitment: "confirmed" }]);
    return BigInt(result?.value ?? 0);
  }
  const raw = await evmRpc(chain.key, "eth_getBalance", [addresses.evm, "latest"]);
  return BigInt(raw || "0x0");
}

export function formatUnits(value, decimals) {
  const amount = BigInt(value ?? 0);
  const base = 10n ** BigInt(decimals);
  const whole = amount / base;
  const fraction = (amount % base).toString().padStart(decimals, "0").replace(/0+$/, "");
  const wholeText = whole.toLocaleString("tr-TR");
  return fraction ? `${wholeText},${fraction.slice(0, 6)}` : wholeText;
}

export function formatUnitsPlain(value, decimals) {
  const amount = BigInt(value ?? 0);
  const base = 10n ** BigInt(decimals);
  const whole = amount / base;
  const fraction = (amount % base).toString().padStart(decimals, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : String(whole);
}

/** "0,5" / "0.5" gibi metni en küçük birime çevirir. */
export function parseUnits(text, decimals) {
  const clean = String(text ?? "").trim().replace(/\s/g, "").replace(",", ".");
  if (!clean) throw new Error("Miktar boş.");
  if (!/^\d*\.?\d*$/.test(clean) || clean === ".") throw new Error("Miktar sayı olmalı.");
  const [wholePart = "0", fractionPart = ""] = clean.split(".");
  if (fractionPart.length > decimals) {
    throw new Error(`En fazla ${decimals} ondalık basamak girilebilir.`);
  }
  const whole = wholePart === "" ? "0" : wholePart;
  const fraction = fractionPart.padEnd(decimals, "0");
  return BigInt(whole + fraction);
}

export function shortAddress(address, size = 4) {
  const text = String(address || "");
  if (text.length <= size * 2 + 3) return text;
  return `${text.slice(0, size + 2)}…${text.slice(-size)}`;
}
