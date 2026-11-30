`isRtl(el)` bir öğenin metninin sağdan sola (Arapça, İbranice, Farsça, Urduca…) akıp akmadığını söyler. Önce öğenin hesaplanmış CSS `direction` değerine bakar, yoksa üstündeki en yakın `dir` özniteliğine döner. Okuma yönü boyunca animasyon yaparken ya da konumlandırırken RTL metinde yönü aynalamak istediğinizde kullanın.

## Ne zaman kullanılır

- Kendi hareketinizi, ofsetinizi ya da simgenizi RTL metin için aynalamak: **isRtl**.
- Bir bileşenin tüm yerleşimini aynalamak: kodda kontrol etmek yerine mantıksal CSS özellikleri (`margin-inline-start`, `inset-inline`) kullanın.

## Nasıl çalışır

- `el` parametresi: bir `Element`; `null` / `undefined` verilirse `false` döner.
- Sağdan sola için `true`, soldan sağa için `false` döndürür (başka bir şey söylenmediğinde varsayılan).
- `getComputedStyle(el).direction` değerini okur (tek stil okuması); karede değil, animasyon başına bir kez çağırın. Öğe DOM'dan ayrıysa ya da stil okunamıyorsa `dir` özniteliği olan en yakın üst öğeyi `"rtl"` ile karşılaştırır.
- Metin animasyonları yönü aynalamak için bunu çağırır: **slideIn**, **tilt**, **skewIn**, **wipe**, **highlight**, **underline**, **gradientSweep** ve **strokeDraw** RTL metinde sağdan hareket eder.

## Parametreler

- `el` — denetlenecek öğe ya da `null` / `undefined` (`false` verir).

## Dönüş değeri

Metin sağdan sola akıyorsa `true`, değilse `false`.

## Örnek

```ts
import { isRtl } from "march/motion/text";

const label = document.querySelector(".tag") as HTMLElement;

// Slide the label in from the reading-start side
const sign = isRtl(label) ? -1 : 1;
label.animate(
  { transform: [`translateX(${-24 * sign}px)`, "translateX(0)"], opacity: [0, 1] },
  { duration: 400, easing: "ease-out" },
);
```

## Sık yapılan hatalar

- Henüz belgede olmayan ve `dir` özniteliği taşıyan üst öğesi bulunmayan öğede çağırmak: sonradan RTL sayfaya girse bile `false` döner. Öğe eklendikten sonra çağırın.
- Başlangıçta bir kez okuyup sonucu saklamak: dil ya da yön çalışma sırasında değişebilir; animasyon yaparken yeniden okuyun.
