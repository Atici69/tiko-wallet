import test from "node:test";
import assert from "node:assert/strict";
import { isValidSolanaAddress, getDevnetAccount } from "../src/devnet/solana-devnet.mjs";

const VALID = "11111111111111111111111111111111";

test("accepts a valid 32-byte base58 system address", () => {
  assert.equal(isValidSolanaAddress(VALID), true);
});
test("rejects malformed, short, and non-base58 addresses", () => {
  for (const value of ["", "abc", "0".repeat(32), "1".repeat(45), null, 123]) {
    assert.equal(isValidSolanaAddress(value), false);
  }
});
test("rejects address that decodes to more than 32 bytes", () => {
  assert.equal(isValidSolanaAddress("111111111111111111111111111111111"), false);
});
test("reads balance and recent signatures using read-only RPC methods", async () => {
  const calls = [];
  const fakeFetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    calls.push(body.method);
    return { ok: true, json: async () => body.method === "getBalance"
      ? { result: { value: 2500000000 } }
      : { result: [{ signature: "demo-signature", confirmationStatus: "confirmed", err: null, blockTime: 1700000000 }] } };
  };
  const result = await getDevnetAccount(VALID, fakeFetch);
  assert.equal(result.sol, 2.5);
  assert.equal(result.lamports, 2500000000);
  assert.equal(result.signatures.length, 1);
  assert.deepEqual(calls.sort(), ["getBalance", "getSignaturesForAddress"].sort());
});
test("rejects malformed address before making any network request", async () => {
  let called = false;
  await assert.rejects(() => getDevnetAccount("not-an-address", async () => { called = true; }), /Geçerli bir Solana/);
  assert.equal(called, false);
});
test("surfaces RPC errors without exposing any signing or transfer path", async () => {
  const fakeFetch = async () => ({ ok: true, json: async () => ({ error: { message: "rate limited" } }) });
  await assert.rejects(() => getDevnetAccount(VALID, fakeFetch), /rate limited/);
});
test("source contains no private-key, seed phrase, signing, or transaction broadcast API", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync(new URL("../src/devnet/solana-devnet.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(source, /sendTransaction|signTransaction|Keypair\.generate|fromSecretKey|seedPhrase|privateKey/i);
});

test("Devnet page clearly identifies testnet and requests only a public address", async () => {
  const fs = await import("node:fs");
  const html = fs.readFileSync(new URL("../solana-devnet.html", import.meta.url), "utf8");
  assert.match(html, /SOLANA DEVNET/);
  assert.match(html, /salt okunur/i);
  assert.match(html, /type="text"/);
  assert.doesNotMatch(html, /<input[^>]*(?:type="password"|seed|private|recovery)/i);
  assert.match(html, /gerçek para kullanmaz/i);
});
test("Devnet UI renders RPC data with textContent and has no signing action", async () => {
  const fs = await import("node:fs");
  const ui = fs.readFileSync(new URL("../src/devnet/solana-devnet-ui.mjs", import.meta.url), "utf8");
  assert.match(ui, /\.textContent\s*=/);
  assert.doesNotMatch(ui, /innerHTML|sendTransaction|signTransaction|Keypair\.generate/i);
});
