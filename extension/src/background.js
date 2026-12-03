// Tiko Wallet eklentisi — arka plan (service worker).
//
// Görevleri:
//   * Şifreli kasayı yönetmek (oluştur / aç / kilitle / cüzdanı sil)
//   * Solana ve EVM hesaplarını türetmek
//   * Site (dapp) bağlantılarını ve onay pencerelerini yönetmek
//   * İmza isteklerini yanıtlamak

import {
  base58Encode,
  deriveEvmAccount,
  deriveSolanaAccount,
  generateMnemonic,
  mnemonicToSeed,
  signEd25519,
  verifyMnemonic,
  checkMnemonicWords
} from "./wallet/wallet-core.js";
import {
  decryptVault,
  encryptVault,
  hasVault,
  readVault,
  removeVault,
  validatePassword,
  writeVault
} from "./core/vault.js";
import {
  EVM_CHAINS,
  chainByChainId,
  chainByKey,
  evmRpc,
  fetchNativeBalance,
  formatUnits,
  parseUnits
} from "./core/chains.js";
import { hexToBytes, personalSign, sendEvmTransaction, signTypedData } from "./core/evm.js";
import {
  base58Decode,
  base64ToBytes,
  bytesToBase64,
  sendSolTransfer,
  signAndSendSerialized,
  signSerializedTransaction
} from "./core/solana.js";

const SESSION_KEY = "tiko.session.v1";
const CONNECTIONS_KEY = "tiko.connections.v1";
const SETTINGS_KEY = "tiko.settings.v1";
const PENDING_PREFIX = "pending.";

class RpcError extends Error {
  constructor(message, code = 4001) {
    super(message);
    this.name = "RpcError";
    this.code = code;
  }
}

let accountCache = null;
const pendingApprovals = new Map();
let wcKeepalivePort = null;

chrome.runtime.onConnect.addListener((port) => {
  if (port?.name === "wc-keepalive") {
    wcKeepalivePort = port;
    port.onDisconnect.addListener(() => {
      wcKeepalivePort = null;
    });
  }
});
const approvalWindows = new Map();

/* ------------------------------- oturum ------------------------------- */

async function getSession() {
  const stored = await chrome.storage.session.get(SESSION_KEY);
  return stored?.[SESSION_KEY] || null;
}

async function setSession(mnemonic) {
  await chrome.storage.session.set({ [SESSION_KEY]: { mnemonic, unlockedAt: Date.now() } });
  accountCache = null;
}

async function clearSession() {
  await chrome.storage.session.remove(SESSION_KEY);
  accountCache = null;
}

async function getSettings() {
  const stored = await chrome.storage.local.get(SETTINGS_KEY);
  return { chain: "SOL", ...(stored?.[SETTINGS_KEY] || {}) };
}

async function setSettings(patch) {
  const current = await getSettings();
  const next = { ...current, ...patch };
  await chrome.storage.local.set({ [SETTINGS_KEY]: next });
  return next;
}

async function getConnections() {
  const stored = await chrome.storage.local.get(CONNECTIONS_KEY);
  return stored?.[CONNECTIONS_KEY] || {};
}

async function saveConnections(connections) {
  await chrome.storage.local.set({ [CONNECTIONS_KEY]: connections });
}

async function deriveFromMnemonic(mnemonic) {
  const seed = await mnemonicToSeed(mnemonic);
  const solana = await deriveSolanaAccount(seed);
  const evm = await deriveEvmAccount(seed);
  return {
    mnemonic,
    solana: { address: solana.address, secretKey: solana.secretKey },
    evm: { address: evm.address, privateKey: evm.privateKey }
  };
}

async function getSigner() {
  const session = await getSession();
  if (!session?.mnemonic) return null;
  if (accountCache?.mnemonic === session.mnemonic) return accountCache;
  accountCache = await deriveFromMnemonic(session.mnemonic);
  return accountCache;
}

async function requireSigner() {
  const signer = await getSigner();
  if (signer) return signer;
  if (await hasVault()) {
    throw new RpcError("Tiko cüzdanı kilitli. Eklenti simgesine tıklayıp şifrenizi girin.", 4100);
  }
  throw new RpcError("Tiko Wallet henüz kurulmadı. Eklentiye tıklayıp cüzdan oluşturun.", 4100);
}

