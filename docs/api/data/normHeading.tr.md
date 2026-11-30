`normHeading(deg)` derece cinsinden herhangi bir açıyı tek tura, `0` ile `360` (hariç) arasına geri getirir.
Algılayıcılar ve hesaplar çoğu zaman `-90` ya da `725` gibi yönler üretir; insanlar `270` ve `5` bekler. JavaScript'in
işareti koruyan `%` işlecinden farklı olarak (`-90 % 360` sonucu `-90`'dır) `normHeading` her zaman pozitif bir açı
döndürür.

## Ne zaman kullanılır

Bir yönü gösterdiğin ya da karşılaştırdığın her yerde kullan: "045° KD" etiketi, tablo sütunu, "rüzgâr batı
yarısından mı geliyor" gibi bir kontrol. Compass bunu göstergesi ve okunan değeri için kullanır. Canlandırdığın bir
değerde kullanma: 359'dan 1'e giden bir ibre geriye doğru döner. Canlandırılan değerleri `unwrap` ile kesintisiz tut,
yalnızca gösterirken normalleştir.

## Parametreler

- `deg` — derece cinsinden açı; sonlu herhangi bir sayı (negatif, 360'tan büyük, kesirli).

## Dönüş değeri

`deg` ile aynı yönü gösteren, `0 <= r < 360` koşulunu sağlayan bir `r` sayısı. Kesir korunur: `normHeading(-0.5)`
sonucu `359.5`'tir. Sonlu olmayan girdi `NaN` verir.

## Örnek

```ts
import { normHeading } from "march/data";

normHeading(-90);   // 270
normHeading(725);   // 5
normHeading(360);   // 0

// a heading as text, three digits and a point name
const names = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const text = (deg: number) => {
  const h = Math.round(normHeading(deg)) % 360;
  return `${String(h).padStart(3, "0")}° ${names[Math.round(h / 45) % 8]}`;
};
text(-315);   // "045° NE"
```

## Sık yapılan hatalar

- Normalleştirdikten sonra yuvarlamak: `Math.round(normHeading(359.6))` sonucu `360`'tır. Örnekteki gibi yuvarladıktan
  sonra yeniden `% 360` uygula.
- Normalleştirilmiş değeri bir yaya ya da Gauge ibresine vermek: kuzeyde uzun yoldan döner.
