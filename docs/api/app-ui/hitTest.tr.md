`hitTest(rects, x, y, opts?)`, bir sekme sürüklenirken "**burada bıraksam ne olur?**" sorusunu yanıtlar. İmleç konumuna
bakar ve bırakma hedefini, bölgeyi ve vurgulanacak dikdörtgeni ya da `null` döndürür.

## Ne zaman kullanılır

Sürükleme işleyicinde her imleç hareketinde (`DockLayout` tam olarak bunu yapar); bırakınca `hit.target` ve `hit.zone`'u
`movePanel`'e ver. `rect`, çizilecek önizlemedir.

## Parametreler

- `rects`: ekrandaki düzen için `computeRects` sonucu.
- `x`, `y`: `rects.area` ile aynı koordinatlarda imleç.
- `opts`: isteğe bağlı `edge`, `inset` ve `header` geçersiz kılmaları (`METRICS` gibi).

## Dönüş değeri

`{ target, zone, rect, onTabs? }` biçiminde bir `Hit` ya da her şeyin dışında `null`. Şu sırayla bakılır:

1. Alanın dış sınırı boyunca ince bant (`edge`; dışarıda `inset` px de dahil): `target` `ROOT`, `zone` en yakın kenar,
   `rect` o kenardaki çalışma alanının dörtte biri.
2. Katlanmış şerit: şeridin grubu, bölge `"center"` (sekme olarak katılır).
3. Bir grup: başlığındaysa `zone: "center"` ve `onTabs: true` (sekme indeksini çağıran imleçten bulabilir); değilse
   `zoneRects` bölgesi, `rect` yeni panelin alacağı grup yarısı (`"center"` için grubun tamamı).

## Örnek

```ts
import { computeRects, hitTest, movePanel } from "march/app-ui";

let dragged = "console";
const area = { x: 8, y: 8, w: 1000, h: 600 };

function onMove(x: number, y: number) {
  const hit = hitTest(computeRects(layout, area), x, y);
  preview(hit?.rect ?? null); // draw or hide the highlight
}
function onDrop(x: number, y: number) {
  const hit = hitTest(computeRects(layout, area), x, y);
  if (hit) layout = movePanel(layout, dragged, hit.target, hit.zone);
}
```

## Sık yapılan hatalar

- `area` çalışma alanına göreliyken ekran koordinatı kullanmak.
- Sekme ekleme konumunu `hitTest`'ten beklemek: `onTabs` için sekme düğmelerini kendin ölçer, `index`'i `movePanel`'e
  verirsin.
- `null`'ı (imleç çalışma alanı dışında) unutmak: hiçbir şey bırakma.
