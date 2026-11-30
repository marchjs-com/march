`disposeLocation()` konum yöneticisini kapatır. Konum yöneticisi kullanıcının konumunu sinyal olarak verir ve tarayıcıya
yalnızca `locate()` ya da `watch()` çağırdığında sorar. `disposeLocation()` çalışan izlemeyi durdurur ve son konumu
unutur. Bir şey döndürmez.

## Ne zaman kullanılır

- "Beni takip et" ekranını kalıcı bitirmek: GPS durur, pil tasarrufu sağlar.
- Taklit edilmiş `navigator.geolocation` ile test temizliği.
- `highAccuracy`, `timeout` ya da `maxAge` değiştirmek: **configureLocation** senin yerine dispose eder.

## Nasıl çalışır

Dispose, `stop()` ile aynıdır: izleme çalışıyorsa `clearWatch` çağırır, durumu `"idle"`'a döndürür ve `location:stop`
bildirir. Son `position()`, `error()` ve `status()` örneğin içinde yaşar, onunla birlikte gider. Tarayıcı iznini geri almaz:
kullanıcının "izin ver"i kalır, sonraki `locate()` sorusuz çalışır. Konum bekleyen bir `locate()`, tarayıcı API'si
tarafından iptal edilmez ve eski örnekte çözülür. Sonraki `locator()` çağrısı durumu `"idle"` (konum API'si yoksa
`"unsupported"`) olan yeni yönetici kurar.

## Örnek

```ts
import { locator, disposeLocation } from "march/managers";

const loc = locator();
const stop = loc.watch();             // from a click handler
console.log(loc.watching());          // true

disposeLocation();                    // GPS watch cleared

console.log(locator().position());    // null: nothing remembered
stop();                               // harmless
```

## Sık yapılan hatalar

- "İzni yeniden sor" diye çağırmak: tarayıcı seçimi tutar; kullanıcı bunu site ayarlarından değiştirir.
- Son konumun kalmasını beklemek: unutulur; uygulama ihtiyaç duyuyorsa kendin sakla.
