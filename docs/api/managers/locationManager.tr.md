`locationManager`, `locator()`'ın arkasındaki yönetici nesnesidir. Tek konum örneğini ve yapılandırmasını tutar. Uygulama
kodu `locator()`, `configureLocation()` ve `disposeLocation()` kullanır; `locationManager`, yöneticinin kendisine ihtiyaç
duyan kod içindir.

## Ne zaman kullanılır

- Konum almak, izlemek ya da ölçmek için: `locator()`.
- Varsayılanları (`highAccuracy`, `timeout`, `maxAge`) değiştirmek için: `configureLocation({ highAccuracy: true })`.
- Yöneticiyi oluşturmadan hakkında soru sormak için: `locationManager.alive()` ve `locationManager.config()`.

## Nasıl çalışır

`defineManager("location", ...)` ile üretilmiş bir `Manager<Locator, LocationConfig>`'tir:

- `name` — `"location"`; olaylar `location:position` (`{ lat, lng, accuracy }`), `location:error`
  (`{ status, message }`), `location:watch`, `location:stop` ile `location:start` / `location:dispose`'tur.
- `get()` — örnek. Oluşturmak tarayıcıdan bir şey istemez; yalnızca `locate()` ve `watch()` ister.
- `alive()` — örnek varken `true`.
- `configure(partial)` — seçenekleri birleştirir ve canlı örneği kapatır. Kapatmak her izlemeyi durdurur ve son konumu
  unutturur; bu yüzden başlamadan önce yapılandırın.
- `config()` — seçenekler (varsayılanlar: `highAccuracy` false, `timeout` 15 000, `maxAge` 60 000). `dispose()` —
  izlemeyi durdurur ve örneği unutur.

## Örnek

```ts
import { locationManager, configureLocation, locator, onManager } from "march/managers";

configureLocation({ highAccuracy: true, timeout: 8000 });

locationManager.alive();   // false: no request has been made
locator();                 // creates the manager only
locationManager.config();  // { highAccuracy: true, timeout: 8000, maxAge: 60000 }

onManager("location:position", (m) => console.log("moved", m.detail));
```

## Sık yapılan hatalar

- Bir `watch()` sürerken yeniden yapılandırmak: izleme durur ve konum sıfırlanır.
- `locationManager.get()`'ın izin isteyeceğini beklemek. İstemez; `locate()` ve `watch()` ister.
