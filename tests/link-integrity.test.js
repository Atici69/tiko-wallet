const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const pages = ["index.html", "admin.html", "community.html", "tiko-fan.html", "solana-devnet.html"];

test("all local HTML href and src targets resolve to existing files", () => {
  const missing = [];
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), "utf8");
    const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(match => match[1]);
    for (const ref of refs) {
      const external = /^[a-z][a-z0-9+.-]*:/i.test(ref) || ref.startsWith("//") || ref.startsWith("#");
      if (external) continue;
      const pathname = decodeURIComponent(ref.split(/[?#]/, 1)[0]);
      if (!pathname) continue;
      const target = path.resolve(root, path.dirname(page), pathname);
      if (!target.startsWith(root + path.sep) && target !== root) missing.push(page + " -> unsafe path: " + ref);
      else if (!fs.existsSync(target)) missing.push(page + " -> missing: " + ref);
    }
  }
  assert.deepEqual(missing, []);
});

test("public home does not link to the unprotected admin prototype", () => {
  const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.equal(home.includes('href="admin.html"'), false);
});

test("admin prototype is excluded from offline public cache assets", () => {
  const sw = fs.readFileSync(path.join(root, "service-worker.js"), "utf8");
  const assets = sw.split("const STATIC_ASSETS = [")[1]?.split("];")[0] || "";
  assert.equal(assets.includes("admin.html"), false);
});

test("public preview packaging excludes the admin prototype and test sources", () => {
  const workflow = fs.readFileSync(path.join(root, ".github/workflows/ci.yml"), "utf8");
  assert.ok(workflow.includes("zip -r tiko-wallet-source-preview.zip"));
  assert.ok(workflow.includes('"admin.html"'));
  assert.ok(workflow.includes('"tests/*"'));
  assert.ok(workflow.includes("unzip -l tiko-wallet-source-preview.zip"));
  assert.ok(workflow.includes("admin"));
});

test("Tiko Fan dashboard links target existing project-planning sections", () => {
  const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const fan = fs.readFileSync(path.join(root, "tiko-fan.html"), "utf8");
  assert.ok(home.includes('href="tiko-fan.html#studio"'));
  assert.ok(home.includes('href="tiko-fan.html#saved"'));
  assert.ok(fan.includes('id="studio"'));
  assert.ok(fan.includes('id="saved"'));
  assert.ok(home.includes("Proje Taslağı Oluştur"));
  assert.equal(home.includes("Tokenini üret. Satışa hazırla"), false);
});
