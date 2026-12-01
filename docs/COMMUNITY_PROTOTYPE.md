# Tiko Community — prototip kapsamı

## İçerik
- Kurgusal örnek proje kartları ve kategori araması
- Tarayıcıda yerel takma ad profili
- Projeye katıl / ayrıl etkileşimi
- 1–5 yıldız puanlama ve ortalama puan
- Yorum ekleme ve yorum şikâyeti
- Yerel moderasyon kuyruğunda şikâyetli yorumu gizleme

## Veri ve güvenlik sınırları
Bu prototipte kimlik doğrulama veya sunucu veritabanı yoktur. Veriler yalnızca tarayıcı localStorage alanında tutulur; başka cihazlara senkronize edilmez. Takma ad dışında kişisel veri istenmez. Parola, e-posta, cüzdan bağlantısı, özel anahtar, kurtarma kelimesi, ödeme, alım-satım veya blokzincir işlemi yoktur.

Şikâyet kuyruğu yalnızca arayüz davranışını gösterir; gerçek moderatör yetkisi değildir. Canlı sürüm öncesinde sunucu tarafı oturum yönetimi, rol tabanlı erişim kontrolü, CSRF koruması, oran sınırlama, spam önleme, kayıt saklama/silme politikası, raporlama iş akışı ve bağımsız güvenlik testi gerekir.

## Testler
Node.js 20+ ile `npm test`. Testler doğrulama kurallarını ve kullanıcı girdilerinin güvenli metin olarak gösterilmesini kontrol eder.
