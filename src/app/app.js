// Tiko Wallet — uygulama kabuğu.
// Varlıklar, piyasa, al/sat, takas, topluluk akışı ve token üretimi.
// Bütün veriler bu cihazda (localStorage) tutulur: sunucuya hiçbir şey gitmez,
// zincire işlem göndermez. Topluluk içerikleri cihaz içi demodur.

const STORAGE_KEY = "tiko.app.v1";
const VAULT_KEY = "tiko.wallet.v1";
const FEE = 0.0035;
const COLORS = ["#8be5c2", "#7aa2ff", "#f5a524", "#ff8fa8", "#a78bfa", "#4ade80"];

const $ = (selector, root = document) => root.querySelector(selector);
const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
const tl = (value) => `₺${Number(value || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const qty = (value) => Number(value || 0).toLocaleString("tr-TR", { maximumFractionDigits: 4 });
const pct = (value) => `${Number(value) >= 0 ? "+" : ""}${Number(value || 0).toLocaleString("tr-TR", { maximumFractionDigits: 1 })}%`;

function toNumber(value) {
  let text = String(value ?? "").trim().replace(/\s/g, "");
  if (!text) return 0;
  if (text.includes(",")) {
    text = text.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
    text = text.replace(/\./g, "");
  }
  return Number(text) || 0;
}

function ago(stamp) {
  const diff = Math.max(0, Date.now() - Number(stamp || 0));
  const minute = 60000;
  if (diff < minute) return "az önce";
  if (diff < 60 * minute) return `${Math.floor(diff / minute)} dk`;
  if (diff < 24 * 60 * minute) return `${Math.floor(diff / (60 * minute))} sa`;
  return `${Math.floor(diff / (24 * 60 * minute))} gün`;
}

const initials = (name) =>
  String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toLocaleUpperCase("tr-TR"))
    .join("") || "?";

const shortAddress = (address) => `${String(address).slice(0, 4)}…${String(address).slice(-4)}`;

function walletAddress() {
  try {
    const vault = JSON.parse(localStorage.getItem(VAULT_KEY) || "null");
    return vault && typeof vault.address === "string" ? vault.address : "";
  } catch {
    return "";
  }
}

/* ------------------------------- örnek veri ------------------------------ */

const MAJORS = [
  { symbol: "SOL", name: "Solana", price: 2450, change: 3.2, color: "#14f195", kind: "major" },
  { symbol: "USDT", name: "Tether", price: 42.1, change: 0.1, color: "#26a17b", kind: "major" },
  { symbol: "AVAX", name: "Avalanche", price: 128, change: -1.4, color: "#e84142", kind: "major" }
];

function seedState() {
  const now = Date.now();
  const day = 86400000;
  return {
    version: 1,
    profile: null,
    balances: { TL: 2500, SOL: 0.42, USDT: 85.5, TICO: 1200 },
    tokens: [
      {
        id: "t-tico",
        name: "Tiko Fan Token",
        symbol: "TICO",
        supply: 1000000,
        desc: "Tiko topluluğunun ortak tokenı. Etkinliklerde, oylamalarda ve ödüllerde kullanılıyor.",
        color: "#8be5c2",
        price: 1.24,
        change: 12.4,
        ownerId: "m-tiko",
        ownerName: "Tiko Ekibi",
        holders: 128,
        createdAt: now - day * 6,
        mine: false
      },
      {
        id: "t-ata",
        name: "Ata Fan Token",
        symbol: "ATA",
        supply: 500000,
        desc: "Ata'nın yayın topluluğu için fan tokenı.",
        color: "#f5a524",
        price: 0.86,
        change: -2.1,
        ownerId: "m-ata",
        ownerName: "Ata Yılmaz",
        holders: 42,
        createdAt: now - day * 4,
        mine: false
      },
      {
        id: "t-elif",
        name: "Elif Topluluk",
        symbol: "ELIF",
        supply: 250000,
        desc: "Elif Kaya'nın destekçileri için ürettiği topluluk tokenı.",
        color: "#a78bfa",
        price: 2.05,
        change: 5.6,
        ownerId: "m-elif",
        ownerName: "Elif Kaya",
        holders: 27,
        createdAt: now - day * 2,
        mine: false
      }
    ],
    members: [
      { id: "m-tiko", name: "Tiko Ekibi", handle: "@tiko", bio: "Resmî topluluk hesabı" },
      { id: "m-ata", name: "Ata Yılmaz", handle: "@ata", bio: "Fan tokenı üreticisi" },
      { id: "m-elif", name: "Elif Kaya", handle: "@elif", bio: "Topluluk elçisi" },
      { id: "m-deniz", name: "Deniz Ak", handle: "@deniz", bio: "Takas deniyor" }
    ],
    posts: [
      {
        id: "p-tiko",
        authorId: "m-tiko",
        text: "Tiko Fan Token ($TICO) yayında! Topluluğa katılan herkese 50 TICO hoş geldin hediyesi var.",
        at: now - 1000 * 60 * 12,
        likes: 34,
        liked: false,
        tokenSymbol: "TICO",
        comments: [{ id: "c-1", author: "Elif Kaya", text: "Harika, hemen aldım!", at: now - 1000 * 60 * 9 }]
      },
      {
        id: "p-ata",
        authorId: "m-ata",
        text: "Ata Fan Token çıktı. İlk 100 üyeye özel rozet veriyorum, yorumlara bekliyorum.",
        at: now - 1000 * 60 * 95,
        likes: 18,
        liked: false,
        tokenSymbol: "ATA",
        comments: [
          { id: "c-2", author: "Deniz Ak", text: "Rozet nasıl geliyor?", at: now - 1000 * 60 * 80 },
          { id: "c-3", author: "Ata Yılmaz", text: "Profilinde görünecek, birazdan duyuruyorum.", at: now - 1000 * 60 * 74 }
        ]
      },
      {
        id: "p-deniz",
        authorId: "m-deniz",
        text: "Takas ekranındaki komisyon çok makul. TICO → USDT denedim, anında geçti.",
        at: now - 1000 * 60 * 60 * 6,
        likes: 7,
        liked: false,
        tokenSymbol: "",
        comments: []
      }
    ],
    activities: [
      { id: "a-1", type: "buy", sym: "TICO", amount: 500, tl: 620, at: now - 1000 * 60 * 120, text: "TICO alındı" },
      { id: "a-2", type: "swap", sym: "SOL", amount: 0.08, tl: 196, at: now - 86400000, text: "USDT → SOL takası" },
      { id: "a-3", type: "mint", sym: "TICO", amount: 0, tl: 0, at: now - 86400000 * 3, text: "Tiko Fan Token yayınlandı" }
    ],
    follows: [],
    ui: { tab: "assets", marketFilter: "all", q: "", communityTab: "feed", openComments: [] }
  };
}

function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (parsed && parsed.version === 1 && parsed.ui) return parsed;
  } catch {
    /* bozuk kayıt: sıfırdan başla */
  }
  const fresh = seedState();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    /* depolama kapalıysa oturum bellekte sürer */
  }
  return fresh;
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* yoksay */
  }
}

let state = loadState();
const ui = {
  sheet: null,
  trade: null,
  swap: { from: "SOL", to: "USDT", amount: "" },
  draft: { color: COLORS[0], published: true }
};

/* ------------------------------- hesaplar ------------------------------ */

const market = () => [
  ...MAJORS,
  ...state.tokens.map((token) => ({
    symbol: token.symbol,
    name: token.name,
    price: token.price,
    change: token.change,
    color: token.color,
    kind: "community",
    ownerName: token.ownerName,
    supply: token.supply,
    holders: token.holders,
    mine: token.mine
  }))
];

const asset = (symbol) => market().find((item) => item.symbol === symbol) || null;
const held = (symbol) => Number(state.balances[symbol] || 0);
const worth = (symbol) => {
  const item = asset(symbol);
  return item ? held(symbol) * item.price : 0;
};
const portfolioSymbols = () =>
  Object.keys(state.balances).filter((symbol) => symbol !== "TL" && held(symbol) > 0);
const totalValue = () => state.balances.TL + portfolioSymbols().reduce((sum, symbol) => sum + worth(symbol), 0);

function portfolioChange() {
  const holdings = portfolioSymbols().reduce((sum, symbol) => sum + worth(symbol), 0);
  if (!holdings) return 0;
  return portfolioSymbols().reduce((sum, symbol) => sum + worth(symbol) * (asset(symbol)?.change || 0), 0) / holdings;
}

const myTokens = () => state.tokens.filter((token) => token.mine);
const member = (id) =>
  id === "me" && state.profile
    ? { id: "me", name: state.profile.name, handle: state.profile.handle, bio: "Senin hesabın" }
    : state.members.find((item) => item.id === id) || { id, name: "Üye", handle: "@uye", bio: "" };

/* -------------------------------- çizim -------------------------------- */

const TABS = [
  { id: "assets", label: "Varlıklar", icon: "◉" },
  { id: "market", label: "Piyasa", icon: "◫" },
  { id: "swap", label: "Takas", icon: "⇄" },
  { id: "community", label: "Topluluk", icon: "✦" },
  { id: "profile", label: "Profil", icon: "◆" }
];

function renderTop() {
  const address = walletAddress();
  const name = state.profile ? state.profile.name : "Misafir";
  $("#app-top").innerHTML = `
    <button class="who" type="button" data-act="tab" data-tab="profile">
      <span class="avatar">${esc(initials(name))}</span>
      <span class="who-text"><small>${state.profile ? "merhaba" : "hoş geldin"}</small><strong>${esc(name)}</strong></span>
    </button>
    <div class="top-actions">
      <span class="net-pill">${address ? "cüzdan bağlı" : "cüzdan yok"}</span>
      <a class="icon-btn" href="wallet.html" aria-label="Cüzdanı aç">⛨</a>
    </div>`;
}

function renderTabbar() {
  $("#tabbar").innerHTML = TABS.map(
    (tab) => `<button class="tab ${state.ui.tab === tab.id ? "on" : ""}" type="button" data-act="tab" data-tab="${tab.id}">
      <span>${tab.icon}</span>${tab.label}</button>`
  ).join("");
}

function render() {
  renderTop();
  renderTabbar();
  const screens = { assets: screenAssets, market: screenMarket, swap: screenSwap, community: screenCommunity, profile: screenProfile };
  const screen = screens[state.ui.tab] || screens.assets;
  $("#view").innerHTML = screen();
}

function setTab(tab) {
  state.ui.tab = tab;
  save();
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ------------------------------- ekranlar ------------------------------- */

function sparkline() {
  return `<svg class="spark" viewBox="0 0 600 100" preserveAspectRatio="none" role="img" aria-label="Temsili portföy grafiği">
    <defs><linearGradient id="sparkFill" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color="#9cf0cf" stop-opacity=".35"></stop>
      <stop offset="1" stop-color="#9cf0cf" stop-opacity="0"></stop>
    </linearGradient></defs>
    <path d="M0 80 C40 74 55 84 90 62 S140 70 175 52 S225 64 260 40 S310 54 350 30 S400 46 440 24 S500 36 540 16 S575 24 600 10 L600 100 L0 100 Z" fill="url(#sparkFill)"></path>
    <path d="M0 80 C40 74 55 84 90 62 S140 70 175 52 S225 64 260 40 S310 54 350 30 S400 46 440 24 S500 36 540 16 S575 24 600 10" fill="none" stroke="#8be5c2" stroke-width="3" stroke-linecap="round"></path>
  </svg>`;
}

function assetRow(item) {
  const amount = held(item.symbol);
  return `<button class="row" type="button" data-act="detail" data-sym="${esc(item.symbol)}">
    <span class="coin" style="background:${item.color}22;color:${item.color}">${esc(item.symbol.slice(0, 1))}</span>
    <span class="row-main"><strong>${esc(item.name)}</strong><small>${qty(amount)} ${esc(item.symbol)}</small></span>
    <span class="row-side"><strong>${tl(worth(item.symbol))}</strong><small class="${item.change >= 0 ? "up" : "down"}">${pct(item.change)}</small></span>
  </button>`;
}

function activityList(limit = 0) {
  const items = limit ? state.activities.slice(0, limit) : state.activities;
  if (!items.length) return `<div class="empty">Henüz hareket yok. İlk alımını yap.</div>`;
  const icons = { buy: "↓", sell: "↑", swap: "⇄", mint: "✦" };
  return items
    .map(
      (item) => `<div class="activity-item">
      <span class="activity-icon">${icons[item.type] || "•"}</span>
      <div><strong>${esc(item.text)}</strong><small>${ago(item.at)}</small></div>
      <span class="amt ${item.type === "sell" ? "up" : ""}">${item.tl ? tl(item.tl) : "—"}</span>
    </div>`
    ).join("");
}

function screenAssets() {
  const address = walletAddress();
  const symbols = portfolioSymbols();
  const change = portfolioChange();
  const tokens = myTokens();
  return `
    <section class="balance-card">
      <div class="balance-head"><span>Toplam varlık</span><span class="demo-pill">demo</span></div>
      <h1 class="balance-value">${tl(totalValue())}</h1>
      <div class="balance-meta"><span class="${change >= 0 ? "up" : "down"}">${change >= 0 ? "▲" : "▼"} ${pct(change)}</span><span>son 24 saat · temsili</span></div>
      ${sparkline()}
      <div class="quick-grid">
        <button class="quick" type="button" data-act="trade" data-mode="buy" data-sym="${symbols[0] || "SOL"}"><span>↓</span>Al</button>
        <button class="quick" type="button" data-act="trade" data-mode="sell" data-sym="${symbols[0] || "SOL"}"><span>↑</span>Sat</button>
        <button class="quick" type="button" data-act="tab" data-tab="swap"><span>⇄</span>Takas</button>
        <button class="quick" type="button" data-act="create"><span>✦</span>Token üret</button>
      </div>
    </section>

    ${address
      ? `<div class="address-pill"><span class="dot"></span><code>${esc(shortAddress(address))}</code><button class="link" type="button" data-act="copy" data-value="${esc(address)}">kopyala</button></div>`
      : `<a class="banner" href="wallet.html"><span>⛨</span><div><strong>Cüzdan henüz kurulmadı</strong><small>12 kelimelik yedekle cihazında cüzdan oluştur →</small></div></a>`}

    <div class="cash-row"><span>Demo TL bakiyesi</span><strong>${tl(state.balances.TL)}</strong></div>

    <div class="section-head"><h2>Varlıklarım</h2><span class="muted">${symbols.length} varlık</span></div>
    <div class="list">
      ${symbols.map((symbol) => assetRow(asset(symbol))).filter(Boolean).join("") || `<div class="empty">Henüz varlığın yok.</div>`}
    </div>

    <div class="section-head"><h2>Ürettiğin tokenlar</h2><button class="link" type="button" data-act="create">yeni üret</button></div>
    ${tokens.length
      ? `<div class="token-grid">${tokens.map(tokenCard).join("")}</div>`
      : `<button class="card" type="button" data-act="create" style="text-align:left;display:grid;gap:4px">
          <strong>Kendi fan tokenını üret</strong>
          <small class="muted">İsim, sembol ve arz seç; token anında varlıklarında ve toplulukta görünsün.</small>
        </button>`}

    <div class="section-head"><h2>Son hareketler</h2><span class="muted">${state.activities.length} kayıt</span></div>
    <div class="list">${activityList(4)}</div>`;
}

function filteredMarket() {
  const query = state.ui.q.trim().toLocaleLowerCase("tr-TR");
  return market().filter((item) => {
    const matchQuery = !query || item.name.toLocaleLowerCase("tr-TR").includes(query) || item.symbol.toLowerCase().includes(query);
    const filter = state.ui.marketFilter;
    const matchFilter =
      filter === "all" ||
      (filter === "community" && item.kind === "community") ||
      (filter === "major" && item.kind === "major") ||
      (filter === "gainers" && item.change > 0);
    return matchQuery && matchFilter;
  });
}

function marketRow(item) {
  return `<div class="row" data-act="detail" data-sym="${esc(item.symbol)}">
    <span class="coin" style="background:${item.color}22;color:${item.color}">${esc(item.symbol.slice(0, 1))}</span>
    <span class="row-main"><strong>${esc(item.name)}</strong><small>${esc(item.symbol)}${item.kind === "community" ? ` · ${item.holders || 1} sahip` : ""}</small></span>
    <span class="row-side"><strong>${tl(item.price)}</strong><small class="${item.change >= 0 ? "up" : "down"}">${pct(item.change)}</small></span>
    <button class="mini-btn" type="button" data-act="trade" data-mode="buy" data-sym="${esc(item.symbol)}">Al</button>
  </div>`;
}

function screenMarket() {
  return `
    <div class="screen-head"><h1>Piyasa</h1><p class="muted">Temsili fiyatlar · gerçek piyasa verisi değil</p></div>
    <label class="search"><span>⌕</span><input id="market-q" type="search" placeholder="Token ara…" value="${esc(state.ui.q)}" aria-label="Token ara"></label>
    <div class="chips">
      ${[ ["all", "Tümü"], ["gainers", "Yükselenler"], ["community", "Topluluk"], ["major", "Ana varlıklar"] ]
        .map(([id, label]) => `<button class="chip ${state.ui.marketFilter === id ? "on" : ""}" type="button" data-act="market-filter" data-filter="${id}">${label}</button>`)
        .join("")}
    </div>
    <div class="list" id="market-list">${filteredMarket().map(marketRow).join("") || `<div class="empty">Eşleşen token yok.</div>`}</div>
    <button class="card" type="button" data-act="create" style="text-align:left;display:grid;gap:4px">
      <strong>✦ Kendi tokenını üret</strong>
      <small class="muted">Fan tokenını oluştur, toplulukta listele ve destekçilerine ulaş.</small>
    </button>`;
}

function swapPreview() {
  const from = asset(ui.swap.from);
  const to = asset(ui.swap.to);
  if (!from || !to) return null;
  const amount = toNumber(ui.swap.amount);
  const gross = (amount * from.price) / to.price;
  const net = gross * (1 - FEE);
  return { from, to, amount, gross, net, fee: amount * from.price * FEE };
}

function screenSwap() {
  if (!asset(ui.swap.from)) ui.swap.from = portfolioSymbols()[0] || "SOL";
  if (!asset(ui.swap.to) || ui.swap.to === ui.swap.from) ui.swap.to = market().find((item) => item.symbol !== ui.swap.from)?.symbol || "USDT";
  const preview = swapPreview();
  const options = (selected) =>
    market().map((item) => `<option value="${esc(item.symbol)}" ${item.symbol === selected ? "selected" : ""}>${esc(item.name)} (${esc(item.symbol)})</option>`).join("");
  return `
    <div class="screen-head"><h1>Takas</h1><p class="muted">Demo kurlarla çalışan takas simülasyonu; zincire işlem gitmez</p></div>
    <div class="swap-card">
      <div class="swap-box">
        <label for="swap-from">Gönderilecek varlık · ${qty(held(ui.swap.from))} ${esc(ui.swap.from)} var</label>
        <select id="swap-from">${options(ui.swap.from)}</select>
        <input id="swap-amount" type="text" inputmode="decimal" placeholder="Miktar" value="${esc(ui.swap.amount)}" aria-label="Takas miktarı">
      </div>
      <div class="swap-mid"><button class="swap-flip" type="button" data-act="swap-flip" aria-label="Yönü çevir">⇅</button></div>
      <div class="swap-box">
        <label for="swap-to">Alınacak varlık</label>
        <select id="swap-to">${options(ui.swap.to)}</select>
        <div class="preview-box"><span class="muted">Tahmini alım</span><strong id="swap-out">${preview ? `${qty(preview.net)} ${esc(preview.to.symbol)}` : "—"}</strong></div>
      </div>
      <div class="rate-line"><span>Kur</span><span>${preview ? `1 ${esc(preview.from.symbol)} = ${qty(preview.from.price / preview.to.price)} ${esc(preview.to.symbol)}` : "—"}</span></div>
      <div class="rate-line"><span>Komisyon (%0,35)</span><span>${preview ? tl(preview.fee) : "—"}</span></div>
      <p class="error" id="swap-error"></p>
      <button class="primary" type="button" data-act="swap-confirm" ${preview && preview.amount > 0 ? "" : "disabled"}>Takası onayla</button>
    </div>`;
}

function tokenCard(token) {
  const price = asset(token.symbol)?.price || token.price;
  return `<div class="token-card">
    <header>
      <span class="coin" style="background:${token.color}22;color:${token.color}">${esc(token.symbol.slice(0, 1))}</span>
      <div style="display:grid"><strong>${esc(token.name)}</strong><small>$${esc(token.symbol)}${token.mine ? " · senin" : ""}</small></div>
    </header>
    <span class="price">${tl(price)}</span>
    <small>${esc(token.ownerName)} · ${token.holders || 1} sahip</small>
    <button class="ghost-wide" type="button" data-act="detail" data-sym="${esc(token.symbol)}">Varlıklarımda gör</button>
  </div>`;
}

function joinCard() {
  return `<div class="composer">
    <strong>Topluluğa katıl</strong>
    <small class="muted">Görünen adını seç; yorum yap, token üret, paylaşımları beğen. Bu demo profil yalnızca bu cihazda saklanır.</small>
    <div class="composer-row"><input id="join-name" type="text" maxlength="24" placeholder="Görünen ad" aria-label="Görünen ad"><button class="mini-btn" type="button" data-act="join">Katıl</button></div>
  </div>`;
}

function composerCard() {
  return `<div class="composer">
    <textarea id="post-text" maxlength="240" placeholder="Toplulukla ne paylaşmak istersin?"></textarea>
    <div class="composer-row">
      <select id="post-token" aria-label="Paylaşıma token ekle">
        <option value="">Token ekleme</option>
        ${state.tokens.map((token) => `<option value="${esc(token.symbol)}">$${esc(token.symbol)} · ${esc(token.name)}</option>`).join("")}
      </select>
      <button class="mini-btn" type="button" data-act="post">Paylaş</button>
    </div>
  </div>`;
}

function postCard(post) {
  const author = member(post.authorId);
  const comments = post.comments || [];
  const open = state.ui.openComments.includes(post.id);
  const token = post.tokenSymbol ? asset(post.tokenSymbol) : null;
  return `<article class="post">
    <header>
      <span class="avatar sm">${esc(initials(author.name))}</span>
      <div><strong>${esc(author.name)}</strong><small>${esc(author.handle)} · ${ago(post.at)}</small></div>
      ${post.authorId === "me" ? `<span class="badge">sen</span>` : ""}
    </header>
    <p class="post-text">${esc(post.text)}</p>
    ${token ? `<button class="token-chip" type="button" data-act="detail" data-sym="${esc(token.symbol)}">✦ $${esc(token.symbol)} · ${tl(token.price)}</button>` : ""}
    <div class="post-actions">
      <button class="${post.liked ? "on" : ""}" type="button" data-act="like" data-id="${post.id}" aria-label="Beğen">♥ ${post.likes}</button>
      <button type="button" data-act="comments" data-id="${post.id}" aria-label="Yorumlar">💬 ${comments.length}</button>
    </div>
    ${open
      ? `<div class="comments">
          ${comments.map((comment) => `<div class="comment"><strong>${esc(comment.author)}</strong><p>${esc(comment.text)}</p><small>${ago(comment.at)}</small></div>`).join("") || `<small class="muted">İlk yorumu sen yaz.</small>`}
          <div class="comment-form"><input id="c-${post.id}" type="text" maxlength="180" placeholder="Yorum yaz…" aria-label="Yorum"><button type="button" data-act="comment" data-id="${post.id}">Gönder</button></div>
        </div>`
      : ""}
  </article>`;
}

function memberRow(item) {
  const following = state.follows.includes(item.id);
  const tokens = state.tokens.filter((token) => token.ownerId === item.id).length;
  return `<div class="settings-row">
    <span class="avatar sm">${esc(initials(item.name))}</span>
    <div style="flex:1"><strong>${esc(item.name)}</strong><small>${esc(item.handle)} · ${tokens} token</small></div>
    ${item.id === "me" ? `<span class="badge">sen</span>` : `<button class="mini-btn" type="button" data-act="follow" data-id="${item.id}">${following ? "Takiptesin" : "Takip et"}</button>`}
  </div>`;
}

function screenCommunity() {
  const tab = state.ui.communityTab;
  const memberCount = state.members.length + (state.profile ? 1 : 0);
  const bodies = {
    feed: () => state.posts.map(postCard).join(""),
    tokens: () => `<div class="token-grid">${state.tokens.map(tokenCard).join("")}</div>`,
    members: () => state.members.concat(state.profile ? [member("me")] : []).map(memberRow).join("")
  };
  return `
    <div class="screen-head"><h1>Topluluk</h1><p class="muted">Üyeler, fan tokenları ve sohbet · bu cihazdaki demo topluluk</p></div>
    ${state.profile ? "" : joinCard()}
    <div class="stats">
      <div class="stat"><span>üye</span><strong>${memberCount}</strong></div>
      <div class="stat"><span>token</span><strong>${state.tokens.length}</strong></div>
      <div class="stat"><span>paylaşım</span><strong>${state.posts.length}</strong></div>
    </div>
    <div class="segmented">
      ${[ ["feed", "Akış"], ["tokens", "Tokenlar"], ["members", "Üyeler"] ]
        .map(([id, label]) => `<button class="seg ${tab === id ? "on" : ""}" type="button" data-act="community-tab" data-tab="${id}">${label}</button>`)
        .join("")}
    </div>
    ${tab === "feed" ? composerCard() : ""}
    <div class="list">${(bodies[tab] || bodies.feed)()}</div>
    <button class="ghost-wide" type="button" data-act="create">✦ Yeni topluluk tokenı üret</button>`;
}

function screenProfile() {
  const profile = state.profile;
  const address = walletAddress();
  return `
    <div class="screen-head"><h1>Profil</h1><p class="muted">Cüzdanın, tokenların ve topluluk hesabın</p></div>
    <section class="profile-card">
      <div class="profile-top">
        <span class="avatar">${esc(initials(profile ? profile.name : "Misafir"))}</span>
        <div><strong>${esc(profile ? profile.name : "Misafir")}</strong><small>${profile ? esc(profile.handle) + " · topluluk üyesi" : "topluluğa katılmadın"}</small></div>
      </div>
      <div class="address-pill" style="background:rgba(0,0,0,.25)">
        <span class="dot" style="background:${address ? "#4ade80" : "#f5a524"}"></span>
        <code>${address ? esc(shortAddress(address)) : "cihazda cüzdan yok"}</code>
        <a class="link" href="wallet.html">${address ? "yönet" : "oluştur"}</a>
      </div>
    </section>

    <div class="stats">
      <div class="stat"><span>varlık değeri</span><strong>${tl(totalValue())}</strong></div>
      <div class="stat"><span>token</span><strong>${myTokens().length}</strong></div>
      <div class="stat"><span>paylaşım</span><strong>${state.posts.filter((post) => post.authorId === "me").length}</strong></div>
    </div>

    <div class="section-head"><h2>Tokenlarım</h2><button class="link" type="button" data-act="create">üret</button></div>
    <div class="list">
      ${myTokens().length
        ? myTokens().map((token) => `<button class="row" type="button" data-act="detail" data-sym="${esc(token.symbol)}">
            <span class="coin" style="background:${token.color}22;color:${token.color}">${esc(token.symbol.slice(0, 1))}</span>
            <span class="row-main"><strong>${esc(token.name)}</strong><small>$${esc(token.symbol)} · ${qty(held(token.symbol))} adet</small></span>
            <span class="row-side"><strong>${tl(worth(token.symbol))}</strong><small>${token.holders || 1} sahip</small></span>
          </button>`).join("")
        : `<div class="empty">Henüz token üretmedin.</div>`}
    </div>

    <div class="section-head"><h2>Ayarlar</h2></div>
    <div class="list">
      <a class="settings-row" href="wallet.html"><div><strong>Cüzdanı yönet</strong><small>Yedek, PIN ve adres</small></div><span>›</span></a>
      <a class="settings-row" href="index.html"><div><strong>Tanıtım sayfası</strong><small>Güvenlik ve demo kapsamı</small></div><span>›</span></a>
      <button class="settings-row" type="button" data-act="reset"><div><strong>Demoyu sıfırla</strong><small>Bakiye, token ve paylaşımlar başlangıca döner</small></div><span>↺</span></button>
    </div>

    <div class="section-head"><h2>Tüm hareketler</h2></div>
    <div class="list">${activityList()}</div>
    <p class="muted" style="font-size:12px">Bu uygulama eğitim amaçlı bir prototiptir. Bakiyeler, fiyatlar ve topluluk içerikleri kurgusaldır; cüzdan anahtarı cihazda kalır, imzalama ve zincir işlemi yapılmaz.</p>`;
}

/* -------------------------------- paneller ------------------------------ */

function openSheet(sheet) {
  ui.sheet = sheet;
  if (sheet.kind === "trade") ui.trade = { mode: sheet.mode, sym: sheet.sym, value: "" };
  renderSheet();
  $("#sheet-wrap").hidden = false;
  document.body.style.overflow = "hidden";
}

function closeSheet() {
  ui.sheet = null;
  ui.trade = null;
  $("#sheet-wrap").hidden = true;
  document.body.style.overflow = "";
}

function renderSheet() {
  const builders = { detail: sheetDetail, trade: sheetTrade, create: sheetCreate };
  const builder = builders[ui.sheet?.kind];
  if (!builder) return;
  $("#sheet").innerHTML = builder();
  const input = $("#sheet input, #sheet textarea");
  if (input) setTimeout(() => input.focus({ preventScroll: true }), 60);
}

function sheetDetail() {
  const item = asset(ui.sheet.sym);
  if (!item) return "";
  return `
    <div class="sheet-head">
      <h2>${esc(item.name)}</h2>
      <button class="sheet-close" type="button" data-act="close-sheet" aria-label="Kapat">✕</button>
    </div>
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px">
      <span class="coin" style="width:46px;height:46px;background:${item.color}22;color:${item.color}">${esc(item.symbol.slice(0, 1))}</span>
      <div><div style="font:600 22px/1.1 'Space Grotesk',sans-serif">${tl(item.price)}</div><small class="${item.change >= 0 ? "up" : "down"}">${pct(item.change)} · ${esc(item.symbol)}</small></div>
    </div>
    <svg class="spark" viewBox="0 0 600 100" preserveAspectRatio="none" role="img" aria-label="Temsili fiyat grafiği">
      <path d="M0 78 C50 70 70 84 110 58 S170 70 210 46 S270 60 310 34 S380 50 430 26 S510 40 560 20 L600 14" fill="none" stroke="${item.color}" stroke-width="3" stroke-linecap="round"></path>
    </svg>
    <div class="preview-box" style="margin-bottom:12px">
      <div style="display:flex;justify-content:space-between"><span class="muted">Cüzdanındaki miktar</span><strong>${qty(held(item.symbol))} ${esc(item.symbol)}</strong></div>
      <div style="display:flex;justify-content:space-between"><span class="muted">Değeri</span><strong>${tl(worth(item.symbol))}</strong></div>
      ${item.kind === "community" ? `<div style="display:flex;justify-content:space-between"><span class="muted">Üretici</span><strong>${esc(item.ownerName || "—")}</strong></div><div style="display:flex;justify-content:space-between"><span class="muted">Toplam arz</span><strong>${qty(item.supply)}</strong></div>` : ""}
    </div>
    <div class="quick-grid" style="margin-bottom:12px">
      <button class="quick" type="button" data-act="trade" data-mode="buy" data-sym="${esc(item.symbol)}"><span>↓</span>Al</button>
      <button class="quick" type="button" data-act="trade" data-mode="sell" data-sym="${esc(item.symbol)}"><span>↑</span>Sat</button>
      <button class="quick" type="button" data-act="tab" data-tab="swap"><span>⇄</span>Takas</button>
      <button class="quick" type="button" data-act="tab" data-tab="community"><span>✦</span>Topluluk</button>
    </div>
    <p class="muted" style="font-size:12px">Fiyatlar temsilidir; gerçek bir borsa bağlantısı yoktur. Al/sat yalnızca bu cihazdaki demo bakiyeyi değiştirir.</p>`;
}

function sheetTrade() {
  const item = asset(ui.trade.sym);
  if (!item) return "";
  const buy = ui.trade.mode !== "sell";
  return `
    <div class="sheet-head">
      <h2>${buy ? "Al" : "Sat"} · ${esc(item.symbol)}</h2>
      <button class="sheet-close" type="button" data-act="close-sheet" aria-label="Kapat">✕</button>
    </div>
    <div class="segmented" style="margin-bottom:12px">
      <button class="seg ${buy ? "on" : ""}" type="button" data-act="trade-mode" data-mode="buy">Al</button>
      <button class="seg ${buy ? "" : "on"}" type="button" data-act="trade-mode" data-mode="sell">Sat</button>
    </div>
    <div class="field">
      <label for="trade-value">${buy ? "Harcanacak TL" : "Satılacak miktar (" + esc(item.symbol) + ")"}</label>
      <input id="trade-value" type="text" inputmode="decimal" placeholder="${buy ? "1.000" : "0,00"}" value="${esc(ui.trade.value)}">
      <span class="hint">${buy ? `Kullanılabilir: ${tl(state.balances.TL)}` : `Kullanılabilir: ${qty(held(item.symbol))} ${esc(item.symbol)}`}</span>
    </div>
    <div class="pcts">
      ${[25, 50, 75, 100].map((percent) => `<button type="button" data-act="pct" data-pct="${percent}">%${percent}</button>`).join("")}
    </div>
    <div class="preview-box" style="margin:12px 0">
      <div style="display:flex;justify-content:space-between"><span class="muted">Fiyat</span><strong>${tl(item.price)}</strong></div>
      <div style="display:flex;justify-content:space-between"><span class="muted">Komisyon (%0,35)</span><strong id="trade-fee">—</strong></div>
      <div style="display:flex;justify-content:space-between"><span class="muted">${buy ? "Alacağın miktar" : "Eline geçecek"}</span><strong id="trade-out">—</strong></div>
    </div>
    <p class="error" id="trade-error"></p>
    <button class="primary" type="button" data-act="trade-confirm">${buy ? "Alımı tamamla" : "Satışı tamamla"}</button>`;
}

function tradeEstimate() {
  const item = asset(ui.trade.sym);
  const value = toNumber(ui.trade.value);
  if (!item || !value) return null;
  if (ui.trade.mode === "sell") {
    const fee = value * item.price * FEE;
    return { fee, out: value * item.price - fee, unit: "TL" };
  }
  const fee = value * FEE;
  return { fee, out: (value - fee) / item.price, unit: item.symbol };
}

function updateTradePreview() {
  const estimate = tradeEstimate();
  const fee = $("#trade-fee");
  const out = $("#trade-out");
  if (!fee || !out) return;
  fee.textContent = estimate ? tl(estimate.fee) : "—";
  out.textContent = estimate ? (estimate.unit === "TL" ? tl(estimate.out) : `${qty(estimate.out)} ${estimate.unit}`) : "—";
}

function sheetCreate() {
  return `
    <div class="sheet-head">
      <h2>Token üret</h2>
      <button class="sheet-close" type="button" data-act="close-sheet" aria-label="Kapat">✕</button>
    </div>
    ${state.profile ? "" : `<div class="field"><label for="t-owner">Topluluk adın</label><input id="t-owner" type="text" maxlength="24" placeholder="Görünen ad"><span class="hint">Toplulukta tokenın bu adla görünür.</span></div>`}
    <div class="field"><label for="t-name">Token adı</label><input id="t-name" type="text" maxlength="32" placeholder="Örn. Tiko Fan Token"></div>
    <div class="field"><label for="t-symbol">Sembol</label><input id="t-symbol" type="text" maxlength="8" placeholder="TIKO" autocapitalize="characters"></div>
    <div class="field"><label for="t-supply">Toplam arz</label><input id="t-supply" type="text" inputmode="numeric" value="1.000.000"></div>
    <div class="field"><label for="t-desc">Açıklama (isteğe bağlı)</label><textarea id="t-desc" rows="3" maxlength="200" placeholder="Bu token toplulukta neyi temsil ediyor?"></textarea></div>
    <div class="field">
      <label>Renk</label>
      <div class="swatches">${COLORS.map((color) => `<button class="swatch ${ui.draft.color === color ? "on" : ""}" type="button" style="background:${color}" data-act="swatch" data-color="${color}" aria-label="Renk ${color}"></button>`).join("")}</div>
    </div>
    <label class="settings-row" style="margin-bottom:12px"><div><strong>Toplulukta yayınla</strong><small>Akışta duyuru paylaşımı oluşturulur</small></div><input id="t-publish" type="checkbox" ${ui.draft.published ? "checked" : ""}></label>
    <p class="error" id="t-error"></p>
    <button class="primary" type="button" data-act="create-token">Tokenı oluştur</button>
    <p class="muted" style="font-size:12px;margin-bottom:0">Bu demo token üretir ve cüzdanına 10.000 adet yazar; akıllı sözleşme yayınlamaz, zincire işlem göndermez.</p>`;
}

/* -------------------------------- eylemler ------------------------------ */

let toastTimer = null;
function toast(message) {
  const element = $("#toast");
  element.textContent = message;
  element.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    element.hidden = true;
  }, 2800);
}

function addActivity(entry) {
  state.activities.unshift({ id: "a-" + Date.now().toString(36), at: Date.now(), ...entry });
}

async function copyText(value) {
  try {
    await navigator.clipboard.writeText(value);
    toast("Adres kopyalandı");
  } catch {
    toast("Kopyalanamadı, adresi elle seçebilirsin");
  }
}

function ensureProfile(name) {
  const clean = String(name || "").trim();
  if (clean.length < 2) return null;
  const handle = "@" + clean.toLocaleLowerCase("tr-TR").replace(/[^a-z0-9çğıöşü]+/g, "").slice(0, 14);
  state.profile = { id: "me", name: clean, handle: handle === "@" ? "@sen" : handle, joinedAt: Date.now() };
  return state.profile;
}

function joinCommunity() {
  const profile = ensureProfile($("#join-name")?.value || "");
  if (!profile) return toast("En az 2 karakterlik bir ad yaz");
  save();
  render();
  toast(`Topluluğa katıldın, ${profile.name}`);
}

function sendPost() {
  if (!state.profile) return toast("Önce topluluğa katıl");
  const text = String($("#post-text")?.value || "").trim();
  if (text.length < 2) return toast("Paylaşım çok kısa");
  const tokenSymbol = $("#post-token")?.value || "";
  state.posts.unshift({ id: "p-" + Date.now().toString(36), authorId: "me", text, at: Date.now(), likes: 0, liked: false, tokenSymbol, comments: [] });
  save();
  render();
  toast("Paylaşım yapıldı");
}

function toggleLike(id) {
  const post = state.posts.find((item) => item.id === id);
  if (!post) return;
  post.liked = !post.liked;
  post.likes = Math.max(0, post.likes + (post.liked ? 1 : -1));
  save();
  render();
}

function toggleComments(id) {
  const open = state.ui.openComments;
  state.ui.openComments = open.includes(id) ? open.filter((item) => item !== id) : [...open, id];
  save();
  render();
  const input = $(`#c-${id}`);
  if (input) input.focus({ preventScroll: true });
}

