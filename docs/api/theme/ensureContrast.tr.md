`ensureContrast(fg, bg, min = 4.5)`, `bg` üzerinde okunan bir renk döndürür: `fg` zaten `min` karşıtlığına ulaşıyorsa `fg`'nin kendisini, ulaşmıyorsa ulaşana dek adım adım siyaha ya da beyaza yaklaştırılmış hâlini.

## Ne zaman kullanılır

- Marka renginden yazı rengi türetmek: soluk turuncu iyi bir dolgudur ama beyaz üzerinde yazı olarak okunmaz. `ensureContrast("#F2801F", "#FFFFFF")` geçen daha koyu turuncuyu verir. March `--m-primary-text`, `--m-danger-text` gibi değişkenleri böyle üretir.
- Yalnızca ölçmek mi istiyorsun? `contrast`. Dolgu üzerine beyaz mı siyah mı yazı? `onBrandFill`.

## Nasıl çalışır

`contrast(fg, bg) >= min` ise `fg`'yi olduğu gibi döndürür. Değilse yönü zeminden seçer: zemin açıksa (parlaklık 0,4 üstü) siyaha, koyuysa beyaza doğru. `fg`'yi o hedefle %5'lik adımlarla karıştırır ve `min`'i küçük bir payla (`min + 0,02`) geçen ilk karışımı döndürür; hiçbiri geçmezse saf siyah ya da beyaz döner. Ton mümkün olduğunca korunur; sonuç aynı renge benzer, yalnızca daha koyu ya da açıktır. Sonuç büyük harfli `#RRGGBB` metnidir.

## Parametreler ve dönüş değeri

- `fg` — ayarlanacak renk (onaltılık).
- `bg` — üzerinde okunması gereken renk (onaltılık).
- `min` — ulaşılacak oran (varsayılan 4,5, gövde yazısı için WCAG AA; büyük yazı ve ikon için 3).
- Onaltılık metin döner.

## Örnek

```ts
import { ensureContrast, contrast } from "march/theme";

const brand = "#F2801F";
const text = ensureContrast(brand, "#FFFFFF");   // a darker orange
contrast(text, "#FFFFFF") >= 4.5;                // true

// On a dark page the same call lightens instead of darkening.
const onDark = ensureContrast("#1D6AAE", "#0B1A2A"); // a lighter blue
```

## Sık yapılan hatalar

- Onaltılık olmayan renk vermek (`var(...)`, `rgb()`): çözümlenmez.
- Sonucu dolgu için kullanmak: marka renginden uzaklaşmıştır. Dolgu ve ikon için saf rengi tut, ayarlanmışı yalnızca yazı için kullan.
- Çiftin ulaşamayacağı bir oran istemek: siyah ya da beyaz döner; bu istediğin olmayabilir.
