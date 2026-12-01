# Tiko Wallet — Teslimat ve çalıştırma notları

Bu dal, Tiko Wallet arayüz prototipini, Tiko Fan alanını ve salt okunur Solana Devnet gezginini içerir.

## Ekranlar
- `index.html`: Cüzdan ana sayfası (masaüstü + mobil)
- `tiko-fan.html`: Yerel token proje planlayıcısı, arz/dağılım doğrulaması, önizleme ve JSON taslak dışa aktarımı\n- `src/tiko-fan/studio.mjs`: Tarayıcı tarafında çalışan yerel stüdyo modülü\n\nTiko Fan stüdyosu gerçek token basmaz ve zincire işlem göndermez.
- `admin.html`: Yalnızca yerel kullanım için yönetim paneli tasarım prototipi\n- `solana-devnet.html`: Solana Devnet üzerinde açık adres bakiyesi ve son imzaları salt okunur sorgulayan sayfa

## Yerel önizleme
`index.html`, `tiko-fan.html` ve `admin.html` dosyalarını modern bir tarayıcıda açın. PWA kurulum/çevrimdışı kabuk özellikleri HTTPS veya localhost gerektirir.

## Android / APK durumu
Bu kaynak paketi şu anda bir Android APK değildir. PWA manifesti ve service worker içerir; destekleyen Android tarayıcılarında ana ekrana eklenebilir. İmzalı APK için Android/Capacitor projesi, Android SDK ve Gradle derlemesi, uygulama kimliği, güvenli imzalama anahtarı ve gerçek cihaz testleri gerekir. Bu depoda derlenmiş veya imzalanmış APK bulunmaz; APK tamamlandı olarak değerlendirilmemelidir.

## Güvenlik durumu — kritik
- `admin.html` kimlik doğrulama, sunucu oturumu, MFA veya rol/yetki denetimi uygulamaz. İnternete açık sunucuya yüklemeyin.
- Ana portföy ekranı hâlâ kurgusaldır. Solana Devnet sayfası yalnızca herkese açık test ağı adreslerini okur; cüzdan oluşturmaz, anahtar saklamaz, imzalama veya transfer yapmaz. Gerçek fon kullanımı yoktur.
- Service worker yalnızca açıkça listelenmiş genel statik dosyaları önbelleğe alır; admin sayfası ve API/diğer istekler önbelleğe alınmaz.
- Özel anahtar, seed phrase, kurtarma kelimesi veya parola bu prototipe girilmemelidir.

Ayrıntılar: `docs/SECURITY_AUDIT.md`.

## Test
Node.js 20+ ile `npm test`.
