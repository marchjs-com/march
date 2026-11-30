`pixelate(el, options?)` her karakteri kaba adımlarla netleştirir, düşük çözünürlüklü bir görüntü yükleniyormuş gibi:
bulanık, yüksek kontrastlı ve biraz büyük başlar, beş sıçramada keskin harfe oturur.

## Ne zaman kullanılır

- Başlık ya da istatistik için retro, oyun veya "dijital" his: **pixelate**.
- Diğer gürültülü dijital girişler: **glitch**, **decode**, **matrix**, **scramble**.
- Adım yerine yumuşak odaklanma: **blurIn**.

## Nasıl çalışır

Metin karakterlere bölünür. Her biri `filter` değerini `blur(8px) contrast(4)`'ten `blur(0px) contrast(1)`'e,
`opacity`'yi 0'dan 1'e, `transform`'u `scale(1.4)`'ten `scale(1)`'e götürür. Adımlı görünümü varsayılanlar verir: 700
ms, `"steps(5, end)"` easing (değer yumuşak değil, beş kez değişir) ve 35 ms gecikme. `filter` yüzünden yalnızca
transform kullanan efektlerden daha ağırdır (tarayıcı her karakteri yeniden boyar); kısa metinde tercih edin. Bitince
düz metin geri gelir (`keep` false); `{ out: true }` geriye doğru oynatır.

Ortak `TextOptions` verilebilir (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `out`, `iterations`, `keep`,
`essential`). Kendi `easing` değerinizi verirseniz adımlılık kalkar. Dönüş değeri `TextAnimation`'dır (`playback`,
`split`, `finished`, `replay()`, `stop()`). Azaltılmış hareket sona atlar.

## Örnek

```ts
import { pixelate } from "march/motion/text";

const score = document.querySelector<HTMLElement>(".score")!;

// Resolve from the middle outwards, in a few big steps
pixelate(score, { from: "center", easing: "steps(4, end)", duration: 900 });
```

## Sık yapılan hatalar

- Uzun paragraflarda kullanmak: yüzlerce parçada filter yavaştır. Başlık ve kısa değerlerle sınırlayın.
- `easing`'i `"out"` yapıp hâlâ piksel adımı beklemek: adımlılık yalnızca varsayılan easing'den gelir.
