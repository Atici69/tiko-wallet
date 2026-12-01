// Tiko Wallet — arayuz katmani.
// Cekirdek mantik core.js icinde; burada yalnizca DOM ve demo durumu var.
// Hicbir ag cagrisi, anahtar uretimi veya imzalama yapilmaz.

import {
  SEED_ASSETS,
  applySwapToAssets,
  assetValue,
  buildToken,
  filterActivity,
  filterAssets,
  formatAmount,
  formatCompact,
  formatPercent,
  formatTRY,
  portfolioTotal,
  progressPercent,
  quoteSwap,
  shareOf,
  shortAddress,
  validateTokenDraft
} from "./core.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

const PAGE_LABELS = {
  dashboard: "Genel Bakış",
  assets: "Varlıklar",
  detail: "Varlık Detayı",
  activity: "Hareketler",
  swap: "Takas",
  receive: "Demo Alım",
  send: "Demo Gönderim",
  community: "Topluluk",
  studio: "Token Stüdyo",
  security: "Güvenlik"
};

const PERIODS = {
  "1G": { label: "Son 1 gün", path: "M0 145 C45 132 62 150 105 112 S165 130 205 94 S260 111 305 83 S360 100 405 61 S460 82 500 54 S555 72 600 35 S655 49 700 18" },
  "1H": { label: "Son 1 hafta", path: "M0 120 C60 130 90 96 140 104 S220 118 260 88 S330 96 380 70 S450 84 500 58 S580 64 640 40 L700 34" },
  "1A": { label: "Son 1 ay", path: "M0 160 C70 150 100 120 160 124 S240 96 300 92 S380 62 430 68 S510 44 560 40 S640 26 700 30" },
  "1Y": { label: "Son 1 yıl", path: "M0 170 C60 168 110 148 170 150 S250 120 310 122 S390 88 450 92 S540 54 600 50 S660 40 700 44" },
  "Tümü": { label: "Tüm zamanlar", path: "M0 178 C80 176 120 158 180 160 S270 130 330 134 S420 100 480 104 S570 66 630 62 S690 54 700 52" }
};

const CAMPAIGNS = [
  { id: "c1", name: "Tiko Fan Kit", symbol: "TIKO", blurb: "Topluluk içerik üreticilerini ödüllendiren demo kampanya.", raised: 68400, target: 100000, holders: 1284 },
  { id: "c2", name: "Sahne Işıkları", symbol: "SAHNE", blurb: "Konser biletlerinde indirim sağlayan demo token kampanyası.", raised: 41250, target: 75000, holders: 842 },
  { id: "c3", name: "Yeni Üye Havuzu", symbol: "YENI", blurb: "İlk 1.000 topluluk üyesine dağıtılacak demo ödül havuzu.", raised: 92000, target: 120000, holders: 2310 }
];

const SEED_TOKENS = [
  { id: "tok_tiko", name: "Tiko Fan Token", symbol: "TIKO", supply: 1000000, description: "Topluluk etkinliklerinde puan ve ödül birimi.", holders: 1284, marketCap: 68400, progress: 68.4 },
  { id: "tok_sahne", name: "Sahne Işıkları", symbol: "SAHNE", supply: 2500000, description: "Konser ve sahne etkinlikleri için demo token.", holders: 842, marketCap: 41250, progress: 55 },
  { id: "tok_yeni", name: "Yeni Üye Havuzu", symbol: "YENI", supply: 500000, description: "Yeni üyelere dağıtılan demo hoş geldin havuzu.", holders: 2310, marketCap: 92000, progress: 76.7 }
];

const SEED_POSTS = [
  { id: "p1", author: "Elif Kaya", handle: "@elifk", initials: "EK", time: "12 dk", tag: "Token Stüdyo", text: "Stüdyoda 5 dakikada token taslağı çıkardım. Önizleme kartı gerçekten eğlenceli olmuş, eline sağlık ekibe!", likes: 128 },
  { id: "p2", author: "Mert Aydın", handle: "@merty", initials: "MA", time: "48 dk", tag: "Kampanya", text: "Tiko Fan Kit kampanyası hedefin yarısını geçti. Bu tempoyla haftaya kapanır gibi görünüyor.", likes: 74 },
  { id: "p3", author: "Zeynep D.", handle: "@zeyd", initials: "ZD", time: "2 sa", tag: "Güvenlik", text: "Anahtarın cihazda kalması en sevdiğim kısım. Cüzdan uygulaması çıkınca ilk deneyeceğim şey bu olacak.", likes: 213 }
];

