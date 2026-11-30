`MockTransport`, `net.mock()`'un arkasındaki taşıyıcıdır (transport): bir isteği alır, eşleşen işleyiciyi bulur ve gecikme,
olası bir sahte hata ve bir durumla yanıtlar. Uygulama kodu `net.mock(...)` ya da `mock(net, ...)` kullanır; bir
`MockTransport`'u kendin yalnızca mock'u varsayılandan **farklı bir taşıyıcı yuvasına ya da Net'e** koymak veya mock'un
kendisini test etmek için oluşturursun.

## Ne zaman kullanılır

- Normal durum: `net.mock(handlers, options)`; senin için bir `MockTransport` kurar ve bir denetleyici döndürür.
- Başka bir adla kayıtlı mock (`net.transport(new MockTransport(h), "mock")`, sonra bir istekte `transport: "mock"` ya da
  `mock:` adresi); böylece yalnızca seçilen istekler taklit edilir.
- WebSocket için değil: onlar `mockSocketServer`'ın işidir.

## Nasıl çalışır

`new MockTransport(handlers, options, fallback)`. `send(ctx)` şunu yapar:

1. İstek yöntemi ve yoluyla eşleşen rotayı arar; rotalar en yeniden başlayarak denenir, yani sonradan eklenen işleyici
   kazanır.
2. Eşleşme yoksa, `passthrough` açıksa ve bir `fallback` taşıyıcı varsa istek ona gider.
3. `delay` ms bekler (sayı ya da `[en az, en çok]` içinde rastgele), ilerlemeyi dört adımda bildirir, sonra bir `hit`
   sayar.
4. `errorRate` olasılığıyla 503 "Mock: simulated failure" yanıtı verir. Bilinmeyen rota 404 "Mock: no handler for …" olur.
5. İşleyiciyi çağırır (fonksiyon `{ method, path, params, query, body, headers, fake }` alır, başka her şey olduğu gibi
   döner). Fırlatılan hata, iletisiyle 500 olur. `MockReply` kendi durum ve başlıklarını verir; diğer sonuçlar 200'dür.
   Gövdeler kopyalanır; yani yanıtı değiştirmek işleyicinin verisini değiştirmez.

Herkese açık üyeler: `options` (`delay`, `errorRate`, `passthrough` içeren sinyal; varsayılan `[40, 160]`, `0`, `false`),
`hits` (yanıtlanan istekleri sayan sinyal), `set(options)` (çalışırken değiştirir), `add(handlers)`.

## Parametreler

- `handlers` — `mock()` ile aynı rotalar (OpenAPI belgesi değil; onu `fromOpenApi` ile çevir). Varsayılan boş.
- `options` — `delay`, `errorRate`, `seed` (veri ve hatalar için), `passthrough`.
- `fallback` — `passthrough` açıkken bilinmeyen rotaları alan taşıyıcı.

## Örnek

```ts
import { Net } from "march/net";
import { MockTransport, crud } from "march/net/mock";

const api = new Net({ baseUrl: "" }).transport(new MockTransport({
  ...crud("/todos", [{ id: "1", title: "Write docs", done: false }]),
}, { delay: 30, seed: 5 }), "http");

const todos = await api.get<{ title: string }[]>("/todos");
console.log(todos[0]?.title);   // "Write docs"
```

## Sık yapılan hatalar

- `handlers` yerine OpenAPI belgesi vermek: onu yalnızca `mock()` çevirir; burada `fromOpenApi(doc)` kullan.
- `hits`'in işleyiciye varmadan biten durumları saymamasını beklemek: bilinmeyen rotalar ve sahte hatalar da yanıtlanmış
  sayılır.
- `seed`'i `set()` ile değiştirmeye çalışmak: tohum yalnızca kurulumda okunur.
