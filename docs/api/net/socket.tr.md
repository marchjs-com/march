`socket(url, seçenekler?)`, bir adres için yönetilen bir WebSocket verir: kendi kendine yeniden bağlanan, konu (topic)
aboneliklerini yeniden bağlanmalarda koruyan, `request()` çağrılarını eşleşen yanıtla sonuçlandıran ve durumunu arayüzde
gösterebileceğin sinyaller olarak sunan bir bağlantı. Canlı veri (sohbet, bildirim, fiyat) için `new WebSocket` yerine
bunu kullan.

## Ne zaman kullanılır

- Sunucunun ittiği canlı güncellemeler: `subscribe(topic, fn)` ya da `on(type, fn)`.
- Soket üzerinden istek / yanıt: `request(msg)`, aynı kimliği taşıyan yanıtla çözülür.
- HTTP'ye daha uygun tek seferlik işler (liste yükle, form kaydet): `net.get` / `net.post`. Aynı `net`, `url: "ws:/…"`
  ile soket üzerinden de konuşabilir (bkz. **WsTransport**).

## Nasıl çalışır

`socket`, her adres için (verdiğin metin olduğu gibi) bir `ManagedSocket` tutar ve her çağırana aynısını döndürür.
Kapatılmış bir soketin yerine sonraki çağrıda yenisi kurulur. `seçenekler` yalnızca soket oluşturulurken kullanılır;
başka seçeneklerle yapılan sonraki çağrılar var olan soketi alır. Göreli adresler (`"ws:/live"`, `"/live"`) sayfaya göre
çözülür; `https:` sayfalarda `wss:` kullanılır.

Soketin senin için yaptıkları:

- **Yeniden bağlanma**: kopunca `min * factor^n` ms bekler (varsayılan 500, ×2, en çok 30 sn, ±%30 sapma) ve dener;
  `reconnect: false` kapatır. Beklenmedik kapanmalar `march/errors`'a uyarı olarak bildirilir.
- **Kalp atışı**: her 25 sn'de `{ type: "ping" }` gönderir; bunun iki katı süre hiçbir şey gelmezse kapatıp yeniden bağlanır.
- **Konular**: `subscribe`, `{ type: "sub", topic }` gönderir ve her yeniden bağlanmadan sonra tekrar gönderir;
  `{ topic, data }` taşıyan iletiler o konunun işleyicilerine gider. `on(type, fn)` `type`'a göre, `on("*", fn)` her
  şeye dinler.
- **İstekler**: `request(msg)` bir `id` ekler; sunucu `{ re: id, data }` ya da `{ re: id, error }` ile yanıtlar.
  `requestTimeout` (15 sn) sonra zaman aşımına uğrar.
- **Kuyruk**: bağlı değilken gönderilen iletiler bekler (en çok `queue`, 100) ve açılınca gönderilir; `queue: 0` bunun
  yerine hata fırlatır.
- **Sinyaller**: `state()` (`idle`, `connecting`, `open`, `reconnecting`, `closed`), `attempts()`, `queued()`, `leader()`.

## Parametreler

- `url` — adres; `ws:` / `wss:` öneki isteğe bağlı.
- `options.protocols` — WebSocket alt protokolleri.
- `options.protocol` — ileti protokolünün parçalarını değiştirir (kodlama, çözme, abonelik iletisi…); varsayılan JSON.
- `options.reconnect`, `heartbeat`, `requestTimeout`, `queue` — yukarıdaki gibi; `false` yeniden bağlanmayı ya da kalp
  atışını kapatır.
- `options.lazy` — hemen değil, ilk `send` / `subscribe`'da bağlan.
- `options.shared` — sitenin tüm sekmeleri için tek bağlantı (Web Locks lideri seçer, BroadcastChannel aktarır).
- `options.factory` — soketi kendin üret (test, mock).

## Dönüş değeri

Bir `ManagedSocket<In, Out>`: `In` sunucudan gelen ileti türü, `Out` senin gönderdiğin tür.

## Örnek

```tsx
import { onCleanup, For } from "march";
import { socket } from "march/net";

type Chat = { topic: "room"; data: { from: string; text: string } };

function Room() {
  let $lines: string[] = [];
  const sock = socket<Chat, { type: "say"; text: string }>("ws:/chat", { heartbeat: { interval: 20_000 } });
  // subscription is renewed after reconnects; the function returned stops it
  const off = sock.subscribe("room", (m) => { $lines = [...$lines, `${m.data.from}: ${m.data.text}`]; });
  onCleanup(off);
  return <div>
    <p>{() => (sock.state() === "open" ? "Online" : "Reconnecting…")}</p>
    <For each={$lines}>{(l) => <p>{l}</p>}</For>
    <button on:click={() => sock.send({ type: "say", text: "Hi" })}>Say hi</button>
  </div>;
}
```

## Sık yapılan hatalar

- Zaten soketi olan bir adrese farklı seçenek vermek: ilk çağrının seçenekleri geçerli kalır.
- Başka bileşenlerin de kullandığı bir sokette `close()` çağırmak: soket adres başına paylaşılır, kapatmak herkes için
  kapatır.
- Abonelikten çıkma fonksiyonunu saklamamak: bileşen gittikten sonra işleyiciler kayıtlı kalır.
- `queue: 0` iken bağlanmadan göndermek: `offline` türünde bir `AppError` fırlatır.
