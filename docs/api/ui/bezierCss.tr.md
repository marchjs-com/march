`bezierCss(b)`, bir cubic-bezier yumuşatma eğrisinin dört sayısını, `[x1, y1, x2, y2]`, CSS dizgisi
`cubic-bezier(x1, y1, x2, y2)` hâline getirir. **EasingCurveEditor**'ın kullandığı çiftin yazma yarısıdır; okuma
yarısı `parseBezier`'dır. Bir eğriyi sayı olarak tutuyorsan (kendi düzenleyicinden, bir tasarım belirteci dosyasından
ya da bir hesaplamadan) ve CSS `transition-timing-function`, `animate()` ya da `defineEasing` için bir değer
gerekiyorsa kullan.

## Parametreler

- `b` — `[x1, y1, x2, y2]` biçiminde bir `Bezier` dizisi. Sayılar yuvarlama dışında verildiği gibi yazılır; hiçbir şey
  sınırlanmaz. CSS'in istediği gibi x1 ve x2'yi 0–1 arasında kendin tut.

## Dönüş değeri

Sıkışık biçimde bir dizgi: her sayı üç ondalığa yuvarlanır, baştaki sıfır atılır (`0.34` → `.34`, `-0.5` → `-.5`),
tam sayılar ondalıksız yazılır ve aralarına `", "` konur. Örneğin `[0.25, 0.1, 0.25, 1]`,
`"cubic-bezier(.25, .1, .25, 1)"` verir. Bu, EasingCurveEditor'ın `value`'ya yazdığı biçimin aynısıdır; iki kaynaktan
gelen değerler dizgi olarak eşit çıkar.

## Örnek

```ts
import { bezierCss, parseBezier, EASING_PRESETS } from "march/ui";
import { animate } from "march/motion";

// a slightly softer version of the engine's "out" curve
const out = EASING_PRESETS.find((p) => p.name === "out")!.value;   // [0.33, 1, 0.68, 1]
const soft = bezierCss([out[0], out[1] * 0.9, out[2], out[3]]);  // "cubic-bezier(.33, .9, .68, 1)"

const panel = document.querySelector(".panel") as HTMLElement;
animate(panel, { opacity: [0, 1] }, { duration: 300, easing: soft });
panel.style.transition = `transform 250ms ${soft}`;

// round trip: the same numbers come back
parseBezier(soft); // [0.33, 0.9, 0.68, 1]
```

## Sık yapılan hatalar

- Üç ondalıktan fazlasını beklemek: `0.12345`, `.123` olarak yazılır. Bu, hareket içinde gözün ayırt edebileceğinden
  daha incedir.
- 0–1 dışında x değerleri vermek: dizgi üretilir ama tarayıcılar böyle bir `cubic-bezier()`'i CSS'te reddeder. x'i
  sınırlayan `parseBezier`'dan geçir ya da önce kendin sınırla.
- Dizgiyi şablon metniyle elle kurmak: boşluklar ve sıfırların yazımı düzenleyicinin yazdığından farklı olur, eşit
  eğriler artık eşit görünmez.
