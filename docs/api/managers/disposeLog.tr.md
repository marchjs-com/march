`disposeLog()` günlük (log) yöneticisini kapatır. Günlükçü, seviyeli kayıtları (debug, info, warn, error) taşıyıcılara
(transport) yazar: konsol, paneller için bellekteki liste, sunucuya toplu beacon. `disposeLog()` hata yakalamayı durdurur
ve taşıyıcıları dispose eder. Bir şey döndürmez.

## Ne zaman kullanılır

- Uygulama kapanmadan önce bekleyen son kayıtları göndermek ve durmak (`beaconTransport` dispose'ta boşaltır).
- Test temizliği; özellikle pencerede `error` ve `unhandledrejection` dinleyen `captureErrors: true` ile.
- `level`, `transports`, `redact` ya da `captureErrors` değiştirmek: **configureLog** senin yerine dispose eder.

## Nasıl çalışır

Pencere `error` ve `unhandledrejection` dinleyicilerini kaldırır ve her taşıyıcının `dispose()`'unu çağırır.
`beaconTransport` için bu, bekleyen kayıtların son bir kez boşaltılması (`allow` fonksiyonu evet derse; yoksa atılırlar) ve
`visibilitychange` dinleyicisinin kaldırılması demektir. `consoleTransport` ve `memoryTransport`'ın dispose'u yoktur;
`memoryTransport`'un tuttuğu kayıtlar o taşıyıcı nesnesinde kalır. Sonraki `logger()` çağrısı aynı yapılandırmadan yeni bir
merkez kurar ve **aynı taşıyıcı nesnelerini yeniden kullanır**: dispose edilmiş bir beacon taşıyıcısı, sekme gizlenince
boşaltma dinleyicisini kaybetmiştir; bu yüzden yeniden yapılandırırken `configureLog`'a yeni taşıyıcılar ver.

## Örnek

```ts
import { logger, configureLog, disposeLog, consoleTransport, beaconTransport } from "march/managers";

configureLog({ transports: [consoleTransport(), beaconTransport("/log", { minLevel: "error" })] });
logger().error("payment failed", { orderId: 42 });

addEventListener("pagehide", () => disposeLog());   // flush what is queued
```

## Sık yapılan hatalar

- Dispose edilmiş bir beacon taşıyıcısının sonraki `logger()` sonrası yeni gibi davranmasını beklemek: yeni taşıyıcılar kur.
- Dispose sonrası `logger()` çağırıp eski alt günlükçülerin (child) çalıştığını varsaymak: eski merkezin ayarlarına yazarlar;
  `logger().child(...)`'ı yeniden çağır.