const state = {
  assets: SEED_ASSETS.map((asset) => ({ ...asset })),
  activities: [
    { type: "in", title: "Demo varlık alımı", detail: "Bitcoin · Bugün, 10:42", amountText: "+ 0,025 BTC", status: "Simülasyon" },
    { type: "out", title: "Demo gönderim denemesi", detail: "Ethereum · Dün, 16:18", amountText: "− 0,12 ETH", status: "Gönderilmedi" },
    { type: "swap", title: "Demo takas", detail: "SOL → USDT · 2 gün önce", amountText: "1.200 USDT", status: "Simülasyon" },
    { type: "in", title: "Demo varlık alımı", detail: "Solana · 3 gün önce", amountText: "+ 2,5 SOL", status: "Simülasyon" },
    { type: "mint", title: "Topluluk tokenı oluşturuldu", detail: "TIKO · 5 gün önce", amountText: "1.000.000 TIKO", status: "Demo" }
  ],
  tokens: SEED_TOKENS.map((token) => ({ ...token })),
  posts: SEED_POSTS.map((post) => ({ ...post, liked: false })),
  joined: new Set(),
  quote: null,
  detailSymbol: null,
  notifications: 3,
  period: "1G"
};

/* ---------- Parçalar ---------- */

function changeText(change) {
  return `${formatPercent(change)} · örnek`;
}

function assetMarkup(asset) {
  return `
    <div class="asset-row">
      <div class="asset-name">
        <span class="coin-icon coin-${asset.tone}">${asset.icon}</span>
        <div><strong>${escapeHtml(asset.name)}</strong><small>${asset.symbol}</small></div>
      </div>
      <div class="asset-amount"><strong>${formatAmount(asset.amount)} ${asset.symbol}</strong><small>demo miktar</small></div>
      <div class="asset-value"><strong>${formatTRY(assetValue(asset))}</strong><small class="${asset.change >= 0 ? "positive" : "negative"}">${changeText(asset.change)}</small></div>
      <button class="detail-button" type="button" data-asset-detail="${asset.symbol}" aria-label="${escapeHtml(asset.name)} detayını aç">Detay →</button>
    </div>`;
}

const ACTIVITY_ICONS = { in: "↓", out: "↑", swap: "⇄", mint: "✦" };

function activityMarkup(item) {
  return `
    <div class="activity-row">
      <div class="activity-icon ${item.type}">${ACTIVITY_ICONS[item.type] ?? "·"}</div>
      <div class="activity-info"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.detail)}</small></div>
      <div class="activity-amount">${escapeHtml(item.amountText)}<small>${escapeHtml(item.status)}</small></div>
    </div>`;
}

function emptyState(text) {
  return `<div class="empty-state">${escapeHtml(text)}</div>`;
}

/* ---------- Genel bakış ---------- */

function renderDashboard() {
  const total = portfolioTotal(state.assets);
  const weighted = state.assets.reduce((sum, asset) => sum + (assetValue(asset) * asset.change) / 100, 0);
  const change = shareOf(weighted, total);

  $("#total-balance").textContent = formatTRY(total);
  const changeEl = $("#total-change");
  changeEl.textContent = formatPercent(change);
  changeEl.className = change >= 0 ? "change-up" : "change-down";
  $("#asset-count").textContent = String(state.assets.length);
  $("#activity-count").textContent = String(state.activities.length);
  $("#token-count").textContent = String(state.tokens.length);
  $("#dashboard-assets").innerHTML = state.assets.slice(0, 4).map(assetMarkup).join("");
  $("#dashboard-activity").innerHTML = state.activities.slice(0, 3).map(activityMarkup).join("");
  renderDistribution(total);
}

function renderDistribution(total) {
  let offset = 0;
  const segments = state.assets.map((asset) => {
    const share = shareOf(assetValue(asset), total);
    const start = offset;
    offset += share;
    return { asset, share, start, end: offset };
  });

  $("#distribution-donut").style.background = `conic-gradient(${segments
    .map((segment) => `${segment.asset.color} ${segment.start}% ${segment.end}%`)
    .join(", ")})`;

  $("#distribution-legend").innerHTML = segments
    .map(
      (segment) => `
      <div class="legend-item">
        <span class="legend-dot" style="background:${segment.asset.color}"></span>
        <span>${escapeHtml(segment.asset.name)}</span>
        <strong>%${formatAmount(segment.share, 1)}</strong>
      </div>`
    )
    .join("");
}

