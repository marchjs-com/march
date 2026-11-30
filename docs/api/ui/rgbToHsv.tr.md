`rgbToHsv(color, hue)` bir rengi RGB'den HSV'ye (ton, doygunluk, değer) çevirir; renk seçicinin üzerine kurulduğu model
budur: rengin seçicinin karesinde (doygunluk, değer) ve ton kaydırıcısında nerede durduğunu söyler. `ColorPicker`,
dışarıdan yeni bir değer geldiğinde (yazılan hex, palet kutusu, bağlı sinyal) tutamaklarını doğru yere taşımak için bunu çağırır.

## Ne zaman kullanılır

- Elinde RGB renk var (`parse`'tan) ve ton, doygunluk ya da değerle hesap yapacaksın: seçici kurmak, `v`'yi artırıp rengi
  açmak, palet için tonu döndürmek.
- Ters dönüşüm `hsvToRgb`'dir.

## Parametreler

- `color` — `{ r, g, b, a }`: kanallar 0–255, alfa 0–1.
- `hue` — isteğe bağlı, varsayılan 0. Rengin kendi tonu yoksa bildirilecek ton. Griler (siyah ve beyaz dahil) doygunluğu
  0 olan, tonu tanımsız renklerdir. Kullanıcı beyaza sürükleyip geri döndüğünde ton kaydırıcısı 0'a sıçramasın diye
  seçicinin mevcut tonunu ver.

## Dönüş değeri

`{ h, s, v, a }`: `h` derece olarak 0'dan 360'a kadar (360 hariç), `s` ve `v` 0–1 arası, `a` girdiden kopyalanır.

## Örnek

```ts
import { rgbToHsv, hsvToRgb, parse } from "march/ui";

const hsv = rgbToHsv(parse("#f2801f")!);
// about { h: 27.6, s: 0.87, v: 0.95, a: 1 }

// a lighter version of the same colour: lower the saturation
const lighter = hsvToRgb({ ...hsv, s: hsv.s * 0.5 });

// a grey keeps the hue you pass in
rgbToHsv({ r: 128, g: 128, b: 128, a: 1 }, 210).h; // 210
```

## Sık yapılan hatalar

- Grinin bir tona sahip olmasını beklemek: ikinci argüman yoksa `h: 0` döner.
- `s` ve `v`'yi yüzde sanmak: bunlar 0–1 arası kesirlerdir.
- Sonucu CSS `hsl()`'ye vermek: HSV ve HSL farklıdır; bu gösterim için `format(rgb, "hsl")` kullan.
