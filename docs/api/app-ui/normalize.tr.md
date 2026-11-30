`normalize(layout)`, düzenlenmiş bir düzen ağacını **düzeltir**: boş grupları kaldırır, tek çocuklu bölmeyi çocuğuyla
değiştirir, aynı yönlü iç içe bölmeyi birleştirir, her bölmenin ağırlıklarını toplamı 1 yapar, her grubun etkin sekmesini
geçerli kılar ve en az bir grubun açık kalmasını sağlar. Hemen her düzenleme fonksiyonu sonunda bunu çağırır; bu yüzden
`march/app-ui`'dan gelen bir düzen genelde zaten temizdir.

## Ne zaman kullanılır

Yalnızca düzeni elle değiştirdiğinde (örneğin `panels`'i doğrudan düzenledin), `DockLayout`'a ya da `computeRects`'e
vermeden önce. Normalde gerekmez.

## Parametreler

- `layout`: bir `DockTree`. **Yerinde değiştirilir** (diğer düzenleme fonksiyonları önce kopyalar).

## Dönüş değeri

Aynı `DockTree` (zincirleme için). Ayrıntılar: etkin sekme ilk panele döner; ağacın tamamı katlanmışsa ilk grup açılır;
büyütülmüş grup artık yoksa ya da katlanmışsa `max` temizlenir; boş ağaç tek boş grup olur.

## Örnek

```ts
import { fromTree, normalize, groupOf } from "march/app-ui";
import { row, tabs } from "march/ui";

const layout = fromTree(row([1, tabs("a")], [1, tabs("b")]));
groupOf(layout, "b")!.panels.length = 0; // hand edit: the group is now empty
normalize(layout); // the empty group goes; the split with one child collapses to the "a" group
layout.root.t; // "tabs"
```

## Sık yapılan hatalar

- Kopya beklemek: argümanı değiştirir.
- Id ya da ağırlıkları elle düzenleyip çağırmamak: toplamı 1 olmayan ağırlıklar tuhaf boyutlar verir.
