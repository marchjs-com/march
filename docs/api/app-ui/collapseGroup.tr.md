`collapseGroup(layout, groupId, geo?)`, bir grubu ince bir **şeride** katlar (dock'un "kapat"ı: hiçbir şey silinmez,
paneller ağaçta kalır). Grup bir satırın sütunuysa şerit dikey, bir sütunun bandıysa yatay olur; komşuları boşalan yeri
alır. Bir bölmenin tüm çocukları katlanırsa tek şerit olurlar.

## Ne zaman kullanılır

"Bu paneli gizle" ya da "kenar çubuğunu katla" işlemi için. Geri getirmek için `restoreGroup` ya da `reveal`; biri dışında
her şeyi katlamak için `focusOnly` kullan.

## Parametreler

- `layout`: `DockTree`.
- `groupId`: grubun id'si.
- `geo`: isteğe bağlı `{ area, opts }`; `computeRects`'e verdiğin alan ve `RectOptions`. Verilirse grubun piksel boyutu
  (`px`) saklanır ve `restoreGroup` aynen geri verebilir; verilmezse eski ağırlık kullanılır.

## Dönüş değeri

Yeni bir `DockTree`. `canCollapse` false ise (son açık grup), id bilinmiyorsa ya da grup değilse aynı `layout` döner. Grup
büyütülmüşse büyütme biter.

## Örnek

```ts
import { collapseGroup, computeRects, groupOf } from "march/app-ui";

const area = { x: 8, y: 8, w: 1200, h: 700 };
const g = groupOf(layout, "console")!;
// Remember the console's size in pixels so it opens as large as it was.
const folded = collapseGroup(layout, g.id, { area });
console.log(groupOf(folded, "console")?.collapsed); // true
```

## Sık yapılan hatalar

- Panellerin kaldırılacağını ya da söküleceğini sanmak: canlı ve gizli kalırlar.
- Son açık grubu katlamak: sessizce reddedilir.
- Ekrandakinden farklı bir `area` vermek: saklanan piksel boyutu yanlış olur.
