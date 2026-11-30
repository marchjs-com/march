`zoneRects(r, header?)`, bir grubun dikdörtgenini bir sekmenin bırakılabileceği **beş bırakma bölgesine** böler: `left`,
`right`, `top`, `bottom` ve `center`. Kenar bölgesi paneli grubun yanına yerleştirir (yeni bölme), `center` sekme olarak
ekler. `hitTest` aynı dikdörtgenleri kullanır; yani `zoneRects` ile çizdiğin, bırakmanın yapacağıdır.

## Ne zaman kullanılır

Kendi sürükleme arayüzünün bırakma önizlemesini ya da vurgusunu çizmek ya da bölge mantığını sınamak için. Başlık alanı
bölgelere dahil değildir (orası sekme çubuğudur).

## Parametreler

- `r`: grubun `Rect`'i (`rects.groups[id]`).
- `header`: üstte atlanacak sekme çubuğu yüksekliği (varsayılan `METRICS.header`, 33).

## Dönüş değeri

`Record<Zone, Rect>`. Başlığın altında `left` ve `right`, genişliğin dış çeyrekleridir (tam yükseklik). `top` ve `bottom`
aradaki genişlikte yüksekliğin üst ve alt çeyreğidir. `center` iki yönde de orta yarıdır. Bölgeler çakışmaz.

## Örnek

```ts
import { zoneRects, computeRects } from "march/app-ui";

const rects = computeRects(layout, { x: 8, y: 8, w: 1000, h: 600 });
const [id, r] = Object.entries(rects.groups)[0]!;
const zones = zoneRects(r);
// For r = { x: 0, y: 0, w: 400, h: 333 }: left is { x: 0, y: 33, w: 100, h: 300 }.
highlight(zones.left);
```

## Sık yapılan hatalar

- Bölgeleri dikdörtgenin tamamı için kullanmak: üstteki `header` piksel bölgelerde yoktur.
- `hitTest`/`computeRects`'te kullanılandan farklı `header` vermek.
