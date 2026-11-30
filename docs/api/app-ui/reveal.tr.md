`reveal(layout, panel, geo?)`, bir panelin **görülebilmesini** sağlar: katlanmışsa şeridini açar, sekmesini grubunda öne
alır ve başka bir grubun büyütmesini bitirir. `DockApi.open`, komut paleti girdileri ve "dosyayı göster" düğmelerinin
arkasındaki "bu panele git" eylemidir.

## Ne zaman kullanılır

Düzen hangi durumda olursa olsun bir panelin görünmesini istediğinde. Yalnızca sekmeyi öne almak yetiyorsa `setActive`;
sekme seçmeden şeridi açmak için `restoreGroup` kullan.

## Parametreler

- `layout`: `DockTree`.
- `panel`: panel id'si.
- `geo`: isteğe bağlı `{ area, opts }`; katlanmış grubun piksel boyutuna dönmesi için `restoreGroup`'a geçirilir.

## Dönüş değeri

Yeni, normalize edilmiş bir `DockTree`; panel düzende yoksa aynı `layout`. Panelin kendi grubu büyütülmüşse büyütme kalır.

## Örnek

```ts
import { reveal, isCollapsed, groupOf } from "march/app-ui";

const next = reveal(layout, "console");
const g = groupOf(next, "console")!;
console.log(g.active === "console", isCollapsed(g)); // true false
```

## Sık yapılan hatalar

- `setActive` kullanıp katlanmış panelin neden hâlâ kapalı olduğunu şaşırmak.
- `geo` vermeyip boyutun katlanmadan öncekinden neden farklı olduğunu şaşırmak.
