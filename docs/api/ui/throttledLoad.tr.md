`throttledLoad(fn, info?, bytes?)`, tembel bir parçanın yavaşlatılmış ağda o boyuttaki bir dosyanın alacağı süre kadar
beklemesini sağlar. Bir yükleme çalıştırıcısı biçimindedir; `setLoadRunner` ile March'ın tembel yüklemesine takarsın.
Sonrasında her `lazy()` parçası ve yol parçası gerçek bir istek gibi bekler; böylece yükleniyor durumlarını gerçek yavaş
bir bağlantı olmadan "Yavaş 3G"de görürsün. MarchIDE önizlemesi tam olarak bunu yapar.

## Parametreler

- `fn` — `() => Promise<T>`: gerçek yükleyici (çoğunlukla `() => import("./Page.ts")`).
- `info` — tembel yüklemenin verdiği `{ key?, kind? }`: `key` şelalede görünen ad olur (varsayılan `"chunk"`).
- `bytes` — parçanın sahip olduğu varsayılan boyut, varsayılan 24 000 bayt. Bekleme `latency` artı `bytes × 8 / down` ms.

## Dönüş değeri

`fn`'in çözdüğü değerin `Promise<T>`'si; bekleyişten sonra çözülür. Profil çevrimdışıysa `fn` çalışmadan çevrimdışı
`TypeError` ile reddeder ve hata kaydedilir.

Sınırlayıcı atlanmışsa (`throttleBypass`), hiç sınır yoksa ya da çağıran sınırlayıcının kapsamı (`setThrottleScope`) dışındaysa
`throttledFetch` gibi yalnızca `fn()` döndürür.

## Örnek

```ts
import { setLoadRunner } from "march/lazy";
import { throttledLoad, setThrottle } from "march/ui";

setThrottle({ down: 400, up: 400, latency: 2000 });          // "Slow 3G"
// Every lazy chunk now waits ~2 s + 24 kB at 400 kbit/s before it loads
setLoadRunner((fn, info) => throttledLoad(fn, info));

// Pretend a big chunk: 300 kB
setLoadRunner((fn, info) => throttledLoad(fn, info, 300_000));
```

## Sık yapılan hatalar

- Bir çalıştırıcı atayıp hiç kaldırmamak: `setLoadRunner(null)` normal yükleyiciyi geri getirir.
- Gerçek boyut beklemek: parçanın gerçek boyutu burada bilinmez, `bytes` yalnızca bir tahmindir.
