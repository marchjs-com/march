`hsvToRgb(color)` bir rengi HSV'den (ton, doygunluk, değer) RGB'ye çevirir. HSV, renk seçicinin düşünme biçimidir:
sürüklediğin kare doygunluk (soldan sağa) ve değer, yani parlaklıktır (aşağıdan yukarı); yanındaki kaydırıcı tondur.
`ColorPicker` sürüklerken rengi bu biçimde tutar; RGB'ye yalnız boyamak ve değeri yazmak için çevirir.

## Ne zaman kullanılır

- Kendi seçicini ya da renk animasyonunu yazıyorsun ve elinde `h`, `s`, `v` sayıları var: rengi göstermek ya da saklamak
  için çevir.
- Ters dönüşüm `rgbToHsv`'dir. Metin için sonucu `format`'a ver.
- Yalnız ton değişen bir gökkuşağı için CSS'te doğrudan `hsl()` de kullanabilirsin; bu fonksiyon hesaplayabileceğin sayıları verir.

## Parametreler

- `color` — bir `Hsva` nesnesi: `h` derece cinsinden ton 0–360, `s` doygunluk 0–1, `v` değer 0–1, `a` alfa 0–1. Alfa aynen
  aktarılır.

## Dönüş değeri

Bir `Rgba` nesnesi `{ r, g, b, a }`: `r`, `g`, `b` 0–255 arası sayılardır ve yuvarlanmaz (`format` metin yazarken yuvarlar).

## Örnek

```ts
import { hsvToRgb, format } from "march/ui";

// orange hue, 87% saturated, 95% bright
const rgb = hsvToRgb({ h: 27, s: 0.87, v: 0.95, a: 1 });
format(rgb); // "#f2801f" (about)

hsvToRgb({ h: 0, s: 1, v: 1, a: 1 });     // pure red: { r: 255, g: 0, b: 0, a: 1 }
hsvToRgb({ h: 200, s: 0, v: 0.5, a: 1 }); // a grey: hue does not matter when s is 0
```

## Sık yapılan hatalar

- Kesir yerine yüzde vermek (`s: 0.87` yerine `s: 87`).
- HSV ile HSL'yi karıştırmak: HSV'de `v: 1` tonun en parlak halidir, beyaz değil. `hsl()` metni için `format(…, "hsl")`.
- `rgbToHsv` ile gidiş-dönüşte grilerin tonunun korunacağını beklemek: önceki tonu ikinci argüman olarak ver.
