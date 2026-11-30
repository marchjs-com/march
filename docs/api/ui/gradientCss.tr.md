`gradientCss(gradient)`, veri olarak tanımlanmış bir gradyanı tarayıcının anladığı CSS dizesine çevirir. Nesnenin bir
`type`'ı (`"linear"`, `"radial"` ya da `"conic"`), derece cinsinden bir `angle`'ı ve renk duraklarından oluşan bir
`stops` listesi vardır; fonksiyon `linear-gradient(120deg, #f2801f 0%, #a3338c 100%)` ya da radial / conic karşılığını
yazar. `GradientEditor` her değişiklikte bunu çağırarak önizlemeyi boyar ve bağladığın değeri üretir.

## Ne zaman kullanılır

- Gradyanı düzenlemek, açısını canlandırmak, durak eklemek için `Gradient` nesnesi olarak tutuyorsun ve bir
  `background` ya da CSS değişkeni için CSS gerekiyor.
- Elinde CSS dizesi var, nesne istiyorsan: `parseGradient`. Bir noktadaki renk için: `colorAt`.
- Gradyan bir kez yazılıp hiç değişmeyecekse CSS dizesini doğrudan kendin yaz.

## Parametreler

- `g` — bir `Gradient`: `{ type, angle, stops }`, isteğe bağlı `repeating` ve (radial için) `shape`. Her durak `{ color, at }` biçimindedir: `color` herhangi bir CSS renk
  dizesi, `at` yüzdedir.

## Dönüş değeri

Bir CSS görüntü dizesi:

- `linear`: `linear-gradient(<açı>deg, duraklar)`.
- `radial`: `radial-gradient(<şekil>, duraklar)`. Açı yok sayılır; şekil gradyanın `shape` metnidir
  (`"ellipse at top"`), yoksa `circle`.
- `repeating: true` ise fonksiyon adı `repeating-` önekini alır (`repeating-linear-gradient(...)`).
- `conic`: `conic-gradient(from <açı>deg, duraklar)`.

Duraklar `renk konum%` biçiminde, konuma göre sıralı yazılır (verdiğin dizi değişmez) ve sayılar tek ondalığa yuvarlanır
(`33.3%`).

## Örnek

```tsx
import { gradientCss, type Gradient } from "march/ui";

let $angle = 120;

function Banner() {
  const spec = (): Gradient => ({
    type: "linear",
    angle: $angle,
    stops: [{ color: "#f2801f", at: 0 }, { color: "#a3338c", at: 100 }],
  });
  return <div style={{ background: gradientCss(spec()), height: "8rem" }} />;
}
```

## Sık yapılan hatalar

- `color` yerine `"brand-orange"` gibi tema token'ı koymak: dize olduğu gibi yazılır, tarayıcı geçersiz CSS görür ve
  tüm `background`'u atar. Gerçek CSS renkleri kullan ya da token'ları önce `resolveColor` ile renge çevir.
- `radial` için açının etkili olacağını sanmak: etkili değildir; radial gradyanı `shape` ile yönlendir.
- Radial konumu durak ya da açı olarak nesneye yazmak: yeri `shape`'tir (`"circle at 20% 80%"`).
