`appConfig()` uygulamanın ayar deposunu döndürür: API adresi, zaman aşımları, özellik limitleri, arayüz yoğunluğu;
veri değil, ayar olan her şey. Asıl amacı şudur: bir ayar birkaç yerden gelebilir ve doğru olan kazanmalıdır: kodunuzdaki
değer, barındıran sayfanın enjekte ettiği değer, sunucudan çekilen değer ve kullanıcının çalışma anında değiştirdiği değer.
`appConfig()` bunları **katmanlar** olarak tutar, birleştirir, her değeri noktalı yolla reaktif okumanızı sağlar ve
değerin hangi katmandan geldiğini söyler.

## Ne zaman kullanılır

- Ortama göre değişen (staging ve üretim API'si) ya da operasyonun sürüm çıkmadan değiştirebileceği ayarlar.
- Kullanıcının değiştirebildiği ve her yerde hemen geçerli olması gereken ayarlar (`ui.density`).
- Veri için değil (sinyal ya da `db` kullanın), gizli bilgi için de değil: buradaki her şey tarayıcıda okunabilir.
- Özellikleri kullanıcı bazında açıp kapatmak için: `flags()` buna göre tasarlanmıştır (yüzde, A/B).

## Nasıl çalışır

Dört katman, en düşük öncelikten yükseğe: **default** (yapılandırdığınız `defaults`) < **env** < **remote** <
**override**. Nesneler derinlemesine birleşir; diziler ve diğer değerler değiştirilir. Yani üst katmandaki
`{ api: { timeout: 5000 } }` yalnız `api.timeout`'u değiştirir.

- **env**: `env` seçeneği (nesne ya da işlev) veya varsayılan olarak
  `<meta name="m-config" content='{"api":{"baseUrl":"https://api.example.com"}}'>` içindeki JSON. Meta etiketi satır içi
  betik gerektirmez, sıkı CSP altında da çalışır. Yapılandırma oluşturulurken bir kez okunur.
- **remote**: `await c.load(fetcher)` işlevinizi çalıştırır ve tüm remote katmanını sonucuyla değiştirir. Hata yönetici
  kanalına yayınlanır ve yeniden fırlatılır.
- **override**: çalışma anında `c.set(path, value)`; `c.reset(path)` birini, `c.reset()` hepsini kaldırır.

Okuma:

- `get(path, fallback?)` birleşmiş değeri döndürür; yol yoksa `fallback`. **Reaktiftir**: bir bağlama ya da `effect`
  içinde kullanırsanız katman değişince yeniden çalışır.
- `all()` birleşmiş ağaçtır (computed); `paths()` yaprak yolları listeler.
- `source(path)` `"default" | "env" | "remote" | "override"` döndürür (ya da `undefined`).
- `errors()` (reaktif), `validate(config)` işlevinizin mesajlarını tutar. Geçersiz değerler yine de uygulanır; mesajlarla
  ne yapılacağına siz karar verirsiniz.

Katmanlar bellektedir: sayfa yenilenince kaydedilmez. Yazmalar `config:change` yayınlar.

## Örnek

```ts
import { appConfig, configureAppConfig } from "march/managers";
import { net } from "march/net";

configureAppConfig({
  defaults: { api: { baseUrl: "/api", timeout: 30000 }, ui: { density: "comfortable" } },
  validate: (cfg) => (Number((cfg.api as { timeout: number }).timeout) > 0 ? [] : ["api.timeout must be positive"]),
});

const config = appConfig();
await config.load(() => net.get("/config.json"));   // remote layer

config.get("api.baseUrl");                          // "/api" unless a higher layer sets it
config.set("ui.density", "compact");                // override, applies everywhere that reads it
config.source("ui.density");                        // "override"
config.reset("ui.density");                         // back to "comfortable"
```

## Sık yapılan hatalar

- `set`'in kalıcı olmasını beklemek: override'lar yenilemede kaybolur. Değeri kendiniz saklayın (`storage()`) ve
  açılışta `set` edin.
- `configureAppConfig`'i sonradan çağırmak: yapılandırma yeniden kurulur, remote ve override katmanları boş başlar.
- `get(...)` sonucunu bir kez sabite okumak: reaktiflik kaybolur. Bağlamanın içinde çağırın.
