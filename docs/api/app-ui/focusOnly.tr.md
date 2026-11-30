`focusOnly(layout, panel, geo?)` **odak kipidir**: panelin grubu açık kalır (panel öndeki sekme olarak) ve diğer tüm
gruplar şeride katlanır. Kullanıcı şeritler üzerinden geri dönüş yolunu korur.

## Ne zaman kullanılır

"Bu panele odaklan" komutu için (`DockApi.focusMode` bunu kullanır). Eski düzeni geri dönmek için çağıran tutmalıdır:
fonksiyon onu hatırlamaz. Kaydedilmiş düzeni yeniden yükleyerek ya da `expandAll` ile geri dön.

## Parametreler

- `layout`: `DockTree`.
- `panel`: odaklanılacak panel id'si.
- `geo`: isteğe bağlı `{ area, opts }`; katlanan grupların boyutları piksel olarak saklansın diye.

## Dönüş değeri

Yeni bir `DockTree`. Panel bilinmiyorsa aynı `layout`. Büyütme biter, panelin grubu katlanmışsa açılır. Katlanamayan
gruplar (son açık olan) açık kalır; yani sonuçta odaklanan grup her zaman açıktır.

## Örnek

```ts
import { focusOnly, expandAll } from "march/app-ui";

let before = layout;                  // keep it: focusOnly does not
let current = focusOnly(layout, "editor");
// ...later: leave the focus mode
current = before;                     // exact old layout back
// or just open everything again: current = expandAll(current);
```

## Sık yapılan hatalar

- Önceki düzeni hatırlamasını beklemek.
- `expandAll`'ın boyutları geri getirmesini beklemek: `geo` ve `restoreGroup` kullanmadıkça yalnızca ağırlıkları geri getirir.