/* ------------------------------- onay akışı ------------------------------- */

async function askApproval(origin, kind, detail) {
  const id = crypto.randomUUID();
  await chrome.storage.session.set({
    [PENDING_PREFIX + id]: { id, origin, kind, detail, createdAt: Date.now() }
  });

  const window = await chrome.windows.create({
    url: chrome.runtime.getURL(`approval.html?id=${id}`),
    type: "popup",
    width: 400,
    height: 640,
    focused: true
  });
  if (window?.id) approvalWindows.set(window.id, id);

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pendingApprovals.delete(id);
      chrome.storage.session.remove(PENDING_PREFIX + id).catch(() => {});
      reject(new RpcError("İstek zaman aşımına uğradı.", 4001));
    }, 240000);
    pendingApprovals.set(id, {
      resolve: (approved) => {
        clearTimeout(timer);
        resolve(approved);
      }
    });
  });
}

chrome.windows.onRemoved.addListener((windowId) => {
  const id = approvalWindows.get(windowId);
  if (!id) return;
  approvalWindows.delete(windowId);
  const pending = pendingApprovals.get(id);
  if (pending) {
    pendingApprovals.delete(id);
    pending.resolve({ approved: false, closed: true });
  }
  chrome.storage.session.remove(PENDING_PREFIX + id).catch(() => {});
});

/* ------------------------------- yardımcılar ------------------------------- */

const WC_SESSIONS_KEY = "tiko.wc.sessions.v1";

async function getWcSessions() {
  const stored = await chrome.storage.local.get(WC_SESSIONS_KEY);
  return stored?.[WC_SESSIONS_KEY] || [];
}

async function saveWcSessions(sessions) {
  await chrome.storage.local.set({ [WC_SESSIONS_KEY]: sessions || [] });
}

async function ensureOffscreen() {
  try {
    if (await chrome.offscreen?.hasDocument?.()) return;
  } catch {
    /* yok */
  }
  try {
    await chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["LOCAL_STORAGE"],
      justification: "WalletConnect oturumu ve WebSocket bağlantısı"
    });
  } catch (error) {
    const message = String(error?.message || error);
    if (!/already exists|single/i.test(message)) throw error;
  }
}

function originOf(url) {
  try {
    return new URL(url).origin;
  } catch {
    return "";
  }
}

function chainHex(chain) {
  return "0x" + chain.chainId.toString(16);
}

// Seçili ağ Solana olsa bile EVM istekleri Ethereum üzerinden yanıtlanır.
function evmChainOf(chain) {
  return chain.kind === "evm" ? chain : EVM_CHAINS.ETH;
}

// dapp'lerin bağlantı gerektirmeyen salt-okuma istekleri doğrudan RPC'ye gider.
const READ_METHODS = new Set([
  "eth_blockNumber",
  "eth_call",
  "eth_estimateGas",
  "eth_gasPrice",
  "eth_getBalance",
  "eth_getCode",
  "eth_getStorageAt",
  "eth_getTransactionCount",
  "eth_getTransactionByHash",
  "eth_getTransactionReceipt",
  "eth_getBlockByNumber",
  "eth_getBlockByHash",
  "eth_getLogs",
  "eth_feeHistory",
  "eth_maxPriorityFeePerGas",
  "eth_syncing",
  "net_listening",
  "web3_clientVersion"
]);

async function broadcast(event, data) {
  let tabs = [];
  try {
    tabs = await chrome.tabs.query({});
  } catch {
    return;
  }
  for (const tab of tabs) {
    if (!tab.id) continue;
    chrome.tabs.sendMessage(tab.id, { type: "event", event, data }).catch(() => {});
  }
}

function decodeMessageText(data) {
  const text = String(data ?? "");
  if (!/^0x[0-9a-fA-F]*$/.test(text)) return text;
  try {
    const bytes = hexToBytes(text);
    return new TextDecoder().decode(bytes);
  } catch {
    return text;
  }
}

function short(text, max = 320) {
  const value = String(text ?? "");
  return value.length > max ? value.slice(0, max) + "…" : value;
}

/* ------------------------------- popup API ------------------------------- */

