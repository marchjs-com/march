`THRESHOLDS`, March'ın bir Core Web Vital'ı derecelendirirken kullandığı sınır tablosudur. Her metrik için iki sayı tutar,
`[iyi, kötü]`: birinciye kadar olan değer `"good"`, ikinciden büyük değer `"poor"`, arası `"needs-improvement"` olur.
Sayılar web.dev'deki herkese açık değerlerdir.

| Metrik | Anlamı | Birim | İyi (en çok) | Kötü (üstü) |
|---|---|---|---|---|
| `lcp` | Largest Contentful Paint: ana içeriğin göründüğü an | ms | 2500 | 4000 |
| `cls` | Cumulative Layout Shift: sayfanın ne kadar kaydığı | puan | 0.1 | 0.25 |
| `inp` | Interaction to Next Paint: sayfanın girdiye tepki hızı | ms | 200 | 500 |
| `fcp` | First Contentful Paint: ilk metin ya da görsel | ms | 1800 | 3000 |
| `ttfb` | Time To First Byte: sunucunun cevap hızı | ms | 800 | 1800 |

## Ne zaman kullanılır

- Bir metriği kendin gösteriyorsun (pano, hata ayıklama paneli) ve onu renklendirmek ya da "iyi / kötü" bantlarını
  çizmek istiyorsun.
- Yalnız bir metrik sınırı aştığında uyarı vermek ya da kayıt tutmak istiyorsun.
- Tek bir değerin derecesi için elle karşılaştırmak yerine `rateVital(ad, değer)` çağır. Geçerli sayfanın ölçülen
  değerlerini okumak için derecesini de taşıyan `perf().vital("lcp")` kullan.

## Nasıl çalışır

`Record<VitalName, [number, number]>` türünde düz bir nesnedir; `rateVital` onu iyi için `değer <= iyi`, geliştirilmeli
için `değer <= kötü` ile okur, yani tam sınırdaki değer daha iyi dereceyi alır. Reaktif değildir; performans yöneticisi
aynı tabloyu okur, yani bir girdiyi değiştirmek sonradan yapılan tüm dereceleri değiştirir (nesne dondurulmamıştır).
Salt okunur say: farklı sınır istiyorsan kopyasını al.

## Örnek

```ts
import { THRESHOLDS, rateVital, perf } from "march/managers";

const [good, poor] = THRESHOLDS.lcp; // 2500, 4000
console.log(`LCP is good up to ${good} ms and poor above ${poor} ms`);

rateVital("cls", 0.18); // "needs-improvement"

// A meter that draws the three bands for the page's current LCP
const lcp = perf().vital("lcp"); // reactive; undefined until the browser reports it
const bands = { good: THRESHOLDS.lcp[0], poor: THRESHOLDS.lcp[1], now: lcp?.value };
```

## Sık yapılan hatalar

- `cls`'i milisaniye gibi düşünmek: birimsiz bir puandır, iyi sınırı 100 değil 0.1'dir.
- Dereceleri "ayarlamak" için tabloyu değiştirmek: uygulamadaki tüm derecelendirmeler onu paylaşır. Kendi kopyanı kullan.
