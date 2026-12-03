`edgeShadow(edge, color?)`, bir altyazı kenarını çizen CSS `text-shadow` değerini döndürür: `outline`, `shadow`, `raised` ya da `depressed`. `none`, `"none"` metnini verir.

## Ne zaman kullanılır

- Altyazı metnini kendiniz çiziyor ve `CaptionOverlay` ile aynı kenar biçimlerini istiyorsanız (`captionVars()` bunu zaten `--m-cap-edge` içine koyar).
- Bir ayar panelinde kenar seçeneklerini önizlerken.
- Sıradan metin gölgeleri için değil: görüntü üstündeki harfler için ayarlanmıştır.

## Parametreler

- `edge`: bir `CaptionEdge`: `"none"`, `"outline"`, `"shadow"`, `"raised"` ya da `"depressed"`.
- `color`: metin rengi (varsayılan `"#ffffff"`). Kenar rengini belirler: açık metne koyu, koyu metne açık kenar verilir. Onaltılık renk ölçülür; adlı renk, kısa bir koyu ad listesi (black, navy, maroon, purple, green, teal, olive, gray, grey) dışında açık sayılır.

## Dönüş değeri

`text-shadow` özelliği için bir metin; `em` birimlidir, altyazı boyutuyla ölçeklenir.

## Örnek

```tsx
import { edgeShadow } from "march/player";

export const Sample = () => (
  <p style={{ color: "#ffffff", textShadow: edgeShadow("outline", "#ffffff") }}>Merhaba</p>
);

edgeShadow("none"); // "none"
edgeShadow("raised", "#111111"); // a light highlight and a light edge for dark text
```

## Sık yapılan hatalar

- Ölçemediği bir renk (`rgb()`, `hsl()`) vermek: açık sayılır, koyu metinde bile kenar koyu olur. Onaltılık renk kullanın.
- Kutu gölgesi için kullanmak: bir `text-shadow` listesidir.