/* ---------- Varlıklar ---------- */

function renderAssets(query = $("#asset-search")?.value ?? "") {
  const filtered = filterAssets(state.assets, query);
  $("#all-assets").innerHTML = filtered.length
    ? filtered.map(assetMarkup).join("")
    : emptyState("Bu aramaya uyan demo varlık bulunamadı.");
  $("#asset-count-hint").textContent = `${filtered.length} / ${state.assets.length} varlık`;
}

function renderActivity() {
  const query = $("#activity-search")?.value ?? "";
  const kind = $("#activity-filter")?.value ?? "all";
  const filtered = filterActivity(state.activities, { kind, query });
  $("#all-activity").innerHTML = filtered.length
    ? filtered.map(activityMarkup).join("")
    : emptyState("Bu filtrelerle eşleşen demo hareket yok.");
}

function renderDetail(symbol) {
  const asset = state.assets.find((item) => item.symbol === symbol);
  if (!asset) return;
  state.detailSymbol = symbol;
  const total = portfolioTotal(state.assets);

  $("#detail-name").textContent = asset.name;
  $("#detail-value").textContent = formatTRY(assetValue(asset));
  $("#detail-change").textContent = `${formatPercent(asset.change)} · temsili değişim`;
  $("#detail-coin").className = `detail-coin coin-icon coin-${asset.tone}`;
  $("#detail-coin").textContent = asset.icon;
  $("#detail-amount").textContent = `${formatAmount(asset.amount)} ${asset.symbol}`;
  $("#detail-price").textContent = formatTRY(asset.price);
  $("#detail-share").textContent = `%${formatAmount(shareOf(assetValue(asset), total), 1)}`;

  const related = state.activities.filter((item) => item.detail.includes(asset.name));
  $("#detail-activity").innerHTML = related.length
    ? related.map(activityMarkup).join("")
    : emptyState("Bu varlık için demo hareket yok.");
  updateChart(state.period);
}

function updateChart(period) {
  const config = PERIODS[period] ?? PERIODS["1G"];
  state.period = period;
  $("#detail-chart-line").setAttribute("d", config.path);
  $("#detail-chart-area").setAttribute("d", `${config.path} L700 190 L0 190 Z`);
  $("#chart-period-label").textContent = config.label;
  $$(".period-button").forEach((button) => button.classList.toggle("active", button.dataset.period === period));
}

/* ---------- Seçim kutuları ---------- */

function fillSelect(select, selected) {
  if (!select) return;
  select.innerHTML = state.assets
    .map((asset) => `<option value="${asset.symbol}">${escapeHtml(asset.name)} (${asset.symbol})</option>`)
    .join("");
  if (selected && state.assets.some((asset) => asset.symbol === selected)) select.value = selected;
}

function renderSelects() {
  const fromSelect = $("#swap-from");
  const toSelect = $("#swap-to");
  const currentFrom = fromSelect.value || state.assets[0].symbol;
  const currentTo = toSelect.value || state.assets[1].symbol;

  fillSelect(fromSelect, currentFrom);
  fillSelect(toSelect, currentTo === currentFrom ? state.assets.find((asset) => asset.symbol !== currentFrom).symbol : currentTo);
  fillSelect($("#receive-asset"), $("#receive-asset").value || state.assets[0].symbol);
  fillSelect($("#send-asset"), $("#send-asset").value || state.assets[0].symbol);
  updateSwapHint();
}

function updateSwapHint() {
  const asset = state.assets.find((item) => item.symbol === $("#swap-from").value);
  $("#swap-balance-hint").textContent = asset
    ? `Bakiye: ${formatAmount(asset.amount)} ${asset.symbol} · demo`
    : "Bakiye: —";
}

/* ---------- Takas ---------- */

function resetQuote() {
  state.quote = null;
  $("#quote-box").hidden = true;
  $("#confirm-swap").hidden = true;
  $("#swap-receive").textContent = "—";
}

