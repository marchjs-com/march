`configManager`, uygulama yapılandırmasının yaşam döngüsü tutamacıdır. Yapılandırma, ilk kullanımda tembel oluşturulan
tek bir ortak örnektir; `configManager` onu tutar. Uygulama kodu normalde ayarları okuyup yazmak için `appConfig()`,
varsayılanları, ortam kaynağını ve doğrulayıcıyı vermek için `configureAppConfig()` kullanır.

## Ne zaman kullanılır

- Değer okumak ve yazmak: `appConfig()`. Varsayılanlar, `env`, `validate`: `configureAppConfig`.
- Yapılandırmanın başlayıp başlamadığına bakmak, hangi seçeneklerle kurulduğunu okumak ya da testte sıfırlamak:
  `configManager`.

## Üyeler

- `name`: `"config"` (olaylar `config:start`, `config:change`, `config:load`, `config:error`, `config:dispose`).
- `get()`: örnek (`appConfig()`'in döndürdüğü), gerekirse şimdi oluşturulur. env katmanı bu anda okunur.
- `alive()`: örnek var mı.
- `config()`: seçenekler (`defaults`, `env`, `validate`); birleşmiş ayarlar değil. Ayarlar için `appConfig().all()`.
- `configure(partial)`: seçenekleri birleştirir; canlı örnek kapatılır ve **remote ile override katmanları kaybolur**.
- `dispose()`: kapatır; sonraki `appConfig()` boş remote ve override katmanlarıyla başlar.

## Örnek

```ts
import { configManager, appConfig, configureAppConfig } from "march/managers";

configureAppConfig({ defaults: { theme: "light" } });

appConfig().set("theme", "dark");
console.log(configManager.alive());        // true
console.log(appConfig().get("theme"));     // "dark"

// In a test: start clean
configManager.dispose();
console.log(appConfig().get("theme"));     // "light": the override is gone
```

## Sık yapılan hatalar

- `configManager.config()` (yöneticinin seçenekleri) ile `appConfig().all()`'ı (birleşmiş ayarlar) karıştırmak.
- Kullanıcı ayarları değiştirdikten sonra `configureAppConfig` çağırmak: override'ları düşer.
