`restoreGroup(layout, groupId, panel?, geo?)`, **bir şeridi açar**: katlanmış grup yerine kavuşur ve yeniden normal olur.
`collapseGroup`'un tersidir.

## Ne zaman kullanılır

Kullanıcı bir şeride tıklayınca ya da komutun bir grubu yeniden göstermesi gerekince. Yalnızca bir panel biliyor, onun
sekmesini öne almak ve başka büyütmeleri bitirmek istiyorsan bunu çağıran `reveal`'ı kullan.

## Parametreler

- `layout`: `DockTree`.
- `groupId`: grubun id'si.
- `panel`: isteğe bağlı, öne alınacak panel; gruba ait değilse yok sayılır.
- `geo`: isteğe bağlı `{ area, opts }`. Grup katlanırken piksel boyutu saklandıysa (`collapseGroup`'u `geo` ile çağırdıysan)
  ve şimdi `geo` verirsen grup o boyutuna döner; sonraki açık kardeş (yoksa öncekisi) farkı karşılar, en küçük boyutları
  korunarak. `geo` yoksa bölmedeki ağırlığı kullanılır.

## Dönüş değeri

Yeni, normalize edilmiş bir `DockTree`. Id bilinmiyorsa ya da grup değilse aynı `layout`.

## Örnek

```ts
import { restoreGroup, groupOf } from "march/app-ui";

const strip = groupOf(layout, "console")!;
const open = restoreGroup(layout, strip.id, "console", { area: { x: 8, y: 8, w: 1200, h: 700 } });
groupOf(open, "console")?.collapsed; // false
```

## Sık yapılan hatalar

- Başka gruptaki büyütmeyi bitirmesini beklemek: bitirmez; `reveal` bitirir.
- Çizilenden farklı bir `area` ile `geo` vermek.