function requestQuote() {
  const from = state.assets.find((item) => item.symbol === $("#swap-from").value);
  const to = state.assets.find((item) => item.symbol === $("#swap-to").value);
  const result = $("#swap-result");

  try {
    const quote = quoteSwap({ from, to, amount: $("#swap-amount").value });
    state.quote = quote;
    $("#swap-receive").textContent = `${formatAmount(quote.receive)} ${quote.toSymbol}`;
    $("#quote-rate").textContent = `1 ${quote.fromSymbol} = ${formatAmount(quote.rate, 4)} ${quote.toSymbol}`;
    $("#quote-fee").textContent = `${formatAmount(quote.fee)} ${quote.toSymbol}`;
    $("#quote-min").textContent = `${formatAmount(quote.minReceive)} ${quote.toSymbol}`;
    $("#quote-box").hidden = false;
    $("#confirm-swap").hidden = false;
    result.className = "result-message";
    result.textContent = "Demo teklif hazır. Onaylarsan örnek bakiyeler güncellenir.";
  } catch (error) {
    resetQuote();
    result.className = "result-message error";
    result.textContent = error.message;
  }
}

function confirmSwap() {
  const result = $("#swap-result");
  const from = $("#swap-from").value;
  const to = $("#swap-to").value;

  try {
    const { assets, quote } = applySwapToAssets(state.assets, from, to, $("#swap-amount").value);
    state.assets = assets;
    state.activities.unshift({
      type: "swap",
      title: "Demo takas",
      detail: `${quote.fromSymbol} → ${quote.toSymbol} · şimdi`,
      amountText: `${formatAmount(quote.receive)} ${quote.toSymbol}`,
      status: "Simülasyon"
    });
    resetQuote();
    $("#swap-amount").value = "";
    renderAll();
    result.className = "result-message";
    result.textContent = `Demo takas tamamlandı: ${formatAmount(quote.amount)} ${quote.fromSymbol} → ${formatAmount(quote.receive)} ${quote.toSymbol}. Hiçbir zincir işlemi yapılmadı.`;
    showToast("Demo takas kaydedildi");
  } catch (error) {
    result.className = "result-message error";
    result.textContent = error.message;
  }
}

/* ---------- Alım / gönderim ---------- */

function simulateReceive() {
  const asset = state.assets.find((item) => item.symbol === $("#receive-asset").value);
  const amount = Number(String($("#receive-amount").value).replace(",", "."));
  const result = $("#receive-result");

  if (!asset || !Number.isFinite(amount) || amount <= 0) {
    result.className = "result-message error";
    result.textContent = "Lütfen sıfırdan büyük bir miktar gir.";
    return;
  }

  asset.amount += amount;
  state.activities.unshift({
    type: "in",
    title: "Demo varlık alımı",
    detail: `${asset.name} · şimdi`,
    amountText: `+ ${formatAmount(amount)} ${asset.symbol}`,
    status: "Simülasyon"
  });
  $("#receive-amount").value = "";
  renderAll();
  result.className = "result-message";
  result.textContent = `${formatAmount(amount)} ${asset.symbol} demo bakiyene eklendi. Bu bir simülasyondur.`;
  showToast("Demo bakiye güncellendi");
}

function simulateSend() {
  const asset = state.assets.find((item) => item.symbol === $("#send-asset").value);
  const amount = Number(String($("#send-amount").value).replace(",", "."));
  const result = $("#send-result");

  if (!asset || !Number.isFinite(amount) || amount <= 0) {
    result.className = "result-message error";
    result.textContent = "Lütfen sıfırdan büyük bir miktar gir.";
    return;
  }
  if (amount > asset.amount) {
    result.className = "result-message error";
    result.textContent = "Demo bakiyen bu miktar için yetersiz.";
    return;
  }

  asset.amount -= amount;
  state.activities.unshift({
    type: "out",
    title: "Demo gönderim denemesi",
    detail: `${asset.name} · şimdi`,
    amountText: `− ${formatAmount(amount)} ${asset.symbol}`,
    status: "Gönderilmedi"
  });
  $("#send-amount").value = "";
  renderAll();
  result.className = "result-message";
  result.textContent = `${formatAmount(amount)} ${asset.symbol} için demo gönderim adımı canlandırıldı. Gerçek bir transfer yapılmadı.`;
  showToast("Adres istenmedi, işlem yok");
}

