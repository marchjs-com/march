`format(color, kind)`, sayı olarak verilmiş bir rengi CSS metnine geri yazar: `#f2801f`, `rgb(242 128 31)` ya da
`hsl(24 87% 54%)`. `parse`'ın tersidir ve `ColorPicker`'ın bağladığın değeri üretmek için kullandığı fonksiyondur
(`format` prop'u `"hex"`, `"rgb"` ya da `"hsl"` seçer). Renkler düz `{ r, g, b, a }` nesneleridir; yani biçimlendirme DOM
gerektirmeyen saf bir fonksiyondur.

## Ne zaman kullanılır

- Elinde `r g b a` sayıları var (`parse`, `mix`, `hsvToRgb`'den) ve CSS, saklama ya da gösterim için dize gerekiyor.
- Bir rengi notasyonlar arasında çevirmek istiyorsun: `format(parse(text)!, "hsl")`.
- Gradyanlar için değil: `gradientCss`. Tema token'ları için değil: `resolveColor`.

## Parametreler

- `c` — `{ r, g, b, a }`: kanallar 0–255, alfa 0–1. Ondalıklı sayılar olur; yazılırken yuvarlanır.
- `f` — `"hex"` (varsayılan), `"rgb"` ya da `"hsl"`.
- `hue` — yalnız `"hsl"` için: kendi tonu olmayan grilere (beyaz, siyah, gri) yazılacak ton (0–360); yoksa hep
  `hsl(0 …)` yazılırdı. Tonu olan renkler bunu yok sayar.

## Dönüş değeri

Bir dize. Alfa iki ondalığa yuvarlanır ve yalnız 1'in altındaysa yazılır:

- `"hex"`: `#rrggbb`, alfa varsa `#rrggbbaa`. Kanallar 0–255'e sıkıştırılır.
- `"rgb"`: `rgb(r g b)` ya da `rgb(r g b / a)`, boşlukla ayrılmış modern sözdizimi.
- `"hsl"`: `hsl(h s% l%)` ya da `hsl(h s% l% / a)`; h, s, l tam sayıya yuvarlanır.

## Örnek

```ts
import { parse, format } from "march/ui";

const c = parse("#f2801f")!;

format(c);                       // "#f2801f"
format(c, "rgb");                // "rgb(242 128 31)"
format(c, "hsl");                // "hsl(28 89% 54%)"
format({ ...c, a: 0.5 }, "hex"); // "#f2801f80"
format({ r: 128, g: 128, b: 128, a: 1 }, "hsl", 210); // "hsl(210 0% 50%)"
```

## Sık yapılan hatalar

- `parse`'ın `null` dönebileceğini unutmak; `format`'a vermeden önce ele al.
- Virgüllü `rgb(242, 128, 31)` beklemek: çıktı boşlukla yazılır.
- hsl metnini gidiş-dönüş yapıp aynı rakamları beklemek: tam sayıya yuvarlama hassasiyet kaybettirir.
- Ad genel (`march/ui` ayrıca `parse` ve `mix` dışa aktarır); kendi adınla çakışırsa takma adla içe aktar.