function addComment(id) {
  if (!state.profile) return toast("Yorum yapmak için topluluğa katıl");
  const post = state.posts.find((item) => item.id === id);
  const input = $(`#c-${id}`);
  const text = String(input?.value || "").trim();
  if (!post || !text) return;
  post.comments = post.comments || [];
  post.comments.push({ id: "c-" + Date.now().toString(36), author: state.profile.name, text, at: Date.now() });
  save();
  render();
  toast("Yorum eklendi");
}

function toggleFollow(id) {
  state.follows = state.follows.includes(id) ? state.follows.filter((item) => item !== id) : [...state.follows, id];
  save();
  render();
}

function confirmTrade() {
  const error = $("#trade-error");
  const item = asset(ui.trade.sym);
  const value = toNumber(ui.trade.value);
  if (!item || !(value > 0)) {
    if (error) error.textContent = "Geçerli bir miktar gir.";
    return;
  }
  if (ui.trade.mode === "sell") {
    if (held(item.symbol) < value) {
      if (error) error.textContent = `Yeterli ${item.symbol} yok.`;
      return;
    }
    const proceeds = value * item.price * (1 - FEE);
    state.balances[item.symbol] = held(item.symbol) - value;
    state.balances.TL = Number(state.balances.TL) + proceeds;
    addActivity({ type: "sell", sym: item.symbol, amount: value, tl: proceeds, text: `${item.symbol} satıldı` });
    save();
    closeSheet();
    render();
    toast(`${qty(value)} ${item.symbol} satıldı · ${tl(proceeds)}`);
    return;
  }
  if (Number(state.balances.TL) < value) {
    if (error) error.textContent = "TL bakiyesi yetersiz. Satış yaparak bakiye artırabilirsin.";
    return;
  }
  const received = (value * (1 - FEE)) / item.price;
  state.balances.TL = Number(state.balances.TL) - value;
  state.balances[item.symbol] = held(item.symbol) + received;
  addActivity({ type: "buy", sym: item.symbol, amount: received, tl: value, text: `${item.symbol} alındı` });
  save();
  closeSheet();
  render();
  toast(`${qty(received)} ${item.symbol} alındı`);
}

