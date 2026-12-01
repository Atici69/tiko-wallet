# Tiko Wallet

Tiko Wallet şu anda eğitim ve arayüz değerlendirmesi için hazırlanmış bir demo web uygulamasıdır. Gerçek varlık saklamaz, cüzdan anahtarı yönetmez ve transfer gerçekleştirmez.

## Mevcut demo alanları

- Mobil/masaüstü cüzdan arayüzü ve kurgusal varlık kartları.
- Demo alım kaydı ve gönderim akışı önizlemesi.
- Solana Devnet üzerinde herkese açık adres için salt okunur bakiye/imza sorgusu.
- Tiko Fan yerel proje planlayıcısı; taslak ve JSON dışa aktarımı.
- Tiko Community yerel profil, örnek proje, yorum, puan ve demo moderasyon ekranları.
- Yönetim paneli tasarım prototipi.

## Yerel çalıştırma

Node.js 20+ gerekir.

1. Depoyu indirin.
2. `npm test` komutunu çalıştırın.
3. Sayfaları localhost üzerinden açın: `index.html`, `solana-devnet.html`, `tiko-fan.html`, `community.html`.

Üçüncü taraf runtime bağımlılığı veya build adımı bulunmaz. Google Fonts internet varsa yüklenir; aksi durumda sistem fontları kullanılır.

## Önemli güvenlik sınırları

- Tüm portföy bakiyeleri, fiyatlar ve hareketler kurgusaldır.
- Devnet ekranı yalnızca açık adres verisini okur.
- Özel anahtar, seed phrase, kurtarma kelimesi veya parola girmeyin.
- Community ve Fan verileri tarayıcıda yerel saklanır; gerçek hesap veya sunucu veritabanı yoktur.
- `admin.html` yalnızca yerel tasarım prototipidir. Kimlik doğrulama/rol denetimi yoktur; canlı web köküne dağıtılmamalıdır.
- Bu depo gerçek cüzdan hizmeti veya APK değildir.

## Yayın öncesi kontrol listesi

- [ ] Mobil ve masaüstü gerçek cihaz testleri
- [ ] Tarayıcı ve bağlantı bütünlüğü testleri
- [ ] Admin için sunucu taraflı kimlik doğrulama ve yetkilendirme
- [ ] API/veritabanı, veri gizliliği ve yedekleme altyapısı
- [ ] Bağımsız güvenlik ve gizlilik değerlendirmesi
- [ ] Hukuki/operasyonel yayın değerlendirmesi
- [ ] Android uygulaması gerekiyorsa ayrı imzalı APK derlemesi ve cihaz testi

## Android / APK

Bu depoda APK yoktur. PWA, APK değildir. Ayrıntılar için `docs/DELIVERY.md` dosyasına bakın.

## Lisans

Henüz lisans verilmemiştir. Ayrı bir lisans dosyası eklenene kadar tüm hakları saklıdır.
