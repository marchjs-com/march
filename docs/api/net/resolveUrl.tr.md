`resolveUrl(url, scheme)`, March'ın soket ve akışlar için kullandığı kısa adres biçimlerini (`"ws:/live"`, `"sse:/events"`
ya da yalnızca `"/live"`) tarayıcının `WebSocket` ya da `EventSource` nesnesinin açabileceği tam bir adrese çevirir.
Taşıyıcıların (transport) içinde kullanılan küçük bir yardımcıdır; kendin nadiren çağırırsın.

## Ne zaman kullanılır

Uygulama kodunda neredeyse hiç: `socket("ws:/live")`, `net.request({ url: "ws:/rpc" })` ve `SseTransport` zaten onu
çağırır. Kendi taşıyıcını yazarken ya da son adresi göstermek veya kaydetmek istediğinde (örneğin bir tanılama
panelinde) kullan.

## Nasıl çalışır

1. Baştaki `ws:`, `wss:` ya da `sse:` öneki atılır.
2. Kalan, geçerli sayfa adresine göre çözülür (`location.href`; tarayıcı dışında `http://localhost/` varsayılır).
   Yani `https://app.example.com` üzerinde `/live`, `https://app.example.com/live` olur; mutlak adres olduğu gibi kalır.
3. Protokol `scheme`'e göre ayarlanır. `"ws"` ile sayfa `https:` ise ya da girdi `wss:` ile başladıysa `wss:`, değilse
   `ws:` olur. `"http"` ile adresin zaten taşıdığı protokol (sayfanın `http:` ya da `https:` değeri) korunur.

## Parametreler

- `url` — adres; `ws:` / `wss:` / `sse:` öneki olabilir ya da olmayabilir, mutlak ya da sayfaya göreli.
- `scheme` — WebSocket adresleri için `"ws"`, sunucu gönderimli olaylar (SSE) ve diğer HTTP tabanlı akışlar için
  `"http"`.

## Dönüş değeri

Tam adres, metin olarak (`URL.href`).

## Örnek

```ts
import { resolveUrl } from "march/net";

// sayfa https://app.example.com/dashboard
resolveUrl("ws:/live", "ws");        // "wss://app.example.com/live"
resolveUrl("sse:/events", "http");   // "https://app.example.com/events"
resolveUrl("/live", "ws");           // "wss://app.example.com/live"
```

## Sık yapılan hatalar

- WebSocket adresi için `"http"` vermek: adres `https:` olarak kalır; `new WebSocket()` bunu her tarayıcıda kabul etmez.
  `"ws"` ver.
- Sorgu metninin eklenmesini beklemek: `resolveUrl` eklemez; önce `buildUrl` ile kur.
