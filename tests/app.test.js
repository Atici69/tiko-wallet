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
  assert.match(html, /kurgusaldır/i);
  assert.match(html, /Gerçek transfer yapmaz/i);
  assert.match(html, /Gerçek varlık/i);
});

test("send preview does not request a recipient address or secret phrase", () => {
  const sendSection = html.split('id="page-send"')[1].split("</section>")[0];
  assert.doesNotMatch(sendSection, /<(?:input|textarea|select)[^>]*(?:id|name)="[^"]*(?:recipient|address|private|seed|recovery)/i);
  assert.doesNotMatch(sendSection, /<label[^>]*for="[^"]*(?:recipient|address|private|seed|recovery)/i);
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


test("mobile navigation exposes every page, including demo flows and settings", () => {
  const nav = html.split('<nav class="nav-list">')[1].split("</nav>")[0];
  for (const target of ["dashboard","assets","activity","receive","send","settings"]) {
    assert.match(nav, new RegExp(`data-page="${target}"`));
  }
  assert.doesNotMatch(css, /data-page="receive"[^}]*display:\s*none|data-page="send"[^}]*display:\s*none/);
});

test("asset detail page includes clearly labeled demo chart and portfolio metrics", () => {
  assert.match(html, /id="page-detail"/);
  assert.match(html, /ÖRNEK GRAFİK/);
  assert.match(html, /Canlı piyasa verisi değildir/);
  assert.match(html, /id="detail-share"/);
});
test("asset cards open details and timeframe controls only change demo labels", () => {
  assert.match(js, /data-asset-detail/);
  assert.match(js, /function openAssetDetail/);
  assert.match(js, /Son 1 hafta/);
  assert.doesNotMatch(js, /fetch\s*\(|WebSocket|ethereum\.request/);
});
test("asset detail layout adapts to mobile", () => {
  assert.match(css, /\.detail-stats\{grid-template-columns:1fr/);
});

test("portfolio allocation is clearly marked as fictional demo data", () => {
  assert.match(html, /Temsili oranlar/);
  assert.match(html, /id="distribution-legend"/);
  assert.match(js, /function renderDistribution/);
  assert.match(js, /conic-gradient/);
});
test("demo profile does not request personal account credentials", () => {
  assert.match(html, /Yerel önizleme profili/);
  assert.match(html, /Gerçek hesap, e-posta veya kişisel bilgi kullanılmaz/);
  const settings = html.split('id="page-settings"')[1].split("</section>")[0];
  assert.doesNotMatch(settings, /<input|type="password"|recovery|seed.?phrase/i);
});
test("asset detail and receive handlers are registered at page load", () => {
  assert.match(js, /function openAssetDetail/);
  assert.ok(js.includes('document.addEventListener("click"'));
  assert.match(js, /render\(\);\s*$/);
  assert.equal(js.includes("render();});"), false);
});

test("asset list supports name and ticker search", () => {
  assert.match(html, /id="asset-search"/);
  assert.match(js, /function renderAssetList/);
  assert.match(js, /toLocaleLowerCase\("tr-TR"\)/);
});
test("activity list supports text search and direction filtering", () => {
  assert.match(html, /id="activity-search"/);
  assert.match(html, /id="activity-filter"/);
  assert.match(js, /function renderActivityList/);
  assert.match(js, /kind==="all"\|\|item.type===kind/);
});
test("search controls remain responsive on mobile", () => {
  assert.match(css, /\.list-tools/);
  assert.match(css, /@media\(max-width:700px\)\{\.list-tools/);
});


test("notification center contains only clearly labeled fictional demo notices", () => {
  assert.match(html, /id="notification-panel"/);
  assert.match(html, /Yalnızca arayüz örnekleri/);
  assert.match(html, /tamamen kurgusaldır/);
  assert.match(html, /özel anahtar veya kurtarma kelimesi girmeyin/);
});
test("notification center supports toggle, dismiss, and Escape without external services", () => {
  assert.match(html, /aria-expanded="false"/);
  assert.match(js, /function closeNotifications/);
  assert.match(js, /notification-dismiss/);
  assert.match(js, /event.key==="Escape"/);
  assert.doesNotMatch(js, /fetch\s*\(|WebSocket/);
  assert.match(css, /\.notification-panel\[hidden\]\{display:none\}/);
});


test("service worker caches only an explicit public static asset allowlist", () => {
  const sw = fs.readFileSync(path.join(root, "service-worker.js"), "utf8");
  assert.match(sw, /STATIC_ASSETS/);
  assert.match(sw, /STATIC_PATHS\.has\(url\.pathname\)/);
  assert.match(sw, /url\.origin !== self\.location\.origin/);
  assert.doesNotMatch(sw, /admin\.html/);
  assert.doesNotMatch(sw, /c\.put\(e\.request/);
});

test("admin preview is clearly marked as non-production and non-indexable", () => {
  const admin = fs.readFileSync(path.join(root, "admin.html"), "utf8");
  assert.match(admin, /noindex,nofollow,noarchive/);
  assert.match(admin, /CANLIYA AÇMAYIN/);
  assert.match(admin, /sunucu tarafı oturum/);
});
