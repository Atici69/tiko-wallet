// Tiko Wallet eklentisi — popup arayüzü.

import { CHAINS, CHAIN_KEYS, chainByKey, shortAddress } from "./src/core/chains.js";

const $ = (id) => document.getElementById(id);

let status = null;
let currentChain = "SOL";
let balance = null;
let lastExplorer = null;
let confirmDelete = false;

/* ------------------------------- yardımcılar ------------------------------- */

async function send(action, payload = {}) {
  const response = await chrome.runtime.sendMessage({ type: "ui", action, ...payload });
  if (!response) throw new Error("Arka plan yanıt vermedi. Eklentiyi kapatıp yeniden açın.");
  if (!response.ok) {
    const error = new Error(response.error || "İşlem başarısız.");
    error.code = response.code;
    throw error;
  }
  return response.data;
}

function showScreen(name) {
  for (const screen of document.querySelectorAll(".screen")) {
    screen.classList.toggle("hidden", screen.id !== `screen-${name}`);
  }
  $("topbar").classList.toggle("hidden", name === "onboarding" || name === "backup");
  window.scrollTo(0, 0);
}

function toast(text) {
  const el = $("toast");
  el.textContent = text;
  el.classList.remove("hidden");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.add("hidden"), 1800);
}

function setError(id, message) {
  const el = $(id);
  el.textContent = message || "";
  el.classList.toggle("hidden", !message);
}

async function copyText(text, message = "Kopyalandı") {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
  toast(message);
}

function addressFor(chainKey) {
  return chainByKey(chainKey).kind === "solana" ? status?.solana : status?.evm;
}

/* ------------------------------- ekranlar ------------------------------- */

function fillChains() {
  const select = $("chainSelect");
  select.innerHTML = "";
  for (const key of CHAIN_KEYS) {
    const option = document.createElement("option");
    option.value = key;
    option.textContent = CHAINS[key].name;
    select.appendChild(option);
  }
}

async function refreshStatus() {
  status = await send("status");
  return status;
}

async function enterMain() {
  currentChain = status.chain || "SOL";
  $("chainSelect").value = currentChain;
  $("addressSol").textContent = status.solana || "—";
  $("addressEvm").textContent = status.evm || "—";
  $("versionText").textContent = `v${status.version}`;
  showScreen("main");
  updateChainLabels();
  await Promise.all([loadBalance(), loadSitesCount()]);
}

function updateChainLabels() {
  const chain = chainByKey(currentChain);
  $("chainBadge").textContent = chain.name;
  $("balanceChain").textContent = chain.name;
  $("balanceSymbol").textContent = chain.symbol;
  $("addressText").textContent = shortAddress(addressFor(chain.key) || "—", 5);
  $("sendChainLabel").textContent = `${chain.name} ağında gönderim`;
  $("receiveChainLabel").textContent = `${chain.name} adresi`;
  $("receiveChainName").textContent = chain.name;
  $("receiveAddress").textContent = addressFor(chain.key) || "—";
  $("sendAvailable").textContent = balance
    ? `Kullanılabilir: ${balance.formatted} ${chain.symbol}`
    : "";
}

async function loadBalance() {
  if (!status?.unlocked) return;
  $("balanceAmount").textContent = "…";
  try {
    balance = await send("balance", { chain: currentChain });
    $("balanceAmount").textContent = balance.formatted;
    updateChainLabels();
  } catch (error) {
    balance = null;
    $("balanceAmount").textContent = "—";
    toast(error.message);
  }
}

async function loadSitesCount() {
  try {
    const data = await send("connections");
    $("sitesCount").textContent = String(data.items.length);
  } catch {
    $("sitesCount").textContent = "0";
  }
}

