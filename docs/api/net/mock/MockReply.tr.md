`MockReply`, bir mock işleyicisinin tek bir yanıtını tanımlayan nesnedir: HTTP durumu, gövde ve isteğe bağlı başlıklar.
Yalnızca veri döndüren bir mock işleyici 200 durumuyla yanıt verir; başka bir yanıt (404, 201, 401, `retry-after` gibi bir
başlık) için `MockReply` döndürür. `new MockReply(...)`'ı neredeyse hiç kendin yazmazsın: onu `reply()` fonksiyonu kurar.

## Ne zaman kullanılır

- Bir işleyici 200'den farklı bir durumla yanıt vermeli: `reply(404, ...)`, `reply(201, row)`, `reply(204)`.
- Bir işleyici yanıt başlığı göndermeli: `reply(429, { message: "Slow down" }, { "retry-after": "2" })`.
- `instanceof MockReply` denetimi, mock taşıyıcısının hazırlanmış yanıtı düz veriden ayırma yoludur. Sınıfı yalnızca
  mock'un üstüne kendi taşıyıcını kurarken doğrudan oluştur.

## Nasıl çalışır

Sınıf, salt okunur üç alanlı küçük bir kayıttır:

- `status` — HTTP durum sayısı.
- `body` — yanıt gövdesi olarak dönen veri (çağırana ulaşmadan kopyalanır; `undefined`, `null` olur).
- `headers` — ek yanıt başlıkları; varsayılan `content-type: application/json`'ın üzerine birleştirilir.

Taşıyıcı bunu bir `NetResponse`'a çevirir: `status < 400` iken `ok` true'dur; 400 ve üzeri `net`'te her gerçek hata gibi bir
`AppError` olur (404 → `notFound`, 401 → `auth`, 429 → `rateLimit` ve `retryable`, 5xx → `server`).

## Parametreler

`new MockReply(status, body?, headers?)`; `headers` varsayılan olarak boş nesnedir.

## Dönüş değeri

Bir `MockReply` örneği.

## Örnek

```ts
import { net } from "march/net";
import { MockReply } from "march/net/mock";

net.mock({
  "GET /api/secret": () => new MockReply(403, { message: "Admins only" }),
  "GET /api/limited": () => new MockReply(429, { message: "Slow down" }, { "retry-after": "2" }),
});
// in most code the shorter helper does the same: reply(403, { message: "Admins only" })
```

## Sık yapılan hatalar

- Düz bir `{ status: 404 }` nesnesi döndürmek: bu yalnızca veridir ve 200 gövdesi olarak gönderilir. `reply()` kullan.
