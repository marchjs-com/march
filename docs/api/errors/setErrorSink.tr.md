`setErrorSink(fn)`, `emitError`'a verilen her hatayı hangi fonksiyonun alacağını seçer. March bunu senin yerine çağırır:
`errors.install()`, hata toplayıcısını besleyen bir alıcı kurar. Kendin yalnızca alt düzey hataları başka yere yönlendirmek
(bir test, özel bir toplayıcı) ya da toplamayı kapatmak için çağırırsın.

## Ne zaman kullanılır

- Testler: hataları bir diziye iten bir alıcı kur, dizi üzerinde doğrula, sonra `setErrorSink(null)` yap.
- `march/errors`'ın kurallarını ve gösterimlerini kullanmayan özel bir hata sistemi.
- Normal toplayıcıyla uygulama kodunda: kullanma. Desteklenen yol `errors.install()`'dır; sonrasında `setErrorSink`
  çağırmak toplayıcının alıcısını **değiştirir** ve `errors`, net ile WebSocket hatalarını almaz olur.

## Nasıl çalışır

Tam olarak tek bir alıcı vardır. `setErrorSink(fn)` onu saklar ve öncekinin yerine geçer; `setErrorSink(null)` kaldırır,
böylece `emitError` hiçbir şey yapmaz. Alıcı `AppError` ile eşzamanlı çağrılır ve dönüş değeri yok sayılır. Hata
fırlatan bir alıcı `emitError`'ı çağıranı bozar; bu yüzden güvenli tut. Toplayıcının alıcısını geri koymak için
`errors.install()` yeniden çağrılabilir.

## Parametreler

- `fn` — `(error: AppError) => void`, ya da alıcıyı kaldırmak için `null`.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { AppError, emitError, setErrorSink } from "march/errors";

// collect everything the network layer reports during one test
const seen: AppError[] = [];
setErrorSink((e) => { seen.push(e); });

emitError(new AppError("Timed out", { type: "timeout", source: "net" }));
console.log(seen.length, seen[0]?.type);   // 1 "timeout"

setErrorSink(null);                         // back to silence (or call errors.install() to restore the collector)
```

## Sık yapılan hatalar

- Uygulama kodunda alıcıyı değiştirip toast'ların neden kesildiğini merak etmek: toplayıcının alıcısı gitti;
  `errors.install()`'ı yeniden çağır ya da alıcından `errors.capture(e)` ile ilet.
- Testten sonra `setErrorSink(null)` demeyi unutmak: sonraki testler artıkları görür.
- Alıcıya yavaş ya da hata fırlatan kod koymak: hatayı bildirenin içinde çalışır.
