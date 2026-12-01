// Tiko Wallet — cekirdek mantik.
// Bu dosya DOM'a bagli degildir; tarayicida ve Node.js testlerinde ayni sekilde calisir.
// Tum degerler demo verisidir, hicbir blokzincir cagrisi yapilmaz.

export const SWAP_FEE_RATE = 0.0035;
export const SWAP_SLIPPAGE = 0.005;

export const SEED_ASSETS = [
  { symbol: "BTC", name: "Bitcoin", icon: "₿", tone: "btc", color: "#f4a340", amount: 0.1842, price: 3480000, change: 1.8 },
  { symbol: "ETH", name: "Ethereum", icon: "♦", tone: "eth", color: "#9ba8c8", amount: 1.85, price: 118500, change: 3.1 },
  { symbol: "SOL", name: "Solana", icon: "S", tone: "sol", color: "#80dcbf", amount: 38.5, price: 7850, change: 4.2 },
  { symbol: "USDT", name: "Tether", icon: "₮", tone: "usdt", color: "#4ec9a0", amount: 2400, price: 42.8, change: 0.1 },
  { symbol: "TRX", name: "TRON", icon: "T", tone: "trx", color: "#ed6673", amount: 21000, price: 3.42, change: -0.4 }
];

function groupThousands(value) {
  return value.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function formatDecimal(value, digits) {
  const numeric = Number(value);
  const safe = Number.isFinite(numeric) ? numeric : 0;
  const fixed = Math.abs(safe).toFixed(digits);
  const [intPart, decPart] = fixed.split(".");
  const body = digits > 0 ? `${groupThousands(intPart)},${decPart}` : groupThousands(intPart);
  return `${safe < 0 ? "-" : ""}${body}`;
}

export function formatTRY(value, digits = 2) {
  const numeric = Number(value);
  const safe = Number.isFinite(numeric) ? numeric : 0;
  return `${safe < 0 ? "-" : ""}₺ ${formatDecimal(Math.abs(safe), digits)}`;
}

export function formatAmount(value, digits = 4) {
  return formatDecimal(value, digits);
}

export function formatPercent(value) {
  const numeric = Number(value);
  const safe = Number.isFinite(numeric) ? numeric : 0;
  return `${safe >= 0 ? "+" : "−"}%${formatDecimal(Math.abs(safe), 1)}`;
}

export function formatCompact(value) {
  const numeric = Number(value);
  const safe = Number.isFinite(numeric) ? numeric : 0;
  if (Math.abs(safe) >= 1000000) return `${formatDecimal(safe / 1000000, 1)} Mn`;
  if (Math.abs(safe) >= 1000) return `${formatDecimal(safe / 1000, 1)} B`;
  return formatDecimal(safe, 0);
}

/** "12,5" / "12.5" gibi girdileri pozitif sayiya cevirir; gecersizse null doner. */
export function parseAmount(raw) {
  if (typeof raw === "number") return Number.isFinite(raw) && raw > 0 ? raw : null;
  const text = String(raw ?? "").trim().replace(/\s/g, "").replace(",", ".");
  if (text === "") return null;
  const numeric = Number(text);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
}

export function assetValue(asset) {
  const amount = Number(asset?.amount);
  const price = Number(asset?.price);
  if (!Number.isFinite(amount) || !Number.isFinite(price)) return 0;
  return amount * price;
}

export function portfolioTotal(assets) {
  return (Array.isArray(assets) ? assets : []).reduce((sum, asset) => sum + assetValue(asset), 0);
}

export function shareOf(value, total) {
  const v = Number(value);
  const t = Number(total);
  if (!Number.isFinite(v) || !Number.isFinite(t) || t <= 0) return 0;
  return (v / t) * 100;
}

export function filterAssets(assets, query) {
  const term = String(query ?? "").trim().toLocaleLowerCase("tr-TR");
  const list = Array.isArray(assets) ? assets : [];
  if (term === "") return list.slice();
  return list.filter((asset) => `${asset.name} ${asset.symbol}`.toLocaleLowerCase("tr-TR").includes(term));
}

export function filterActivity(items, { kind = "all", query = "" } = {}) {
  const term = String(query ?? "").trim().toLocaleLowerCase("tr-TR");
  return (Array.isArray(items) ? items : []).filter((item) => {
    const kindOk = kind === "all" || item.type === kind;
    if (!kindOk) return false;
    if (term === "") return true;
    return `${item.title} ${item.detail} ${item.amountText}`.toLocaleLowerCase("tr-TR").includes(term);
  });
}

export function quoteSwap({ from, to, amount, feeRate = SWAP_FEE_RATE, slippage = SWAP_SLIPPAGE }) {
  if (!from || !to) throw new Error("Takas icin iki varlik secmelisin.");
  if (from.symbol === to.symbol) throw new Error("Ayni varlik takas edilemez.");
  const parsed = parseAmount(amount);
  if (parsed === null) throw new Error("Lutfen sifirdan buyuk bir miktar gir.");
  const grossTo = (parsed * from.price) / to.price;
  const fee = grossTo * feeRate;
  const receive = grossTo - fee;
  if (!Number.isFinite(receive) || receive <= 0) throw new Error("Miktar bu takas icin cok kucuk.");
  return {
    fromSymbol: from.symbol,
    toSymbol: to.symbol,
    amount: parsed,
    rate: from.price / to.price,
    grossTo,
    fee,
    feeFiat: fee * to.price,
    receive,
    slippage,
    minReceive: receive * (1 - slippage)
  };
}

export function applySwapToAssets(assets, fromSymbol, toSymbol, amount) {
  const list = Array.isArray(assets) ? assets : [];
  const from = list.find((asset) => asset.symbol === fromSymbol);
  const to = list.find((asset) => asset.symbol === toSymbol);
  if (!from || !to) throw new Error("Varlik bulunamadi.");
  const quote = quoteSwap({ from, to, amount });
  if (quote.amount > from.amount) throw new Error("Yetersiz bakiye.");
  return {
    quote,
    assets: list.map((asset) => {
      if (asset.symbol === fromSymbol) return { ...asset, amount: asset.amount - quote.amount };
      if (asset.symbol === toSymbol) return { ...asset, amount: asset.amount + quote.receive };
      return asset;
    })
  };
}

export function validateTokenDraft(draft = {}) {
  const errors = {};
  const name = String(draft.name ?? "").trim();
  const symbol = String(draft.symbol ?? "").trim().toUpperCase();
  const description = String(draft.description ?? "").trim();
  const supply = parseAmount(String(draft.supply ?? "").replace(/\./g, ""));

  if (name.length < 3) errors.name = "Token adi en az 3 karakter olmali.";
  else if (name.length > 32) errors.name = "Token adi en fazla 32 karakter olabilir.";
  if (!/^[A-Z0-9]{2,10}$/.test(symbol)) errors.symbol = "Sembol 2-10 karakter olmali; sadece harf ve rakam.";
  if (supply === null || supply < 1000) errors.supply = "Toplam arz en az 1.000 olmali.";
  else if (supply > 1000000000000) errors.supply = "Toplam arz en fazla 1 trilyon olabilir.";
  if (description.length > 240) errors.description = "Aciklama en fazla 240 karakter olabilir.";

  return { ok: Object.keys(errors).length === 0, errors, value: { name, symbol, supply, description } };
}

export function buildToken(draft, { id, now = Date.now() } = {}) {
  const check = validateTokenDraft(draft);
  if (!check.ok) throw new Error("Token taslagi gecersiz.");
  const { name, symbol, supply, description } = check.value;
  const marketCap = Number(draft.marketCap) >= 0 ? Number(draft.marketCap) : 0;
  return {
    id: id ?? `tok_${now.toString(36)}`,
    name,
    symbol,
    supply,
    description,
    holders: 1,
    marketCap,
    progress: 0,
    creator: "Sen",
    createdAt: now
  };
}

export function progressPercent(raised, target) {
  const r = Number(raised);
  const t = Number(target);
  if (!Number.isFinite(r) || !Number.isFinite(t) || t <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((r / t) * 1000) / 10));
}

export function shortAddress(address) {
  const value = String(address ?? "").trim();
  if (value.length <= 10) return value;
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
}
