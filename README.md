# Tiko Wallet

Tiko Wallet, egitim ve tasarim amacli bir cuzdan prototipidir. Tek sayfada dort sey bir arada:
cuzdan paneli, kripto takas simulasyonu, topluluk/fan merkezi ve token studyosu.

## Bu surumde neler var

- Genel bakis: kurgusal portfoy toplami, varlik dagilimi, son hareketler
- Varliklar ve varlik detayi: ornek miktar, birim fiyat, portfoy payi, temsili grafik
- Takas: iki varlik arasinda demo kur, komisyon (%0,35) ve kayma (%0,5) hesabi
- Demo alim ve gonderim akislari (adres istemez, islem imzalamaz)
- Topluluk: kampanyalar, topluluk tokenlari, akis ve begeni etkilesimi
- Token Studyo: isim, sembol, arz ve aciklama ile token taslagi olusturma + canli onizleme
- Guvenlik sayfasi: non-custodial modelin nasil calisacagi ve kontrol listesi

## Calistirma

Gereksinim yok. Depoyu indir ve `index.html` dosyasini modern bir tarayicida ac.

Testler icin Node.js 20 veya uzeri gerekir:

```bash
npm test
```

Bagimlilik, derleme adimi veya ucuncu taraf calisma zamani yoktur.

## Mimari

```
index.html            tum sayfalar (cuzdan, takas, topluluk, studyo, guvenlik)
src/app/core.js       saf mantik: para/varlik hesabi, takas kotasyonu, token dogrulama
src/app/ui.js         DOM katmani: render, olaylar, demo durumu
src/styles/main.css   tema ve duyarli yerlesim
tests/core.test.js    core.js icin gercek birim testleri (node --test)
```

`core.js` DOM'a bagli degildir; bu yuzden tarayicida ve testlerde ayni kod calisir.

## Guvenlik siniri

Bu depo bir arayuz prototipidir. Su islemleri **yapmaz**:

- Cuzdan olusturmaz, ozel anahtar veya tohum cumlesi uretmez/saklamaz
- Parmola ya da kurtarma cumlesi istemez
- Islem imzalamaz, blokzincire baglanmaz, gercek para gondermez
- Fiyat akisi cekmez; tum tutarlar kurgusaldir ve sayfa yenilenince sifirlanir

Gercek cuzdan surumu mobil uygulama veya tarayici eklentisi olacak: anahtar cihazda
uretilir ve sifreli saklanir, kurtarma cumlesi yalnizca kullanicida kalir, sunucuda hicbir
sir tutulmaz. Ayrintilar icin `docs/ARCHITECTURE.md` ve `docs/DEMO_SCOPE.md` dosyalarina bak.

## Lisans

Henuz lisans verilmedi. Bir lisans dosyasi eklenene kadar tum haklar saklidir.
