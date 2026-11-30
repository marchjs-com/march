`reply(status, body?, headers?)`, bir mock işleyicisinin düz 200'den başka bir şeyle yanıt vermesinin yoludur. Durum,
gövde ve isteğe bağlı başlıklarla bir `MockReply` döndürür. Oluşturulan kaynaklar, "bulunamadı", doğrulama hataları,
istek sınırı, boş 204 yanıtları için kullan: durumun test etmek istediğin şeyin parçası olduğu her durum.

## Ne zaman kullanılır

- Arayüzün hataları nasıl ele aldığını test etmek: `reply(401, ...)`, `reply(404, ...)`,
  `reply(422, { errors: { email: "Taken" } })`.
- Başka başarı durumlu yanıtlar: `reply(201, row)`, `reply(204)`.
- Düz başarılı veri: değeri işleyiciden döndürmen yeter; `reply` gerekmez.

## Nasıl çalışır

`reply(status, body, headers)`, `new MockReply(status, body, headers)` için kısayoldur. İşleyici bunu döndürünce mock
taşıyıcısı durumunu kullanır (400 ve üzerinde istek `net`'te gerçek sunucudaki gibi başarısız olur: 401 `auth`, 404
`notFound`, 422 `validation` (gövdesi alan adlandıran 400 de, değilse `http`), 429 `rateLimit`, 5xx `server` hatası olur), gövdesini (kopyalanır) ve başlıklarını,
varsayılan `content-type: application/json`'ın üzerine uygular. Hata yanıtının gövdesi `error.context.body` içine
düştüğünden, alan hatalarını gerçek sunucunun kullandığı biçimle test edebilirsin.

## Parametreler

- `status` — HTTP durum sayısı.
- `body` — yanıt gövdesi; isteğe bağlı, `204` için boş bırak.
- `headers` — ek yanıt başlıkları nesnesi (örneğin `{ "retry-after": "2" }`), isteğe bağlı.

## Dönüş değeri

Bir `MockReply`.

## Örnek

```ts
import { net } from "march/net";
import "march/net/mock";
import { reply } from "march/net/mock";

net.mock({
  "POST /api/login": (r) =>
    r.body.password === "secret" ? { token: "t-123" } : reply(401, { message: "Wrong password" }),
  "POST /api/users": (r) =>
    r.body.email ? reply(201, { id: "9", ...r.body }) : reply(422, { fields: { email: "Required" } }),
  "DELETE /api/users/:id": () => reply(204),
});
```

## Sık yapılan hatalar

- İşleyiciden `return` etmeyi unutmak: döndürülmeyen bir `reply(...)` çağrısı hiçbir şey yapmaz.
- Veriyi döndürmek yetecekken `reply(200, data)` yazmak: ikisi de çalışır; kısa biçim daha açıktır.
- Alan hatalarını `normalizeErrors()`'ın okumadığı bir anahtara koymak: o `fields` ya da `errors` okur.
