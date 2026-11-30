`configureAppConfig`, uygulama yapılandırmasına başlangıç malzemesini verir: varsayılan ayarlar, ortam katmanının nereden
geleceği ve birleşmiş sonucu doğrulayan isteğe bağlı bir kontrol. Açılışta, ilk `appConfig()`'ten önce bir kez çağırın.
Seçenekler mevcut olanlarla birleşir.

## Parametreler

`configureAppConfig(config: Partial<AppConfigOptions>)`:

- `defaults` (`ConfigTree`, varsayılan `{}`): en alt katman, iç içe bir ayar nesnesi. Her ayarı burada tanımlayın ki
  okunacak bir değer her zaman olsun.
- `env` (`ConfigTree | () => ConfigTree | null`, varsayılan `null`): ortam katmanı. `null` ile yapılandırma
  `<meta name="m-config" content='…'>` içindeki JSON'u okur (geçersiz JSON boş sayılır). Başka bir yerden okumak için
  nesne ya da işlev verin; örneğin sunucunuzun yazdığı bir global. Yapılandırma oluşturulurken bir kez okunur.
- `validate` (`(cfg) => string[]`, varsayılan yok): birleşmiş yapılandırmayla çağrılır; hata mesajları ya da `[]`
  döndürün. `appConfig().errors()` (reaktif) ile gösterilir. Değerler yine de uygulanır.

## Nasıl çalışır

`configManager.configure`'ı çağırır: seçenekler birleşir ve canlı yapılandırma kapatılır; yani **remote ve override
katmanları yeniden boş başlar**. Sonraki `appConfig()` yeni seçeneklerle yenisini kurar ve env katmanını o anda okur.

## Örnek

```ts
import { configureAppConfig, appConfig } from "march/managers";

configureAppConfig({
  defaults: { api: { baseUrl: "/api" }, limits: { upload: 10 } },
  env: () => (globalThis as { __ENV__?: Record<string, unknown> }).__ENV__ ?? {},   // injected by the server
  validate: (cfg) => ((cfg.limits as { upload: number }).upload > 0 ? [] : ["limits.upload must be > 0"]),
});

appConfig().errors();   // [] while valid (reactive)
```

## Sık yapılan hatalar

- `defaults`'u sonradan kısmi bir nesneyle değiştirmek: birleştirilmez, değiştirilir; diğer varsayılanlar kaybolur.
- Gizli bilgileri `<meta>` etiketine ya da `defaults`'a koymak: her ziyaretçiye gider.
- `set` ya da `load`'dan sonra çağırmak: o katmanlar sıfırlanır.
