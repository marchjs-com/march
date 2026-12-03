`cleanPrefs(p)`, kısmi, eski ya da elle düzenlenmiş olabilecek altyazı ayarlarını alır ve eksiksiz, geçerli bir `CaptionPrefs` döndürür. Eksik ya da yanlış her şey `CAPTION_DEFAULTS` değeriyle değiştirilir; sayılar aralıkları içinde tutulur.

## Ne zaman kullanılır

- Ayarları depodan, bir adresten, sunucudan ya da kullanıcı dosyasından okuyup çizmeden önce güvenmeniz gerektiğinde.
- Kısmi bir nesneyi (`{ size: 1.4 }`) tam bir nesneyle birleştirirken.
- Yalnız bütün nesneler yazıyorsanız `captionPrefs()` değeri için gerekmez; denetlemediğiniz girdi içindir.

## Parametreler

- `p`: bir `Partial<CaptionPrefs>`, `null` ya da `undefined`.

## Dönüş değeri

Yeni bir `CaptionPrefs`; girdi değiştirilmez. Kurallar: `font` kısa bir aile adı olmalı (harf, rakam, boşluk, virgül, tırnak, tire; en çok 80 karakter); `size` 0.5 ile 2.5 arasına, `opacity` 0 ile 1 arasına sıkıştırılır; `color` ve `background` güvenli bir renk olmalı, değilse varsayılan kullanılır; `edge` `none`, `outline`, `shadow`, `raised`, `depressed` değerlerinden biri olmalı; `position` yalnız `"top"` diyorsa üsttür, yoksa `"bottom"`.

## Örnek

```tsx
import { cleanPrefs } from "march/player";

const fromStorage = JSON.parse(localStorage.getItem("my-captions") ?? "null");
const prefs = cleanPrefs(fromStorage); // always complete and valid

cleanPrefs({ size: 9, edge: "glow" as any });
// size 2.5 (clamped), edge "none" (not a known edge), everything else from CAPTION_DEFAULTS
```

## Sık yapılan hatalar

- Aralık dışı bir sayının korunmasını beklemek: `size: 9` varsayılana değil `2.5`'e dönüşür.
- Betik benzeri bir renk değeri vermek: güvenli olmayan renkler varsayılanla değiştirilir.
