`allPanels(root)`, bir düzen ağacında bir yerde bulunan her panelin id'sini ağaç sırasıyla döndürür. "Bu düzen hangi
panelleri gösteriyor?" sorusunu yanıtlar; grup açık da olsa katlanmış da olsa.

## Ne zaman kullanılır

Bir paneli eklemeden önce düzende olup olmadığına bakmak, "paneller" menüsü kurmak ya da kaydedilmiş düzeni uygulamanın
şimdi sunduğu panellerle karşılaştırmak için. `addMissing` ve `restoreLayout` tam bunun için kullanır. Panelin nerede
olduğunu öğrenmek için `groupOf` kullan.

## Parametreler

- `root`: bir `LayoutNode`, genelde `layout.root`.

## Dönüş değeri

Yeni bir `string[]`: önce ilk grubun, sonra ikincinin paneli ve böyle sürer; grup içinde sekme sırasıyla. Katlanmış
gruptaki paneller de dahildir; düzgün bir düzende her panel en çok bir kez geçer.

## Örnek

```ts
import { allPanels, fromTree } from "march/app-ui";
import { row, tabs } from "march/ui";

const layout = fromTree(row([0.5, tabs("files")], [0.5, tabs(["editor", "console"], { collapsed: false })]));

allPanels(layout.root); // ["files", "editor", "console"]
const hidden = ["inspector"].filter((id) => !allPanels(layout.root).includes(id)); // ["inspector"]
```

## Sık yapılan hatalar

- Sonucu "görünen paneller" sanmak: katlanmış gruplar ve arkadaki sekmeler de dahildir.
- Dizideki yeri tek bir grubun sekme sırası gibi okumak.
