`parse(input)` bir CSS renk dizesini okur ve kırmızı, yeşil, mavi, alfa sayılarını verir; metin anlayamadığı bir renkse
`null` döner. `ColorPicker` ve `GradientEditor`'ın arkasındaki renk matematiğinin giriş noktasıdır: kullanıcının
yazdığı ya da yapıştırdığı her şey seçicide bir konuma dönüşmeden önce buradan geçer. Bir rengin sayılarına ihtiyaç
duyduğunda (kontrast hesaplamak, karıştırmak, başka biçimde yazmak için) ya da yalnızca "bu geçerli bir renk mi?" diye
sormak için kullan.

## Ne zaman kullanılır

- Rengin metin halini elinde tutuyorsun ve `{ r, g, b, a }` gerekiyor: `contrastOf`, `mix`, `rgbToHsv` ya da `format` için.
- Kullanıcı girdisini doğruluyorsun: `parse(text) !== null`.
- Ters yön (sayılardan metne) için `format`. `brand-orange` gibi bir tema token'ını önce renge çevirmek için
  `resolveColor`.

## Parametreler

- `input` — metin. Anlaşılan biçimler: 3, 4, 6 ya da 8 haneli hex (`#f80`, `#f2801f`, `#f2801f80`), `rgb()` /
  `rgba()`, `oklab()`, `oklch()`, `hsl()` / `hsla()` (virgül ya da boşlukla ayrılmış, isteğe bağlı `/ alfa`) ve üç anahtar
  sözcük: `black`, `white`, `transparent` ve tarayıcının canvas'ının çözdüğü diğer tüm CSS renk adları (`red`,
  `rebeccapurple`). Harf boyutu ve baştaki/sondaki boşluk önemli değildir.

## Dönüş değeri

`{ r, g, b, a }`: `r`, `g`, `b` 0–255 arası sayılar (yuvarlanmaz; gamut dışı OKLab / OKLCH renkleri sıkıştırılır), `a` 0–1
arası. Diğer her şey için `null`. Canvas yoksa (sunucu tarafı, DOM'suz test) ad olarak yalnız yukarıdaki üç anahtar sözcük
çalışır.

## Örnek

```ts
import { parse } from "march/ui";

parse("#f2801f");               // { r: 242, g: 128, b: 31, a: 1 }
parse("hsl(24 87% 54% / 50%)"); // about { r: 240, g: 117, b: 36, a: 0.5 }
parse("white");                 // { r: 255, g: 255, b: 255, a: 1 }

const ok = parse(userText) !== null;
```

## Sık yapılan hatalar

- DOM olmayabilecek yerde renk adına güvenmek: adlar tarayıcının canvas'ından geçer; sunucuda `parse("red")` `null`
  döner (yalnız `black`, `white` ve `transparent` yerleşiktir). Her yerde çözülmesi gereken değerlerde hex kullan.
- Tema token'ı (`"primary"`, `"brand-blue"`) vermek: renk değildir, `null` döner. `resolveColor(token, element)` kullan.
- `var(--x)`, `color-mix()` ya da `currentColor` vermek: desteklenmez, `null` döner.
- Ad genel bir ad ve `march/ui`'dan `format` ve `mix` ile birlikte dışa aktarılıyor; modülünde zaten bir `parse` varsa
  takma adla içe aktar.
