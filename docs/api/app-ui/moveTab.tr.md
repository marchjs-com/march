`moveTab(layout, panel, index)` **sekmeleri yeniden sıralar**: panel kendi grubunda `index` konumuna gider. Grup ve
bölgenin doldurulduğu `movePanel`'dir; aynı sekme çubuğunda iki komşu arasına sürüklemek ve klavye kısayolu
(Ctrl+Shift+ok) buraya varır.

## Ne zaman kullanılır

Tek bir grup içinde sekme sırasını değiştirmek için. Paneli başka gruba ya da kenara taşımak için `movePanel` kullan.

## Parametreler

- `layout`: `DockTree`.
- `panel`: panel id'si.
- `index`: sekmenin grubundaki son konumu, 0 en başı. Grubun aralığına kısılır; büyük bir sayı sekmeyi sona koyar.

## Dönüş değeri

Yeni bir düzen. Panel bilinmiyorsa aynı `layout` döner. Grubun etkin sekmesi değişmez.

## Örnek

```ts
import { moveTab, groupOf } from "march/app-ui";

let layout2 = moveTab(layout, "console", 0); // "console" becomes the first tab of its group
console.log(groupOf(layout2, "console")?.panels);
```

## Sık yapılan hatalar

- Düzenin yerinde değiştiğini sanmak.
- "Sona" için listeden büyük bir indeks vermek: çalışır (kısılır), ama `panels.length - 1` daha açıktır.
