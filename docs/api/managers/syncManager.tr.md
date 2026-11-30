`syncManager`, sync yöneticisinin kendisinin tutamacıdır: `sync()`, `configureSync()` ve `disposeSync()`'in arkasındaki
tembel oluşturulan tekil nesne. Kuyruğa değil, yaşam döngüsüne (çalışıyor mu, seçenekleri neler) ihtiyacın olduğunda
kullan.

## Ne zaman kullanılır

- Kuyruğa dokunmadan önce `alive()` denetlemek; böylece bir durum rozeti sırf var olduğu için yöneticiyi (ve eski
  öğelerin gönderilmesini) başlatmaz.
- Çalışma zamanında seçenek değiştirmek: `syncManager.configure({ retry: { count: 3 } })`.
- Yeniden başlatmayı izlemesi gereken kod: `get()` bir sürüm sinyalini okur, bu yüzden `syncManager.get()` çağıran bir
  etki `configure()` ya da `dispose()` sonrasında yeniden çalışır.
- Yazmaları kuyruğa almak için `sync()` kullan.

## Nasıl çalışır

Yönetici bir ayar (varsayılanlar: uygulamanın `net`'i, `storageKey: "m.sync"`, retry `{ delay: 1000, factor: 2, max:
60000, count: 8 }`, `timeout: 15000`) ve en fazla bir canlı `Sync` örneği tutar. `get()` onu ilk çağrıda kendi reaktif
kökünde oluşturur; örnek saklı kuyruğu yükler ve çevrimiçiyse göndermeye başlar. `configure(kısmi)` seçenekleri birleştirir
(`retry` nesnesi birleştirilmez, bütünüyle değiştirilir) ve canlı örneği kapatır; öğeler `localStorage`'da kalır, sonraki
`get()` onları yeniden alır. `dispose()` yeniden deneme zamanlayıcısını ve çevrimiçi izleyicisini durdurur; kuyruğu
temizlemez. Başlatma ve kapatma `sync:start` ve `sync:dispose` olarak bildirilir.

## Dönüş değeri

`{ name: "sync", get(), alive(), configure(kısmi), config(), dispose() }`.

## Örnek

```ts
import { syncManager, sync } from "march/managers";

// Give up sooner in a kiosk app, and keep nothing on disk
syncManager.configure({ storageKey: null, retry: { delay: 500, factor: 2, max: 5000, count: 4 } });

// A status dot that does not start the manager by itself
const hasOutbox = (): boolean => syncManager.alive() && sync().pending() > 0;
```

## Sık yapılan hatalar

- Kısmi bir `retry` vermek (`{ count: 3 }`): nesne bütünüyle değiştirilir, `delay`, `factor` ve `max` `undefined` olur.
  Dört alanı da ver.
- `configure()` çağırıp kuyruğun boşalmasını beklemek: bunu yalnız `sync().clear()` yapar.
