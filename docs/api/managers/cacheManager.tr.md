`cacheManager`, uygulama önbelleğinin yaşam döngüsü tutamacıdır. Önbellek, tembel oluşturulan ve genel olarak
yapılandırılan tek bir ortak örnektir; `cacheManager` bu örneği tutar. Uygulama kodu normalde önbelleği kullanmak için
`appCache()`, seçenek vermek için `configureCache()` çağırır; `cacheManager` örneğin kendisini denetlemek ve yönetmek
içindir.

## Ne zaman kullanılır

- Değer saklamak ve okumak: `appCache()`. Seçenekler: `configureCache`.
- Önbellek henüz var mı diye bakmak, çözülmüş yapılandırmayı okumak ya da testte kapatmak: `cacheManager`.

## Üyeler

- `name`: `"cache"`, yönetici olaylarının öneki (`cache:start`, `cache:dispose`).
- `get()`: örnek (`appCache()`'in döndürdüğü), gerekirse şimdi oluşturulur.
- `alive()`: örnek var mı.
- `config()`: varsayılanlarla güncel seçenekler: `maxEntries` 500, `ttl` `"5m"`, `staleFor` `"1h"`.
- `configure(partial)`: seçenekleri birleştirir. Canlı önbellek kapatılır; bu onu **boşaltır** ve `follow` kancalarını
  çözer.
- `dispose()`: kapatır: kayıtlar, süren yüklemeler ve follow kancaları atılır; sonraki `appCache()` boş başlar.

## Örnek

```ts
import { appCache, cacheManager, configureCache } from "march/managers";

configureCache({ maxEntries: 200, ttl: "30s" });
appCache().set("rates", { usd: 1 });

console.log(cacheManager.alive());               // true
console.log(cacheManager.config().maxEntries);   // 200

// Sign-out: forget everything that was fetched for the user
cacheManager.dispose();
console.log(appCache().has("rates"));            // false: a new, empty cache
```

## Sık yapılan hatalar

- `appCache()` sonucunu bir modül değişkeninde tutup sonra `configureCache` veya `dispose` çağırmak: değişken kapatılmış
  önbelleği gösterir. Her seferinde `appCache()` çağırın ya da yalnız açılışta yapılandırın.
- `dispose()`'u zararsız sanmak: tüm önbellek değerlerini atar.
