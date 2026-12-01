import test from "node:test";
import assert from "node:assert/strict";

import {
  SEED_ASSETS,
  SWAP_FEE_RATE,
  applySwapToAssets,
  assetValue,
  buildToken,
  filterActivity,
  filterAssets,
  formatAmount,
  formatCompact,
  formatPercent,
  formatTRY,
  parseAmount,
  portfolioTotal,
  progressPercent,
  quoteSwap,
  shareOf,
  shortAddress,
  validateTokenDraft
} from "../src/app/core.js";

const fakeAsset = (symbol, amount, price) => ({ symbol, name: symbol, amount, price });

test("formatTRY binlik ayirici ve kurus basamaklarini dogru yazar", () => {
  assert.equal(formatTRY(1337006), "₺ 1.337.006,00");
  assert.equal(formatTRY(0), "₺ 0,00");
  assert.equal(formatTRY(-1500.5), "-₺ 1.500,50");
  assert.equal(formatTRY("abc"), "₺ 0,00");
  assert.equal(formatTRY(42.8, 3), "₺ 42,800");
});

test("formatAmount ve formatPercent okunabilir cikti uretir", () => {
  assert.equal(formatAmount(0.1842), "0,1842");
  assert.equal(formatAmount(21000, 0), "21.000");
  assert.equal(formatPercent(1.8), "+%1,8");
  assert.equal(formatPercent(-0.4), "−%0,4");
});

test("formatCompact buyuk sayilari kisaltir", () => {
  assert.equal(formatCompact(842), "842");
  assert.equal(formatCompact(1284), "1,3 B");
  assert.equal(formatCompact(2450000), "2,5 Mn");
});

test("parseAmount gecerli girdileri sayiya, gecersizleri null'a cevirir", () => {
  assert.equal(parseAmount("12,5"), 12.5);
  assert.equal(parseAmount(" 12.5 "), 12.5);
  assert.equal(parseAmount(3), 3);
  assert.equal(parseAmount("0"), null);
  assert.equal(parseAmount("-2"), null);
  assert.equal(parseAmount(""), null);
  assert.equal(parseAmount("abc"), null);
  assert.equal(parseAmount(undefined), null);
});

test("portfoy toplami ve pay hesabi tutarli calisir", () => {
  const assets = [fakeAsset("BTC", 0.5, 1000), fakeAsset("ETH", 2, 250)];
  assert.equal(assetValue(assets[0]), 500);
  assert.equal(portfolioTotal(assets), 1000);
  assert.equal(shareOf(500, 1000), 50);
  assert.equal(shareOf(500, 0), 0);
  assert.equal(portfolioTotal([]), 0);
  assert.equal(portfolioTotal(null), 0);
});

test("SEED_ASSETS toplami sabit ve pozitiftir", () => {
  const total = portfolioTotal(SEED_ASSETS);
  assert.ok(total > 1000000);
  assert.ok(total < 3000000);
  assert.equal(SEED_ASSETS.length, 5);
});

test("filterAssets ada ve sembole gore Turkce uyumlu arar", () => {
  assert.equal(filterAssets(SEED_ASSETS, "").length, 5);
  assert.equal(filterAssets(SEED_ASSETS, "bit").length, 1);
  assert.equal(filterAssets(SEED_ASSETS, "sol").length, 1);
  assert.equal(filterAssets(SEED_ASSETS, "yok").length, 0);
  assert.equal(filterAssets(null, "btc").length, 0);
});

test("filterActivity tur ve arama metnini birlikte uygular", () => {
  const items = [
    { type: "in", title: "Alim", detail: "Bitcoin", amountText: "+ 1 BTC" },
    { type: "out", title: "Gonderim", detail: "Ethereum", amountText: "- 1 ETH" }
  ];
  assert.equal(filterActivity(items).length, 2);
  assert.equal(filterActivity(items, { kind: "in" }).length, 1);
  assert.equal(filterActivity(items, { query: "eth" }).length, 1);
  assert.equal(filterActivity(items, { kind: "out", query: "btc" }).length, 0);
});

