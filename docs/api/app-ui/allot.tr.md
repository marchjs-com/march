`allot(avail, weights, mins)`, dock'un **yer paylaştırma kuralıdır**: `avail` pikseli çocuklar arasında ağırlıklarına göre
böler, ama hiçbir çocuğa en küçük boyutundan azını vermez ve toplamı tam tutan tam piksel sayıları döndürür.
`computeRects`'in çekirdeğidir.

## Ne zaman kullanılır

Aynı ilkeyle, tüm modeli kullanmadan bir yerleşim yaparken (özel ayırıcı, panel listesi). Normalde her bölme için bunu
çağıran `computeRects`'i kullan.

## Parametreler

- `avail`: paylaştırılacak piksel (negatif 0 sayılır).
- `weights`: her çocuğun göreli payı. Sıfır ya da negatif ağırlık 0.001 sayılır; böylece çocuk hiç yok olmaz.
- `mins`: her çocuğun en küçük pikseli; `weights` ile aynı uzunluk ve sıra.

## Dönüş değeri

Çocuk başına bir tam sayı dizisi. Payı en küçüğün altına düşecek çocuk tam en küçüğünü alır, kalan diğerleri arasında
ağırlıkla paylaşılır (durulana dek tekrarlanır). En küçüklerin toplamı `avail`'i aşarsa orantılı küçülürler ve ağırlıklar
yok sayılır. Yuvarlama: değerler aşağı yuvarlanır, artan pikseller önce son çocuklara verilir; toplam her zaman `avail`'e
(yuvarlanmış) eşittir.

## Örnek

```ts
import { allot } from "march/app-ui";

allot(100, [1, 1], [0, 0]);   // [50, 50]
allot(100, [1, 3], [40, 0]);  // [40, 60]: the first child is held at its minimum
allot(10, [1, 1, 1], [0, 0, 0]); // [3, 3, 4]: the odd pixel goes to the last
allot(50, [1, 1], [40, 40]);  // [25, 25]: the minimums do not fit, so they shrink together
```

## Sık yapılan hatalar

- Farklı uzunlukta diziler vermek: her ağırlık için `mins[i]` okunur.
- Boşlukları önce `avail`'den düşmeyi unutmak: `computeRects` çağırmadan önce boşluk ve şeritleri düşer.