function confirmSwap() {
  const error = $("#swap-error");
  const preview = swapPreview();
  if (!preview || !(preview.amount > 0)) return;
  if (held(preview.from.symbol) < preview.amount) {
    if (error) error.textContent = `Yeterli ${preview.from.symbol} yok.`;
    return;
  }
  state.balances[preview.from.symbol] = held(preview.from.symbol) - preview.amount;
  state.balances[preview.to.symbol] = held(preview.to.symbol) + preview.net;
  addActivity({
    type: "swap",
    sym: preview.to.symbol,
    amount: preview.net,
    tl: preview.amount * preview.from.price,
    text: `${preview.from.symbol} → ${preview.to.symbol} takası`
  });
  ui.swap.amount = "";
  save();
  render();
  toast(`${qty(preview.net)} ${preview.to.symbol} aldın`);
}

function createToken() {
  const error = $("#t-error");
  const name = String($("#t-name")?.value || "").trim();
  const symbol = String($("#t-symbol")?.value || "").trim().toUpperCase();
  const supply = toNumber($("#t-supply")?.value || "");
  const desc = String($("#t-desc")?.value || "").trim();
  const publish = Boolean($("#t-publish")?.checked);
  if (!state.profile) {
    const profile = ensureProfile($("#t-owner")?.value || "");
    if (!profile) {
      if (error) error.textContent = "Topluluk adını yaz (en az 2 karakter).";
      return;
    }
  }
  if (name.length < 2) {
    if (error) error.textContent = "Token adı en az 2 karakter olmalı.";
    return;
  }
  if (!/^[A-Z0-9]{2,8}$/.test(symbol)) {
    if (error) error.textContent = "Sembol 2-8 karakter, sadece harf ve rakam olmalı.";
    return;
  }
  if (asset(symbol)) {
    if (error) error.textContent = "Bu sembol kullanılıyor, başka bir sembol dene.";
    return;
  }
  if (!(supply >= 1000)) {
    if (error) error.textContent = "Toplam arz en az 1.000 olmalı.";
    return;
  }
  const price = Math.round((0.4 + Math.random() * 2.6) * 100) / 100;
  state.tokens.unshift({
    id: "t-" + Date.now().toString(36),
    name,
    symbol,
    supply,
    desc,
    color: ui.draft.color,
    price,
    change: Number((Math.random() * 16 - 4).toFixed(1)),
    ownerId: "me",
    ownerName: state.profile.name,
    holders: 1,
    createdAt: Date.now(),
    mine: true
  });
  state.balances[symbol] = 10000;
  addActivity({ type: "mint", sym: symbol, amount: 10000, tl: 0, text: `${symbol} tokenı üretildi` });
  if (publish) {
    state.posts.unshift({
      id: "p-" + Date.now().toString(36),
      authorId: "me",
      text: `${name} ($${symbol}) tokenını toplulukta yayınladım. ${qty(supply)} arz, ilk fiyat ${tl(price)}. Destek olmak ister misin?`,
      at: Date.now(),
      likes: 0,
      liked: false,
      tokenSymbol: symbol,
      comments: []
    });
  }
  save();
  closeSheet();
  setTab(publish ? "community" : "assets");
  toast(`${name} üretildi · 10.000 ${symbol} cüzdanında`);
}

