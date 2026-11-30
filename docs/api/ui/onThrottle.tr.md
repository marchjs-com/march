`onThrottle(fn)`, sınırlayıcıya abone olur. Bir şey değiştiğinde işlevin argümansız çağrılır: ağ profili
(`setThrottle`) ya da istek listesi (bir istek başlar, ilk baytını alır, veri gelir, biter ya da liste temizlenir).
`<NetworkThrottle />` göstergesini ve şelalesini bununla güncel tutar; sen de sınırlayıcının kendi görünümünü bununla
kurarsın.

## Parametreler

- `fn` — `() => void`. Hiçbir şey almaz: ihtiyacın olanı `getThrottle()` ve `throttleRequests()` ile oku.

## Dönüş değeri

Bir abonelikten çıkma işlevi. Güncelleme istemediğinde çağır. Dinleyici bir bileşen sahibine bağlanmaz; bu yüzden bir
bileşenin içinde `onCleanup(onThrottle(...))` ile kaydet.

## Nasıl çalışır

Bildirimler eşzamanlıdır ve sık olabilir: bir gövde akarken her 8 KB'lık parça bildirim yapar. İşin pahalıysa (bir
tablo çizmek) panelin yaptığı gibi toplu çalış: bir değişiklik olduğunu hatırla ve en fazla birkaç on milisaniyede bir
güncelle.

## Örnek

```tsx
import { onCleanup } from "march";
import { onThrottle, throttleRequests, getThrottle, throttleLabel } from "march/ui";

function NetStatus() {
  let $label = throttleLabel(getThrottle());
  let $count = throttleRequests().length;
  // Update two signals on every change; unsubscribe when this component goes away
  onCleanup(onThrottle(() => {
    $label = throttleLabel(getThrottle());
    $count = throttleRequests().length;
  }));
  return <small>{$label} · {$count} requests</small>;
}
```

## Sık yapılan hatalar

- Abonelikten çıkmamak: kapanış sayfa yaşadığı sürece bellekte kalır.
- Dinleyicinin içinde korumasız `setThrottle()` çağırmak: yeniden bildirim yapar ve döngüye girer.
