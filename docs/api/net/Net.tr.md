`Net`, bir March uygulamasındaki tüm ağ trafiğinin arkasındaki istek istemcisidir. Ona bir URL ve seçenekler verirsin;
isteğin ne zaman başlayabileceğine o karar verir, isteği bir middleware zincirinden ve bir taşıyıcıdan (`fetch`,
WebSocket, server-sent events) geçirir, güvenliyse yeniden dener ve olanları uygulamanın geri kalanına bildirir. Amaç,
uygulama kodunun `fetch()` ya da `new WebSocket()` çağırmamasıdır: neyin uçuşta, neyin önbellekte, neyin çevrimdışı
olduğunu ve neyin başarısız olduğunu tek bir yer bilir.

Genelde elle `Net` oluşturmazsın. `import { net } from "march/net"` uygulamanın ortak örneğini verir (`createNet()` ile
http, ws ve sse taşıyıcıları hazır kurulur). Test için, başka bir `baseUrl`'li ikinci bir arka uç için ya da farklı
varsayılanlar gerektiğinde kendi `Net`'ini oluştur.

## Ne zaman kullanılır

- Yüklenme durumu, iptal, yeniden deneme ve hata raporlamasıyla bir HTTP uç noktasını çağırmak: **`net.get` /
  `net.post` …**.
- Bir arka uç kaynağının tipli uç nokta kümesi (`users.byId({ id })`): bir **`Api`** sınıfı yaz; o `Net`'i senin yerine
  çağırır ve `march/data` sorguları ekler.
- Testte sahte arka uç: `fetch`'i yamamak yerine `new Net()` ve `mock` taşıyıcısı.
- Canlı bağlantı (sohbet, çevrimiçi durumu): `socket()` / `WsTransport`; düz istek/yanıt HTTP'de `Net` ile kalır.

## Nasıl çalışır

`net.request(options)` seçenekleri bir `NetRequest`'e dönüştürür, boş bir yuva bekler, sırayla genel middleware'leri
(`net.use(...)`), isteğe özel `use` listesini, iki yerleşik adımı (önce retry, sonra timeout) ve en sonda taşıyıcıyı
çalıştırır. Middleware Koa tarzıdır: `await next()`'ten önceki kod isteği görür, sonraki kod `ctx.res`'i görür, hata ise
fırlatılan bir `AppError`'dır.

- **Zamanlama.** Aynı anda en fazla `config.maxConcurrent` (6) istek çalışır. Bekleyenler `route` > `data` > `prefetch`
  önceliğiyle başlar; `route` isteği yuva beklemez, `prefetch` ise bir sayfa yüklenirken ya da `pausePrefetch(true)`
  sonrasında bekler.
- **Politika**, aynı anahtarı veya kategoriyi paylaşan isteklere ne olacağını belirler. `dedupe` (GET/HEAD için
  varsayılan): aynı ikinci istek uçuştakine katılır. `latest`: aynı `category`'de yeni istek eskisini iptal eder
  (yazarken arama). `queue`: kategorinin istekleri sırayla çalışır. `parallel` (yazma istekleri için varsayılan).
- **Yeniden deneme.** Yalnız `idempotent` istekler yeniden denenir (varsayılan GET, HEAD, OPTIONS, PUT, DELETE; güvenli
  bir POST için `idempotent: true` ya da `idempotencyKey()`), yalnız yeniden denenebilir hatalarda (ağ, zaman aşımı,
  429, 5xx) ve düzensizlik (jitter) eklenmiş üstel bekleme ile (`delay` 300 ms, `factor` 2, `max` 10 sn, `count` 2).
  `Retry-After` başlığı hesaplanan beklemeden önceliklidir.
- **Çevrimdışı.** `net.online()` false iken istek çevrimdışı kuyrukta bekler (`net.offlineQueue()` sayar) ve tarayıcı
  döndüğünde çalışır; `offline: "fail"` hemen `offline` hatasıyla reddeder.
