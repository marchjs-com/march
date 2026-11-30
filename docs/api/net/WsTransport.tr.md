`WsTransport`, `net`'in istekleri bir WebSocket üzerinden göndermesini ve konularını (topic) dinlemesini sağlar; HTTP ile
aynı `net.request` API'sini kullanır. Varsayılan `net` üzerinde `ws` adıyla kayıtlıdır; `ws:` ile başlayan her adres
ondan geçer. Altında `socket()`'in yönetilen soketleri vardır; yeniden bağlanma, kalp atışı ve kuyruk de beraberinde gelir.

## Ne zaman kullanılır

- Elinde bir WebSocket sunucusu var ve çağrıların net özelliklerini (`category`, `timeout`, olaylar, ara katmanlar,
  denetçi) paylaşmasını istiyorsun.
- Bir `Api` sınıfı ucunun canlı akışı (`stream`): `ws:/path#topic` bir konuya abone olur.
- Soket üzerinde tam denetim gerekiyorsa (durum sinyalleri, `on("*")`, istek seçenekleri): doğrudan `socket()` kullan.

## Nasıl çalışır

Her adres için tek bir `ManagedSocket`, `socket()` ile paylaşılır; adresteki `#`'ten sonraki kısım konudur ve adresin
parçası sayılmaz.

- `send(ctx)`: iletiyi, `ctx.req.body` olarak gönderir; gövde yoksa `{ type: <küçük harfli yöntem>, ...query }` gönderir
  ve aynı kimlikli yanıtı bekler. Yanıtın `data`'sı cevap olur (`status: 200`). İsteğin `timeout`'u yanıt zaman
  aşımıdır; `ctx.signal` beklemeyi iptal eder.
- `stream(url, onMessage, { signal })`: `ws:/path#topic` ile o konuya abone olur (her yeniden bağlanmada tekrar
  abone olunur); konu yoksa her iletiyi alır. Abonelikten çıkan bir fonksiyon döndürür; iptal edilen `signal` de çıkarır.

## Parametreler

Yapıcı: `new WsTransport(seçenekler?)`, `socket()` ile aynı `SocketOptions`'ı alır (`reconnect`, `heartbeat`, `queue`,
`protocol`, `shared`, `lazy`, `factory`…). Bu taşıyıcının oluşturduğu her sokete uygulanır.

## Dönüş değeri

`name` değeri `"ws"` olan bir `WsTransport` örneği.

## Örnek

```ts
import { net } from "march/net";

// request / reply over the socket: the server answers { re: id, data }
const user = await net.request<{ id: string; name: string }>({
  url: "ws:/rpc",
  body: { type: "getUser", id: "42" },
  timeout: 5000,
});

// live updates for a topic
const stop = net.transports.get("ws")!.stream!("ws:/live#prices", (msg) => console.log(msg));
stop();   // unsubscribe
```

## Sık yapılan hatalar

- İstek kimliğini yanıtında geri göndermeyen bir sunucudan yanıt beklemek: `request` zaman aşımına dek bekler ve başarısız olur.
- Konuyu sorguya koymak: konuyu yalnızca `#konu` parçası seçer.
- Aynı adresin soketi varken sonradan `new WsTransport({ ... })` kaydetmek: ilk oluşturulan soket kendi seçeneklerini korur.
