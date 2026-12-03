import "./vendor/walletconnect.mjs";

const DEFAULT_PROJECT_ID = "b56e18d47c72ab683b10814fe9495694";

let client = null;
let initPromise = null;
let currentProjectId = DEFAULT_PROJECT_ID;

async function ensureClient(projectId) {
  if (projectId) currentProjectId = projectId;
  if (client) return client;
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const { SignClient } = globalThis.TikoWC;
    const c = await SignClient.init({
      projectId: currentProjectId,
      metadata: {
        name: "Tiko Wallet",
        description: "Tiko Wallet Chrome eklentisi",
        url: "https://tiko-wallet-abkect.freebuff.site",
        icons: ["https://tiko-wallet-abkect.freebuff.site/icon.png"]
      }
    });
    // forward events to background
    c.on("session_proposal", (event) => {
      chrome.runtime.sendMessage({ type: "wc-event", event: "session_proposal", data: event }).catch(() => {});
    });
    c.on("session_event", (event) => {
      chrome.runtime.sendMessage({ type: "wc-event", event: "session_event", data: event }).catch(() => {});
    });
    c.on("session_delete", (event) => {
      chrome.runtime.sendMessage({ type: "wc-event", event: "session_delete", data: event }).catch(() => {});
    });
    c.on("session_update", (event) => {
      chrome.runtime.sendMessage({ type: "wc-event", event: "session_update", data: event }).catch(() => {});
    });
    client = c;
    return c;
  })();
  try {
    return await initPromise;
  } catch (e) {
    initPromise = null;
    throw e;
  }
}

async function makeQr(uri) {
  const { QRCode } = globalThis.TikoWC;
  return await QRCode.toDataURL(uri, { width: 260, margin: 1 });
}

async function handle(message) {
  const action = message?.action;
  if (action === "init") {
    await ensureClient(message.projectId);
    return { ok: true };
  }
  if (action === "connect") {
    const c = await ensureClient(message.projectId);
    const requiredNamespaces = {
      eip155: {
        methods: ["eth_sendTransaction", "personal_sign", "eth_signTypedData_v4"],
        chains: ["eip155:1"],
        events: ["chainChanged", "accountsChanged"]
      }
    };
    const optionalNamespaces = {
      solana: {
        methods: ["solana_signMessage", "solana_signTransaction"],
        chains: ["solana:mainnet"],
        events: []
      }
    };
    const { uri, approval } = await c.connect({ requiredNamespaces, optionalNamespaces });
    const qr = uri ? await makeQr(uri) : null;
    // wait for approval in background (don't block response? we'll await but with timeout)
    approval()
      .then((session) => {
        chrome.runtime.sendMessage({ type: "wc-event", event: "session_connected", data: { session } }).catch(() => {});
      })
      .catch((err) => {
        chrome.runtime.sendMessage({ type: "wc-event", event: "session_rejected", data: { error: String(err?.message || err) } }).catch(() => {});
      });
    return { ok: true, uri, qr };
  }
  if (action === "sessions") {
    const c = await ensureClient(message.projectId);
    const sessions = c.session.getAll();
    return { ok: true, sessions };
  }
  if (action === "disconnect") {
    const c = await ensureClient(message.projectId);
    const topic = message.topic;
    if (topic) await c.disconnect({ topic, reason: { code: 6000, message: "User disconnected" } });
    return { ok: true };
  }
  if (action === "request") {
    const c = await ensureClient(message.projectId);
    const { topic, chainId, method, params } = message;
    const result = await c.request({ topic, chainId, request: { method, params } });
    return { ok: true, result };
  }
  throw new Error("Bilinmeyen WalletConnect işlemi.");
}

try {
  const port = chrome.runtime.connect({ name: "wc-keepalive" });
  port.onDisconnect.addListener(() => {
    /* yeniden bağlanmayı dener */
  });
} catch {
  /* yok */
}
setInterval(() => {
  try {
    localStorage.setItem("wc_keepalive", String(Date.now()));
  } catch {
    /* yok */
  }
}, 10000);

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "wc") return false;
  handle(message)
    .then((res) => sendResponse({ ok: true, data: res }))
    .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
  return true;
});