/* ---------- Topluluk ---------- */

function renderCommunity() {
  const totalHolders = state.tokens.reduce((sum, token) => sum + token.holders, 0);
  $("#community-stats").innerHTML = `
    <article class="community-stat"><span>Topluluk üyesi</span><strong>${formatCompact(12480 + state.tokens.length)}</strong></article>
    <article class="community-stat"><span>Demo token</span><strong>${state.tokens.length}</strong></article>
    <article class="community-stat"><span>Toplam sahip</span><strong>${formatCompact(totalHolders)}</strong></article>`;

  $("#campaign-grid").innerHTML = CAMPAIGNS.map((campaign) => {
    const percent = progressPercent(campaign.raised, campaign.target);
    const joined = state.joined.has(campaign.id);
    return `
      <article class="campaign-card">
        <div class="campaign-top">
          <span class="token-badge">${campaign.symbol.slice(0, 2)}</span>
          <div><strong>${escapeHtml(campaign.name)}</strong><small>${campaign.symbol} · demo</small></div>
        </div>
        <p>${escapeHtml(campaign.blurb)}</p>
        <div class="progress"><div class="progress-bar" style="width:${percent}%"></div></div>
        <div class="campaign-meta"><span>%${formatAmount(percent, 1)} hedef</span><span>${formatCompact(campaign.holders)} sahip</span></div>
        <button class="ghost-button" type="button" data-join="${campaign.id}" ${joined ? "disabled" : ""}>${joined ? "✓ Katıldın" : "Kampanyaya katıl"}</button>
      </article>`;
  }).join("");

  $("#community-tokens").innerHTML = state.tokens
    .map(
      (token) => `
      <article class="token-card">
        <div class="campaign-top">
          <span class="token-badge">${escapeHtml(token.symbol.slice(0, 2))}</span>
          <div><strong>${escapeHtml(token.name)}</strong><small>${escapeHtml(token.symbol)} · ${token.holders} sahip</small></div>
        </div>
        <p>${escapeHtml(token.description || "Açıklama eklenmedi.")}</p>
        <div class="progress"><div class="progress-bar" style="width:${progressPercent(token.progress, 100)}%"></div></div>
        <div class="campaign-meta"><span>Arz: ${formatCompact(token.supply)}</span><span>${token.creator === "Sen" ? "Senin taslağın" : "Demo"}</span></div>
      </article>`
    )
    .join("");

  $("#feed-list").innerHTML = state.posts
    .map(
      (post) => `
      <article class="feed-item">
        <div class="feed-avatar">${escapeHtml(post.initials)}</div>
        <div class="feed-body">
          <div class="feed-head"><strong>${escapeHtml(post.author)}</strong><small>${escapeHtml(post.handle)} · ${escapeHtml(post.time)}</small><span class="tag">${escapeHtml(post.tag)}</span></div>
          <p>${escapeHtml(post.text)}</p>
          <div class="feed-actions">
            <button class="like-button ${post.liked ? "liked" : ""}" type="button" data-like="${post.id}">♥ ${formatCompact(post.likes)}</button>
            <span class="muted">${post.comments ?? 0} yorum · demo</span>
          </div>
        </div>
      </article>`
    )
    .join("");
}

/* ---------- Token stüdyo ---------- */

function readDraft() {
  return {
    name: $("#token-name").value,
    symbol: $("#token-symbol").value,
    supply: $("#token-supply").value,
    description: $("#token-description").value
  };
}

function renderPreview() {
  const draft = readDraft();
  const symbol = draft.symbol.trim().toUpperCase();
  const supply = Number(String(draft.supply).replace(/\./g, "").replace(",", "."));

  $("#preview-name").textContent = draft.name.trim() || "Token adı";
  $("#preview-symbol").textContent = symbol || "SEMBOL";
  $("#preview-icon").textContent = symbol ? symbol.slice(0, 2) : "?";
  $("#preview-description").textContent = draft.description.trim() || "Açıklama burada görünecek.";
  $("#preview-supply").textContent = Number.isFinite(supply) && supply > 0 ? formatCompact(supply) : "—";
}

