const test = require("node:test");
const assert = require("node:assert/strict");

test("community display names and comments reject markup-like input", async () => {
  const mod = await import("../src/community/community.mjs");
  assert.equal(mod.validDisplayName("Tiko Kullanıcı"), true);
  assert.equal(mod.validDisplayName("<img src=x>"), false);
  assert.equal(mod.validComment("Yararlı bir proje."), true);
  assert.equal(mod.validComment("<script>alert(1)</script>"), false);
  assert.equal(mod.validComment("x"), false);
  assert.equal(mod.validComment("a".repeat(501)), false);
});

test("community ratings stay within the integer range 1-5", async () => {
  const mod = await import("../src/community/community.mjs");
  for (const rating of [1, 2, 3, 4, 5]) assert.equal(mod.validRating(rating), true);
  for (const rating of [0, 6, 2.5, "five", null]) assert.equal(mod.validRating(rating), false);
});

test("community average calculation ignores invalid ratings", async () => {
  const mod = await import("../src/community/community.mjs");
  assert.equal(mod.averageRating([5, 4, 0, 99, "bad"]), 4.5);
});
