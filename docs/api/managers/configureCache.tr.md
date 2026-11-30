`configureCache`, uygulama önbelleğinin seçeneklerini ayarlar: kaç kayıt tutacağı, bir değerin ne kadar süre taze
sayılacağı ve süresi dolmuş bir değerin tazelenirken ne kadar daha sunulabileceği. Açılışta, ilk `appCache()`
kullanımından önce bir kez çağırın. Seçenekler mevcut olanlarla birleşir.

## Parametreler

`configureCache(config: Partial<CacheConfig>)`:

- `maxEntries` (sayı, varsayılan `500`): önbellek bunu aşınca en az kullanılan kayıt atılır (`get`, `set` ve `wrap`
  isabetleri kullanım sayılır).
- `ttl` (ms ya da `"30s"` / `"5m"` / `"1h"`, varsayılan `"5m"`): kendi `ttl`'i olmadan saklanan kaydın tazelik süresi.
  `0` hiç eskimez demektir.
- `staleFor` (aynı biçim, varsayılan `"1h"`): süresi dolduktan sonra kaydın, `wrap(..., { swr: true })` ve `peek`
  kullanabilsin diye ne kadar tutulacağı. Ondan sonra ölüdür.

## Nasıl çalışır

`cacheManager.configure`'ı çağırır; o seçenekleri birleştirir ve canlı önbelleği kapatır. Bu **önbelleği boşaltır** ve
`follow` ile eklenen kancaları düşürür. Sonraki `appCache()` yeni seçeneklerle yeni bir önbellek kurar. Bu yüzden
açılışta yapılandırın; uygulama ihtiyaç duyduğu veriyi tutarken değil.

## Örnek

```ts
import { configureCache, appCache } from "march/managers";

// A dashboard: short freshness, but show old numbers for up to a day while refreshing
configureCache({ maxEntries: 1000, ttl: "30s", staleFor: "1d" });

appCache().set("kpi", { sales: 120 });             // fresh for 30 s
appCache().set("logo", "…", { ttl: 0 });           // never expires
```

## Sık yapılan hatalar

- Önbellek dolduktan sonra çağırmak: her şey atılır.
- Ayrıştırıcının okuyamadığı bir süre yazmak (`"5 dakika"`): `0` sayılır, yani **hiç eskimez**. Milisaniye cinsinden
  sayı ya da `ms`, `s`, `m`, `h`, `d` birimleri kullanın (`"500ms"`, `"30s"`, `"1d"`).