function createToken(event) {
  event.preventDefault();
  const draft = readDraft();
  const { ok, errors, value } = validateTokenDraft(draft);
  const result = $("#studio-result");

  ["name", "symbol", "supply", "description"].forEach((field) => {
    $(`#error-${field}`).textContent = errors[field] ?? "";
  });

  if (!ok) {
    result.className = "result-message error";
    result.textContent = "Birkaç alanı düzeltmen gerekiyor.";
    return;
  }

  const token = buildToken(value);
  state.tokens.unshift(token);
  state.activities.unshift({
    type: "mint",
    title: "Topluluk token taslağı oluşturuldu",
    detail: `${value.name} · şimdi`,
    amountText: `${formatCompact(value.supply)} ${value.symbol}`,
    status: "Demo"
  });
  state.posts.unshift({
    id: `post_${token.id}`,
    author: "Sen",
    handle: "@sen",
    initials: "SN",
    time: "şimdi",
    tag: "Token Stüdyo",
    text: `${value.name} (${value.symbol}) taslağını oluşturdum. ${formatCompact(value.supply)} arz ile topluluk sayfasında yayında!`,
    likes: 0,
    liked: false
  });

  $("#token-form").reset();
  renderPreview();
  renderAll();
  result.className = "result-message";
  result.textContent = `${value.name} (${value.symbol}) taslağı oluşturuldu. Topluluk sayfasında görebilirsin. Bu bir taslaktır; zincire hiçbir şey basılmadı.`;
  showToast("Token taslağı oluşturuldu");
}

/* ---------- Bildirimler ve ipuçları ---------- */

function renderNotifications() {
  const dot = $("#notification-count");
  dot.textContent = String(state.notifications);
  dot.hidden = state.notifications === 0;
  $("#notification-list").innerHTML = `
    <article class="notification-item">
      <span class="notification-symbol mint">✓</span>
      <div><strong>Demo mod etkin</strong><p>Bu prototip cüzdan oluşturmaz veya zincire bağlanmaz.</p><small>Bilgilendirme</small></div>
      <button class="notification-dismiss" type="button" aria-label="Bildirimi kaldır">✕</button>
    </article>
    <article class="notification-item">
      <span class="notification-symbol violet">✦</span>
      <div><strong>Token Stüdyo açıldı</strong><p>Kendi topluluk token taslağını oluşturup önizleyebilirsin.</p><small>Yeni özellik</small></div>
      <button class="notification-dismiss" type="button" aria-label="Bildirimi kaldır">✕</button>
    </article>
    <article class="notification-item">
      <span class="notification-symbol amber">!</span>
      <div><strong>Güvenlik hatırlatması</strong><p>Bu demoya parola, özel anahtar veya kurtarma cümlesi girme.</p><small>Güvenlik notu</small></div>
      <button class="notification-dismiss" type="button" aria-label="Bildirimi kaldır">✕</button>
    </article>`;
  $("#notification-empty").hidden = state.notifications !== 0;
  $("#notification-list").hidden = state.notifications === 0;
}

let toastTimer = null;
function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 2600);
}

/* ---------- Sayfa yönetimi ---------- */

