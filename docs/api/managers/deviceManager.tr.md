`deviceManager`, `device()`'ın arkasındaki tutamaktır: `defineManager`'ın cihaz servisi için ürettiği nesne. Günlük
kullanımda bir şeyleri okumak için `device()` çağırırsın; servisin kendisini yönetmek gerektiğinde `deviceManager`'a
uzanırsın: yapılandırmaya bakmak, başlayıp başlamadığını görmek, yeniden başlatmak ya da bir testte kapatmak.

## Ne zaman kullanılır

- Neyin zayıf cihaz sayılacağını okumak ya da değiştirmek: `deviceManager.config()`,
  `deviceManager.configure({ lowMemory: 4 })` (`configureDevice` ile aynı).
- Servisi başlatmadan başlayıp başlamadığını öğrenmek: `deviceManager.alive()`.
- Dinleyicilerini durdurmak (`deviceManager.dispose()`, `disposeDevice()` ile aynı).
- Cihaz bilgisini okumak için: **device()** — `deviceManager.get()` ile aynıdır.

## Nasıl çalışır

`name` değeri `"device"` olan bir `Manager<Device, DeviceConfig>`'dir:

- `get()` `Device`'ı döndürür (ilk çağrıda kurulur, `device()` ile aynı).
- `alive()` ilk `get()`'ten sonra, `dispose()` ya da `configure()`'a kadar true'dur.
- `config()` `{ lowMemory, lowCores }` döndürür: `lowEnd()` bu sınırların eşitinde ya da altında true olur
  (varsayılanlar 2 GB ve 2 çekirdek).
- `configure(kısmi)` yapılandırmaya birleştirir ve canlı örneği dispose eder; sonraki `device()` çağrısı yeni
  sınırlarla yeni örnek kurar. Bu yüzden açılışta yapılandır. Cihaz yöneticisinin kendi durumu azdır, ama eski örnekten
  tuttuğun her şey (bir `network()` erişicisi, bir pil okuması) dispose edilmiş örneğe aittir: yeniden `device()` iste.
- `dispose()` bağlantı, çözünürlük ve pil dinleyicilerini kaldırır, özellik önbelleğini temizler.

## Örnek

```ts
import { device, deviceManager } from "march/managers";

// our users are on cheap phones: be stricter about what "low end" means
deviceManager.configure({ lowMemory: 4, lowCores: 4 });

console.log(deviceManager.config());   // { lowMemory: 4, lowCores: 4 }
console.log(deviceManager.alive());    // false: nothing has read device() yet

const heavy = !device().lowEnd();      // starts the manager
console.log(deviceManager.alive());    // true

// in a test, start clean
deviceManager.dispose();
```

## Sık yapılan hatalar

- `device()` daha okunaklıyken `deviceManager.get()` yazmak; ikisi aynıdır, kısa olanı seç.
- Bileşenler `lowEnd()`'i okuduktan sonra yapılandırmak: onlar yeniden okuyana kadar eski sınırlarla hesaplanmış
  değeri tutar.
- `dispose()`'un kalıcı olmasını beklemek: sonraki `device()` çağrısı servisi yeniden başlatır.
