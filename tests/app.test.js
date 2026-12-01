const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const js = fs.readFileSync(path.join(root, "src/app/app.js"), "utf8");
const css = fs.readFileSync(path.join(root, "src/styles/main.css"), "utf8");

test("main page loads the local stylesheet and app script", () => {
  assert.match(html, /src\/styles\/main\.css/);
  assert.match(html, /src\/app\/app\.js/);
});

test("all navigation targets have a matching page section", () => {
  const targets = [...html.matchAll(/data-page="([^"]+)"/g)].map(m => m[1]);
  for (const target of new Set(targets)) {
    assert.match(html, new RegExp(`id="page-${target}"`));
  }
});

test("demo UI clearly warns that balances and activity are fictional", () => {
  assert.match(html, /kurgusaldır/);
  assert.match(html, /Gerçek transfer yapmaz/);
  assert.match(html, /Gerçek varlık/);
});

test("send preview does not request a recipient address or secret phrase", () => {
  const sendSection = html.split('id="page-send"')[1].split("</section>")[0];
  assert.doesNotMatch(sendSection, /alıcı adresi.*<input/i);
  assert.doesNotMatch(sendSection, /private.?key|seed.?phrase|kurtarma kelimesi.*<input/i);
  assert.match(js, /işlem imzalanmadı, kaydedilmedi ve blokzincire gönderilmedi/);
});

test("demo interactions validate positive amounts", () => {
  assert.match(js, /amount<=0/);
  assert.match(js, /Number\.isFinite\(amount\)/);
});

test("responsive mobile navigation rules exist", () => {
  assert.match(css, /@media\(max-width:700px\)/);
  assert.match(css, /\.sidebar\{width:100%;height:62px/);
});
