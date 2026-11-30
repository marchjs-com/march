`mockSocketServer()`, bellekte yaşayan sahte WebSocket sunucuları kurar; böylece `socket()` kullanan kod gerçek sunucu
olmadan çalışır. Bir istemci bağlandığında ve ileti gönderdiğinde ne olacağını tanımlarsın, bağlı istemcilere de kendi
kodundan (demodaki bir düğme, bir test adımı) ileti gönderirsin. `net.mock()` olmadan çalışır; `net.mock()` kendi `ws()`
işleyicileri için içeride bir tane kullanır.

## Ne zaman kullanılır

- Canlı bir özelliği (sohbet, bildirim, fiyat göstergesi, çevrimiçi durumu) arka uç olmadan denemek ya da test etmek.
- Yeniden bağlanma davranışını test etmek: `drop(path)` tüm bağlantıları kapatır ve yönetilen soket yeniden bağlanır.
- Zaten `net.mock(...)` kullanıyorsan onun `ws()` / `publish()` yöntemlerini çağır (aynı yöntemler).

## Nasıl çalışır

Bir nesne alırsın; `factory`'yi kullanana dek hiçbir şey genel değildir:

- `factory` — bir `ManagedSocket` için `(url) => SocketLike` fonksiyonu: `socket("ws:/live", { factory: server.factory })`
  (ya da tüm soketler için `setSocketFactory(server.factory)`). Adresin **yoluna** göre eşleşir; yol için sunucu
  tanımlı değilse hata fırlatır; soket bunu uyarı olarak bildirir ve yeniden dener.
- `ws(path, onConnect?, onMessage?)` — `path`'te bir sunucu tanımlar. `onConnect(client)` her bağlantı açıldıktan sonra
  çalışır; `onMessage(msg, client)` istemcinin gönderdiği her ileti için çalışır; iletide `id` varsa ve bir değer (ya da
  söz) döndürürsen, `{ re: id, data }` yanıtı olarak geri gönderilir (ret `{ re: id, error }` olur). `client`'ta `path`,
  `topics` (abone olduklarının `Set`'i), `send(msg)`, `close(code?)` ve `onMessage(fn)` vardır.
- `publish(path, topic, data)` — `{ topic, data }`'yı `topic`'e abone istemcilere gönderir. Tek değerli
  `publish(path, message)` o iletiyi her istemciye yollar. Kaç istemciye ulaştığını döndürür.
- `drop(path)` — yoldaki tüm bağlantıları kapatır (kod 4001); yeniden bağlanırlar.
- `clients(path)` — kaç istemci bağlı.

Yerleşik: `ping`'e `pong` yanıtlanır, `sub` / `unsub` iletileri `client.topics`'i günceller. Bağlanmak `delay()` ms sürer
(varsayılan 20).

## Parametreler

- `delay` — bağlantı gecikmesini ms olarak döndüren isteğe bağlı fonksiyon. Varsayılan 20.

## Dönüş değeri

Bir `MockSocketServer`: `factory`, `ws`, `publish`, `drop`, `clients`.

## Örnek

```ts
import { socket } from "march/net";
import { mockSocketServer } from "march/net/mock";

const server = mockSocketServer();
server.ws("/live",
  (client) => client.send({ type: "hello" }),                       // on connect
  (msg) => (msg.type === "echo" ? { text: msg.text } : undefined),  // reply for requests with an id
);

const sock = socket<{ type: string }>("ws:/live", { factory: server.factory });
sock.subscribe("prices", (m) => console.log(m));
server.publish("/live", "prices", { sym: "ACME", price: 12.3 });    // after the socket opens
```

## Sık yapılan hatalar

- İstemci bağlanıp abone olmadan yayın yapmak: kimse almaz (dönen sayı 0'dır).
- Yolu `ws:` önekiyle tanımlamak: `ws("/live")` yaz, `ws("ws:/live")` değil.
- Bağımsız sunucu kullanırken `factory`'yi unutmak: `socket()` gerçek ağı dener.
