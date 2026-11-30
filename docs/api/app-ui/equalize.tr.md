`equalize(layout, splitId)`, bir bölmenin **açık çocuklarını eşitler**. `DockLayout`'ta ayırıcıya çift tık (odaklı
ayırıcıda Enter) budur.

## Ne zaman kullanılır

Tek bir bölme için "boyutları sıfırla" işlemi. Tüm düzeni hazır düzene döndürmek için `DockApi.reset` ya da
`presetLayout` kullan.

## Parametreler

- `layout`: `DockTree`.
- `splitId`: bir `row` ya da `col`'un id'si (`SplitterRect.split` ya da `findNode`'dan).

## Dönüş değeri

Yeni bir düzen. Açık çocuklar ağırlık toplamlarını eşit paylaşır; katlanmış çocuklar saklı ağırlıklarını korur ve eski
paylarıyla geri döner. Eşit ağırlık, eşit piksel değil: en küçük boyutlar pikselleri yine de eşitsiz kılabilir. Bilinmeyen
id ya da grup id'si için aynı `layout` döner.

## Örnek

```ts
import { equalize, computeRects } from "march/app-ui";

const rects = computeRects(layout, { x: 8, y: 8, w: 900, h: 600 });
const bar = rects.splitters[0];
const even = bar ? equalize(layout, bar.split) : layout;
```

## Sık yapılan hatalar

- Grup id'si vermek: yalnızca bölmeler eşitlenir.
- İç içe bölmelerin de eşitlenmesini beklemek: yalnızca o bölmeyi etkiler.
