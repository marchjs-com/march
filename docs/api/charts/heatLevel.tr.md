`heatLevel(value, max, levels?)`, bir değerin `Heatmap`'te hangi renk basamağını alacağına karar verir. 0'dan (boş)
`levels - 1`'e (en güçlü renk) kadar bir tam sayı döndürür. `Heatmap` bunu her hücre için çağırır ve sayıyı `m-heat-0` …
`m-heat-4` CSS sınıfına çevirir. Başka bir şeyi ısı haritasıyla aynı biçimde renklendirmek istediğinde (elle çizdiğin bir
açıklama, bir tablo hücresi, HTML ile yapılmış bir takvim) sen de kullanabilirsin.

## Parametreler

- `value` — yerleştirilecek sayı. `null`, `undefined`, `0`, negatif sayılar ve `NaN` 0. düzeyi verir.
- `max` — en güçlü düzeyin değeri. 0, negatif ya da `NaN` ise her değer 0. düzey olur.
- `levels` — 0. düzey dahil kaç basamak olduğu (varsayılan `5`; yani 0–4 düzeyleri).

## Dönüş değeri

Bir tam sayı:

- `0` — değer yok ya da 0'ın üstünde değil.
- `1 … levels - 1` — `ceil(value / max × (levels - 1))`, bu aralığa kırpılmış olarak. Yani pozitif her değer en az 1.
  düzeydir (asla "boş" değil), `max` ya da daha büyük bir değer en üst düzeydir.

Varsayılanlarla ve `max = 100` iken: 1 → 1, 25 → 1, 26 → 2, 50 → 2, 75 → 3, 76 → 4, 100 → 4, 400 → 4.

## Örnek

```ts
import { heatLevel } from "march/charts";

const counts = [0, 3, 9, 14, 40];
const max = Math.max(...counts);

// Colour a hand-made strip with the same steps as the Heatmap
const classes = counts.map((n) => `m-heat-${heatLevel(n, max)}`);
// ["m-heat-0", "m-heat-1", "m-heat-1", "m-heat-2", "m-heat-4"]

// Three steps only: empty, medium, strong
heatLevel(7, 10, 3); // 2
```

## Sık yapılan hatalar

- Küçük değerlerin 0. düzey olmasını beklemek: yalnızca 0 ve altındaki (ve eksik) değerler 0. düzeydir.
- 5'ten fazla basamaklı bir açıklamanın `levels`'ini vermek: temada yalnızca `m-heat-0` ile `m-heat-4` arası stiller var.
