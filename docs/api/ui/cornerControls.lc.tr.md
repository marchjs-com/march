`cornerControls(corner?)` bir sayfa köşesinin DOM elementini, yani sayfa genelindeki denetimlerin dizildiği sabit
kutuyu döndürür. Köşe varsa ve belgedeyse (`CornerControls` çizdiğin ya da daha önce bir şey eklendiği için) o elementi
alırsın. Yoksa bir tane oluşturur, onu bir sayfa katmanına (içeriğin üstünde, pencerelerin altında) koyar ve aklında
tutar; sonraki her çağrı ve her `addCornerControl` aynı elementi paylaşır.

## Ne zaman kullanılır

Çoğu kod elemente hiç ihtiyaç duymaz: `addCornerControl(corner, node, order)` denetimi yerleştirir ve sırayı senin
yerine korur. Elementin kendisi gerektiğinde `cornerControls`'a başvur: köşeyi ölçmek (yapışkan bir alt bilgiyi ondan
uzak tutmak için), kaç denetim taşıdığını izlemek ya da testlerde. Bir `Layout` içinde `useLayout().region(corner)` aynı
elementi döndürür.

## Parametreler

- `corner` — `"top-start"`, `"top-end"`, `"bottom-start"` ya da `"bottom-end"` (varsayılan). Bkz. `CORNERS`.

## Dönüş değeri

Köşenin `HTMLElement`'i: `<div class="m-corner m-corner-<corner>" data-corner="<corner>" role="group"
aria-label="Page controls">`. `position: fixed`'tir; boşken ve yazdırırken gizlenir.

## Örnek

```tsx
import { onCleanup } from "march";
import { cornerControls, addCornerControl, Button } from "march/ui";

function HelpCorner(props: { onHeight: (px: number) => void }) {
  addCornerControl("bottom-end", <Button shape="pill">Help</Button>, 10);
  // report the corner's height so a sticky footer can leave room for it
  const el = cornerControls("bottom-end");
  const ro = new ResizeObserver(() => props.onHeight(el.offsetHeight));
  ro.observe(el);
  onCleanup(() => ro.disconnect());
  return null;
}
```

## Sık yapılan hatalar

- Alt öğeleri `el.appendChild(node)` ile eklemek: çalışır, ama düğüm `order` almaz (`0` sayılır) ve temizlenmez. İkisini
  de yapan `addCornerControl`'u kullan.
- Elementi bir `CornerControls` çizimi boyunca saklamak: `CornerControls` çizmek köşe elementini değiştirir; önceden
  alınan referans kaldırılmış bir elemente bakar. Gerektiğinde `cornerControls()`'u yeniden çağır.