async function handleUi(message) {
  const action = message.action;

  if (action === "status") {
    const vault = await readVault();
    const signer = await getSigner();
    const settings = await getSettings();
    return {
      hasVault: !!vault,
      unlocked: !!signer,
      solana: signer?.solana.address || vault?.solana || "",
      evm: signer?.evm.address || vault?.evm || "",
      chain: settings.chain,
      version: chrome.runtime.getManifest().version
    };
  }

  if (action === "create") {
    const check = validatePassword(message.password);
    if (!check.ok) throw new RpcError(check.error, 4001);
    const mnemonic = await generateMnemonic({ words: 12 });
    const signer = await deriveFromMnemonic(mnemonic);
    const vault = await encryptVault(
      { mnemonic, solana: signer.solana.address, evm: signer.evm.address },
      message.password
    );
    await writeVault(vault);
    await setSession(mnemonic);
    return { mnemonic, solana: signer.solana.address, evm: signer.evm.address };
  }

  if (action === "import") {
    const check = validatePassword(message.password);
    if (!check.ok) throw new RpcError(check.error, 4001);
    const verification = await verifyMnemonic(message.mnemonic);
    if (!verification.ok) throw new RpcError(verification.error, 4001);
    const mnemonic = checkMnemonicWords(message.mnemonic).words.join(" ");
    const signer = await deriveFromMnemonic(mnemonic);
    const vault = await encryptVault(
      { mnemonic, solana: signer.solana.address, evm: signer.evm.address },
      message.password
    );
    await writeVault(vault);
    await setSession(mnemonic);
    return { solana: signer.solana.address, evm: signer.evm.address };
  }

  if (action === "unlock") {
    const vault = await readVault();
    if (!vault) throw new RpcError("Cüzdan bulunamadı.", 4100);
    const secret = await decryptVault(vault, message.password);
    await setSession(secret.mnemonic);
    const signer = await deriveFromMnemonic(secret.mnemonic);
    return { solana: signer.solana.address, evm: signer.evm.address };
  }

  if (action === "lock") {
    await clearSession();
    return { locked: true };
  }

  if (action === "reveal") {
    const vault = await readVault();
    if (!vault) throw new RpcError("Cüzdan bulunamadı.", 4100);
    const secret = await decryptVault(vault, message.password);
    return { mnemonic: secret.mnemonic };
  }

  if (action === "reset") {
    const vault = await readVault();
    if (vault) {
      const secret = await decryptVault(vault, message.password);
      if (!secret?.mnemonic) throw new RpcError("Şifre hatalı.", 4001);
    }
    await removeVault();
    await clearSession();
    await saveConnections({});
    return { reset: true };
  }

  if (action === "balance") {
    const signer = await requireSigner();
    const chain = chainByKey(message.chain);
    const raw = await fetchNativeBalance(chain.key, {
      solana: signer.solana.address,
      evm: signer.evm.address
    });
    return {
      chain: chain.key,
      symbol: chain.symbol,
      decimals: chain.decimals,
      raw: raw.toString(),
      formatted: formatUnits(raw, chain.decimals)
    };
  }

  if (action === "send") {
    const signer = await requireSigner();
    const chain = chainByKey(message.chain);
    const to = String(message.to || "").trim();
    const amount = parseUnits(message.amount, chain.decimals);
    if (amount <= 0n) throw new RpcError("Miktar sıfırdan büyük olmalı.", 4001);

    if (chain.kind === "solana") {
      const toBytes = (() => {
        try {
          return base58Decode(to);
        } catch {
          return new Uint8Array(0);
        }
      })();
      if (toBytes.length !== 32) throw new RpcError("Solana adresi geçersiz.", 4001);
      if (to === signer.solana.address) throw new RpcError("Alıcı kendi adresin olamaz.", 4001);
      const balance = await fetchNativeBalance(chain.key, { solana: signer.solana.address });
      if (balance < amount + 5000n) throw new RpcError("Bakiye yetersiz (ağ ücreti dâhil).", 4001);
      const result = await sendSolTransfer(signer.solana.secretKey, signer.solana.address, to, amount);
      return { hash: result.signature, explorer: `https://solscan.io/tx/${result.signature}`, chain: chain.key };
    }

    if (!/^0x[0-9a-fA-F]{40}$/.test(to)) throw new RpcError("EVM adresi geçersiz.", 4001);
    if (to.toLowerCase() === signer.evm.address.toLowerCase()) {
      throw new RpcError("Alıcı kendi adresin olamaz.", 4001);
    }
    const result = await sendEvmTransaction(chain.key, signer.evm.privateKey, signer.evm.address, {
      to,
      value: amount
    });
    return { hash: result.hash, explorer: `${chain.explorer}/tx/${result.hash}`, chain: chain.key };
  }

  if (action === "setChain") {
    const chain = chainByKey(message.chain);
    await setSettings({ chain: chain.key });
    return { chain: chain.key };
  }

  if (action === "connections") {
    const connections = await getConnections();
    return {
      items: Object.entries(connections)
        .map(([origin, info]) => ({ origin, connectedAt: info.connectedAt }))
        .sort((a, b) => b.connectedAt - a.connectedAt)
    };
  }

  if (action === "disconnect") {
    const connections = await getConnections();
    delete connections[message.origin];
    await saveConnections(connections);
    return { disconnected: message.origin };
  }

  if (action === "wcConnect") {
    await ensureOffscreen();
    const projectId = (await getSettings()).wcProjectId || "";
    const res = await chrome.runtime.sendMessage({ type: "wc", action: "init", projectId });
    if (!res?.ok) throw new RpcError(res?.error || "WalletConnect başlatılamadı.", 4001);
    const conn = await chrome.runtime.sendMessage({ type: "wc", action: "connect", projectId });
    if (!conn?.ok) throw new RpcError(conn?.error || "Bağlantı başlatılamadı.", 4001);
    return { uri: conn.data.uri, qr: conn.data.qr };
  }

  if (action === "wcSessions") {
    await ensureOffscreen();
    const projectId = (await getSettings()).wcProjectId || "";
    const res = await chrome.runtime.sendMessage({ type: "wc", action: "sessions", projectId });
    if (!res?.ok) throw new RpcError(res?.error || "Oturumlar alınamadı.", 4001);
    return { sessions: res.data.sessions || [] };
  }

  if (action === "wcDisconnect") {
    await ensureOffscreen();
    const projectId = (await getSettings()).wcProjectId || "";
    const res = await chrome.runtime.sendMessage({ type: "wc", action: "disconnect", projectId, topic: message.topic });
    if (!res?.ok) throw new RpcError(res?.error || "Bağlantı kesilemedi.", 4001);
    await saveWcSessions(await (async () => {
      const r = await chrome.runtime.sendMessage({ type: "wc", action: "sessions", projectId });
      return r?.ok ? r.data.sessions || [] : [];
    })());
    return { disconnected: message.topic };
  }

  if (action === "wcRequest") {
    await ensureOffscreen();
    const projectId = (await getSettings()).wcProjectId || "";
    const res = await chrome.runtime.sendMessage({
      type: "wc",
      action: "request",
      projectId,
      topic: message.topic,
      chainId: message.chainId,
      method: message.method,
      params: message.params
    });
    if (!res?.ok) throw new RpcError(res?.error || "İstek başarısız.", 4001);
    return { result: res.data.result };
  }

  if (action === "wcProjectId") {
    const s = await getSettings();
    return { projectId: s.wcProjectId || "" };
  }

  if (action === "wcSetProjectId") {
    await setSettings({ wcProjectId: String(message.projectId || "").trim() });
    return { saved: true };
  }

  throw new RpcError("Bilinmeyen işlem.", 4001);
}

