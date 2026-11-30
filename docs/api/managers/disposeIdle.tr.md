`disposeIdle()` boşta (idle) yöneticisini kapatır. Yönetici fare, klavye, tekerlek, dokunma ve kaydırmayı izler ve `timeout` ms
boyunca hiçbiri olmazsa `idle().idle()` değerini true yapar. `disposeIdle()` dinleyicilerini ve zamanlayıcısını kaldırır,
her geri çağırmayı unutur. Bir şey döndürmez.

## Ne zaman kullanılır

- Test temizliği (sahte zamanlayıcılarla bir testten kalan zamanlayıcı sonraki testte tetiklenebilir).
- Kullanıcı çıkış yapınca "oturum bitmek üzere" mantığını bırakmak.
- `timeout`, `events`, `throttle` ya da `hiddenIsIdle` değiştirmek: **configureIdle** senin yerine dispose eder.

## Nasıl çalışır

Bekleyen zamanlayıcıyı temizler, belgeden etkinlik dinleyicilerini (varsayılan: `pointerdown`, `pointermove`, `keydown`,
`wheel`, `touchstart`, `scroll`, `focusin`) ve `visibilitychange` dinleyicisini kaldırır, `onIdle`, `onActive` ve
`onActivity` geri çağırma kümelerini boşaltır. Durum taşınmaz: sonraki `idle()` "aktif" ve taze geri sayımlı yeni bir
örnek başlatır. Geri çağırmalar atıldığı için onları kaydeden her şey (Session ve Presence, Idle üzerine kuruludur) yeniden
kaydetmelidir. Presence yöneticiyi erişici üzerinden okuduğu için yeniyi izler.

## Örnek

```ts
import { idle, configureIdle, disposeIdle } from "march/managers";

configureIdle({ timeout: 5 * 60_000 });
idle().onIdle(() => lockScreen());
console.log(idle().idle());           // false

disposeIdle();                        // the countdown stops, lockScreen will not be called

idle().onIdle(() => lockScreen());    // register again on the new instance
```

## Sık yapılan hatalar

- Geri çağırmaların yeniden yapılandırmadan sonra yaşayacağını sanmak: yapılandırdıktan sonra kaydet.
- Kullanıcı "boştayken" dispose etmek: yeni örnek aktif başlar, boşta durumunu miras almaz.