- **Hatalar.** Her başarısızlık `status`, `type`, `code` ve `context` (`url`, `method`, `category`) taşıyan bir
  `AppError`'dır. İptaller raporlanmaz; diğer kesin hatalar `report: false` değilse `march/errors`'a gider.
- **Reaktif durum.** `pending(category?)`, `online`, `offlineQueue` ve `prefetchPaused` sinyaldir; yükleniyor göstergesi
  `<If when={net.pending("users") > 0}>` kadar basittir.

## Metotlar ve üyeler

- `request(o)` veriyi döndürür; `send(o)` `{ status, ok, headers, data, from }` döndürür.
- `get(url, o?)`, `post(url, body?, o?)`, `put`, `patch`, `delete`: `method`'u ayarlayan kısayollar.
- `use(...mws)` / `unuse(mw)`: genel middleware. `transport(t, name?)`: taşıyıcı kaydı.
- `on(name, fn)`: `net:start`, `net:progress`, `net:retry`, `net:done`, `net:error`, `net:abort`, `net:revalidate`
  olaylarına abonelik; aboneliği bitiren fonksiyonu döndürür.
- `invalidate(prefix)`: kategorisi ya da anahtarı `prefix` ile başlayan önbellek kayıtlarını siler ve bunları kullanan
  `march/data` sorgularını yeniden getirir. `cancel(category)` bir kategoriyi, `abortAll()` her şeyi iptal eder (çıkış).
- `configure(partial)`, `config`: `baseUrl`, `timeout` (30 sn), `retry`, `maxConcurrent`, `headers`.
- `setOnline(false)` demo ve testlerde çevrimdışılığı taklit eder; `pausePrefetch(on)`, `pump()`, `normalize(o)`.

Bilinmesi gereken istek seçenekleri: `params` `:id` yer tutucularını doldurur, `query` sorgu dizesi olur (diziler
anahtarı tekrarlar; `null` ve `""` atlanır), düz nesne `body` JSON gider, `category` istekleri gruplar, `key` isteğin
kimliğidir (varsayılan `METHOD url?query`), `cache` `cache()` için tazelik süresidir, `invalidates` başarıdan sonra
temizlenecek kategorilerdir, `signal` çağıranın iptal etmesini sağlar, `responseType` `"json"` (varsayılan), `"text"`,
`"blob"` ya da `"none"`, `run` ise taşıyıcı yerine kendi fonksiyonunu çalıştırır.

## Örnek

```ts
import { Net, HttpTransport, auth, cache, normalizeErrors } from "march/net";

// A client for a second backend, with its own base URL and middleware
const billing = new Net({ baseUrl: "https://billing.example.com", timeout: 10_000 })
  .transport(new HttpTransport())
  .use(auth({ token: () => localStorage.getItem("token"), refresh: renewToken }), cache(), normalizeErrors());

billing.on("net:error", ({ error }) => console.warn(error?.code, error?.context["url"]));

// Search-as-you-type: only the newest request in "search" survives
export function search(q: string) {
  return billing.get<Invoice[]>("/invoices", { query: { q }, category: "search", policy: "latest" });
}

// A write that clears the cached lists after it succeeds
export const pay = (id: string) => billing.post("/invoices/:id/pay", undefined, { params: { id }, invalidates: ["invoices"] });
```

## Sık yapılan hatalar

- Uygulama kodunda `fetch()` çağırmak: iptal, yeniden deneme, çevrimdışı yönetimi, bekleyen sayacı ve hata raporlarını
  kaybedersin.
- POST'un yeniden denenmesini beklemek: `idempotent: true` (ya da `idempotencyKey()`) yoksa denenmez.
- `latest` veya `queue` ile `category` vermemek: bu istekler `"default"` kategorisini paylaşır ve birbirini iptal eder.
- İptali hata saymak: iptal edilen istekleri `isAbort(e)` ile ayıkla.
- `pending()`'i reaktif kapsam dışında okuyup güncellenmesini beklemek; efekt, türetilmiş değer ya da JSX içinde oku.
