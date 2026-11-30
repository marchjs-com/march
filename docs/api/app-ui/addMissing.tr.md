`addMissing(layout, defs)`, **bir düzenin eksik panellerini ekler**. Kaydedilmiş bir düzen, uygulamanın yeni sürümünde
eklenen paneli bilmez; bu fonksiyon her yeni paneli tanımının istediği yere, gerisini bozmadan koyar.

## Ne zaman kullanılır

Kaydedilmiş düzen yüklendikten sonra (`restoreLayout` kendisi çağırır) ve uygulama çalışırken panel eklendiğinde
(`panels` değişince `DockLayout` yapar). Elle kurulmuş düzeni tamamlamak için doğrudan da kullan.

## Parametreler

- `layout`: `DockTree`. Değiştirilmez.
- `defs`: `PanelDef[]`: `id`, isteğe bağlı `min` ve `place`. `place` `{ near, zone, size, collapsed }` biçimindedir.

## Dönüş değeri

`defs`'teki her paneli içeren yeni, normalize edilmiş bir `DockTree`.

- `near` (düzende zaten olan bir panel) varsa ve `zone` yoksa (ya da `"center"`) panel `near`'in grubunda sekme olur; kenar
  `zone` varsa o grubun yanına, onun `size` kadarını alarak yerleşir (varsayılan 0.25).
- `near` yoksa panel sağ kenara gider, yerin `size` kadarını alır ve `zone` yok sayılır.
- `collapsed: true` yeni grubu şerit yapar.
- `near`'i de eksik olan panel, o yerleşene dek bekler; hiçbiri yerleşemiyorsa sağ kenara gider.
- Düzende hiç panel yoksa ilk tanım ilk grup olur.

## Örnek

```ts
import { addMissing, singleLayout, type PanelDef } from "march/app-ui";

const defs: PanelDef[] = [
  { id: "editor" },
  { id: "outline", place: { near: "editor", zone: "right", size: 0.2 } },
  { id: "problems", place: { near: "editor" } }, // a tab next to the editor
];
let layout = singleLayout([{ id: "editor" }]);
layout = addMissing(layout, defs);
```

## Sık yapılan hatalar

- Panel kaldırmasını beklemek: yalnızca ekler. Bilinmeyenleri `restoreLayout` atar.
- `near` olmadan kenar `zone` vermek: yok sayılır.
