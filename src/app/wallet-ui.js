// Tiko Wallet — cüzdan kurulum ekranlarının davranışı.
// Akış: oluştur → cümleyi göster → 3 kelimeyi doğrula → PIN belirle → kasa kaydet.
// Geri yüklemede: cümleyi doğrula → adresi türet → PIN belirle → kasa kaydet.
// Kurtarma cümlesi hiçbir zaman ağa gönderilmez; yalnızca cihazdaki şifreli kasada durur.

import {
  checkMnemonicWords,
  createWallet,
  pickVerificationWords,
  restoreWallet,
  verifyMnemonic
} from "../wallet/wallet-core.js";
import { decryptVault, encryptVault, readVault, removeVault, writeVault, validatePin } from "../wallet/vault.js";

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

const STEPS = ["loading", "welcome", "create", "verify", "restore", "pin", "lock", "home", "reveal"];
const SOLANA_PATH = "m/44'/501'/0'/0'";
const MAX_ATTEMPTS = 5;
const COOLDOWN_MS = 30000;

const state = {
  pending: null,
  verify: [],
  afterUnlock: "home",
  attempts: 0,
  cooldownUntil: 0,
  revealTimer: null
};

function showStep(name) {
  STEPS.forEach((step) => {
    const element = document.getElementById(`step-${step}`);
    if (element) element.hidden = step !== name;
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setError(selector, message) {
  const element = $(selector);
  if (element) element.textContent = message ?? "";
}

let toastTimer = null;
function toast(message) {
  const element = $("#toast");
  element.textContent = message;
  element.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { element.hidden = true; }, 2600);
}

function renderMnemonicGrid(selector, mnemonic) {
  $(selector).innerHTML = mnemonic
    .split(" ")
    .map((word, index) => `<li><span>${index + 1}</span>${word}</li>`)
    .join("");
}

function renderHome(address) {
  $("#wallet-address").textContent = address || "—";
  $("#wallet-path").textContent = SOLANA_PATH;
  showStep("home");
}

// Cüzdanı olmayan biri için "kilit" ekranı anlamsız; bu yüzden kasa yoksa ana akışa dönülür.
function requireVault() {
  const vault = readVault();
  if (!vault) {
    showStep("welcome");
    return null;
  }
  return vault;
}

/* ----------------------------- oluşturma ----------------------------- */

async function startCreate() {
  showStep("loading");
  try {
    const wallet = await createWallet({ words: 12 });
    state.pending = { mnemonic: wallet.mnemonic, address: wallet.address, path: wallet.path };
    renderMnemonicGrid("#mnemonic-grid", wallet.mnemonic);
    $("#ack-words").checked = false;
    $("#continue-verify").disabled = true;
    showStep("create");
  } catch (error) {
    toast(error.message);
    showStep("welcome");
  }
}

function cancelCreate() {
  state.pending = null;
  $("#mnemonic-grid").innerHTML = "";
  showStep("welcome");
}

function startVerify() {
  if (!state.pending) return showStep("welcome");
  state.verify = pickVerificationWords(state.pending.mnemonic, 3);
  $("#verify-fields").innerHTML = state.verify
    .map(
      (item, position) => `
      <div>
        <label class="wallet-label" for="verify-${position}">${item.index + 1}. kelime</label>
        <input id="verify-${position}" data-position="${position}" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="kelime">
      </div>`
    )
    .join("");
  setError("#verify-error", "");
  showStep("verify");
}

function submitVerify() {
  const inputs = $$("#verify-fields input");
  const wrong = [];

  state.verify.forEach((item, position) => {
    const value = String(inputs[position]?.value ?? "").trim().toLowerCase();
    if (value !== item.word) wrong.push(position);
  });

  if (wrong.length > 0) {
    setError("#verify-error", "Kelimeler eşleşmiyor. Cümleye dönüp kontrol et.");
    inputs[wrong[0]]?.focus();
    return;
  }

  setError("#verify-error", "");
  goPin("create");
}

/* ----------------------------- geri yükleme ----------------------------- */

async function submitRestore() {
  const value = $("#restore-input").value;
  setError("#restore-error", "");
  $("#restore-address").textContent = "";

  const words = checkMnemonicWords(value);
  if (!words.ok) {
    setError("#restore-error", words.errors.join(" "));
    return;
  }

  const check = await verifyMnemonic(value);
  if (!check.ok) {
    setError("#restore-error", check.error);
    return;
  }

  const button = $("#restore-submit");
  button.disabled = true;
  button.textContent = "Adres türetiliyor…";

  try {
    const wallet = await restoreWallet(value);
    state.pending = { mnemonic: wallet.mnemonic, address: wallet.address, path: wallet.path };
    goPin("restore");
  } catch (error) {
    setError("#restore-error", error.message);
  } finally {
    button.disabled = false;
    button.textContent = "Cüzdanı geri yükle";
  }
}

/* ----------------------------- PIN / kasa ----------------------------- */

function goPin(mode) {
  $("#pin").value = "";
  $("#pin-confirm").value = "";
  setError("#pin-error", "");
  const label = mode === "restore" ? "Geri yüklenecek adres" : "Bu cüzdanın adresi";
  $("#pin-address").textContent = state.pending?.address ? `${label}: ${state.pending.address}` : "";
  showStep("pin");
}

async function submitPin() {
  if (!state.pending) return showStep("welcome");

  const pin = $("#pin").value.trim();
  const confirm = $("#pin-confirm").value.trim();
  const check = validatePin(pin);

  if (!check.ok) return setError("#pin-error", check.error);
  if (pin !== confirm) return setError("#pin-error", "İki PIN birbiriyle aynı değil.");

  const button = $("#pin-submit");
  button.disabled = true;
  button.textContent = "Şifreleniyor…";
  setError("#pin-error", "");

  try {
    const vault = await encryptVault({ mnemonic: state.pending.mnemonic, address: state.pending.address }, pin);
    writeVault(vault);

    const address = state.pending.address;
    state.pending = null;
    $("#pin").value = "";
    $("#pin-confirm").value = "";
    $("#mnemonic-grid").innerHTML = "";
    renderHome(address);
    toast("Cüzdan bu cihazda şifrelendi");
  } catch (error) {
    setError("#pin-error", error.message);
  } finally {
    button.disabled = false;
    button.textContent = "Kasayı oluştur";
  }
}

function startLock(after = "home") {
  state.afterUnlock = after;
  $("#unlock-pin").value = "";
  setError("#unlock-error", "");
  showStep("lock");
}

async function unlock() {
  const vault = requireVault();
  if (!vault) return;

  if (Date.now() < state.cooldownUntil) {
    const seconds = Math.ceil((state.cooldownUntil - Date.now()) / 1000);
    return setError("#unlock-error", `Çok fazla deneme. ${seconds} saniye bekle.`);
  }

  const pin = $("#unlock-pin").value.trim();
  const button = $("#unlock-submit");
  button.disabled = true;

  try {
    const secret = await decryptVault(vault, pin);
    state.attempts = 0;
    $("#unlock-pin").value = "";
    setError("#unlock-error", "");

    if (state.afterUnlock === "reveal") {
      renderMnemonicGrid("#reveal-grid", secret.mnemonic);
      showStep("reveal");
      clearTimeout(state.revealTimer);
      state.revealTimer = setTimeout(hideReveal, 60000);
    } else {
      renderHome(secret.address || vault.address);
    }
    state.afterUnlock = "home";
  } catch (error) {
    state.attempts += 1;
    if (state.attempts >= MAX_ATTEMPTS) {
      state.cooldownUntil = Date.now() + COOLDOWN_MS;
      state.attempts = 0;
      setError("#unlock-error", "Çok fazla yanlış deneme. 30 saniye bekle.");
    } else {
      setError("#unlock-error", error.message);
    }
  } finally {
    button.disabled = false;
  }
}

function hideReveal() {
  clearTimeout(state.revealTimer);
  $("#reveal-grid").innerHTML = "";
  const vault = readVault();
  if (vault) renderHome(vault.address);
  else showStep("welcome");
}

/* ----------------------------- silme ----------------------------- */

function armDelete(button, action, confirmText) {
  const original = button.textContent;
  if (!button.dataset.armed) {
    button.dataset.armed = "1";
    button.textContent = confirmText;
    setTimeout(() => {
      button.dataset.armed = "";
      button.textContent = original;
    }, 5000);
    return;
  }
  button.dataset.armed = "";
  button.textContent = original;
  action();
}

function deleteWallet() {
  removeVault();
  state.pending = null;
  $("#mnemonic-grid").innerHTML = "";
  $("#reveal-grid").innerHTML = "";
  $("#restore-input").value = "";
  showStep("welcome");
  toast("Bu cihazdaki cüzdan silindi");
}

/* ----------------------------- olaylar ----------------------------- */

function bindEvents() {
  $("#start-create").addEventListener("click", startCreate);
  $("#start-restore").addEventListener("click", () => {
    $("#restore-input").value = "";
    setError("#restore-error", "");
    $("#restore-address").textContent = "";
    showStep("restore");
  });
  $("#restore-back").addEventListener("click", () => showStep("welcome"));
  $("#cancel-create").addEventListener("click", cancelCreate);

  $("#ack-words").addEventListener("change", (event) => {
    $("#continue-verify").disabled = !event.target.checked;
  });

  $("#continue-verify").addEventListener("click", startVerify);
  $("#verify-submit").addEventListener("click", submitVerify);
  $("#verify-back").addEventListener("click", () => showStep("create"));

  $("#restore-submit").addEventListener("click", submitRestore);
  $("#pin-submit").addEventListener("click", submitPin);
  $("#pin-back").addEventListener("click", () => {
    if (state.pending) showStep("create");
    else showStep("welcome");
  });

  $("#unlock-submit").addEventListener("click", unlock);
  $("#unlock-pin").addEventListener("keydown", (event) => {
    if (event.key === "Enter") unlock();
  });

  $("#lock-wallet").addEventListener("click", () => startLock("home"));
  $("#show-backup").addEventListener("click", () => startLock("reveal"));
  $("#hide-reveal").addEventListener("click", hideReveal);

  $("#copy-address").addEventListener("click", async () => {
    const address = $("#wallet-address").textContent.trim();
    try {
      await navigator.clipboard.writeText(address);
      toast("Adres kopyalandı");
    } catch {
      toast("Kopyalanamadı, adresi elle seçebilirsin");
    }
  });

  $("#delete-wallet").addEventListener("click", (event) => {
    armDelete(event.currentTarget, deleteWallet, "Emin misin? Tekrar bas");
  });

  $("#unlock-forget").addEventListener("click", (event) => {
    armDelete(event.currentTarget, deleteWallet, "Emin misin? Tekrar bas");
  });
}

function init() {
  bindEvents();
  const vault = readVault();
  if (vault) {
    showStep("lock");
  } else {
    showStep("welcome");
  }
}

init();
