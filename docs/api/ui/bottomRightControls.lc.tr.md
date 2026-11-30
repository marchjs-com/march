`bottomRightControls()` sağ alt (bottom-end) sayfa köşesinin elementini döndürür: soldan sağa sayfada sağ alt, sağdan
sola sayfada sol alt. `cornerControls("bottom-end")`'in kendisidir. Köşeyi henüz kimse oluşturmamış ya da çizmemişse
ilk çağrı onu bir sayfa katmanında oluşturur; sonraki her çağrı, element belgede kaldığı sürece aynı elementi döndürür.

Büyük B ile yazılan `BottomRightControls` ile karıştırma: o, bu köşeyi senin ağacının içinde çizen bileşendir.

## Ne zaman kullanılır

Yalnızca köşe elementinin kendisi gerektiğinde: onu ölçmek, içinde ne olduğuna bakmak ya da bir testte. Köşeye denetim
koymak için, dizilme sırasını koruyan ve denetimi bileşeniyle birlikte kaldıran `addBottomRightControl(node, order)`'ı
kullan.

## Dönüş değeri

Köşenin `HTMLElement`'i (`.m-corner.m-corner-bottom-end`, `role="group"`, çevrilmiş "Page controls" `aria-label`'ı).
Görünüm alanına sabittir, boşken ve yazdırırken gizlenir; denetimleri en düşük `order` altta olacak şekilde bir
sütunda dizilir.

## Örnek

```tsx
import { bottomRightControls, addBottomRightControl, Button } from "march/ui";

function ChatButton(props: { open: () => void }) {
  addBottomRightControl(<Button shape="pill" on:click={props.open}>Chat</Button>, 10);
  // the corner element: e.g. how many controls are stacked there now
  console.log(bottomRightControls().children.length);
  return null;
}

// in a test: the control is inside the corner element, and off() takes it out
const btn = document.createElement("button");
const off = addBottomRightControl(btn);
console.assert(btn.parentElement === bottomRightControls());
off();
```

## Sık yapılan hatalar

- Bir `BottomRightControls` bileşeni çizildikten sonra eski elementi tutmak: o bileşen köşe elementini değiştirir;
  `bottomRightControls()`'u yeniden çağır.
- Elemente doğrudan eklemek: düğüm ne sıra ne temizlik alır; `addBottomRightControl` kullan.
