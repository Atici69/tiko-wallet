// Tiko Wallet — sayfa tarafındaki sağlayıcı (MAIN world).
// window.tiko  : Phantom uyumlu Solana sağlayıcısı
// window.ethereum : EIP-1193 uyumlu EVM sağlayıcısı
//
// Bu betik chrome.* API'lerine erişemez; mesajları content script köprüsü taşır.

(() => {
  if (window.__tikoInjected) return;
  window.__tikoInjected = true;

  const SOURCE_PAGE = "tiko-inpage";
  const SOURCE_EXT = "tiko-provider";
  const REQUEST_TIMEOUT = 250000;

  const pending = new Map();
  let nextId = 1;

  function decodeBase64(value) {
    const binary = atob(String(value || ""));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function encodeBase64(bytes) {
    let binary = "";
    for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }

  function rpc(method, params) {
    return new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(Object.assign(new Error("Tiko: istek zaman aşımına uğradı."), { code: 4001 }));
      }, REQUEST_TIMEOUT);
      pending.set(id, { resolve, reject, timer });
      window.postMessage({ source: SOURCE_PAGE, id, method, params }, "*");
    });
  }

  function makePublicKey(address) {
    if (!address) return null;
    return {
      toBase58: () => address,
      toString: () => address,
      toJSON: () => address,
      equals: (other) => String(other) === address,
      isOnCurve: () => true
    };
  }

  /* --------------------------- olay yönetimi --------------------------- */

  function makeEmitter() {
    const map = new Map();
    return {
      on(event, handler) {
        if (typeof handler !== "function") return this;
        if (!map.has(event)) map.set(event, new Set());
        map.get(event).add(handler);
        return this;
      },
      off(event, handler) {
        map.get(event)?.delete(handler);
        return this;
      },
      removeListener(event, handler) {
        return this.off(event, handler);
      },
      removeAllListeners(event) {
        if (event) map.delete(event);
        else map.clear();
        return this;
      },
      emit(event, payload) {
        for (const handler of map.get(event) || []) {
          try {
            handler(payload);
          } catch {
            /* dapp hatası cüzdanı etkilemez */
          }
        }
      }
    };
  }

  /* ------------------------------ Solana ------------------------------ */

  const solanaEmitter = makeEmitter();
  let solanaAddress = null;

  const solana = {
    isTiko: true,
    isPhantom: false,
    isConnected: false,
    publicKey: null,
    ...solanaEmitter,

    async connect(options = {}) {
      if (options?.onlyIfTrusted) {
        const address = await rpc("sol_accounts").catch(() => null);
        if (!address) throw Object.assign(new Error("Tiko: güvenilir bağlantı yok."), { code: 4001 });
        setSolanaAccount(address);
        return { publicKey: solana.publicKey };
      }
      const result = await rpc("sol_connect");
      setSolanaAccount(result?.publicKey || result);
      return { publicKey: solana.publicKey };
    },

    async disconnect() {
      await rpc("sol_disconnect").catch(() => null);
      setSolanaAccount(null);
      return undefined;
    },

    async signMessage(message, encoding) {
      if (!solanaAddress) throw Object.assign(new Error("Tiko: cüzdan bağlı değil."), { code: 4100 });
      let bytes;
      if (message instanceof Uint8Array) bytes = message;
      else if (typeof message === "string") {
        bytes = encoding === "hex" ? hexToBytes(message) : new TextEncoder().encode(message);
      } else if (Array.isArray(message)) bytes = Uint8Array.from(message);
      else throw new Error("Tiko: mesaj biçimi desteklenmiyor.");
      const result = await rpc("sol_signMessage", { message: encodeBase64(bytes) });
      return { signature: decodeBase64(result?.signature), publicKey: solana.publicKey };
    },

    async signTransaction(transaction) {
      if (!solanaAddress) throw Object.assign(new Error("Tiko: cüzdan bağlı değil."), { code: 4100 });
      if (transaction && typeof transaction === "object") {
        const message = transaction.serializeMessage
          ? transaction.serializeMessage()
          : transaction.message?.serialize?.();
        if (message) {
          const result = await rpc("sol_signMessage", { message: encodeBase64(message) });
          const signature = decodeBase64(result?.signature);
          return applySignature(transaction, signature);
        }
      }
      if (typeof transaction === "string") {
        const signed = await rpc("sol_signTransaction", { transaction });
        return signed;
      }
      throw new Error("Tiko: işlem biçimi desteklenmiyor.");
    },

    async signAndSendTransaction(transaction) {
      if (!solanaAddress) throw Object.assign(new Error("Tiko: cüzdan bağlı değil."), { code: 4100 });
      let encoded = null;
      if (transaction && typeof transaction === "object" && typeof transaction.serialize === "function") {
        try {
          encoded = encodeBase64(transaction.serialize({ requireAllSignatures: false, verifySignatures: false }));
        } catch {
          encoded = null;
        }
      } else if (typeof transaction === "string") {
        encoded = transaction;
      }
      if (!encoded) throw new Error("Tiko: işlem biçimi desteklenmiyor.");
      const signature = await rpc("sol_signAndSendTransaction", { transaction: encoded });
      return { signature, publicKey: solana.publicKey };
    },

    async signAllTransactions(transactions) {
      const signed = [];
      for (const tx of transactions || []) signed.push(await solana.signTransaction(tx));
      return signed;
    }
  };

  function hexToBytes(value) {
    const clean = String(value).replace(/^0x/i, "");
    const out = new Uint8Array(clean.length / 2);
    for (let i = 0; i < out.length; i += 1) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    return out;
  }

  function applySignature(transaction, signature) {
    try {
      if (typeof transaction.addSignature === "function" && transaction.feePayer) {
        transaction.addSignature(transaction.feePayer, signature);
        return transaction;
      }
    } catch {
      /* yok say */
    }
    try {
      if (Array.isArray(transaction.signatures)) {
        transaction.signatures[0] = signature;
        return transaction;
      }
    } catch {
      /* yok say */
    }
    transaction.signature = signature;
    return transaction;
  }

  function setSolanaAccount(address) {
    solanaAddress = address || null;
    solana.publicKey = makePublicKey(address);
    solana.isConnected = !!address;
    solana.emit("accountChanged", solana.publicKey);
    solana.emit(address ? "connect" : "disconnect", solana.publicKey);
  }

  /* -------------------------------- EVM -------------------------------- */

  const evmEmitter = makeEmitter();

  const ethereum = {
    isTiko: true,
    isMetaMask: false,
    chainId: null,
    networkVersion: null,
    selectedAddress: null,
    ...evmEmitter,

    async request({ method, params } = {}) {
      const result = await rpc(method, params || []);
      if (method === "eth_requestAccounts" || method === "eth_accounts") {
        ethereum.selectedAddress = Array.isArray(result) ? result[0] || null : null;
      }
      return result;
    },

    async enable() {
      return ethereum.request({ method: "eth_requestAccounts" });
    },

    send(methodOrPayload, paramsOrCallback) {
      if (typeof methodOrPayload === "string") {
        return ethereum.request({ method: methodOrPayload, params: paramsOrCallback || [] });
      }
      const payload = methodOrPayload;
      return ethereum
        .request({ method: payload.method, params: payload.params || [] })
        .then((result) => ({ id: payload.id, jsonrpc: "2.0", result }))
        .catch((error) => ({ id: payload.id, jsonrpc: "2.0", error: { code: error.code || 4001, message: error.message } }));
    },

    sendAsync(payload, callback) {
      ethereum
        .request({ method: payload.method, params: payload.params || [] })
        .then((result) => callback(null, { id: payload.id, jsonrpc: "2.0", result }))
        .catch((error) => callback(error, null));
    },

    isConnected() {
      return !!ethereum.chainId;
    }
  };

  function setChainId(hex) {
    if (!hex) return;
    ethereum.chainId = hex;
    ethereum.networkVersion = String(parseInt(hex, 16));
    evmEmitter.emit("chainChanged", hex);
  }

  /* ------------------------------ köprü ------------------------------ */

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.source !== SOURCE_EXT) return;

    if (data.event) {
      if (data.event === "accountsChanged") {
        const accounts = Array.isArray(data.data) ? data.data : [];
        ethereum.selectedAddress = accounts[0] || null;
        evmEmitter.emit("accountsChanged", accounts);
        const solAddress = accounts.find((item) => typeof item === "string" && !item.startsWith("0x")) || null;
        if (solAddress) setSolanaAccount(solAddress);
      } else if (data.event === "chainChanged") {
        setChainId(data.data);
      }
      return;
    }

    const entry = pending.get(data.id);
    if (!entry) return;
    pending.delete(data.id);
    clearTimeout(entry.timer);
    if (data.error) {
      entry.reject(Object.assign(new Error(data.error.message || "Tiko: istek reddedildi."), { code: data.error.code }));
    } else {
      entry.resolve(data.result);
    }
  });

  Object.defineProperty(window, "tiko", { value: solana, configurable: true, writable: false });
  Object.defineProperty(window, "tikoSolana", { value: solana, configurable: true, writable: false });
  if (!window.ethereum) {
    Object.defineProperty(window, "ethereum", { value: ethereum, configurable: true, writable: false });
  }
  // Genel Solana sağlayıcısı arayan siteler için (başka cüzdan kurulu değilse).
  if (!window.solana) {
    Object.defineProperty(window, "solana", { value: solana, configurable: true, writable: false });
  }
  if (!window.phantom) {
    Object.defineProperty(window, "phantom", { value: { solana }, configurable: true, writable: false });
  }

  // Açılışta zincir ve hesap durumunu (izin istemeden) öğren.
  // Content script henüz dinlemiyor olabilir; birkaç kez tekrar denenir.
  function initCall(method, params) {
    return new Promise((resolve) => {
      let attempts = 0;
      const attempt = () => {
        const id = nextId++;
        const timer = setTimeout(() => {
          pending.delete(id);
          attempts += 1;
          if (attempts < 6) setTimeout(attempt, 400);
          else resolve(null);
        }, 1200);
        pending.set(id, {
          resolve: (value) => {
            clearTimeout(timer);
            resolve(value);
          },
          reject: () => {
            clearTimeout(timer);
            resolve(null);
          },
          timer
        });
        window.postMessage({ source: SOURCE_PAGE, id, method, params }, "*");
      };
      attempt();
    });
  }

  initCall("eth_chainId", []).then((hex) => {
    if (!hex) return;
    setChainId(hex);
    evmEmitter.emit("connect", { chainId: hex });
  });
  initCall("eth_accounts", []).then((accounts) => {
    if (Array.isArray(accounts) && accounts.length > 0) {
      ethereum.selectedAddress = accounts[0];
      evmEmitter.emit("accountsChanged", accounts);
    }
  });
  initCall("sol_accounts", []).then((address) => {
    if (address) setSolanaAccount(address);
  });
})();
