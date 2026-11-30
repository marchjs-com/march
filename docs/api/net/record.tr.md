`record(into)`, gördüğü her yanıtı senin verdiğin bir nesneye kaydeden bir middleware'dir. Nesne, bir istek anahtarını
(`METHOD url?query`) `{ status, headers, data }`'ya eşler ve düz JSON'dur; bir dosyaya yazıp sonra `replay()`'e vererek
bir testi ya da demoyu sunucusuz çalıştırabilirsin. Kaydet-ve-tekrar oynat ikilisinin "yakalama" yarısıdır.

## Ne zaman kullanılır

- Yanıtları elle yazmak yerine gerçek bir arka uçtan test sabit verileri (fixture) üretmek.
- Çevrimdışı demo ya da tekrarlanabilir hata raporu: bir oturumu bir kez yakala, her yerde oynat.
- Üretimde veri toplamak için değil: yanıtlar kişisel veri içerebilir.

## Parametreler ve dönüş değeri

- `into` — bir `Recording`: `Record<string, { status, headers, data }>`. `{}` ver ve referansı tut; middleware yanıtlar
  geldikçe doldurur.
- `record` adlı bir `Middleware` döndürür.

## Nasıl çalışır

İstek bitince, bir yanıt geldiyse `into[ctx.req.key] = { status, headers, data }` yazar. Anahtar, istek kendi `key`'ini
vermedikçe `METHOD url?query`'dir; aynı anahtar eski kaydın üzerine yazar, yani kayıt anahtar başına en son yanıtı tutar.
Hata yanıtları (HTTP 404, 422, 500...) `Net` onları `AppError` olarak fırlatsa da kaydedilir: `replay` onları aynı durum ve
aynı hatayla yanıtlar. Yalnız hiç yanıt almayan istek (ağ hatası, zaman aşımı) kayda bir şey bırakmaz. Önbellekten
karşılananları da kaydetmek istiyorsan `record`'u `cache()`'ten önce kur; sonra kurarsan yalnız ona ulaşan istekleri görür.

## Örnek

```ts
import { createNet, record, replay, type Recording } from "march/net";

// 1. Capture while using the real backend (e.g. in a dev tool)
const recording: Recording = {};
const live = createNet({ baseUrl: "https://api.example.com" }).use(record(recording));
await live.get("/users", { query: { page: 1 } });
localStorage.setItem("fixtures", JSON.stringify(recording));      // JSON-safe

// 2. Replay later: no server needed
const saved: Recording = JSON.parse(localStorage.getItem("fixtures") ?? "{}");
const offline = createNet({ baseUrl: "https://api.example.com" }).use(replay(saved, { strict: true }));
const users = await offline.get("/users", { query: { page: 1 } });  // served from the recording
```

## Sık yapılan hatalar

- Kaydedip sonra testte URL'yi, sorguyu ya da anahtar sırasını değiştirmek: `replay` tam anahtarı arar.
- Başarısız bir ağ çağrısının kayıtta olmasını beklemek: hata yanıtları (4xx/5xx) saklanır, ama hiç yanıt almayan istek saklanmaz.
- İkili (`blob`) yanıtı kaydetmek: Blob'lar JSON'a uygun değildir.
- Belirteç ya da kişisel veri içeren bir kaydı depoya koymak: önce temizle.
