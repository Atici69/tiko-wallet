// Tiko Wallet eklentisi — dapp onay penceresi.

const $ = (id) => document.getElementById(id);
const requestId = new URLSearchParams(location.search).get("id");

let request = null;

async function message(payload) {
  return chrome.runtime.sendMessage(payload);
}

function setError(id, text) {
  const el = $(id);
  el.textContent = text || "";
  el.classList.toggle("hidden", !text);
}

function row(label, value, mono = true) {
  if (!value) return null;
  const wrap = document.createElement("div");
  wrap.className = "detail-row";
  const left = document.createElement("span");
  left.textContent = label;
  const right = document.createElement(mono ? "code" : "span");
  right.textContent = value;
  wrap.append(left, right);
  return wrap;
}

function renderDetail(detail) {
  const block = $("detailBlock");
  block.innerHTML = "";
  const rows = [];
  if (detail.account) rows.push(row("Hesap", detail.account));
  if (detail.to) rows.push(row("Alıcı", detail.to));
  if (detail.amount) rows.push(row("Miktar", detail.amount));
  if (detail.domain) rows.push(row("Alan", detail.domain));
  if (detail.primaryType) rows.push(row("Tip", detail.primaryType));
  if (detail.data) rows.push(row("Veri", detail.data));
  for (const item of rows) if (item) block.appendChild(item);

  if (detail.message) {
    const label = document.createElement("div");
    label.className = "detail-label";
    label.textContent = "İmzalanacak mesaj";
    const pre = document.createElement("pre");
    pre.className = "detail-message";
    pre.textContent = detail.message;
    block.append(label, pre);
  }

  block.classList.toggle("hidden", !block.childElementCount);
}

function renderAccounts(accounts) {
  if (!Array.isArray(accounts) || accounts.length === 0) return;
  const list = $("accountsList");
  list.innerHTML = "";
  for (const account of accounts) {
    const line = document.createElement("div");
    line.className = "account";
    const label = document.createElement("span");
    label.textContent = account.label;
    const code = document.createElement("code");
    code.textContent = account.address;
    line.append(label, code);
    list.appendChild(line);
  }
  $("accountsBlock").classList.remove("hidden");
}

function applyLockState() {
  const locked = !request?.unlocked;
  $("lockPanel").classList.toggle("hidden", !locked);
  $("approveBtn").disabled = locked;
}

async function decide(approved) {
  $("approveBtn").disabled = true;
  $("rejectBtn").disabled = true;
  await message({ type: "approval-decide", id: requestId, approved }).catch(() => {});
  window.close();
}

async function load() {
  if (!requestId) {
    $("loading").classList.add("hidden");
    $("expired").classList.remove("hidden");
    return;
  }
  const response = await message({ type: "approval-get", id: requestId }).catch(() => null);
  if (!response?.ok || !response.data) {
    $("loading").classList.add("hidden");
    $("expired").classList.remove("hidden");
    return;
  }
  request = response.data;
  $("loading").classList.add("hidden");
  $("content").classList.remove("hidden");

  $("title").textContent = request.detail?.title || "Onay";
  $("description").textContent = request.detail?.description || "";
  $("siteLabel").textContent = request.detail?.site || request.origin || "";
  renderDetail(request.detail || {});
  renderAccounts(request.detail?.accounts);
  applyLockState();
}

$("approveBtn").addEventListener("click", () => decide(true));
$("rejectBtn").addEventListener("click", () => decide(false));
$("closeExpired").addEventListener("click", () => window.close());

$("unlockForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  setError("unlockError", "");
  try {
    const response = await message({ type: "ui", action: "unlock", password: $("unlockPassword").value });
    if (!response?.ok) throw new Error(response?.error || "Kilit açılamadı.");
    request.unlocked = true;
    applyLockState();
  } catch (error) {
    setError("unlockError", error.message);
  }
});

load();
