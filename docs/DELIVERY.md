# Tiko Wallet — Teslimat ve çalıştırma notları

Bu dal; cüzdan arayüz demosunu, Tiko Fan yerel proje planlayıcısını, Community yerel etkileşim prototipini ve salt okunur Solana Devnet gezginini içerir.

## Ekranlar
- `index.html`: Mobil ve masaüstü demo ana sayfası.
- `tiko-fan.html`: Tarayıcıda yerel proje planlayıcısı; taslak kaydı ve JSON dışa aktarımı.
- `community.html`: Yerel profil, örnek projeler, yorum, puanlama ve demo moderasyon kuyruğu.
- `solana-devnet.html`: Herkese açık Solana Devnet adresi için salt okunur bakiye ve imza sorgusu.
- `admin.html`: Yalnızca yönetim paneli tasarım demosu; gerçek erişim denetimi yoktur. Kaynak depoda inceleme için tutulur, herkese açık önizleme ZIP'ine alınmaz.

## Yerel çalıştırma
Node.js 20+ kurulu ortamda `npm test` komutunu çalıştırın. Statik sayfaları localhost üzerinden sunun veya geliştirme ortamında açın. PWA service worker ve ana ekrana ekleme davranışı HTTPS veya localhost gerektirir.

## Dağıtım sınırları
Bu kaynak deposu tek başına üretim cüzdanı değildir. Demo statik web önizlemesi olarak değerlendirilebilir. **`admin.html` herkese açık canlı web köküne yüklenmemelidir.** GitHub Actions tarafından üretilen önizleme ZIP'i bu dosyayı ve test klasörünü dışarıda bırakır; ZIP'in içinde yönetim paneli yoktur. Noindex/no-store meta yönergeleri erişim kontrolü değildir; dosyanın URL'sini bilen herkes statik dosyayı açabilir. Admin paneli ancak sunucu taraflı kimlik doğrulama ve rol/yetki denetimi eklendikten sonra dağıtılabilir.

Community yorumları, puanları ve profilleri yalnızca tarayıcı localStorage alanında tutulur. Kullanıcı hesabı, merkezi veri tabanı veya gerçek moderatör yetkisi bulunmaz. Tiko Fan taslakları da yereldir.

## Android / APK durumu
Bu kaynak paketi şu anda bir Android APK değildir. Derlenmiş veya imzalanmış APK içermez; PWA, APK değildir. APK için ayrı Android/Capacitor projesi, Android SDK/Gradle derlemesi, uygulama kimliği, güvenli imzalama süreci ve fiziksel cihaz testleri gerekir.

## Güvenlik ve üretim engelleri
- Admin için sunucu taraflı oturum, MFA, RBAC, CSRF koruması, güvenli çerezler, oran sınırlama ve denetim izi.
- API/veri katmanı için erişim kontrolleri, doğrulama, çıktı kodlama, sır yönetimi, yedekleme ve güvenli loglama.
- Gizlilik, KVKK, veri saklama/silme, olay müdahale ve operasyon prosedürleri.
- Bağımsız güvenlik değerlendirmesi ve gerçek cihaz/tarayıcı testleri.
- Bu demo gerçek cüzdan oluşturmaz, anahtar saklamaz, işlem imzalamaz veya varlık transfer etmez. Gerçek fon kullanımı için uygun değildir.

## Test
Node.js 20+ ile `npm test`. Testler otomatik kaynak/UI kontrolleridir; penetrasyon testi, bağımsız denetim veya gerçek cihaz testi yerine geçmez.