test("quoteSwap oran, komisyon ve minimum alimi hesaplar", () => {
  const from = fakeAsset("BTC", 1, 1000);
  const to = fakeAsset("ETH", 0, 100);
  const quote = quoteSwap({ from, to, amount: "0,5" });
  assert.equal(quote.amount, 0.5);
  assert.equal(quote.rate, 10);
  assert.equal(quote.grossTo, 5);
  assert.equal(quote.fee, 5 * SWAP_FEE_RATE);
  assert.ok(quote.receive < quote.grossTo);
  assert.ok(quote.minReceive < quote.receive);
});

test("quoteSwap gecersiz girdilerde aciklayici hata firlatir", () => {
  const btc = fakeAsset("BTC", 1, 1000);
  const eth = fakeAsset("ETH", 1, 100);
  assert.throws(() => quoteSwap({ from: btc, to: btc, amount: 1 }), /Ayni varlik/);
  assert.throws(() => quoteSwap({ from: btc, to: eth, amount: "0" }), /bir miktar/);
  assert.throws(() => quoteSwap({ from: null, to: eth, amount: 1 }), /iki varlik/);
});

test("applySwapToAssets bakiyeleri gunceller ve yetersiz bakiyeyi reddeder", () => {
  const assets = [fakeAsset("BTC", 1, 1000), fakeAsset("ETH", 0, 100)];
  const { assets: next, quote } = applySwapToAssets(assets, "BTC", "ETH", 0.5);
  assert.equal(next[0].amount, 0.5);
  assert.equal(next[1].amount, quote.receive);
  assert.equal(assets[0].amount, 1, "girdi dizisi degismemeli");
  assert.throws(() => applySwapToAssets(assets, "BTC", "ETH", 5), /Yetersiz bakiye/);
  assert.throws(() => applySwapToAssets(assets, "XXX", "ETH", 1), /bulunamadi/);
});

test("validateTokenDraft alan bazli hatalar dondurur", () => {
  assert.equal(validateTokenDraft({ name: "Tiko Fan", symbol: "tiko", supply: "1000000" }).ok, true);
  assert.equal(validateTokenDraft({ name: "Tiko Fan", symbol: "TIKO", supply: "1.000.000" }).ok, true);

  const empty = validateTokenDraft({});
  assert.equal(empty.ok, false);
  assert.ok(empty.errors.name);
  assert.ok(empty.errors.symbol);
  assert.ok(empty.errors.supply);

  assert.ok(validateTokenDraft({ name: "Tiko Fan", symbol: "T", supply: 100000 }).errors.symbol);
  assert.ok(validateTokenDraft({ name: "Tiko Fan", symbol: "TIKO-T", supply: 100000 }).errors.symbol);
  assert.ok(validateTokenDraft({ name: "Tiko Fan", symbol: "TIKO", supply: 10 }).errors.supply);
  assert.ok(validateTokenDraft({ name: "Tiko Fan", symbol: "TIKO", supply: 5000000, description: "a".repeat(241) }).errors.description);
});

test("buildToken temizlenmis ve benzersiz token uretir", () => {
  const token = buildToken({ name: "  Tiko Fan  ", symbol: " tiko ", supply: "2.500.000", description: " Demo " }, { id: "tok_test" });
  assert.equal(token.id, "tok_test");
  assert.equal(token.name, "Tiko Fan");
  assert.equal(token.symbol, "TIKO");
  assert.equal(token.supply, 2500000);
  assert.equal(token.holders, 1);
  assert.equal(token.progress, 0);
  assert.throws(() => buildToken({ name: "x" }), /gecersiz/);
});

test("progressPercent 0-100 arasinda sinirlanir", () => {
  assert.equal(progressPercent(50, 100), 50);
  assert.equal(progressPercent(0, 100), 0);
  assert.equal(progressPercent(250, 100), 100);
  assert.equal(progressPercent(10, 0), 0);
  assert.equal(progressPercent(68400, 100000), 68.4);
});

test("shortAddress uzun adresleri kisaltir", () => {
  assert.equal(shortAddress("7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU"), "7xKX…gAsU");
  assert.equal(shortAddress("kisa"), "kisa");
  assert.equal(shortAddress(null), "");
});
