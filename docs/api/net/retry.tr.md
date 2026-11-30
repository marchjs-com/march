`retry(seçenekler)`, içinden geçen isteklerin yeniden deneme ilkesini değiştiren bir ara katmandır (middleware): kaç kez
tekrar denenecek, ne kadar beklenecek ve hangi istekler için. Kendisi hiçbir şeyi yeniden denemez; March'ın yerleşik
yeniden deneme adımı (taşıyıcıdan hemen önce, hep son sırada) bu ara katmanın isteğe yazdığı ilkeyi okur.

## Ne zaman kullanılır

- Bir grup istek uygulama varsayılanından farklı bir ilke istiyorsa (varsayılan: 2 deneme, ilk bekleme 300 ms, her
  seferinde iki katı, en çok 10 sn): kararsız bir yükleme ucu için daha sabırlı, bir arama kutusu için hiç denemeyen.
- Tek istek için bunun yerine `net.request()`'e `retry` ver (`retry: 4`, `retry: { count: 4, delay: 1000 }`,
  `retry: false`). Tüm uygulama için `net.configure({ retry: { … } })` çağır. Kural isteğe göre değişiyorsa, yani
  `when` gerekiyorsa bu ara katmanı kullan.

## Nasıl çalışır

Her istekte `when` yoksa ya da doğru dönerse `retry`, seçeneklerini isteğin mevcut ilkesinin (`ctx.req.retry`) üzerine
birleştirir ve `next()` çağırır. Yerleşik adım bir hatayı ancak şunların **hepsi** doğruysa yeniden dener:

- istek iptal edilmemiş ve deneme sayısı `count`'tan küçük;
- istek `idempotent` (aynı isteğin tekrarı zararsız): varsayılan olarak GET, HEAD, OPTIONS, PUT ve DELETE; POST ve PATCH
  yalnızca `idempotent: true` ile (`idempotencyKey()` bunu ayarlar);
- hata `retryable`: ağ, çevrimdışı, zaman aşımı, istek sınırı ve sunucu hataları (501 hariç).

Her denemeden önce `net:retry` olayı yayılır ve `min(max, delay * factor^deneme)` ms, rastgele sapmayla beklenir; sunucu
`Retry-After` başlığı gönderdiyse onun süresi kullanılır.

## Parametreler

Bir nesne; her alan isteğe bağlıdır, verilmeyen alan mevcut değerini korur.

- `count` — ilk denemeden sonra kaç kez yeniden denenir.
- `delay` — ilk bekleme, ms.
- `factor` — her denemede çarpan.
- `max` — en uzun bekleme, ms.
- `when(ctx)` — süzgeç; ilke yalnızca bunun doğru döndüğü isteklere uygulanır.

## Dönüş değeri

`retry-policy` adlı bir `Middleware`.

## Örnek

```ts
import { net, retry } from "march/net";

// uploads: up to 5 retries, starting at one second
net.use(retry({ count: 5, delay: 1000, when: (ctx) => ctx.req.category === "upload" }));

// search: never retry, the user will type again anyway
net.use(retry({ count: 0, when: (ctx) => ctx.req.category === "search" }));
```

## Sık yapılan hatalar

- `count` büyük diye bir POST'un yeniden deneneceğini sanmak: yazma istekleri yalnızca `idempotent` doğruysa denenir.
- İsteği zaten gönderen başka bir ara katmanın arkasına eklemek: sıra önemlidir, `retry()`'ı `net.use(...)` içinde erkene
  koy.
- `delay`'i saniye olarak vermek: birim milisaniyedir.
