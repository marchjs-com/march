`groupOf(layout, panel)`, **bir paneli tutan sekme grubunu** bulur. Bir panele yönelik hemen her işlem (etkinleştirme,
taşıma, katlama, büyütme) önce grubunu ister; çünkü katlama ve büyütme tek panelde değil grupta işler.

## Ne zaman kullanılır

"Bu panel nerede, grubu katlanmış mı, etkin mi?" sorusu için. Kimliğe göre düğüm için `findNode`, tüm gruplar için
`groups` kullan.

## Parametreler

- `layout`: bir `DockTree`. `root` değil, tüm düzen verilir.
- `panel`: panel id'si.

## Dönüş değeri

Paneli listeleyen `TabsNode` (`{ t: "tabs", id, panels, active, collapsed, px? }`), panel düzende yoksa `null`. Gerçek
düğümdür; oku, düzenleme.

## Örnek

```ts
import { groupOf, collapseGroup } from "march/app-ui";
import type { DockTree } from "march/ui";

// Fold the group of "console" unless it is the last open group.
function foldConsole(layout: DockTree): DockTree {
  const g = groupOf(layout, "console");
  return g && !g.collapsed ? collapseGroup(layout, g.id) : layout;
}
```

## Sık yapılan hatalar

- `null`'ı işlememek: düzenin tanımadığı panelin grubu yoktur.
- `g.active === panel` olmasını panelin görünür olması saymak: grup katlanmış ya da başka bir grup büyütülmüş olabilir.
- `layout.root` vermek: fonksiyon `DockTree` bekler.
