`computeRects(layout, area, opts?)`, bir düzen ağacını **piksele** çevirir. Çalışma alanının kullanabileceği kutu verilince
her açık grubun, her katlanmış şeridin, açık komşular arasındaki her ayırıcının dikdörtgenini ve her bölmenin piksel
boyutunu hesaplar. Saftır (DOM yok); testte ve sunucuda çalışır ve `DockLayout`'un çizdiği temeldir.

## Ne zaman kullanılır

Düzeni kendin çizerken ya da test ederken, ya da `hitTest` ve `resizeSplit` için konum gerektiğinde (ikisi de sonucunu
alır). `DockLayout` her yeniden boyutlandırma ve değişiklikte çağırır.

## Parametreler

- `layout`: `DockTree`.
- `area`: `{ x, y, w, h }` çalışma alanı kutusu, px. `DockLayout` kendi boyutundan her yanda `METRICS.inset` düşerek verir.
- `opts`: `RectOptions`: `gap`, `strip`, `header`, `edge`, `inset` (`METRICS`'i geçersiz kılar) ve panel id'sinden
  `[w, h]` en küçüklerine `mins` (varsayılan `[120, 80]`; grubun en küçüğü en büyük panelinkidir, yüksekliğe `header` eklenir).

## Dönüş değeri

`Rects`:

- `area`: verdiğin kutu.
- `groups`: açık grupların id'sinden `Rect`'ine.
- `strips`: katlanmış her çocuk için bir `StripRect`: `{ id, mode, rect, groups, panels }`. Katlanmış bir dal, panellerini
  listeleyen tek şerittir. `mode` row içinde `"vertical"`, col içinde `"horizontal"`.
- `splitters`: `{ key, split, a, b, axis, rect }`; yalnızca iki açık komşu arasında (arada katlanmış çocuk varsa ayırıcı
  olmaz). `a` ve `b`, `resizeSplit` için çocuk indeksleridir.
- `splits`: bölme id'sinden `{ axis, px, min }`: açık çocukların indekse göre pikselleri ve en küçükleri.

Yer şu sırayla alınır: boşluklar, şeritler, kalanı `allot` ağırlığa göre paylaştırır ve en küçükleri korur.

## Örnek

```ts
import { computeRects, hitTest, resizeSplit } from "march/app-ui";

const rects = computeRects(layout, { x: 8, y: 8, w: 1184, h: 684 }, { mins: { editor: [300, 200] } });
const first = rects.splitters[0];
// Drag the first splitter 40 px to the right.
const wider = first && resizeSplit(layout, first.split, first.a, first.b, 40, rects);
const hit = hitTest(rects, 400, 300);
```

## Sık yapılan hatalar

- `computeRects` ile `hitTest`/`resizeSplit`'te farklı seçenek kullanmak: aynı `Rects`'i ve aynı ölçüleri kullan.
- Büyütmenin sonucu değiştirmesini beklemek: `layout.max` çizen tarafa bırakılır; dikdörtgenler normal düzenindir.
- Negatif boyutlu `area` vermek: 0 sayılır.
