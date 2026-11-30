`ROOT` (`"@root"`), bir sekme grubu yerine "tüm çalışma alanı" anlamına gelen özel bir **bırakma hedefi id'sidir**. Bir
paneli `ROOT`'a bir kenar bölgesiyle bırakmak, onu hiçbir grubun içine değil, tüm düzenin dış kenarına tam yükseklikte
yeni bir sütun ya da tam genişlikte bir bant olarak yerleştirir.

## Ne zaman kullanılır

İki yerde karşına çıkar. `hitTest`, imleç alanın dış kenarındaki ince bantta iken `{ target: ROOT, zone }` döndürür.
Oraya yerleştirmek için `ROOT`'u `movePanel`'in `target`'ı olarak verirsin. Kendi sürükleme arayüzünde ya da "kenara
yerleştir" komutunda kullan; normal bir grubun id'si `"g3"` gibidir, `"@root"`'a asla eşit olmaz.

## Değer

`"@root"` metni.

## Örnek

```ts
import { movePanel, ROOT, hitTest } from "march/app-ui";

// Dock "console" along the bottom edge of the whole workspace.
const next = movePanel(layout, "console", ROOT, "bottom");

// The same target arrives from a drag:
const hit = hitTest(rects, pointerX, pointerY);
if (hit?.target === ROOT) {
  console.log("dropping on the outer", hit.zone, "edge");
}
```

## Sık yapılan hatalar

- `ROOT` ile `"center"` bölgesini kullanmak: `"right"` sayılır.
- Düzen tek grup ve tek panelken `ROOT` kullanmak: `movePanel` düzeni değiştirmeden döndürür.
- `"@root"`'u sabit yazmak: sabiti kullan.
