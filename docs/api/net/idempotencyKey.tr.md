`idempotencyKey()` yazma isteklerini yeniden denemeyi güvenli yapar. POST ve PATCH isteklerine rastgele bir UUID olan
`idempotency-key` başlığını ekleyen bir middleware'dir. Anahtar mantıksal istek başına bir kez üretilir ve her yeniden
denemede aynı kalır; böylece idempotency anahtarını destekleyen bir sunucu (Stripe benzeri API'ler) tekrarlanan isteği
tanır ve işi yalnız bir kez yapar. İsteği ayrıca `idempotent` olarak işaretler; `Net`'in onu yeniden denemesini sağlayan
da budur.

Bir fabrika sabitidir (`idempotencyKey(options?)` middleware'i döndürür).

## Ne zaman kullanılır

- Ödemeler, siparişler ve kaybolan bir yanıtın çift çekime yol açmaması gereken, tekrarlanamaz POST/PATCH'ler.
- Yalnız okuma değil yazma için de otomatik yeniden deneme istediğin kararsız bir ağ.
- Sunucu başlığı gerçekten dikkate almalıdır. Yok sayıyorsa yeniden denemeler kopya oluşturabilir; o zaman bu
  middleware'i kurma.

## Parametreler

`idempotencyKey({ header?, methods? })`:

- `header` — başlık adı, varsayılan `"idempotency-key"`.
- `methods` — hangi HTTP yöntemleri anahtar alır, varsayılan `["POST", "PATCH"]` (PUT ve DELETE doğaları gereği
  idempotent'tir ve zaten yeniden denenir).

## Nasıl çalışır

Middleware yerleşik retry adımından önce çalışır; bu yüzden koyduğu anahtar denemeler arasında `ctx.req.headers`'ta
kalır: ilk deneme ve yeniden denemeler aynı UUID'yi gönderir. `crypto.randomUUID()` kullanır, yoksa zaman + rastgele bir
yedeğe düşer. Çağrıda kendin verdiğin başlık (`headers: { "idempotency-key": myKey }`) korunur. Anahtarı koyduktan sonra
`ctx.req.idempotent = true` yapar; böylece ağ hatası, zaman aşımı, 429 ya da 5xx yeniden deneme ayarlarına göre
(varsayılan 2 deneme, 300 ms bekleme) yeniden denenir.

## Örnek

```ts
import { net, idempotencyKey } from "march/net";

net.use(idempotencyKey());                       // POST and PATCH get a key

// One click on "Pay": if the response is lost and net retries, the server sees the same key twice
// and charges once.
export const pay = (orderId: string) =>
  net.post<{ receipt: string }>("/api/payments", { orderId }, { retry: { count: 3, delay: 500 } });

// A different header and extra method for a server with its own convention
net.use(idempotencyKey({ header: "x-request-id", methods: ["POST", "PUT", "PATCH"] }));
```

## Sık yapılan hatalar

- Başlığı yok sayan bir sunucu için kurmak: yeniden denemeler yazmayı tekrarlar.
- Kendi kodunda her tıklamada yeni anahtar üretip yeniden denemelerin onu kullanmasını beklemek: middleware aynı anahtarı
  yalnız tek bir isteğin yeniden denemelerinde korur; ikinci bir `net.post` yeni istektir ve yeni anahtar alır.
- DELETE ya da PUT'un anahtar almasını beklemek: sunucun istiyorsa `methods` ile ekle.
