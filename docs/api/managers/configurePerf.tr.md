`configurePerf`, performans yöneticisinin kaç ölçümü hatırlayacağını ve işaretlerinin nasıl adlandırılacağını ayarlar.
Yönetici (`perf()`) sayfanızın ne kadar hızlı hissettirdiğini ölçer: Core Web Vitals (LCP, CLS, INP) ile FCP ve TTFB
reaktif değerler ve bir derecelendirmeyle; kendi işaretleriniz ve ölçümleriniz, süresi ölçülen fonksiyonlar ve uzun
görevler; hepsi tarayıcının `PerformanceObserver`'ından gelir.

## Ne zaman kullanılır

- Çok işlem ölçüyorsanız ve `perf().measures()` daha fazlasını (ya da azını) tutsun istiyorsanız: `keep`.
- `m:` öneki tarayıcının Performans panelindeki başka araçlarla çakışıyorsa: `prefix`.
- Vital okumak ya da kod süresi ölçmek için gerekmez; varsayılanlarla çalışırlar.

## Nasıl çalışır

`configurePerf(config)` seçenekleri birleştirir ve çalışan yöneticiyi kapatır: gözlemciler durur, o ana kadar toplanan
değerler kaybolur. Sonraki `perf()` çağrısı yeni gözlemciler başlatır (gözlem `perf()` ilk çağrıldığında başlar; LCP ve
CLS'yi yakalamak için erken, örneğin uygulama başlarken çağırın). Vital'ler reaktiftir: `perf().vital("lcp")`
`{ value, rating }` döner, ölçülene kadar `undefined`. Dereceler Google'ın sınırlarını izler: good,
needs-improvement, poor.

## Parametreler

- `config.keep` — `measures()`'ın tuttuğu tamamlanmış ölçüm sayısı; eskiler düşer. Varsayılan `50`.
- `config.prefix` — tarayıcı zaman çizelgesine yazılan işaret ve ölçüm adlarının önüne gelen metin; bulmayı kolaylaştırır.
  Varsayılan `"m:"`.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { configurePerf, perf, logger } from "march/managers";

configurePerf({ keep: 200, prefix: "shop:" });

const p = perf(); // start observing early
p.onReport((m) => logger().child("perf").info(m.name, { ...m })); // every vital update and measure

const users = await p.time("load users", () => fetch("/api/users").then((r) => r.json()));
```

## Sık yapılan hatalar

- `perf()`'i geç çağırmak (sayfa yüklendikten sonra): olup bitmiş vital'ler kaçar.
- Çalışırken yeniden yapılandırmak: o ana kadar toplanan vital'ler atılır.
