`mock(net, handlers?, options?)`, bir `Net`'in isteklerini sunucu olmadan tarayıcının içinde (ya da Node testlerinde)
yanıtlamasını sağlar. Rotaları sen tanımlarsın; March inandırıcı gecikme ve ara sıra hatayla yanıtlar. Böylece arka uç
yokken ya da hazır değilken ekranları geliştirip test edebilirsin. `march/net/mock`'u içe aktarmak aynı şeyi bir yöntem
olarak da ekler: `net.mock(handlers, options)`.

## Ne zaman kullanılır

- API hazır değilken ya da çevrimdışıyken ekran geliştirmek.
- Yükleniyor, boş, hata ve yavaş durumlarını bilerek görmek isteyen testler ve demolar (`delay`, `errorRate`).
- Gerçek trafiğin sabit bir görüntüsü: bunun yerine `record` / `replay`.
- Canlı ortamda asla: içe aktarmayı üretim kodundan uzak tut ya da mock'u yalnızca `mockRequested()` doğruyken başlat.

## Nasıl çalışır

`mock`, o `Net`'in `http` taşıyıcısını bir `MockTransport` ile değiştirir (gerçeği hatırlanır; `restore()` ya da
`net.mock(false)` geri koyar, `passthrough: true` bilinmeyen rotaları ona yollar). Ayrıca bellekte bir WebSocket
fabrikası kurar; böylece `socket("ws:/…")` mock'un `ws()` sunucularıyla konuşur.

`handlers`, anahtarları rota olan bir nesnedir: `"YÖNTEM /yol"` ya da yalnızca `"/yol"` (GET). Yolda `:ad`
parametreleri (`/users/:id`) ve joker olarak `*` olabilir. Değer ya bir fonksiyondur `(req) => sonuç` ya da sabit bir
değer. `req`'te `method`, `path`, `params`, `query` (metin olarak), `body` (kopya), `headers` ve `fake` (tohumlu
veri yardımcıları) vardır. Sonuç, 200 durumlu yanıt gövdesi olur; başka durum için `reply(status, body)` döndür; fırlatılan
hata 500 olur. Sonradan eklenen işleyiciler öncekilerin önüne geçer. İşleyici yerine bir OpenAPI belgesi de verebilirsin
(bkz. `fromOpenApi`).

Her istek için mock `delay` ms bekler (varsayılan rastgele 40-160), ilerleme bildirir, `errorRate` oranında 503 ile
başarısız olabilir (varsayılan 0), bilinmeyen rotaya 404 verir (varsayılan) ve `from: "mock"` döndürür.

## Parametreler

- `net` — değiştirilecek `Net` (`net.mock` yöntemiyle bu zaten bellidir).
- `handlers` — rotalar ya da bir OpenAPI 3 belgesi. Varsayılan boş.
- `options.delay` — gecikme, ms ya da `[en az, en çok]`.
- `options.errorRate` — 0 ile 1 arası; 503 ile başarısız olan isteklerin oranı.
- `options.seed` — sahte veri ve hatalar için tohum; aynı tohum aynı akışı verir.
- `options.passthrough` — `true`: bilinmeyen rotalar 404 yerine gerçek taşıyıcıya gider.

## Dönüş değeri

Bir `MockController`: `transport`, `set(options)` (gecikmeyi ya da hata oranını canlı değiştirir), `add(handlers)`,
`restore()` ve soket sunucusu yöntemleri `ws`, `publish`, `drop`, `clients`.

## Örnek

```ts
import { net } from "march/net";
import { mock, crud, reply, mockRequested } from "march/net/mock";

if (mockRequested()) {                 // march dev --mock, or ?mock in the address
  const users = crud("/api/users", (f) => f.list(20, (i) => ({ id: String(i + 1), name: f.name(), email: f.email() })));
  const m = mock(net, {
    ...users,                                              // list, get, create, update, delete
    "GET /api/me": { id: "1", name: "Alex" },
    "POST /api/login": (r) => (r.body.password ? { token: "t" } : reply(401, { message: "Wrong password" })),
  }, { delay: [80, 250], errorRate: 0.05, seed: 7 });
  m.set({ delay: 2000 });              // try a slow network
}
```

## Sık yapılan hatalar

- `rows()` çağıracağın `crud()` sonucunu saklamamak: önce bir değişkene ata, sonra yay.
- Tüm adrese göre eşleştirmeyi beklemek: işleyiciler yalnızca yola göre eşleşir; sorgu değerleri `req.query` içinde
  metin olarak gelir.
- `mock`'u iki kez çağırmak: ikinci çağrı ilk mock'un yerini alır ama asıl gerçek taşıyıcıyı korur.
- Üretim derlemesinde açık bırakmak: `mockRequested()` ile koru.
