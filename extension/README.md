# Tiko Wallet — Chrome eklentisi

Solana ve EVM ağları için MetaMask/Phantom benzeri tarayıcı cüzdanı. Anahtarlar yalnızca bu cihazda, şifrenizden türetilen bir anahtarla (PBKDF2-SHA256 + AES-GCM) şifreli saklanır. Sunucuya hiçbir gizli veri gitmez.

## Kurulum (Chrome / Edge / Brave)

1. `tiko-wallet-eklenti.zip` dosyasını bir klasöre çıkarın.
2. `chrome://extensions` adresini açın.
3. Sağ üstten **Geliştirici modu**nu açın.
4. **Paketlenmemiş öğe yükle** → çıkardığınız klasörü seçin (içinde `manifest.json` olan).
5. Araç çubuğundaki Tiko simgesine tıklayıp cüzdan oluşturun. Kurtarma cümlesini kâğıda yazın.

## Neler var

- Yeni cüzdan oluşturma veya 12/24 kelimelik kurtarma cümlesiyle geri yükleme
- Solana, Ethereum, Base, Arbitrum, Optimism, Polygon, Avalanche, BNB Chain
- Bakiye görüntüleme, SOL/ETH gönderme, adres kopyalama
- Site bağlantısı ve her istek için onay penceresi
- `window.tiko` (Phantom uyumlu Solana sağlayıcısı) ve `window.ethereum` (EIP-1193)
- Solana: `connect`, `signMessage`, `signTransaction`, `signAndSendTransaction`, `signAllTransactions`
- EVM: `eth_requestAccounts`, `personal_sign`, `eth_signTypedData_v4`, `eth_sendTransaction`, `wallet_switchEthereumChain` + salt-okuma RPC yöntemleri
- Bağlı siteleri görme ve bağlantıyı kesme, kurtarma cümlesini şifreyle gösterme, cüzdanı silme
- WalletConnect ile telefon cüzdanına QR üzerinden bağlanma (beta)

## Sınırlar

- EIP-712 dizi tipleri (`Person[]`) ve `eth_sign` desteklenmez.
- Donanım cüzdanı, token (SPL/ERC-20) listesi ve takas yok.
- WalletConnect (beta): telefon cüzdanına QR ile bağlanma; WalletConnect Cloud proje kimliği gerekir (varsayılan demo kimlikle çalışır).
- `window.ethereum` başka bir cüzdan tarafından kullanılıyorsa (ör. MetaMask kuruluysa) ezilmez; bu durumda yalnızca `window.tiko` kullanılabilir.
- Kod güvenlik denetiminden geçmemiştir. Önce küçük miktarlarla deneyin.
