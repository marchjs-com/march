`addBottomRightControl(node, order?)` bir denetimi sağ alt (bottom-end) sayfa köşesine koyar (soldan sağa sayfada sağ
alt, sağdan sola sayfada sol alt) ve `off()` döndürür. Denetimin nereye gittiğini adında söyleyen
`addCornerControl("bottom-end", node, order)`'dır. Köşe denetimlerini aralarında boşlukla bir sütunda dizer; böylece
sohbet düğmesi, geri bildirim düğmesi ve yukarı çık düğmesi birbirinin üstüne binmez, alt alta sıralanır.

## Parametreler

- `node` — yerleştirilecek element (ör. JSX'ten bir `<Button>`). Köşeye taşınır.
- `order` — varsayılan `0`. Küçük olan alt kenara daha yakındır; eşit sıradakiler eklendikleri sırayı korur.
  `ScrollToTop` bu fonksiyonu kendi `order` prop'uyla (varsayılan `0`) kullanır; denetimlerinin onun üstünde durması
  için daha büyük bir sayı ver.

## Dönüş değeri

Düğümü çıkaran `off()`. Bir bileşenin içinde bileşen temizlenirken de çalışır; bileşen dışında onu kendin çağır.

## Örnek

```tsx
import { addBottomRightControl, Button } from "march/ui";

function FeedbackPill(props: { open: () => void }) {
  // sits above the back-to-top button; leaves when FeedbackPill is unmounted
  addBottomRightControl(<Button shape="pill" on:click={props.open}>Feedback</Button>, 10);
  return null;
}
```

## Sık yapılan hatalar

- Düğümü `position: fixed` ile kendin konumlandırmak: o zaman yığından çıkar.
- `order`'ın sonradan yeniden okunmasını beklemek: düğüm eklenirken saklanır; yerini değiştirmek için `off()` çağırıp
  yeniden ekle.
- Diğer köşeler için `addCornerControl(corner, node, order)` kullan.
