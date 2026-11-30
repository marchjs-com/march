`invalidate(prefix)`, March'a bir anahtar altındaki önbellek verisinin **eskidiğini** söyler: eşleşen önbellek girdilerini atar
ve şu an aktif (ekrandaki) eşleşen anahtarlı her sorguyu hemen yeniden çeker. Sunucuda bir şey değiştikten sonra liste ve
ayrıntıların yeni gerçeği göstermesi için çağır. `mutation` bunu `invalidates` ile senin yerine yapar.

## Ne zaman kullanılır

- Bir `mutation` içine sarmadığın yazmadan sonra (websocket mesajı, dosya yükleme, başka bir sekmenin olayı).
- Bir sorgu ailesini (`"users"`) gerisine dokunmadan tazelemek.
- Tek bir sorgu: `users.refetch()`.
- Her şey birden, örneğin çıkışta: `clearCache()`.

## Nasıl çalışır

Sorgu anahtarları string ya da JSON değerlerdir (genelde `["users", 7]` gibi diziler). `invalidate` **önek** ile eşleştirir:

- `invalidate("users")`, `"users"` anahtarını ve `"users"` ile başlayan her dizi anahtarını eşleştirir (`["users"]`,
  `["users", 1]`, `["users", 1, "posts"]`).
- `invalidate(["users", 1])`, `["users", 1]` ve uzantılarını (`["users", 1, "posts"]`) eşleştirir, `["users", 2]`'yi değil.
- Düz string anahtar verildiği gibi eşleşir: `invalidate("/api/todos")`, `query("/api/todos")`'u eşleştirir. String anahtar daha uzun
  string'lerin öneki olarak eşleşmez (`"users"`, `"users:1"`'i eşleştirmez).

Eşleşen tüm önbellek girdileri silinir; ekranda olmayan bir sorgu bir sonraki oluşturulduğunda taze veri yükler. Aktif ve
eşleşen sorgular ise yeniden çekilir (`staleTime` beklenmez).

## Parametreler

- `prefix` — bir anahtar ya da anahtar öneki (string ya da dizi).

## Dönüş değeri

`void`. Yeniden çekmeler arka planda başlar; ilerlemeyi sorguların kendi `loading()` / `refreshing()` değerleri gösterir.

## Örnek

```ts
import { invalidate, query } from "march/data";

const users = query<{ id: number }[]>(() => fetch("/api/users").then((r) => r.json()), { key: ["users"] });
const one = (id: number) => query(() => fetch(`/api/users/${id}`).then((r) => r.json()), { key: ["users", id] });

const socket = new WebSocket("wss://example.com/events");
socket.onmessage = (e) => {
  if (JSON.parse(e.data).type === "user-changed") invalidate("users"); // list and every detail refresh
};
```

## Sık yapılan hatalar

- Anahtarın başlangıcı olmayan bir önek: `invalidate("user")`, `["users"]`'ı eşleştirmez.
- Aktif olmayan sorguların yeniden çekilmesini beklemek: bir sonraki oluşturulmalarında yeniden yüklenirler.
- Anahtar biçimlerini karıştırmak: aynı veriyi `"users"` ve `["users"]` altında tutarsan ikisi de eşleşir, ama `"users:1"` farklı bir string'dir.
