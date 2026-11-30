`read(v)`, ya düz bir değer ya da canlı bir değer (sinyal, computed, derleyici getter'ı) olabilen bir şeyin güncel
değerini verir. `v` canlıysa onu çağırır ve sonucu döndürür; değilse `v`'yi olduğu gibi verir. Böylece bir fonksiyon
`size="lg"` ile `size={$size}` ifadelerini aynı satırla karşılayabilir.

## Ne zaman kullanılır

- TypeScript'te `T | (() => T)` türünde prop alan ve ikisiyle de çalışması gereken bir yardımcı ya da bileşen yazarken.
- Çağıranın sabit mi sinyal mi verdiğini önceden bilmediğinde: `read(props.size) ?? "md"`.
- Hep sinyal olduğunu bildiğin bir değer için `read` gerekmez, doğrudan çağır: `count()`.

JSX dosyalarında çoğu zaman gerekmez: prop'lar getter'dır, `props.size` zaten güncel değeri verir.

## Nasıl çalışır

`read`, `isReactive(v)`'ye bakar (sinyaller, computed'lar ve `reactive` ile etiketlenmiş fonksiyonlar için doğrudur) ve
doğruysa fonksiyonu çağırır. **Düz fonksiyon** canlı sayılmaz; bu yüzden `read(() => 1)` `1` değil fonksiyonun kendisini
verir. Böylece olay işleyicileri ve çizim geri çağrıları kazara çağrılmaz. Çağrı o an çalışan şeyin (effect,
bağlama, `computed`) içinde olduğundan, bir sinyali `read` ile okumak o kodu `count()` yazmışsın gibi aboneye çevirir.
Olay işleyicisinde ya da bileşenin en üstünde çağırırsan değeri yalnızca bir kez döndürür.

## Parametreler

- `v` (`T | (() => T)`): bir değer ya da canlı bir erişimci.

## Dönüş değeri

`T`: değerin kendisi ya da erişimcinin çağrılmasıyla çıkan sonuç.

## Örnek

```tsx
import { read, signal, computed, type Accessor } from "march";

type MaybeLive<T> = T | Accessor<T>;

// a helper that accepts a number or a signal of a number
function clamp(value: MaybeLive<number>, max: MaybeLive<number>): number {
  return Math.min(read(value), read(max));
}

const $n = signal(120);
clamp(80, 100);        // 80
clamp($n, 100);        // 100 (reads the signal)
const capped = computed(() => clamp($n, 100));   // re-evaluates when $n changes
$n.set(40);
capped();              // 40
```

## Sık yapılan hatalar

- Düz bir ok fonksiyonu verip çağrılmasını beklemek: `read(() => 5)` fonksiyonun kendisini döndürür. `reactive(...)` ile
  etiketle ya da sinyal / `computed` kullan.
- `read(x)`'i kurulumda bir kez çağırıp sonucu saklamak: bu bir anlık görüntüdür. Canlı kalmak için değerin kullanıldığı
  yerde (JSX, `computed`, `effect` içinde) çağır.
- Her zaman sinyal olan bir değerde kullanmak: doğrudan `x()` çağır; `read` "ikisinden biri" durumu içindir.
