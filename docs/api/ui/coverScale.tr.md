`coverScale(iw, ih, fw, fh, deg)`, görsel kırpmanın tek bir sorusunu yanıtlar: görsel `deg` derece döndürüldükten sonra
bile kırpma çerçevesinin tamamını **kaplasın**, hiçbir köşe boş kalmasın diye ne kadar ölçeklenmelidir? Sonuç, `zoom =
1` iken görsel pikseli başına ekran pikselidir. `ImageCropper` bunu kullanıcının yakınlaştırmasıyla çarparak gerçek
ölçeği bulur; kendi kırpıcını ya da önizlemeni aynı geometriyle kurabilesin diye dışa açıktır.

## Parametreler

- `iw`, `ih` — görselin doğal genişliği ve yüksekliği (piksel).
- `fw`, `fh` — kırpma çerçevesinin ekrandaki genişliği ve yüksekliği, piksel (bkz. `frameSize`).
- `deg` — derece cinsinden dönüş; negatif ya da 360'ı aşan herhangi bir değer olabilir.

## Dönüş değeri

Pozitif bir sayı: görsel döndürüldüğünde çerçeveyi yatay ve dikey kaplamak için gereken iki ölçekten büyüğü. 0°'de bilinen
"cover" sığdırmasıdır (`max(fw / iw, fh / ih)`); 45°'de kare bir görsel, döndürülmüş görselin köşeleri kesildiği için kare
bir çerçeveyi doldurmak üzere daha büyük ölçek ister. Geriye gitmek için bölersin: `fw` piksellik çerçeve, özgün görselin
`fw / ölçek` pikselini gösterir.

## Örnek

```ts
import { coverScale } from "march/ui";

// 4000 x 3000 photo, 300 x 300 frame
const flat = coverScale(4000, 3000, 300, 300, 0); // 0.1 (300 / 3000)
const tilted = coverScale(4000, 3000, 300, 300, 30); // a little larger, so no corner shows

// How many original pixels end up across the frame at zoom 2?
const pixelsAcross = 300 / (tilted * 2);
```

## Sık yapılan hatalar

- Doğal boyut yerine ekranda görünen görsel boyutunu vermek: `iw` ve `ih` görselin kendi pikselleri olmalı.
- `zoom` ile çarpmayı unutmak: bu yalnız zoom 1'deki ölçektir.
- Radyan vermek: açı derece cinsindendir.