/* ------------------------------- dapp API ------------------------------- */

async function handleProvider(message, sender) {
  const origin = sender?.origin || originOf(sender?.url || "");
  if (!/^https?:\/\//.test(origin)) throw new RpcError("Bu sayfadan cüzdana erişilemez.", 4100);

  const method = String(message.method || "");
  const params = message.params || [];
  const settings = await getSettings();
  const chain = chainByKey(settings.chain);

  let originNote = origin;
  try {
    originNote = new URL(origin).host || origin;
  } catch {
    /* yok */
  }

  const connections = await getConnections();
  const isConnected = !!connections[origin];

  const evmChain = evmChainOf(chain);

  if (method === "eth_chainId" || method === "sol_chainId") return chainHex(evmChain);
  if (method === "net_version") return String(evmChain.chainId);

  if (READ_METHODS.has(method)) return evmRpc(evmChain.key, method, params);

  if (method === "eth_accounts") {
    if (!isConnected) return [];
    const signer = await getSigner();
    return signer ? [signer.evm.address] : [];
  }

  if (method === "sol_accounts") {
    if (!isConnected) return null;
    const signer = await getSigner();
    return signer ? signer.solana.address : null;
  }

  if (method === "eth_requestAccounts" || method === "sol_connect") {
    const signer = await requireSigner();
    if (!isConnected) {
      const decision = await askApproval(origin, "connect", {
        title: "Bağlantı isteği",
        site: originNote,
        description: "Bu site cüzdan adreslerinizi görmek istiyor.",
        accounts: [
          { label: "Solana", address: signer.solana.address },
          { label: "EVM", address: signer.evm.address }
        ]
      });
      if (!decision.approved) throw new RpcError("Kullanıcı bağlantıyı reddetti.", 4001);
      const next = { ...connections, [origin]: { connectedAt: Date.now() } };
      await saveConnections(next);
      await broadcast("accountsChanged", [signer.evm.address, signer.solana.address]);
    }
    if (method === "sol_connect") return { publicKey: signer.solana.address };
    return [signer.evm.address];
  }

  if (method === "sol_disconnect" || method === "wallet_disconnect") {
    const next = { ...connections };
    delete next[origin];
    await saveConnections(next);
    return null;
  }

  if (!isConnected) throw new RpcError("Site cüzdana bağlı değil. Önce bağlantı isteyin.", 4100);

  const signer = await requireSigner();

  if (method === "wallet_switchEthereumChain") {
    const target = chainByChainId(wanted);
    if (!target) throw new RpcError("Bu ağ Tiko'da tanımlı değil.", 4902);
    await setSettings({ chain: target.key });
    await broadcast("chainChanged", chainHex(target));
    return null;
  }

  if (method === "wallet_addEthereumChain") {
    const target = chainByChainId(params?.[0]?.chainId);
    if (!target) throw new RpcError("Bu ağ Tiko'da tanımlı değil.", 4902);
    return null;
  }

  if (method === "personal_sign") {
    const raw = params?.[0];
    const messageBytes = /^0x[0-9a-fA-F]*$/.test(String(raw)) ? hexToBytes(raw) : new TextEncoder().encode(String(raw ?? ""));
    const decision = await askApproval(origin, "signMessage", {
      title: "Mesaj imzası",
      site: originNote,
      description: "Bu site adına bir mesaj imzalayacaksınız. İmza fon transferi yapmaz.",
      account: signer.evm.address,
      message: short(decodeMessageText(raw))
    });
    if (!decision.approved) throw new RpcError("Kullanıcı imzayı reddetti.", 4001);
    return personalSign(signer.evm.privateKey, messageBytes);
  }

  if (method === "eth_signTypedData_v4" || method === "eth_signTypedData") {
    const payload = params?.[1] ?? params?.[0];
    const typed = typeof payload === "string" ? JSON.parse(payload) : payload;
    const decision = await askApproval(origin, "signTypedData", {
      title: "Yapılandırılmış veri imzası",
      site: originNote,
      description: "Bu site adına EIP-712 verisi imzalayacaksınız. İmza fon transferi yapmaz.",
      account: signer.evm.address,
      domain: typed?.domain?.name || JSON.stringify(typed?.domain || {}),
      primaryType: typed?.primaryType || ""
    });
    if (!decision.approved) throw new RpcError("Kullanıcı imzayı reddetti.", 4001);
    return signTypedData(signer.evm.privateKey, typed);
  }

  if (method === "eth_sendTransaction") {
    const tx = params?.[0] || {};
    const to = String(tx.to || "");
    const value = BigInt(tx.value || 0);
    const decision = await askApproval(origin, "sendTransaction", {
      title: "İşlem onayı",
      site: originNote,
      description: `${evmChain.name} ağında işlem gönderilecek.`,
      account: signer.evm.address,
      to,
      amount: formatUnits(value, evmChain.decimals) + " " + evmChain.symbol,
      data: tx.data && tx.data !== "0x" ? short(tx.data, 120) : ""
    });
    if (!decision.approved) throw new RpcError("Kullanıcı işlemi reddetti.", 4001);
    const result = await sendEvmTransaction(evmChain.key, signer.evm.privateKey, signer.evm.address, tx);
    return result.hash;
  }

  if (method === "sol_signMessage") {
    const bytes = base64ToBytes(params?.[0]?.message || params?.message || "");
    const text = new TextDecoder().decode(bytes);
    const printable = /^[\x09\x0a\x0d\x20-\x7E\u00A0-\uFFFF]*$/.test(text) ? text : "(ikili veri)";
    const decision = await askApproval(origin, "signMessage", {
      title: "Solana mesaj imzası",
      site: originNote,
      description: "Bu site adına bir mesaj imzalayacaksınız. İmza fon transferi yapmaz.",
      account: signer.solana.address,
      message: short(printable)
    });
    if (!decision.approved) throw new RpcError("Kullanıcı imzayı reddetti.", 4001);
    const signature = await signEd25519(signer.solana.secretKey, bytes);
    return { signature: bytesToBase64(signature), publicKey: signer.solana.address };
  }

  if (method === "sol_signTransaction" || method === "sol_signAndSendTransaction") {
    const encoded = params?.[0]?.transaction || params?.transaction;
    if (typeof encoded !== "string" || encoded.length < 32) throw new RpcError("İşlem verisi geçersiz.", 4001);
    const decision = await askApproval(origin, "signTransaction", {
      title: method === "sol_signTransaction" ? "Solana işlem imzası" : "Solana işlem gönderimi",
      site: originNote,
      description:
        method === "sol_signTransaction"
          ? "İşlem imzalanacak ve siteye geri verilecek."
          : "İşlem imzalanıp Solana ağına gönderilecek.",
      account: signer.solana.address
    });
    if (!decision.approved) throw new RpcError("Kullanıcı imzayı reddetti.", 4001);
    if (method === "sol_signTransaction") {
      return signSerializedTransaction(signer.solana.secretKey, encoded);
    }
    return signAndSendSerialized(signer.solana.secretKey, encoded);
  }

  throw new RpcError(`Desteklenmeyen yöntem: ${method}`, 4200);
}

/* ------------------------------- yönlendirme ------------------------------- */

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      if (message?.type === "ui") {
        sendResponse({ ok: true, data: await handleUi(message) });
        return;
      }
      if (message?.type === "provider") {
        sendResponse({ ok: true, data: await handleProvider(message, sender) });
        return;
      }
      if (message?.type === "approval-get") {
        const stored = await chrome.storage.session.get(PENDING_PREFIX + message.id);
        const request = stored?.[PENDING_PREFIX + message.id] || null;
        if (request) {
          request.hasVault = await hasVault();
          const signer = await getSigner();
          request.unlocked = !!signer;
        }
        sendResponse({ ok: true, data: request });
        return;
      }
      if (message?.type === "approval-decide") {
        const pending = pendingApprovals.get(message.id);
        if (pending) {
          pendingApprovals.delete(message.id);
          pending.resolve({ approved: !!message.approved });
        }
        await chrome.storage.session.remove(PENDING_PREFIX + message.id);
        sendResponse({ ok: true });
        return;
      }
      if (message?.type === "keepalive") {
        sendResponse({ ok: true, data: { alive: true } });
        return;
      }
      if (message?.type === "wc-event") {
        const evt = message.event;
        const data = message.data || {};
        if (evt === "session_connected") {
          const session = data.session;
          if (session) {
            const sessions = await getWcSessions();
            const filtered = sessions.filter((item) => item.topic !== session.topic);
            filtered.unshift({
              topic: session.topic,
              peer: session.peer?.metadata || {},
              namespaces: session.namespaces || {},
              connectedAt: Date.now()
            });
            await saveWcSessions(filtered);
            await broadcast("wcConnected", { topic: session.topic });
          }
        } else if (evt === "session_delete" || evt === "session_rejected") {
          if (data?.topic) {
            const sessions = await getWcSessions();
            await saveWcSessions(sessions.filter((item) => item.topic !== data.topic));
          }
          await broadcast("wcDisconnected", data || {});
        }
        sendResponse({ ok: true });
        return;
      }
      sendResponse({ ok: false, error: "Bilinmeyen istek türü." });
    } catch (error) {
      sendResponse({ ok: false, error: error?.message || String(error), code: error?.code || 4001 });
    }
  })();
  return true;
});

// Service worker'ın onay beklerken uyumasını geciktirir.
setInterval(() => {
  chrome.runtime.getPlatformInfo().catch(() => {});
}, 20000);