function resetDemo() {
  if (!window.confirm("Demo sıfırlansın mı? Bakiye, token ve paylaşımlar başlangıca döner.")) return;
  state = seedState();
  save();
  render();
  toast("Demo sıfırlandı");
}

/* ------------------------------- olaylar ------------------------------- */

const ACTIONS = {
  tab: (element) => {
    if (ui.sheet) closeSheet();
    setTab(element.dataset.tab);
  },
  detail: (element) => openSheet({ kind: "detail", sym: element.dataset.sym }),
  trade: (element) => openSheet({ kind: "trade", mode: element.dataset.mode || "buy", sym: element.dataset.sym || "SOL" }),
  create: () => openSheet({ kind: "create" }),
  "close-sheet": () => closeSheet(),
  copy: (element) => copyText(element.dataset.value),
  "market-filter": (element) => {
    state.ui.marketFilter = element.dataset.filter;
    save();
    render();
  },
  "community-tab": (element) => {
    state.ui.communityTab = element.dataset.tab;
    save();
    render();
  },
  join: () => joinCommunity(),
  post: () => sendPost(),
  like: (element) => toggleLike(element.dataset.id),
  comments: (element) => toggleComments(element.dataset.id),
  comment: (element) => addComment(element.dataset.id),
  follow: (element) => toggleFollow(element.dataset.id),
  "trade-mode": (element) => {
    ui.trade.mode = element.dataset.mode;
    ui.trade.value = "";
    renderSheet();
  },
  pct: (element) => {
    const percent = Number(element.dataset.pct) / 100;
    const item = asset(ui.trade.sym);
    if (!item) return;
    const max = ui.trade.mode === "sell" ? held(item.symbol) : Number(state.balances.TL);
    ui.trade.value = String(Math.round(max * percent * 100) / 100).replace(".", ",");
    const input = $("#trade-value");
    if (input) input.value = ui.trade.value;
    updateTradePreview();
  },
  "trade-confirm": () => confirmTrade(),
  "swap-flip": () => {
    const from = ui.swap.from;
    ui.swap.from = ui.swap.to;
    ui.swap.to = from;
    ui.swap.amount = "";
    render();
  },
  "swap-confirm": () => confirmSwap(),
  swatch: (element) => {
    ui.draft.color = element.dataset.color;
    document.querySelectorAll(".swatch").forEach((swatch) => swatch.classList.toggle("on", swatch.dataset.color === ui.draft.color));
  },
  "create-token": () => createToken(),
  reset: () => resetDemo()
};

