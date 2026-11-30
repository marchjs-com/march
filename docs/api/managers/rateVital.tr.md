`rateVital(name, value)`, ham bir Web Vitals ölçümünü Google'ın yayımladığı eşiklere göre bir hükme çevirir: `"good"`,
`"needs-improvement"` ya da `"poor"`. Performans yöneticisi kaydettiği her vital için bunu çağırır; başka bir yerden
(laboratuvar testi, sunucu günlüğü, üçüncü taraf kütüphane) elinde sayılar varsa aynı derecelendirmeyi istediğinde kendin
çağır.

## Ne zaman kullanılır

- Elindeki bir sayıyı renklendirmek ya da etiketlemek: yeşil LCP rozeti, kırmızı CLS uyarısı.
- Bu sayfanın canlı değerleri için gerekmez: `perf().vital("lcp")` zaten `rating` taşır.

## Parametreler

- `name`: `"lcp"`, `"cls"`, `"inp"`, `"fcp"` ya da `"ttfb"`.
- `value`: `cls` dışındaki her vital için milisaniye; `cls` birimsiz bir yerleşim kayması puanıdır.

## Dönüş değeri

Bir `Rating`. İlk sınıra eşit ya da altındaki değer `"good"`, bunun üstü ve ikinci sınıra eşit ya da altı
`"needs-improvement"`, daha yükseği `"poor"` olur. Sınırlar (`THRESHOLDS` dışa aktarımı, `[good, poor]`):

| Vital | "good" üst sınırı | "poor" başlangıcı (üstü) |
|---|---|---|
| `lcp` (en büyük içerik boyaması) | 2500 | 4000 |
| `cls` (birikimli yerleşim kayması) | 0.1 | 0.25 |
| `inp` (etkileşimden sonraki boyamaya süre) | 200 | 500 |
| `fcp` (ilk içerik boyaması) | 1800 | 3000 |
| `ttfb` (ilk bayta süre) | 800 | 1800 |

## Örnek

```ts
import { rateVital } from "march/managers";

rateVital("lcp", 2100);  // "good"
rateVital("lcp", 3200);  // "needs-improvement"
rateVital("cls", 0.31);  // "poor"

// Rate numbers coming from a lab run
const report = { lcp: 2650, inp: 120 };
const verdicts = Object.entries(report).map(([n, v]) => [n, rateVital(n as "lcp" | "inp", v)]);
```

## Sık yapılan hatalar

- Saniye vermek: LCP, FCP, INP ve TTFB milisaniyedir.
- CLS için yüzde vermek: `0.08` gibi bir puandır.
