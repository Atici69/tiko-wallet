# Tiko Wallet — çalışan cüzdan çekirdeği

Bu klasördeki kod **demo değil**: cihazda gerçek anahtar üretir, gerçek bir Solana adresi verir
ve kurtarma cümlesini cihazda şifreli olarak saklar. Yine de bir prototiptir — güvenlik
 denetiminden geçmedi, gerçek para konulmamalı.

## Ne yapıyor

| Adım | Davranış |
| --- | --- |
| Cüzdan oluştur | 128 bit rastgele entropi → BIP-39 12 kelime |
| Yedek ekranı | 12 kelime numaralı olarak gösterilir, "yazdım" onayı istenmeden devam edilmez |
| Doğrulama | Rastgele 3 kelime sorulur, yanlışsa geçilmez |
| PIN | 6-8 hane; cümle AES-GCM ile şifrelenir, anahtar PBKDF2-SHA256 (310.000 tur) ile PIN'den türetilir |
| Kilit / kilit açma | PIN ile açılır; 5 yanlış denemede 30 saniye bekleme |
| Yedek gösterme | PIN tekrar istenir, cümle 60 saniye sonra kendiliğinden gizlenir |
| Geri yükleme | 12/24 kelime doğrulanır (kontrol basamağı), adres yeniden türetilir ve PIN ekranında gösterilir |
| Silme | Kasayı cihazdan kaldırır; iki basışla onay ister |

## Nerede saklanıyor

- Kurtarma cümlesi ve adres yalnızca tarayıcının `localStorage` alanında, `tiko.wallet.v1` anahtarı
  altında **şifreli** durur (AES-GCM, rastgele tuz + IV).
- Sunucu yok, ağ çağrısı yok: sayfa açıldıktan sonra hiçbir veri dışarı gitmez.
- PIN unutulursa kasa açılamaz; cüzdan yalnızca 12 kelimeyle geri yüklenebilir.

## Standartlar ve uyumluluk

- **BIP-39**: resmî 2048 kelimelik liste, SHA-256 kontrol basamağı, PBKDF2-HMAC-SHA512 tohum.
- **SLIP-0010**: ed25519 için sertleştirilmiş HD türetme.
- **Solana**: `m/44'/501'/0'/0'` — Phantom, Solflare ve Backpack ile aynı yol.
- Aynı 12 kelime bu yüzden aynı adresi verir: `abandon … about` cümlesi
  `HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk` adresini üretir (Phantom'da da böyle).

## Dosyalar

- `src/wallet/wordlist.js` — BIP-39 kelime listesi (2048 kelime)
- `src/wallet/wallet-core.js` — cümle, tohum, SLIP-0010, base58, Solana hesabı
- `src/wallet/vault.js` — PIN ile şifreli yerel kasa
- `src/app/wallet-ui.js` — ekran akışı
- `wallet.html` — cüzdan sayfası
- `tests/wallet.test.js` — 16 test; resmî BIP-39 ve SLIP-0010 vektörleri dahil

## Nasıl açılır

`wallet.html` dosyasını tarayıcıda aç. ZIP olarak indirdiysen klasörün içindeki `wallet.html`
dosyasına çift tıklaman yeterli. Cüzdan kurulumu tamamen cihazında çalışır.

## Bilinen sınırlar

- Yalnızca Solana ağı; gönderme/alma henüz yok, adres üretimi var.
- Tek hesap (`account 0`); çoklu hesap yolu hazır ama arayüzde yok.
- Tarayıcı verisi temizlenirse kasa da silinir — yedek cümle bu yüzden zorunlu.
- Güvenlik denetimi yok, test ağında deneyin.
