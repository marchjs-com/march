`installThrottle()`, `setThrottle()` ile verilen ağ profilinin işe yaraması için sayfanın `fetch` ve `XMLHttpRequest`
işlevlerini sarar. Çağrılana kadar profil bellekte duran bir sayıdan ibarettir: istekler tam hızda çalışmaya devam
eder. Ekrandaki bir `<NetworkThrottle />` bunu senin yerine çağırır ve kaldırılınca geri alır; paneli göstermeden
sınırlayıcı istediğinde (testler, gizli bir geliştirici menüsü) kendin çağırırsın.

## Ne zaman kullanılır

- `setThrottle()`'ı koddan kullanıyorsun ve ekranda `<NetworkThrottle />` yok.
- Bir test, bir senaryo için yavaş ya da çevrimdışı bir ağa ihtiyaç duyuyor.

Panel ekrandaysa buna gerek yok.

## Nasıl çalışır

İlk çağrı `globalThis.fetch`'i ve `XMLHttpRequest`'in `open` / `send` metotlarını değiştirir. Yeni işlev her istekte
yavaşlatılıp yavaşlatılmayacağına bakar: `throttleBypass()` içinde değil, profil bir şeyi sınırlıyor ve çağrı
`setThrottleScope()` ile verilen kapsamın içinde (kapsam yoksa her çağrı). Evetse istek `throttledFetch`'ten (gecikme
artı yükleme süresi kadar bekler, sonra gövdeyi gelen hızla akıtır) ya da XHR karşılığından geçer; hayırsa gerçek
işleve dokunulmadan gider. İstekler `throttleRequests()` için kaydedilir.

Kurulumlar sayılır. İki kez çağırmak bir kez sarar; gerçek işlevler ancak dönen her kaldırma işlevi çağrıldığında geri
gelir. Her kaldırma işlevi birden çok kez çağrılabilir, zararı yoktur.

## Dönüş değeri

Bir kaldırma işlevi `() => void`.

## Örnek

```ts
import { installThrottle, setThrottle, throttleRequests } from "march/ui";

const uninstall = installThrottle();
setThrottle({ latency: 800, down: 1000 });
await fetch("/api/items");                      // takes at least 800 ms
console.log(throttleRequests().at(-1)?.status); // 200
uninstall();                                    // fetch is the browser's again
```

## Sık yapılan hatalar

- Bir testte kaldırma işlevini hiç çağırmamak: sonraki test hâlâ sarılmış bir `fetch` ile başlar.
- Görsellerin, stil dosyalarının ve yazı tiplerinin yavaşlamasını beklemek: yalnız `fetch`, `XMLHttpRequest` ve
  modül / parça yükleyicileri (`throttledImport`, `throttledLoad`) kapsanır.
- Kurulumdan sonra `fetch`'i değiştirmek (sahte yanıt kütüphanesi): senin işlevin devralır ve sınırlayıcı devre dışı
  kalır.
