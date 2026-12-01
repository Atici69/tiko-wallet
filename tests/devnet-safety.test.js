const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");

test("Solana public-address validation accepts the System Program address", async () => {
  const { isValidSolanaAddress } = await import("../src/devnet/solana-devnet.mjs");
  assert.equal(isValidSolanaAddress("11111111111111111111111111111111"), true);
});

test("Solana public-address validation rejects malformed input", async () => {
  const { isValidSolanaAddress } = await import("../src/devnet/solana-devnet.mjs");
  for (const value of ["", "short", "0".repeat(32), "1".repeat(45), null, 123]) {
    assert.equal(isValidSolanaAddress(value), false);
  }
});

test("invalid address is rejected before any network request", async () => {
  const { getDevnetAccount } = await import("../src/devnet/solana-devnet.mjs");
  let called = false;
  await assert.rejects(
    getDevnetAccount("not-a-valid-address", async () => { called = true; }),
    /Geçerli bir Solana açık adresi/
  );
  assert.equal(called, false);
});

test("Devnet client contains only the two approved read-only RPC methods", () => {
  const source = readFileSync(resolve(__dirname, "../src/devnet/solana-devnet.mjs"), "utf8");
  assert.match(source, /rpc\("getBalance"/);
  assert.match(source, /rpc\("getSignaturesForAddress"/);
  assert.doesNotMatch(source, /sendTransaction|sendRawTransaction|requestAirdrop|signTransaction|sendAndConfirmTransaction/);
});
