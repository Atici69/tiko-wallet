const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const pages = [
  "index.html",
  "admin.html",
  "community.html",
  "tiko-fan.html",
  "solana-devnet.html"
];

test("all local HTML href and src targets resolve to existing files", () => {
  const missing = [];
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), "utf8");
    const refs = [...html.matchAll(/(?:href|src)\\s*=\\s*["']([^"'<>]+)["']/gi)].map(match => match[1]);
    for (const ref of refs) {
      if (/^(?:[a-z]+:|\\/\\/|#)/i.test(ref)) continue;
      const pathname = decodeURIComponent(ref.split(/[?#]/, 1)[0]);
      if (!pathname) continue;
      const target = path.resolve(root, path.dirname(page), pathname);
      if (!target.startsWith(root + path.sep) && target !== root) {
        missing.push(`${page} -> unsafe path: ${ref}`);
      } else if (!fs.existsSync(target)) {
        missing.push(`${page} -> missing: ${ref}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});

test("admin prototype is excluded from offline public cache assets", () => {
  const sw = fs.readFileSync(path.join(root, "service-worker.js"), "utf8");
  const assets = sw.match(/const STATIC_ASSETS = \\[(.*?)\\];/s)?.[1] || "";
  assert.doesNotMatch(assets, /admin\\.html/i);
});
