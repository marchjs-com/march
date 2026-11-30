`jsonProtocol`, `ManagedSocket`'in varsayılan mesaj biçimidir: mesajların metne nasıl kodlandığını, sunucunun mesajlarının
nasıl tanındığını (konu mesajı, yanıt, tipli bildirim, pong) ve abone olma, abonelikten çıkma ve nabız (heartbeat)
mesajlarının nasıl göründüğünü tanımlar. Sunucun bunu konuşmalı ya da farklı olan parçaları `protocol` seçeneğiyle
değiştirmelisin.

## Tel biçimi

İstemciden sunucuya (JSON metin):

- Abone olurken ve çıkarken `{ "type": "sub", "topic": "users" }` ve `{ "type": "unsub", "topic": "users" }`.
- Nabız olarak `{ "type": "ping" }`.
- `send()` ile gönderdiğin mesaj olduğu gibi; `request()` ile gönderdiğin mesaja `id` alanı eklenir.

Sunucudan istemciye:

- `{ "topic": "users", "data": … }`, `subscribe("users", fn)` işleyicilerine gider (`fn`'e mesajın tamamı verilir).
- `{ "re": "<id>", "data": … }` o `id`'li isteği yanıtlar; `{ "re": "<id>", "error": … }` onu bir `AppError` ile reddeder.
- `{ "type": "notice", … }`, `on("notice", fn)` işleyicilerine gider; her mesaj ayrıca `on("*", fn)`'e ulaşır.
- `{ "type": "pong" }` yutulur (bağlantıyı canlı tutar).
- JSON olmayan çerçeveler dize olarak kalır.

## Üyeler

`jsonProtocol`, `SocketProtocol`'ü uygulayan bir nesnedir: `encode`, `decode`, `sub`, `unsub`, `ping`, `isPong`, `topicOf`,
`withId`, `replyTo`, `typeOf`. Başka bir sunucuya uyarlamak için yalnız farklı olan fonksiyonları ver; bunun üzerine
birleştirilir: `socket(url, { protocol: { sub: (t) => ({ action: "join", room: t }) } })`.

## Örnek

```ts
import { socket, jsonProtocol, type SocketProtocol } from "march/net";

// A server that wants { action: "join", room } and uses `kind` instead of `type`
const chat = socket("ws:/chat", {
  protocol: {
    sub: (room) => ({ action: "join", room }),
    unsub: (room) => ({ action: "leave", room }),
    typeOf: (m) => (m as { kind?: string }).kind,
  } satisfies Partial<SocketProtocol>,
});

chat.subscribe("lobby", (m) => console.log(m));
console.log(jsonProtocol.encode({ type: "ping" }));   // '{"type":"ping"}'
```

## Sık yapılan hatalar

- Sunucusu `re: id` yankılamayan bir `request()` göndermek: `request()` zaman aşımına (varsayılan 15 sn) kadar bekler.
- `topicOf`'u değiştirip `sub`'ı değiştirmemek: bir biçimle abone olursun, sunucu başka biçimle yanıt verir.
- Nesne olmayan bir mesajın konusu ya da tipi olmasını beklemek: `undefined`'dır; yalnız `on("*")` onları görür.
