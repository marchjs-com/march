`throttleRequests()`, sınırlayıcının gördüğü isteklerin listesini döndürür: `<NetworkThrottle />` içindeki şelalenin
arkasındaki veri. Kendi istek günlüğünü yapmak, bir testte sayfanın gerçekten bir istek yaptığını doğrulamak ya da
yavaş ağda bir çağrının ne kadar sürdüğünü ölçmek için kullan.

## Dönüş değeri

`NetRequest` dizisi (salt okunur), en eski başta, en yeni sonda. Sınırlayıcı en fazla son 60 isteği tutar.

Her `NetRequest` şunları taşır: `id` (sayaç), `url`, `method` (büyük harf), `kind` (`"fetch"`, `"xhr"`, `"module"` ya
da `"chunk"`), `bytes` (şimdiye kadar alınan, gövde aktıkça artar), `up` (gönderilen bayt) ve `performance.now()`
cinsinden zamanlar: `start`, `sent` (gecikme ve yüklemeden sonra), `first` (yanıt geldi) ve `end`. `status` HTTP
durumudur ya da `"offline"` / `"failed"`; `error` başarısızlıkta `true` olur. `end`'i olmayan istek hâlâ sürüyordur.

Yalnızca gerçekten yavaşlatılan istekler kaydedilir: `throttleBypass` içindekiler, kapsam dışındaki çağrılar ve sınır
yokken yapılan tüm çağrılar kaydedilmez.

## Örnek

```ts
import { installThrottle, setThrottle, throttleRequests, clearThrottleRequests } from "march/ui";

const uninstall = installThrottle();
setThrottle({ down: 1440, up: 675, latency: 563 });   // "Fast 3G"
clearThrottleRequests();

await (await fetch("/api/feed")).text();
const last = throttleRequests().at(-1)!;
console.log(last.method, last.url, last.status, Math.round(last.end! - last.start), "ms");
uninstall();
```

## Sık yapılan hatalar

- Diziyi saklayıp büyümesini beklemek: her değişiklikte yerine yeni bir dizi konur. `throttleRequests()`'i yeniden
  çağır ya da `onThrottle()` ile abone ol.
- Hâlâ süren bir isteğin `end` değerini okumak: gövde tamamen okunana kadar `undefined`'dır (gövdeyi tüket, örneğin
  `await res.text()`).
