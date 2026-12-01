import { getDevnetAccount } from "./solana-devnet.mjs";
const form = document.querySelector("#lookup-form");
const input = document.querySelector("#public-address");
const button = document.querySelector("#lookup-button");
const status = document.querySelector("#status");
const result = document.querySelector("#result");
const txList = document.querySelector("#transactions");
const fmt = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 9 });
form.addEventListener("submit", async event => {
  event.preventDefault();
  const address = input.value.trim();
  button.disabled = true;
  status.textContent = "Solana Devnet'e salt okunur bağlantı kuruluyor…";
  result.classList.remove("visible");
  txList.replaceChildren();
  try {
    const account = await getDevnetAccount(address);
    document.querySelector("#balance").textContent = fmt.format(account.sol);
    document.querySelector("#lamports").textContent = fmt.format(account.lamports) + " lamports";
    document.querySelector("#result-address").textContent = account.address;
    if (!account.signatures.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "Bu adres için Devnet üzerinde işlem kaydı bulunamadı.";
      txList.append(empty);
    } else {
      for (const tx of account.signatures) {
        const item = document.createElement("article");
        item.className = "tx";
        const signature = document.createElement("strong");
        signature.textContent = tx.signature;
        const detail = document.createElement("small");
        detail.textContent = "Onay: " + tx.confirmationStatus + (tx.err ? " · İşlem hatalı" : " · Hata yok");
        item.append(signature, detail);
        txList.append(item);
      }
    }
    result.classList.add("visible");
    status.textContent = "Devnet yanıtı alındı. Bu yalnızca açık zincir verisidir.";
  } catch (error) {
    status.textContent = error.message || "Sorgu başarısız oldu.";
  } finally {
    button.disabled = false;
  }
});
