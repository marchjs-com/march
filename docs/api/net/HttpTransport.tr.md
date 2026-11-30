`HttpTransport`, istekleri `fetch()` ile gönderen taşıyıcıdır. Bir `Net`, middleware'ler çalıştıktan sonra her isteği bir
taşıyıcıya verir; HTTP olanı normalleştirilmiş isteği gerçek bir ağ çağrısına, yanıtı da `{ status, ok, headers, data }`'ya
çevirir. `createNet()` onu `"http"` adıyla kaydeder; yani sıradan `net.get("/api/x")` çağrıları zaten onu kullanır. Bir
`Net`'e farklı bir `fetch` vermek istediğinde (test çifti, polyfill, imzalı istek sarmalayıcısı) kendin oluşturursun.

## Ne zaman kullanılır

- `new Net().transport(new HttpTransport())`: HTTP gereken, elle kurulmuş istemci.
- Testler: `new HttpTransport(fakeFetch)` ile gerçek `Net` mantığını ağsız, sahte bir `fetch`'e karşı çalıştır.
- WebSocket ya da server-sent events için değil: onlar `WsTransport` ve `SseTransport`'tur.

## Parametreler ve davranış

`new HttpTransport(fetchFn?)`: `fetchFn` varsayılan olarak çağrı anında bakılan `globalThis.fetch`'tir; yani global sonradan
değiştirilirse de çalışır.

Her istek için:

- URL'yi `req.url` ve `req.query`'den kurar (`buildUrl`) ve `method`, başlıkları ve `signal`'i `fetch`'e verir.
- `responseType: "json"` için `accept: application/json` koyar (yoksa `*/*`); kendin `accept` verdiysen dokunmaz.
- Gövdeyi gönderir: string, `FormData`, `Blob`, `URLSearchParams`, `ArrayBuffer` ya da tipli dizi olduğu gibi gider; diğer her
  değer `JSON.stringify` edilir ve `content-type: application/json` alır (sen vermediysen). Gövde yoksa hiçbir şey
  gönderilmez.
- Yanıtı okur: `responseType: "blob"` bir `Blob` döndürür; aksi halde metin okunur ve `content-length` biliniyorsa akış olarak
  okunur ve `ctx.progress(loaded, total)` `net:progress` olaylarını tetikler. Metin `parseBody` ile ayrıştırılır (başarısız
  yanıt her zaman JSON/metin olarak ayrıştırılır; hata gövdeleri korunur).
- İsteği March'ın genel yükleme dinleyicisine (`onLoad`) `"net"` türüyle bildirir; böylece genel bir yükleme çubuğu görür;
  `prefetch` öncelikli istekler arka plan sayılır.
- `from: "network"` döndürür. 4xx/5xx için fırlatmaz: `!ok` yanıtları `AppError`'a `Net` çevirir.

## Örnek

```ts
import { Net, HttpTransport } from "march/net";

// A test client with a fake fetch
const calls: string[] = [];
const fakeFetch: typeof fetch = async (url, init) => {
  calls.push(`${init?.method} ${url}`);
  return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } });
};
const test = new Net({ baseUrl: "http://test" }).transport(new HttpTransport(fakeFetch));
await test.post("/items", { name: "a" });   // calls: ["POST http://test/items"]
```

## Sık yapılan hatalar

- `new Net()` ile taşıyıcısız bir `Net` oluşturmak: istekler `No transport "http"` ile başarısız olur.
- `content-length`'i olmayan (ya da parçalı gzip) bir yanıtta indirme ilerlemesi beklemek: `net:progress` olayı gelmez.
- JSON dışında açık bir `content-type` ile nesne gövdesi göndermek: yine `JSON.stringify` edilir.
