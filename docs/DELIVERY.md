# Tiko Wallet — Teslimat ve çalıştırma notları

Bu dal, Tiko Wallet arayüz prototipini ve Tiko Fan ürün alanını içerir.

## Ekranlar
- `index.html`: Cüzdan ana sayfası (masaüstü + mobil)
- `tiko-fan.html`: Token proje ve kampanya vitrini
- `admin.html`: Yalnızca yerel kullanım için yönetim paneli tasarım prototipi

## Yerel önizleme
`index.html`, `tiko-fan.html` ve `admin.html` dosyalarını modern bir tarayıcıda açın. PWA kurulum/çevrimdışı kabuk özellikleri HTTPS veya localhost gerektirir.

## Android / APK durumu
Bu kaynak paketi şu anda bir Android APK değildir. PWA manifesti ve service worker içerir; destekleyen Android tarayıcılarında ana ekrana eklenebilir. İmzalı APK için Capacitor/Android projesi, Android SDK ve Gradle derlemesi, uygulama kimliği, güvenli imzalama anahtarı ve gerçek cihaz testleri gerekir. Bu depoda derlenmiş veya imzalanmış APK bulunmaz; APK tamamlandı olarak değerlendirilmemelidir.

## Güvenlik durumu — kritik
- `admin.html` kimlik doğrulama, sunucu oturumu, MFA veya rol/yetki denetimi uygulamaz. İnternete açık sunucuya yüklemeyin.
- Bu depo bir UI demosudur; gerçek kullanıcı hesabı, bakiye, blockchain bağlantısı, anahtar yönetimi, imzalama veya transfer yoktur.
- Service worker yalnızca açıkça listelenmiş genel statik dosyaları önbelleğe alır; admin sayfası ve API/diğer istekler önbelleğe alınmaz.
- Özel anahtar, seed phrase, kurtarma kelimesi veya parola bu prototipe girilmemelidir.

Ayrıntılar: `docs/SECURITY_AUDIT.md`.

## Test
Node.js 20+ ile `npm test`.
