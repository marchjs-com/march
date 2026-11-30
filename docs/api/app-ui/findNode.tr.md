`findNode(layout, id)`, düzen ağacındaki bir düğümü **id**'sine göre döndürür: bir bölme (`"s2"`) ya da sekme grubu
(`"g3"`). Piksel sonuçları (`computeRects`, `hitTest`) ve düzenleme fonksiyonları (`collapseGroup`, `equalize`,
`resizeSplit`) id'lerle konuşur; id'den düğüme bu fonksiyonla dönülür.

## Ne zaman kullanılır

Bir `Rects`, `Hit` ya da `StripRect`'ten id aldığında ve düğümü istediğinde. Panel biliyorsan `groupOf`, tüm gruplar için
`groups` kullan.

## Parametreler

- `layout`: `DockTree` (`root` değil).
- `id`: `node.id` gibi bir düğüm id'si. Id'ler tek bir düzene aittir: `restoreLayout` ya da `fromTree` sonrası yeniden verilir.

## Dönüş değeri

`LayoutNode` (`TabsNode` ya da `SplitNode`); o id'li düğüm yoksa `null`. Gerçek düğümdür: yalnızca oku. `"tabs"` ile
`"row"` / `"col"` ayrımı için `node.t` kullan.

## Örnek

```ts
import { findNode, computeRects } from "march/app-ui";

const rects = computeRects(layout, { x: 0, y: 0, w: 1000, h: 600 });
for (const strip of rects.strips) {
  const node = findNode(layout, strip.id);
  console.log(strip.id, node?.t); // "g4 tabs" or "s3 row"
}
```

## Sık yapılan hatalar

- Başka bir düzen yüklendikten sonra eski düzenden gelen id'yi kullanmak.
- `null` durumunu unutmak.
- Id'nin grup olduğunu varsaymak; bölme de olabilir: `panels` kullanmadan önce `node.t === "tabs"` bak.