async function openSites() {
  const data = await send("connections");
  const list = $("sitesList");
  list.innerHTML = "";
  $("sitesEmpty").classList.toggle("hidden", data.items.length > 0);
  for (const item of data.items) {
    const row = document.createElement("div");
    row.className = "site";
    const info = document.createElement("div");
    const origin = document.createElement("div");
    origin.className = "site-origin";
    origin.textContent = item.origin.replace(/^https?:\/\//, "");
    const date = document.createElement("div");
    date.className = "site-date";
    date.textContent = new Date(item.connectedAt).toLocaleDateString("tr-TR");
    info.append(origin, date);
    const button = document.createElement("button");
    button.textContent = "Kes";
    button.addEventListener("click", async () => {
      await send("disconnect", { origin: item.origin });
      toast("Bağlantı kesildi");
      await openSites();
      await loadSitesCount();
    });
    row.append(info, button);
    list.appendChild(row);
  }
  showScreen("sites");
}

async function loadWc() {
  try {
    const data = await send("wcProjectId");
    $("wcProjectId").value = data.projectId || "";
  } catch {
    /* yok */
  }
  try {
    const data = await send("wcSessions");
    const sessions = data.sessions || [];
    const container = $("wcSessions");
    container.innerHTML = "";
    if (sessions.length === 0) {
      $("wcStatus").textContent = "Bağlı değil.";
      $("wcDisconnectBtn").classList.add("hidden");
      return;
    }
    $("wcStatus").textContent = `${sessions.length} bağlı oturum`;
    $("wcDisconnectBtn").classList.remove("hidden");
    for (const s of sessions) {
      const row = document.createElement("div");
      row.className = "site";
      const info = document.createElement("div");
      const origin = document.createElement("div");
      origin.className = "site-origin";
      origin.textContent = s.peer?.name || s.peer?.url || "Telefon cüzdanı";
      const date = document.createElement("div");
      date.className = "site-date";
      date.textContent = new Date(s.connectedAt || Date.now()).toLocaleDateString("tr-TR");
      info.append(origin, date);
      const button = document.createElement("button");
      button.textContent = "Kes";
      button.addEventListener("click", async () => {
        await send("wcDisconnect", { topic: s.topic });
        toast("Bağlantı kesildi");
        await loadWc();
      });
      row.append(info, button);
      container.appendChild(row);
    }
    // disconnect first session on button click
    $("wcDisconnectBtn").onclick = async () => {
      if (sessions[0]) {
        await send("wcDisconnect", { topic: sessions[0].topic });
        toast("Bağlantı kesildi");
        await loadWc();
      }
    };
  } catch (error) {
    $("wcStatus").textContent = "Oturumlar alınamadı.";
    toast(error.message);
  }
}

/* ------------------------------- olaylar ------------------------------- */

function bindEvents() {
  $("startCreate").addEventListener("click", () => showScreen("create"));
  $("startImport").addEventListener("click", () => showScreen("import"));
  $("lockedImport").addEventListener("click", () => showScreen("import"));

  for (const back of document.querySelectorAll("[data-back]")) {
    back.addEventListener("click", () => {
      const target = back.dataset.back;
      if (target === "main") {
        showScreen("main");
        loadBalance();
      } else {
        showScreen(target);
      }
    });
  }

  $("brandHome").addEventListener("click", () => {
    if (status?.unlocked) {
      showScreen("main");
      loadBalance();
    }
  });

  $("lockBtn").addEventListener("click", async () => {
    if (!status?.unlocked) return;
    await send("lock");
    await refreshStatus();
    showScreen("locked");
    $("unlockPassword").value = "";
    $("unlockPassword").focus();
  });
  $("refreshBtn").addEventListener("click", () => {
    if (status?.unlocked) loadBalance();
  });

  // Cüzdan oluşturma
  $("createForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    setError("createError", "");
    const password = $("createPassword").value;
    if (password !== $("createPassword2").value) {
      setError("createError", "Şifreler eşleşmiyor.");
      return;
    }
    $("createBtn").disabled = true;
    try {
      const data = await send("create", { password });
      renderBackupWords(data.mnemonic);
      $("backupDone").checked = false;
      $("backupContinue").disabled = true;
      showScreen("backup");
    } catch (error) {
      setError("createError", error.message);
    } finally {
      $("createBtn").disabled = false;
    }
  });

  $("backupDone").addEventListener("change", () => {
    $("backupContinue").disabled = !$("backupDone").checked;
  });
  $("copyWords").addEventListener("click", () => {
    const words = [...document.querySelectorAll("#backupWords li")].map((li) => li.textContent.replace(/^\s+/, "")).join(" ");
    copyText(words, "Kurtarma cümlesi kopyalandı");
  });
  $("backupContinue").addEventListener("click", async () => {
    await refreshStatus();
    await enterMain();
  });

  // İçe aktarma
  $("importForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    setError("importError", "");
    const mnemonic = $("importMnemonic").value.trim();
    const password = $("importPassword").value;
    if (password !== $("importPassword2").value) {
      setError("importError", "Şifreler eşleşmiyor.");
      return;
    }
    $("importBtn").disabled = true;
    try {
      await send("import", { mnemonic, password });
      await refreshStatus();
      await enterMain();
    } catch (error) {
      setError("importError", error.message);
    } finally {
      $("importBtn").disabled = false;
    }
  });

  // Kilit açma
  $("unlockForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    setError("unlockError", "");
    try {
      await send("unlock", { password: $("unlockPassword").value });
      $("unlockPassword").value = "";
      await refreshStatus();
      await enterMain();
    } catch (error) {
      setError("unlockError", error.message);
    }
  });

  // Ağ seçimi
  $("chainSelect").addEventListener("change", async (event) => {
    currentChain = event.target.value;
    await send("setChain", { chain: currentChain });
    balance = null;
    $("balanceAmount").textContent = "…";
    updateChainLabels();
    await loadBalance();
  });

  $("addressChip").addEventListener("click", () => {
    const address = addressFor(currentChain);
    if (address) copyText(address, "Adres kopyalandı");
  });
  for (const button of document.querySelectorAll("[data-copy]")) {
    button.addEventListener("click", () => {
      const value = $(button.dataset.copy)?.textContent;
      if (value && value !== "—") copyText(value, "Adres kopyalandı");
    });
  }

  $("goSend").addEventListener("click", () => {
    $("sendResult").classList.add("hidden");
    $("sendForm").classList.remove("hidden");
    $("sendTo").value = "";
    $("sendAmount").value = "";
    setError("sendError", "");
    updateChainLabels();
    showScreen("send");
  });
  $("goReceive").addEventListener("click", () => {
    updateChainLabels();
    showScreen("receive");
  });
  $("receiveCopy").addEventListener("click", () => copyText(addressFor(currentChain), "Adres kopyalandı"));

  $("openSites").addEventListener("click", () => openSites().catch((error) => toast(error.message)));
  $("openWc").addEventListener("click", () => {
    $("wcQrWrap").classList.add("hidden");
    $("wcDisconnectBtn").classList.add("hidden");
    loadWc().catch((error) => toast(error.message));
    showScreen("wc");
  });

  $("wcConnectBtn").addEventListener("click", async () => {
    $("wcConnectBtn").disabled = true;
    $("wcConnectBtn").textContent = "Oluşturuluyor…";
    try {
      const data = await send("wcConnect");
      if (data.qr) {
        $("wcQr").src = data.qr;
        $("wcQrWrap").classList.remove("hidden");
        $("wcUri").textContent = data.uri || "";
      }
      toast("Telefonunuzla QR'ı tarayın");
      // poll sessions
      setTimeout(() => loadWc().catch(() => {}), 8000);
    } catch (error) {
      toast(error.message);
    } finally {
      $("wcConnectBtn").disabled = false;
      $("wcConnectBtn").textContent = "QR oluştur ve bağlan";
    }
  });

  $("wcProjectForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      await send("wcSetProjectId", { projectId: $("wcProjectId").value.trim() });
      toast("Kaydedildi");
    } catch (error) {
      toast(error.message);
    }
  });

  $("openSettings").addEventListener("click", () => {
    setError("revealError", "");
    setError("deleteError", "");
    $("revealWords").classList.add("hidden");
    $("revealWords").innerHTML = "";
    confirmDelete = false;
    $("deleteBtn").textContent = "Bu cihazdan sil";
    showScreen("settings");
  });

  // Gönderim
  $("sendForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    setError("sendError", "");
    const to = $("sendTo").value.trim();
    const amount = $("sendAmount").value.trim();
    if (!to) return setError("sendError", "Alıcı adresi gerekli.");
    if (!amount) return setError("sendError", "Miktar gerekli.");
    $("sendBtn").disabled = true;
    $("sendBtn").textContent = "Gönderiliyor…";
    try {
      const result = await send("send", { chain: currentChain, to, amount });
      lastExplorer = result.explorer;
      $("sendHash").textContent = result.hash;
      $("sendForm").classList.add("hidden");
      $("sendResult").classList.remove("hidden");
      balance = null;
      await loadBalance();
    } catch (error) {
      setError("sendError", error.message);
    } finally {
      $("sendBtn").disabled = false;
      $("sendBtn").textContent = "Gönder";
    }
  });
  $("sendExplorer").addEventListener("click", () => {
    if (lastExplorer) chrome.tabs.create({ url: lastExplorer });
  });
  $("sendNew").addEventListener("click", () => {
    $("sendResult").classList.add("hidden");
    $("sendForm").classList.remove("hidden");
    $("sendTo").value = "";
    $("sendAmount").value = "";
  });

  // Kurtarma cümlesini göster
  $("revealForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    setError("revealError", "");
    try {
      const data = await send("reveal", { password: $("revealPassword").value });
      renderWords($("revealWords"), data.mnemonic, true);
      $("revealWords").classList.remove("hidden");
    } catch (error) {
      setError("revealError", error.message);
    }
  });

  // Cüzdanı sil (iki adımlı onay)
  $("deleteForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    setError("deleteError", "");
    if (!confirmDelete) {
      confirmDelete = true;
      $("deleteBtn").textContent = "Silmeyi onayla";
      return;
    }
    try {
      await send("reset", { password: $("deletePassword").value });
      status = await send("status");
      showScreen("onboarding");
    } catch (error) {
      setError("deleteError", error.message);
      confirmDelete = false;
      $("deleteBtn").textContent = "Bu cihazdan sil";
    }
  });
}

function renderWords(target, mnemonic, compact) {
  target.innerHTML = "";
  target.classList.toggle("compact", !!compact);
  for (const word of String(mnemonic).split(" ")) {
    const li = document.createElement("li");
    li.textContent = word;
    target.appendChild(li);
  }
}

function renderBackupWords(mnemonic) {
  renderWords($("backupWords"), mnemonic, false);
}

/* ------------------------------- başlangıç ------------------------------- */

async function boot() {
  fillChains();
  bindEvents();
  try {
    status = await send("status");
  } catch (error) {
    toast(error.message);
    return;
  }
  if (!status.hasVault) {
    showScreen("onboarding");
    return;
  }
  if (!status.unlocked) {
    showScreen("locked");
    $("unlockPassword").focus();
    return;
  }
  await enterMain();
}

boot();