function showPage(name) {
  const target = $(`#page-${name}`);
  if (!target) return;
  $$(".page").forEach((page) => page.classList.toggle("active", page === target));
  $$(".nav-item[data-page]").forEach((button) => button.classList.toggle("active", button.dataset.page === name));
  $("#page-title").textContent = PAGE_LABELS[name] ?? "Genel Bakış";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openAssetDetail(symbol) {
  renderDetail(symbol);
  showPage("detail");
}

function renderAll() {
  renderDashboard();
  renderAssets();
  renderActivity();
  renderSelects();
  renderCommunity();
  renderNotifications();
  if (state.detailSymbol) renderDetail(state.detailSymbol);
}

/* ---------- Olaylar ---------- */

function bindEvents() {
  document.addEventListener("click", (event) => {
    const pageButton = event.target.closest("[data-page]");
    if (pageButton) {
      showPage(pageButton.dataset.page);
      return;
    }

    const goButton = event.target.closest("[data-go]");
    if (goButton) {
      event.preventDefault();
      showPage(goButton.dataset.go);
      return;
    }

    const detailButton = event.target.closest("[data-asset-detail]");
    if (detailButton) {
      openAssetDetail(detailButton.dataset.assetDetail);
      return;
    }

    const detailAction = event.target.closest("[data-detail-action]");
    if (detailAction && state.detailSymbol) {
      const action = detailAction.dataset.detailAction;
      if (action === "receive") {
        fillSelect($("#receive-asset"), state.detailSymbol);
        showPage("receive");
      } else if (action === "send") {
        fillSelect($("#send-asset"), state.detailSymbol);
        showPage("send");
      } else if (action === "swap") {
        fillSelect($("#swap-from"), state.detailSymbol);
        const other = state.assets.find((asset) => asset.symbol !== state.detailSymbol);
        fillSelect($("#swap-to"), other.symbol);
        updateSwapHint();
        showPage("swap");
      }
      return;
    }

    const periodButton = event.target.closest("[data-period]");
    if (periodButton) {
      updateChart(periodButton.dataset.period);
      return;
    }

    const likeButton = event.target.closest("[data-like]");
    if (likeButton) {
      const post = state.posts.find((item) => item.id === likeButton.dataset.like);
      if (post) {
        post.liked = !post.liked;
        post.likes += post.liked ? 1 : -1;
        renderCommunity();
      }
      return;
    }

    const joinButton = event.target.closest("[data-join]");
    if (joinButton) {
      state.joined.add(joinButton.dataset.join);
      renderCommunity();
      showToast("Demo kampanyaya katıldın");
      return;
    }

    const toggle = event.target.closest("[data-toggle]");
    if (toggle) {
      toggle.setAttribute("aria-pressed", toggle.getAttribute("aria-pressed") === "true" ? "false" : "true");
      return;
    }

    const dismiss = event.target.closest(".notification-dismiss");
    if (dismiss) {
      dismiss.closest(".notification-item").remove();
      state.notifications = Math.max(0, state.notifications - 1);
      $("#notification-count").textContent = String(state.notifications);
      $("#notification-count").hidden = state.notifications === 0;
      $("#notification-empty").hidden = $("#notification-list").children.length !== 0;
      return;
    }
  });

  $("#notification-toggle").addEventListener("click", () => {
    const panel = $("#notification-panel");
    const opening = panel.hidden;
    panel.hidden = !opening;
    $("#notification-toggle").setAttribute("aria-expanded", String(opening));
  });

  $("#notification-close").addEventListener("click", () => {
    $("#notification-panel").hidden = true;
    $("#notification-toggle").setAttribute("aria-expanded", "false");
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !$("#notification-panel").hidden) {
      $("#notification-panel").hidden = true;
      $("#notification-toggle").setAttribute("aria-expanded", "false");
      $("#notification-toggle").focus();
    }
  });

  $("#asset-search").addEventListener("input", (event) => renderAssets(event.target.value));
  $("#activity-search").addEventListener("input", renderActivity);
  $("#activity-filter").addEventListener("change", renderActivity);

  $("#swap-from").addEventListener("change", () => {
    if ($("#swap-from").value === $("#swap-to").value) {
      const other = state.assets.find((asset) => asset.symbol !== $("#swap-from").value);
      fillSelect($("#swap-to"), other.symbol);
    }
    updateSwapHint();
    resetQuote();
  });

  $("#swap-to").addEventListener("change", () => {
    if ($("#swap-from").value === $("#swap-to").value) {
      const other = state.assets.find((asset) => asset.symbol !== $("#swap-to").value);
      fillSelect($("#swap-from"), other.symbol);
      updateSwapHint();
    }
    resetQuote();
  });

  $("#swap-amount").addEventListener("input", resetQuote);

  $("#swap-flip").addEventListener("click", () => {
    const from = $("#swap-from").value;
    const to = $("#swap-to").value;
    fillSelect($("#swap-from"), to);
    fillSelect($("#swap-to"), from);
    updateSwapHint();
    resetQuote();
  });

  $("#quote-button").addEventListener("click", requestQuote);
  $("#confirm-swap").addEventListener("click", confirmSwap);
  $("#simulate-receive").addEventListener("click", simulateReceive);
  $("#simulate-send").addEventListener("click", simulateSend);

  ["#token-name", "#token-symbol", "#token-supply", "#token-description"].forEach((selector) => {
    $(selector).addEventListener("input", renderPreview);
  });

  $("#token-form").addEventListener("submit", createToken);
}

renderAll();
bindEvents();
showPage("dashboard");
updateChart("1G");
console.info("Tiko Wallet demo · tüm veriler kurgusaldır, zincir bağlantısı yoktur.");
