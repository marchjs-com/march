`resizeSplit(layout, splitId, a, b, delta, rects)`, **ayırıcıyı sürüklemektir**: bir bölmenin bir çocuğundan komşusuna
`delta` piksel aktarır ve yeni düzeni döndürür. Diğer tüm çocuklar boyutunu korur.

## Ne zaman kullanılır

Ayırıcıda fare sürüklemesi ya da klavye adımı için. `DockLayout` tutulan ayırıcının verisiyle çağırır; "bunu genişlet"
komutu için sen de çağırabilirsin.

## Parametreler

- `layout`: `DockTree`.
- `splitId`: bölmenin id'si (`SplitterRect.split`).
- `a`, `b`: ayırıcının iki yanındaki açık çocukların indeksleri (`SplitterRect.a` ve `b`).
- `delta`: `a`'ya verilecek piksel (pozitif `a`'yı büyütür, `b`'yi küçültür; negatif tersi).
- `rects`: **bu aynı düzen için** `computeRects` sonucu; güncel pikselleri ve en küçükleri tutar.

## Dönüş değeri

`a` ve `b` ağırlıkları değişmiş yeni bir düzen (toplamları aynı kalır). Her çocuk en küçük boyutunu korur: sonuç kısılır.
Bölme ya da çocuklar `rects` içinde yoksa aynı `layout` döner.

## Örnek

```ts
import { computeRects, resizeSplit } from "march/app-ui";

const area = { x: 8, y: 8, w: 1000, h: 600 };
let rects = computeRects(layout, area);
const bar = rects.splitters[0]!;
// Pointer moved 25 px to the right since the drag started.
layout = resizeSplit(layout, bar.split, bar.a, bar.b, 25, rects);
rects = computeRects(layout, area); // measure again before the next move
```

## Sık yapılan hatalar

- Düzen değişince eski `rects`'i kullanmak: her sonuçtan sonra yeniden hesapla.
- Ayırıcının bildirdiği açık çocuk indeksi yerine tüm çocuklar arasındaki sırayı vermek: `a` ve `b`'yi ayırıcıdan al.
- Her hareket olayında sürükleme mesafesini toplamak: `delta`, verdiğin `rects`'e göredir, önceki harekete göre değil.
