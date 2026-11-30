`addCornerControl(corner, node, order?)`, sayfa genelindeki bir denetimi (sohbet düğmesi, geri bildirim düğmesi, durum
rozeti) dört sabit sayfa köşesinden birine koyar ve onu yeniden çıkaran bir fonksiyon döndürür. Konumlandırmayı köşe
yapar: denetimlerini bir sütunda dizer, aralarında boşluk, ekran kenarından ve güvenli alanlardan pay bırakır; böylece
iki denetim asla birbirini örtmez. Bu fonksiyon olmasa her denetim kendi `position: fixed` değerine ve kendi
uzaklıklarına ihtiyaç duyardı.

## Ne zaman kullanılır

Her sayfanın üstünde sabit bir yerde yüzmesi gereken her şey için. Sağ alt (bottom-end) köşe için kısayol
`addBottomRightControl(node, order)`'dır. Bir `Layout` içinde `useLayout().add(corner, node, order)` köşe adları için bu
fonksiyonu çağırır. Kısa ömürlü bir ileti köşe denetimi değil, `toast`'tur.

## Parametreler

- `corner` — `"top-start"`, `"top-end"`, `"bottom-start"` ya da `"bottom-end"` (`start` / `end` yazı yönünü izler:
  `end` soldan sağa sayfada sağ, sağdan sola sayfada sol taraftır). Bkz. `CORNERS`.
- `node` — yerleştirilecek DOM düğümü: JSX ile oluşturduğun bir `<Button>`, herhangi bir element. Kopyalanmaz,
  taşınır; aynı düğümü yeniden eklemek onu yeni yerine taşır.
- `order` — sayı, varsayılan `0`. Küçük olan köşenin kenarına daha yakındır (alt köşelerde altta, üst köşelerde üstte).
  Eşit sıradakiler eklendikleri sırayı korur. `ScrollToTop`, sen `order` vermedikçe `0` kullanır.

## Dönüş değeri

`off()`: düğümü köşeden çıkarır (iki kez çağırmak sorun değildir). `addCornerControl` bir bileşenin (ya da herhangi bir
reaktif sahibin) içinde çalışırsa `off` o sahibin temizliğine de kaydedilir; bileşen gidince denetim de gider.

## Nasıl çalışır

`cornerControls(corner)` köşe elementini verir; ilk kullanımda onu bir sayfa katmanında oluşturur (ya da
`CornerControls` ile çizdiğin elementi kullanır). Düğüm, sırası kendisinden büyük olan ilk alt öğenin önüne eklenir.

## Örnek

```tsx
import { addCornerControl, Button } from "march/ui";

function SupportChat(props: { open: () => void }) {
  // added while SupportChat lives, removed automatically when it is unmounted
  addCornerControl("bottom-end", <Button shape="pill" variant="primary" on:click={props.open}>Help</Button>, 10);
  return null;
}

// outside a component there is no owner: keep off() and call it yourself
const off = addCornerControl("top-end", document.createTextNode("Beta"), 0);
off();
```

## Sık yapılan hatalar

- Modül düzeyinde çağırıp `off()`'u hiç çağırmamak: onu temizleyen bir şey yoktur.
- Bir kez yerine, bir sinyal her değiştiğinde (bir etki içinde) yeniden çağırmak: denetim ne kadar yaşamalıysa o kadar
  yaşayan bir bileşenin içine koy.
