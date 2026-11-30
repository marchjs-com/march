`boxStats(values, k?)`, bir sayı listesini kutu grafiğinin çizdiği özete çevirir: adet, en küçük, çeyrekler, ortanca, en
büyük, ortalama, iki bıyık ucu ve aykırı değerler. `BoxPlot` bunu her kategori için çağırır; aynı sayılara başka yerde
de ihtiyacın varsa (grafiğin yanında bir tablo, ortanca bir sınırı geçince uyarı, bir test) sen de doğrudan çağırabilirsin.

## Parametreler

- `values` — herhangi bir sayı listesi. Sonlu olmayan değerler (`NaN`, `Infinity`) yok sayılır. Verdiğin dizi
  değiştirilmez.
- `k` — bıyıkların erimi; çeyrekler arası açıklığın (IQR = Q3 − Q1) katı olarak. Varsayılan `1.5` (olağan Tukey
  kuralı). Bıyıkları en küçük ve en büyük değere koymak için `Infinity` ver (aykırı değer kalmaz). `0` bıyıkları
  kutuya yapıştırır.

## Dönüş değeri

Hiçbir değer sonlu değilse `null`; aksi halde bir nesne:

- `n` — kullanılan sonlu değer sayısı.
- `min`, `max` — en küçük ve en büyük değer.
- `q1`, `median`, `q3` — çeyrekler; sıralar arasında doğrusal ara değerle hesaplanır (elektronik tabloların yöntemi).
- `mean` — aritmetik ortalama.
- `low`, `high` — bıyık uçları: `q1 − k × IQR` / `q3 + k × IQR` sınırlarının ötesine geçmeyen en küçük ve en büyük
  değer. Kutunun içine düşmezler.
- `outliers` — `low`'un altındaki ya da `high`'ın üstündeki değerler, artan sırada.

## Örnek

```ts
import { boxStats } from "march/charts";

const waits = [4, 6, 7, 7, 9, 11, 14, 38];
const s = boxStats(waits);
if (s) {
  console.log(s.median);     // 8
  console.log(s.outliers);   // [38] - far beyond 1.5 x IQR above Q3
}

// Whiskers at the extremes: nothing counts as an outlier
boxStats(waits, Infinity)?.outliers; // []

// No usable values
boxStats([NaN]); // null
```

## Sık yapılan hatalar

- Sonucu `null` kontrolü yapmadan kullanmak: boş ya da yalnızca `NaN` içeren liste sıfırlar değil `null` döndürür.
- `low` / `high`'ı en küçük ve en büyük sanmak: bunlar bıyık uçlarıdır; `min` / `max` aykırı değerleri de kapsar.
