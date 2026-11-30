`SseTransport`, `net`'in sunucu gönderimli olaylar (SSE) üzerinden konuşmasını sağlar: sunucunun açık tuttuğu ve içine tek
yönlü (sunucudan tarayıcıya) ileti yazdığı sıradan bir HTTP bağlantısı. Varsayılan `net` üzerinde `sse` adıyla kayıtlıdır;
`sse:` ile başlayan adresler onu kullanır.

## Ne zaman kullanılır

- Sunucu güncelleme iter, istemci aynı kanaldan yanıt vermez (bir işin ilerleyişi, canlı akış, bildirimler): SSE,
  WebSocket'ten basittir ve tarayıcı kendi kendine yeniden bağlanır.
- İki yönlü konuşma (iki yönde ileti, istek / yanıt): **WsTransport** / `socket()`.
- Sıradan istek / yanıt: varsayılan `http` taşıyıcısı.

## Nasıl çalışır

Taşıyıcı arayüzünü iki yöntemle uygular.

- `stream(url, onMessage, { signal, onError })`, çözülmüş adreste (bkz. `resolveUrl`) bir `EventSource` açar, her iletinin
  verisini JSON olarak çözer (JSON olmayan metin metin olarak kalır) ve `onMessage`'ı çağırır. Akışı kapatan bir durdurma
  fonksiyonu döndürür; iptal edilen `signal` de durdurur. Akış istendiği sürece `EventSource` kopmadan sonra kendisi yeniden
  bağlanır. Hata olunca `onError`, `network` türünde bir `AppError` ile çağrılır. `event` seçeneğiyle yalnızca o adlı
  olaylar iletilir; yoksa varsayılan `message` olayları.
- `send(ctx)` (`net.get("sse:/path")` bunu kullanır) akışı açar, **ilk** iletiyi yanıt olarak (`status: 200`) çözer ve
  kapatır. Tek seferlik sunucu itmesi için kullan; hata reddeder.

`EventSource` yoksa (bazı sunucular ya da testler) `stream()`, `runtime` türünde bir `AppError` fırlatır; testlerde
yapıcı seçeneklerine kendi `EventSource` sınıfını ver.

## Parametreler

Yapıcının seçenek nesnesi, hepsi isteğe bağlı:

- `withCredentials` — çapraz kaynaklı akışlarda çerezleri gönder (varsayılan `false`).
- `event` — yalnızca bu adlı olayları ilet.
- `EventSource` — yerine geçen yapıcı (test).

## Dönüş değeri

`name` değeri `"sse"` olan bir `SseTransport` örneği.

## Örnek

```ts
import { net, SseTransport } from "march/net";

// already registered on `net`; add a second one that reads a named event
net.transport(new SseTransport({ event: "progress", withCredentials: true }), "sse-progress");

// stream through the net's transport table
const stop = net.transports.get("sse")!.stream!("sse:/jobs/42/events", (msg) => {
  console.log("update", msg);
}, { onError: (e) => console.warn(e.message) });

// later
stop();
```

## Sık yapılan hatalar

- Sunucuya veri göndermeyi beklemek: SSE tek yönlüdür. Göndermek için normal bir istek yap, dinlemek için akışı kullan.
- Durdurma fonksiyonunu saklamamak: bağlantı, onu çağırana ya da sinyali iptal edene dek açık kalır.
- `net.get("sse:…")`'ten çok sayıda ileti beklemek: yalnızca ilkiyle çözülür; `stream()` kullan.
