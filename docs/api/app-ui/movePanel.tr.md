`movePanel(layout, panel, target, zone, index?)`, dock'un **sürükle-bırak** işlemidir ve saf bir fonksiyondur: bir paneli
düzende başka bir yere taşır ve yeni düzeni döndürür. Bir sekme bırakılınca `DockLayout` bunu çağırır; "editörün soluna
taşı" gibi menü girdileri ve testler için sen de çağırırsın.

## Ne zaman kullanılır

Bir paneli gruplar arasında taşırken ya da yeni bir bölmeye alırken. Yalnızca bir grup içinde sekme sırası için
`moveTab`, bir paneli taşımadan öne almak için `setActive` ya da `reveal` kullan.

## Parametreler

- `layout`: `DockTree`. Değiştirilmez.
- `panel`: taşınacak panel id'si.
- `target`: bir grup id'si ya da tüm çalışma alanı için `ROOT`.
- `zone`: `"center"` paneli hedef grubun sekmesi yapar; `"left" | "right" | "top" | "bottom"` hedefi böler ve paneli o
  kenarda yeni bir gruba koyar (yerin yarısıyla; `ROOT`'ta %26).
- `index`: `"center"` için sekme sırası; varsayılan sona.

## Dönüş değeri

Yeni, normalize edilmiş bir `DockTree`. Şu durumlarda **aynı** `layout` nesnesi döner (`===` ile "bir şey olmadı"
anlaşılır): panel bilinmiyor, hedef bilinmiyor ya da grup değil, panel kendi grubunun ortasına indeks olmadan bırakıldı,
panel kendi grubunun tek paneli ve yanına bırakıldı, düzen tek panel ve hedef `ROOT`. **Katlanmış** gruba bırakma, bölge ne
olursa olsun sekme olarak katılır. Kenara ya da başka gruba bırakmak büyütülmüş durumu bitirir.

## Örnek

```ts
import { movePanel, groupOf, ROOT } from "march/app-ui";

const editor = groupOf(layout, "editor")!;
// Split the editor group and put "console" under it.
let next = movePanel(layout, "console", editor.id, "bottom");
// Then pin "files" to the left edge of the whole workspace.
next = movePanel(next, "files", ROOT, "left");
```

## Sık yapılan hatalar

- `target` olarak panel id'si vermek: hedef bir grup id'si (`groupOf(...).id`) ya da `ROOT`'tur.
- Dönen düzeni kullanmamak: hiçbir şey yerinde değiştirilmez.
- `ROOT`'ta `"center"`'ın sekme olacağını sanmak: sağa yerleştirir.
