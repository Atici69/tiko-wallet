// Tiko Wallet — sayfa ile arka plan arasındaki köprü.

const SOURCE_PAGE = "tiko-inpage";
const SOURCE_EXT = "tiko-provider";

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type !== "event") return;
  window.postMessage({ source: SOURCE_EXT, event: message.event, data: message.data }, "*");
});

window.addEventListener("message", (event) => {
  if (event.source !== window) return;
  const data = event.data;
  if (!data || data.source !== SOURCE_PAGE) return;
  if (data.method === "pie_init") return;
  if (typeof data.id !== "number" || typeof data.method !== "string") return;

  if (data.method === "tiko_init") {
    chrome.runtime
      .sendMessage({ type: "provider", method: "eth_chainId", params: [] })
      .then((res) => {
        if (res?.ok) window.postMessage({ source: SOURCE_EXT, id: data.id, result: res.data }, "*");
        else window.postMessage({ source: SOURCE_EXT, id: data.id, error: { code: 4900, message: res?.error } }, "*");
      })
      .catch(() => {});
    return;
  }

  chrome.runtime
    .sendMessage({ type: "provider", method: data.method, params: data.params || [] })
    .then((res) => {
      if (res?.ok) {
        window.postMessage({ source: SOURCE_EXT, id: data.id, result: res.data }, "*");
      } else {
        window.postMessage(
          { source: SOURCE_EXT, id: data.id, error: { code: res?.code || 4001, message: res?.error || "Cüzdan isteği başarısız." } },
          "*"
        );
      }
    })
    .catch((error) => {
      window.postMessage(
        { source: SOURCE_EXT, id: data.id, error: { code: 4900, message: String(error?.message || error) } },
        "*"
      );
    });
});
