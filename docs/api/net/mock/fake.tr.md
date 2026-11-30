`fake(seed?)`, inandırıcı test verisi üreten bir üreteç döndürür: ad, e-posta, kelime, tarih, kimlik, sayı ve liste.
**Tohumludur**; aynı tohum her zaman aynı diziyi üretir. Böylece demolar, ekran görüntüleri ve testler her yenilemede
değişmez. Mock sağlayıcı her işleyiciye bir tane `req.fake` olarak verir.

## Ne zaman kullanılır

- Bir mock'u (`crud` başlangıç fonksiyonları, işleyiciler) gerçekçi satırlarla doldurmak.
- Arayüz testleri ve ekran görüntüleri için kararlı örnek veri.
- Tahmin edilemez olması gereken güvenlik anahtarları ya da benzersiz kimlikler: asla; bu, kriptografik anlamda rastgele
  değildir.

## Nasıl çalışır

`fake(seed = 1)`, `rng(seed)` (küçük, deterministik bir algoritma) ile özel bir üreteç ve kimlikler için bir sayaç
oluşturur. Her yardımcı sayıyı o tek akıştan alır; bu yüzden çağrı sırası önemlidir: `name()` iki kez çağrılırsa iki
farklı ad gelir, aynı çağrı dizisi bir sonraki seferde aynı sonuçları verir.

## Dönüş değeri

Bir `Fake` nesnesi:

- `rand()` — `[0, 1)` aralığında bir sayı.
- `int(min, max)` — tam sayı, iki uç da dahil.
- `pick(list)` — listeden bir öğe.
- `bool(p = 0.5)` — `p` olasılıkla true.
- `name()` — yerleşik küçük listelerden "Ad Soyad".
- `email(name?)` — verdiğin ya da yeni üretilen addan küçük harfli `ad.soyad@example.com`.
- `words(n = 3)` — kısa bir kelime listesinden `n` kelime, boşlukla ayrılmış.
- `date(daysBack = 365)` — 1 Ocak 2026'dan en çok `daysBack` gün önceye kadar bir ISO tarih (`"2025-11-08"`); sabit bir
  çapa olduğundan sonuç bugünün tarihine bağlı değildir.
- `id()` — kısa benzersiz kimlik: bir sayaç ve rastgele bir parça, 36'lık tabanda.
- `list(n, make)` — `make(sıra)` ile üretilmiş `n` öğelik dizi.

## Parametreler

- `seed` — herhangi bir sayı; varsayılan `1`.

## Örnek

```ts
import { fake } from "march/net/mock";

const f = fake(42);
const users = f.list(5, (i) => ({
  id: f.id(),
  name: f.name(),
  email: f.email(),
  joined: f.date(90),
  admin: f.bool(0.1),
  bio: f.words(6),
  score: f.int(0, 100),
}));
// the same five users on every run, because the seed is 42
```

## Sık yapılan hatalar

- İki `fake(1)` örneğinin akışı paylaşacağını sanmak: her birinin kendi akışı vardır; ikisi de baştan aynı değerleri verir.
- Çağrı sırasını değiştirip eski verinin gelmesini beklemek: akış sırayla tüketilir.
- Sır ya da gerçek benzersizlik için kullanmak: `crypto.randomUUID()` kullan.
