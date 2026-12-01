# Tiko Wallet — Teslimat ve çalıştırma notları

Bu dal, Tiko Wallet arayüz prototipini ve Tiko Fan ürün alanını içerir.

## Ekranlar
- `index.html`: Cüzdan ana sayfası (masaüstü + mobil)
- `tiko-fan.html`: Token proje ve kampanya vitrini
- `admin.html`: Yönetim paneli prototipi (kullanıcılar, cüzdan kayıt görünümü, token inceleme, kampanyalar, işlem kayıtları, güvenlik)

## Yerel önizleme
`index.html`, `tiko-fan.html` ve `admin.html` dosyalarını tarayıcıda açın. PWA çevrimdışı önbellek ve kurulum özellikleri için HTTPS veya localhost gerekir.

## Android / APK durumu
Bu kaynak paketi şu anda bir Android APK değildir. PWA manifest ve service worker içerir; destekleyen Android tarayıcısında ana ekrana kurulabilir. İmzalı APK üretmek için ayrıca Android/Capacitor sarmalayıcı projesi, Android SDK/Gradle derlemesi, uygulama kimliği, imzalama anahtarı ve cihaz testleri gerekir. Bu aşamada gerçek APK üretildiği iddia edilmez.

## Test
Node.js 20+ ile `npm test`.

## Güvenlik sınırları
Bütün bakiyeler, kullanıcılar, tokenlar, kampanyalar ve hareketler örnek veridir. Gerçek hesap, özel anahtar, kurtarma kelimesi, transfer, alım-satım veya token dağıtımı yoktur. Admin ekranı kimlik doğrulaması olmayan bir UI prototipidir; internete açık yönetim paneli olarak kullanılmamalıdır.
