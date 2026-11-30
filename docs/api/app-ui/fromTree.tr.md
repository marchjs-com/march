`fromTree(tree)`, id'siz yazılmış bir ağacı (`row`, `col`, `tabs`'ın kurduğu) eksiksiz bir **`DockTree`**'ye çevirir: her
düğüme id verir, varsayılanları doldurur ve `normalize` ile düzeltir. Bir hazır düzenin, diğer fonksiyonların çalışabildiği
bir düzene dönüşme yoludur.

## Ne zaman kullanılır

Düzeni kodda elle kurarken (test, sunucu) ya da `DockLayout`'un `api.load`'una bir `DockTree` vermek istediğinde.
`DockLayout`, `presets` ve `layout` için bunu kendisi çağırır. Panel listesi değişebiliyorsa sonucu `restoreLayout(…, defs)`
içinden geçir: bilinmeyenler düşer, eksikler eklenir.

## Parametreler

- `tree`: bir `TreeSpec`. `active`'i olmayan grup ilk panelini alır; `collapsed` varsayılanı `false`.

## Dönüş değeri

Yeni bir `DockTree`: `{ v: LAYOUT_V, seq, max: null, root }`. Id'ler gruplarda `g1`, `g2`..., bölmelerde `s1`... olur;
`seq` verilecek sonraki sayıdır. Girdi kopyalanır, değiştirilmez. Ağırlıklar toplamı 1 olacak biçimde ölçeklenir.

## Örnek

```ts
import { fromTree, allPanels } from "march/app-ui";
import { row, col, tabs } from "march/ui";

const layout = fromTree(row([1, tabs("files")], [3, col([2, tabs("editor")], [1, tabs("console")])]));

layout.root.sizes; // [0.25, 0.75]
allPanels(layout.root); // ["files", "editor", "console"]
```

## Sık yapılan hatalar

- Kararlı id beklemek: her seferinde ağaç sırasıyla verilir ve yalnızca o düzen için anlamlıdır.
- Panel listesi dinamikken `restoreLayout`'u atlamak: `fromTree` aldığı id'lere güvenir.
