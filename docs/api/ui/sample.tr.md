`sample(model, t)` bütün bir `TimelineModel`'i `t` anında (ms) değerlendirir ve değerleri hedefe göre gruplayarak döndürür:
`{ logo: { x: 12, opacity: 0.4 }, tagline: { scale: 0.8 } }`. Her iz için `sampleTrack`'i çağırır ve sonucu `target` ve
`prop` altına yazar. `KeyframeTimeline` önizleme sahnesini boyamak için bunu her karede çağırır; aynı sayıları
düzenleyicinin dışında istediğinde sen de çağırırsın: bir canvas'ı, bir WebGL nesnesini ya da bir testi sürmek için.

## Parametreler ve sonuç

- `model` — `{ duration, tracks }`. Yalnızca `tracks` okunur; `duration` `t`'yi kırpmaz.
- `t` — ms cinsinden zaman.
- `Record<target, Partial<Record<TimelineProp, number>>>` döndürür. Bir hedef, en az bir iz onu adlandırıyorsa görünür ve
  yalnızca izi olan özellikleri taşır. İzi olmayan özellik yoktur (`0` değil); kendi varsayılanını uygula ya da
  nesneyi bunu yapan `targetVars`'a ver.
- İki iz aynı `target` ve `prop`'a sahipse listede sonraki kazanır.

## Örnek

```ts
import { sample, targetVars, type TimelineModel } from "march/ui";

const model: TimelineModel = {
  duration: 1000,
  tracks: [
    { id: "a", target: "logo", prop: "x", keys: [{ at: 0, value: 0 }, { at: 1000, value: 100, easing: "linear" }] },
    { id: "b", target: "logo", prop: "opacity", keys: [{ at: 0, value: 0 }, { at: 500, value: 1, easing: "linear" }] },
  ],
};

const now = sample(model, 250);
// now.logo → { x: 25, opacity: 0.5 }
const vars = targetVars(now.logo ?? {}); // CSS variables for an element
```

## Dikkat edilecekler

- `t` süreyle sınırlı değildir: son anahtar kareden sonraki bir zaman son değerleri döndürür.
- Düz sayılar döndürür; birim ve CSS `targetVars`'ın işidir.
- Her çağrıda yeni bir nesne üretir. Animasyon karesi başına bir kez çağırmak sorun değildir; her piksel için çağırma.
