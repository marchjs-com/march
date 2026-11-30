`singleLayout(defs, active?)`, **en yalın düzendir**: tüm paneller tek sekme grubunda, hiçbir bölme yok. Hazır düzen ve
kayıtlı düzen yokken yedek olarak kullanılır ve dar (telefon) kipi böyle görünür.

## Ne zaman kullanılır

`restoreLayout` ya da `presetLayout` `null` döndürdükten sonra son yedek olarak, ya da sonra `movePanel` ile düzenleyeceğin
başlangıç noktası olarak.

## Parametreler

- `defs`: `PanelDef[]`: paneller, sekme sırasıyla.
- `active`: ilk gösterilecek panel id'si; `defs`'te yoksa ya da verilmezse ilk panel kullanılır.

## Dönüş değeri

Tüm panelleri tutan tek gruplu yeni bir `DockTree`. Boş `defs` için tek boş gruptur.

## Örnek

```ts
import { singleLayout, movePanel, groupOf } from "march/app-ui";

const defs = [{ id: "files" }, { id: "editor" }, { id: "console" }];
let layout = singleLayout(defs, "editor");

// Then split the console to the bottom.
layout = movePanel(layout, "console", groupOf(layout, "editor")!.id, "bottom");
```

## Sık yapılan hatalar

- Tanımların `place` değerini izlemesini beklemek: yok sayar. Bunun için `addMissing` kullan.
- Panel id'si olmayan bir `active` vermek: sessizce ilk panele döner.
