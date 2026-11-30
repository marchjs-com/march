`clipFrames(options)` bir clip-path açılışının iki anahtar karesini döndürür: `[{ clipPath: gizli }, { clipPath: görünür }]`;
`hide: true` ile tersi. `clipReveal` ve sayfa geçişlerinin ortak anahtar kare üreticisidir. Açılışı kendi yönettiğiniz bir
animasyonun içinde istediğinizde kullanın: `animate` ile, bir timeline adımında, `defineMotion({ keyframes })` ile ya da
metinleri CSS'e kopyalayarak.

## Ne zaman kullanılır

- Tek bir öğede açılışı oynatıp bitirmek: **clipReveal** (bu fonksiyonu ve `animate`'i sizin için çağırır).
- Açılışı aynı animasyonda başka özelliklerle birleştirmek ya da bir timeline'da yeniden kullanmak: **clipFrames**; sonra iki
  kareye ek özellikler ekleyin.
- Yalnızca belirli bir ilerlemedeki değer: **clipAt**.

## Nasıl çalışır

`clipAt(0, options)` ve `clipAt(1, options)` çağırır ve ikisini iki anahtar kareye sarar. Dönen şekil metinleri iki uçta aynı
yapıdadır; bu yüzden tarayıcı bunları yerel olarak, ana iş parçacığında ara değerler (clip-path yalnız-compositor bir özellik
değildir; bu yüzden büyük öğelerde kısa açılışlar en iyisidir).

- `hide` yokken: ilk kare gizli, son kare görünür (açılış).
- `hide: true` ile: önce görünür, sonra gizli.
- Öğenin metin yönünü okumaz. Sağdan-sola düzenlerde `"wipe"` şekilleri için `rtl: true` verin.

## Parametreler ve dönüş

`options`, bir `ClipOptions` nesnesidir (`shape`, `origin`, `from`, `count`, `vertical`, `radius`, `rtl`; bkz. `clipAt`) ve
ek olarak `hide`. Dönüş: `Keyframe[]`.

## Örnek

```ts
import { animate, clipFrames } from "march/motion";

// A reveal that also fades in: add opacity to the two frames
const [from, to] = clipFrames({ shape: "diamond", origin: { x: 50, y: 40 } });
animate(hero, [{ ...from, opacity: 0 }, { ...to, opacity: 1 }], {
  duration: 800,
  easing: "out",
  fill: "backwards",
});
```

## Sık yapılan hatalar

- Animasyonu geciktirirken `fill: "backwards"` (ya da `"both"`) vermeyi unutmak: gecikme sırasında öğe gizli değil görünür.
- `hide: true` kullanıp `fill: "forwards"` vermemek: animasyon bitince kırpma kalkar ve öğe yeniden görünür.
- Sonucu daha sonra farklı bir şekille kullanmak: iki ucu aynı çağrıdan alın.