document.addEventListener("click", (event) => {
  const element = event.target.closest("[data-act]");
  if (!element) return;
  const action = ACTIONS[element.dataset.act];
  if (!action) return;
  event.preventDefault();
  action(element);
});

document.addEventListener("input", (event) => {
  const target = event.target;
  if (target.id === "market-q") {
    state.ui.q = target.value;
    const list = $("#market-list");
    if (list) list.innerHTML = filteredMarket().map(marketRow).join("") || `<div class="empty">Eşleşen token yok.</div>`;
    return;
  }
  if (target.id === "swap-amount") {
    ui.swap.amount = target.value;
    const preview = swapPreview();
    const out = $("#swap-out");
    if (out) out.textContent = preview ? `${qty(preview.net)} ${preview.to.symbol}` : "—";
    const button = $("[data-act='swap-confirm']");
    if (button) button.disabled = !(preview && preview.amount > 0);
    return;
  }
  if (target.id === "trade-value") {
    ui.trade.value = target.value;
    updateTradePreview();
    return;
  }
  if (target.id === "t-symbol") {
    target.value = target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  }
});

document.addEventListener("change", (event) => {
  const target = event.target;
  if (target.id === "swap-from") {
    ui.swap.from = target.value;
    if (ui.swap.to === ui.swap.from) ui.swap.to = market().find((item) => item.symbol !== ui.swap.from)?.symbol || "USDT";
    render();
  }
  if (target.id === "swap-to") {
    ui.swap.to = target.value;
    if (ui.swap.from === ui.swap.to) ui.swap.from = market().find((item) => item.symbol !== ui.swap.to)?.symbol || "SOL";
    render();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && ui.sheet) closeSheet();
  if (event.key === "Enter" && event.target.id === "join-name") joinCommunity();
  if (event.key === "Enter" && event.target.id && event.target.id.startsWith("c-") && !event.shiftKey) {
    addComment(event.target.id.slice(2));
  }
});

render();
