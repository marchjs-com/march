`linearFit(points)`, bir `[x, y]` nokta bulutuna sıradan en küçük kareler yöntemiyle en iyi uyan doğruyu bulur ve ne kadar
iyi uyduğunu söyler. `ScatterChart` bunu `trend` çizgisi için kullanır; eğimi yazıyla göstermek, bir değeri öngörmek ya da
iki ölçünün birlikte hareket edip etmediğini sınamak için sen de çağırabilirsin.

## Parametreler

- `pts` — sayılardan oluşan `[x, y]` çiftlerinin dizisi. Çiftler sonlu olmalı; fonksiyon `NaN`'ı süzmez.

## Dönüş değeri

İki noktadan azsa ya da bütün x'ler aynıysa (dikey bir bulutun eğimi yoktur) `null`. Aksi halde bir nesne:

- `slope` — x 1 arttığında y'nin ne kadar değiştiği.
- `intercept` — doğrunun x = 0'daki y'si. Doğru `y = slope × x + intercept`'tir.
- `r2` — belirlilik katsayısı, 0 ile 1 arası: doğrunun y'nin değişiminin ne kadarını açıkladığı. 1, noktaların tam bir
  doğru üzerinde olduğu; 0'a yakın, doğrunun neredeyse hiçbir şey açıklamadığı anlamına gelir. Bütün y'ler eşitse 1'dir.
- `n` — kullanılan nokta sayısı.

## Örnek

```ts
import { linearFit } from "march/charts";

const spend = [[10, 120], [20, 180], [30, 260], [40, 310]] as const;
const fit = linearFit(spend);

if (fit) {
  console.log(fit.slope.toFixed(1));           // 6.5  (each extra 1 of spend adds about 6.5 sales)
  console.log(fit.r2 > 0.9 ? "strong" : "weak"); // strong
  const forecast = fit.slope * 50 + fit.intercept; // predict for a spend of 50
}

linearFit([[1, 2]]);             // null (one point)
linearFit([[3, 1], [3, 5]]);     // null (no spread in x)
```

## Sık yapılan hatalar

- `r2`'yi nedenselliğin kanıtı saymak: güçlü bir uyum yalnızca ikisinin birlikte hareket ettiğini söyler.
- Zaman değerleriyle kullanmak: sayı ver (örneğin milisaniye); eğim o zaman milisaniye başınadır.
- `slope`'u okumadan önce `null` durumunu unutmak.
