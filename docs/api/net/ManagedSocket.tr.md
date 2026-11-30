`ManagedSocket`, kendine bakan bir WebSocket'tir. Ham bir `WebSocket` Wi-Fi bir an kesilince ölür ve yeniden bağlanmayı,
yeniden abone olmayı ve yeniden göndermeyi sana bırakır. `ManagedSocket` artan ve sapma (jitter) eklenmiş beklemelerle
yeniden bağlanır, konu aboneliklerini her yeniden bağlanmadan sonra yeniler, nabız (heartbeat) ile hattı canlı tutar,
bağlantı yokken giden mesajları bekletir, yanıtları isteklerle kimlikle eşleştirir ve durumunu sinyal olarak sunar; böylece
arayüz "yeniden bağlanıyor…" gösterebilir. Ayrıca uygulamanın tüm sekmeleri arasında tek bir bağlantıyı paylaşabilir.

Genelde `socket(url, options?)` ile elde edersin; aynı URL için aynı yönetilen soketi döndürür. `Api.stream()` /
`WsTransport` da bunu kullanır. `new ManagedSocket(url, options)`'ı yalnız özel, kayıtsız bir örnek istediğinde kullan.

## Ne zaman kullanılır

- Canlı veri: bildirimler, sohbet, çevrimiçi durumu, sunucunun ittiği panolar. Tek yönlü sunucu güncellemeleri için `sse:`
  akışları daha basittir. Sıradan istek/yanıt için `net` kullan.
- Çıplak bir `WebSocket`'in vermediği yeniden bağlanma ve yeniden abone olma mantığına ihtiyacın olduğunda.

## Nasıl çalışır

`new ManagedSocket<In, Out>(url, options)` hemen bağlanır (`lazy` değilse). `url`, `ws:/path`, göreli bir yol (sayfaya göre
çözülür; `https` sayfaları `wss:` alır) ya da tam bir `ws(s)://` adresi olabilir. Mesajlar bir protokolle kodlanır
(varsayılan `jsonProtocol`).

Durum (hepsi sinyal, `()` ile oku):

- `state()`: `"idle" | "connecting" | "open" | "reconnecting" | "closed"`.
- `attempts()`: son başarılı açılıştan beri yeniden bağlanma denemeleri. `queued()`: bağlantı bekleyen mesajlar.
- `leader()`: bağlantıya bu sekmenin sahip olup olmadığı (`shared` değilse hep true).

Metotlar:

- `send(msg)`: hemen gönderir ya da bağlı değilken kuyruğa alır (`queue`'yu, varsayılan 100, aşınca en eskiler atılır;
  `queue: 0` bunun yerine `offline` bir `AppError` fırlatır).
- `request(msg, { timeout?, signal? })`: `id` ile gönderir ve sunucunun yanıt verisiyle çözülür (yanıtın `error`'ıyla,
  `requestTimeout` ms sonra `timeout` ile, varsayılan 15000, ya da iptalle reddedilir).
- `subscribe(topic, fn)`: o konudaki sunucu mesajları için `fn`'i çağırır ve abonelikten çıkma fonksiyonu döndürür. Konu her
  yeniden bağlanmadan sonra yeniden abone edilir; son abonelikten çıkış `unsub` gönderir.
- `on(type, fn)`: mesaj `type`'ına göre dinler; her mesaj için `"*"`. Abonelikten çıkma fonksiyonu döndürür.
- `connect()`, `drop()` (hattı kes ve yeniden bağlanmasına izin ver; testler için), `close()` (kesin: yeniden bağlanma yok,
  bekleyen istekler reddedilir).

Seçenekler: `protocols`, `protocol` (mesaj biçiminin parçalarını değiştir), `reconnect: { min, max, factor, jitter } | false`
(varsayılan 500 ms, 30 sn, 2, 0.3; `false` hiç yeniden bağlanmaz), `heartbeat: { interval, timeout } | false` (25 sn'de bir
`ping`, bunun iki katı süre hiçbir şey duyulmazsa yeniden bağlanır), `requestTimeout`, `queue`, `shared` (Web Locks ve
BroadcastChannel ile tüm sekmeler için tek bağlantı; olmazsa sekme başına bir), `lazy`, `factory` (testler için özel soket
üretici).

Beklenmedik kapanma `march/errors`'a `warning` düzeyinde bir `AppError` olarak bildirilir; normal 1000 kodu bildirilmez.

## Örnek

```tsx
import { onCleanup } from "march";
import { socket } from "march/net";

interface ServerMsg { topic?: string; type?: string; data?: unknown }
interface ClientMsg { type: string; [k: string]: unknown }

const live = socket<ServerMsg, ClientMsg>("ws:/live", { heartbeat: { interval: 20_000 }, shared: true });

export function LiveBadge() {
  let $unread = 0;
  const off = live.subscribe("notifications", () => { $unread += 1; });   // renewed after reconnects
  onCleanup(off);
  return (
    <span>
      <If when={live.state() !== "open"}>offline ({live.attempts()} tries) </If>
      Unread: {$unread}
    </span>
  );
}

// Ask the server something and wait for the matching reply
export const whoAmI = () => live.request<{ name: string }>({ type: "whoami" });
```

## Sık yapılan hatalar

- Sunucu `re: <id>` yankılamıyorsa `request()`'in çalışmasını beklemek: zaman aşımına uğrar.
- `socket(url, options)`'ı farklı seçeneklerle ikinci kez çağırmak: o URL için kayıtlı soket yeniden kullanılır ve yeni
  seçenekler yok sayılır (kapanmadıysa).
- Bileşen dışında yapılan abonelik için `off()` çağırmayı unutmak.
- `queue`'nun sınırsız olduğunu sanmak: mesajlar sınırlıdır; en eskiler sessizce atılır.
