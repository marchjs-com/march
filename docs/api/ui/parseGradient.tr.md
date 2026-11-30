`parseGradient(css)` bir CSS gradyan dizesini okur ve aynı gradyanı veri olarak verir: `{ type, angle, stops }`.
`gradientCss`'in tersidir. `gradientCss`'in yazdığı biçimleri ve elle yazılan yaygın biçimleri anlar; böylece bir tasarım
aracından ya da eski bir stil dosyasından kopyalanan değer `GradientEditor`'a yüklenebilir ya da kodda düzenlenebilir.
Metin gradyan değilse hata fırlatmaz, `null` döndürür.

## Ne zaman kullanılır

- Gradyanı metin olarak aldın (kayıtlı bir ayar, kullanıcı girdisi, tema dosyası) ve duraklarına bakmak ya da
  değiştirmek istiyorsun.
- Bir dizenin `GradientEditor`'ın açabileceği bir gradyan olup olmadığını denetlemek istiyorsun: `null` açamayacağını söyler.
- Ters yön için `gradientCss`, bir konumdaki renk için `colorAt`.

## Parametreler

- `css` — `linear-gradient(to right, #f00, #00f)` gibi dize. Baştaki ve sondaki boşluk sorun değildir; fonksiyon adı
  büyük/küçük harfe duyarsızdır.

## Dönüş değeri

Bir `Gradient` ya da `null`.

- `type`: `"linear"`, `"radial"` veya `"conic"`. `repeating-` öneki `repeating: true` olarak korunur.
- `shape`: yalnız radial, metinde varsa: duraklardan önceki şekil / boyut / konum metni (`"ellipse at 30% 40%"`).
- `angle`: derece, 0–360'a normalleştirilir. Linear için `deg`, `turn`, `rad` ve `to top / right / bottom left` gibi
  yönler okunur; yön yoksa 180'dir (CSS'in "to bottom"u). Conic `from <n>deg` okur, yoksa 0. Radial 0 verir (yönü `shape`'tir).
- `stops`: `{ color, at }`; `at` 0–100'e sıkıştırılır. Konumsuz durak komşuları arasına eşit dağıtılır (ilk 0, son
  100). İki konumlu durak (`red 10% 30%`) iki durak olur. Rengi çözülemeyen ya da konumu `px` olan duraklar atlanır.
  Duraklar sıralanmaz.

Metin linear / radial / conic gradyan değilse ya da kullanılabilir iki duraktan azı kalırsa `null` döner.

## Örnek

```ts
import { parseGradient, gradientCss } from "march/ui";

const g = parseGradient("linear-gradient(to right, #f2801f, #ffd27a 40%, #a3338c)");
// { type: "linear", angle: 90, stops: [
//   { color: "#f2801f", at: 0 }, { color: "#ffd27a", at: 40 }, { color: "#a3338c", at: 100 } ] }

if (g) {
  g.angle = 45;                // change one thing
  const css = gradientCss(g);  // "linear-gradient(45deg, #f2801f 0%, #ffd27a 40%, #a3338c 100%)"
}
parseGradient("url(photo.png)"); // null
```

## Sık yapılan hatalar

- `.stops`'u okumadan önce `null` denetimi yapmamak.
- Metindeki her şeyin korunacağını sanmak: tür, açı, radial `shape` ve `repeating-` korunur; ama renk ipuçları ve `px`
  konumları kaybolur.
- Tema token'larının çözüleceğini beklemek: `brand-orange` CSS rengi değildir; yalnız `parse`'ın anladığı renkler kalır.
