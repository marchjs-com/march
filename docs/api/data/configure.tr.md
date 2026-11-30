`configure(options)`, March veri katmanının **genel varsayılanlarını** değiştirir: her `query()` ve `mutation()`'ın, aksini
söylemedikçe kullandığı ayarlar. Açılışta bir kez çağırarak tüm uygulama için kaç kez yeniden deneneceğini, verinin ne
kadar taze sayılacağını ve hatalarda ne yapılacağını belirlersin.

## Ne zaman kullanılır

- Uygulama genelinde davranış: her başarısız istek için bildirim, otomatik yeniden deneme yok, odakta her zaman yeniden çekme.
- **Tek** bir sorgu ya da mutasyon için davranış: aynı seçeneği (`retry`, `staleTime`, `refetchOnFocus`, `onError`) o
  çağrının seçeneklerine ver; varsayılanlara üstün gelir.

## Nasıl çalışır

Verilen anahtarları ortak bir nesneye birleştirir (`Object.assign`); vermediğin anahtarlar değerini korur. Varsayılanlar bir
sorgu çalışırken okunur; bu yüzden ilk sorgudan **önce** çağır.

- `retry` — başarısız istekten sonra ek deneme sayısı. Varsayılan `2`.
- `retryDelay` — ilk yeniden denemeden önce ms cinsinden bekleme; her seferinde iki katına çıkar (300, 600, 1200 …).
  Varsayılan `300`.
- `staleTime` — önbellekteki sonucun kaç ms taze sayılacağı: taze iken istek yapılmadan gösterilir. Varsayılan `0`
  (arka planda her zaman yeniden çek).
- `cacheTime` — önbellekteki veri bundan eskiyse ve hiçbir bağlı sorgu onu kullanmıyorsa ne kadar (ms) tutulacağı
  (varsayılan 5 dakika). Böyle girdiler sonraki istekten önce silinir; ekrandaki bir sorgunun gösterdiği veri ve süren
  istekler korunur. `clearCache()` ve `invalidate()` girdileri hemen siler.
- `refetchOnFocus` — pencere odağı geri alınca ya da sekme görünür olunca yeniden çekme. Varsayılan `true`.
- `isRetryable` — yerleşik kuralın yerine geçen `(error) => boolean`. Yerleşik kural ağ hatalarını (`TypeError`), HTTP 408,
  429 ve 5xx'i ve `transient: true` işaretli hataları yeniden dener; iptal edilmiş isteği asla.
- `onError` — bir sorgu ya da mutasyon başarısız olduğunda ve kendi `onError`'ı yoksa çağrılan `(error, vars?) => void`.

## Parametreler

- `options` — kısmi bir `DataDefaults` nesnesi.

## Örnek

```ts
import { configure } from "march/data";
import { toast } from "march/ui";

// call once, before the first query()
configure({
  retry: 1,                     // one retry is enough for our API
  staleTime: 30_000,            // data younger than 30 s is not refetched
  refetchOnFocus: false,
  onError: (e) => toast.error(e instanceof Error ? e.message : "Request failed"),
});
```

## Sık yapılan hatalar

- Sorgular çalıştıktan sonra çağırmak: eski varsayılanları zaten okumuşlardır.
- `cacheTime` ile `staleTime`'ı karıştırmak: `staleTime` verinin ne zaman yeniden çekileceğini, `cacheTime` kullanılmayan
  verinin ne zaman atılacağını belirler.
- Tekrarlanması güvenli olmayan bir mutasyon için `retry` ayarlamak: mutasyonlar yeniden denemez.
