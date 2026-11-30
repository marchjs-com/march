`groups(root)`, bir düzen ağacındaki her **sekme grubunu** (`TabsNode`) ağaç sırasıyla (önce derinlik, soldan sağa ve
yukarıdan aşağıya) listeler. Diğer model fonksiyonlarının dayandığı temel sorgudur; tüm grupları gezmek (saymak, açık
olanları bulmak, liste göstermek) için buna başvurulur.

## Ne zaman kullanılır

Elinde bir `LayoutNode` (genelde `layout.root`) varsa ve yaprakları istiyorsan. Panele göre grup için `groupOf`, id'ye
göre için `findNode`, yalnızca panel id'leri için `allPanels` kullan.

## Parametreler

- `root`: herhangi bir `LayoutNode`: tüm `layout.root` ya da içindeki bir bölme. Tek grup, tek öğeli liste döner.

## Dönüş değeri

Gerçek `TabsNode` nesnelerinden oluşan yeni bir dizi (kopya değil); salt okunur say. Düzeni yalnızca yeni düzen döndüren
fonksiyonlarla (`movePanel`, `collapseGroup`, ...) değiştir. Dizi yalnızca hiç grubu olmayan düğümde boştur.

## Örnek

```ts
import { groups, fromTree } from "march/app-ui";
import { row, tabs } from "march/ui";

const layout = fromTree(row([0.3, tabs("files")], [0.7, tabs(["editor", "console"])]));

const open = groups(layout.root).filter((g) => !g.collapsed);
console.log(open.map((g) => g.panels)); // [["files"], ["editor", "console"]]
```

## Sık yapılan hatalar

- Dönen grupları değiştirmek (`g.collapsed = true`): düzen yerinde düzenlenmez, yenisiyle değiştirilir.
- `restoreLayout` sonrası aynı id'leri beklemek: düzen okunurken id'ler yeniden verilir.
