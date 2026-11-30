`polygonPath`, köşeleri bir merkezden eşit açılarla çıkan ışınlar üzerinde duran kapalı bir çokgen çizer. Her köşenin yarıçapını
verirsiniz; köşeleri çember çevresine eşit aralıkla dizer. Radar grafiğin şekli budur: eş merkezli halkalardan oluşan ağ ve bir
serinin dolgulu dış çizgisi.

## Ne zaman kullanılır

- Radar ızgara halkaları (her köşe aynı yarıçapta) ve bir veri serisinin şekli (her eksende farklı yarıçap).
- Bir noktanın çevresinde düzgün ya da "sivri" çokgenler: yıldızlar, altıgenler.
- Yumuşak yuvarlak şekiller: **arcPath** / **arcLine**. Ekran noktalarından geçen serbest çizgiler: **linePath**.

## Nasıl çalışır

`n = radii.length` iken `i`. köşe, saat 12'den saat yönünde `i * 2π / n` açısında, `(cx, cy)`'den `radii[i]` uzaklıkta
bulunur (bkz. `polar`). İlk köşe merkezin tam üstündedir. Yol `M … L … L … Z` biçimindedir, koordinatlar iki ondalığa
yuvarlanır. Boş liste `""` döndürür.

Yarıçap 0 ise köşe merkezde olur; eksik değerli bir seri böyle görünür. Fonksiyon `null`'ı özel işlemez, bu yüzden eksik
değerleri çağırmadan önce sayıyla değiştirin.

## Parametreler

- `cx`, `cy` — merkez.
- `radii` — sırayla her köşe için bir yarıçap.

## Dönüş değeri

Kapalı bir yol string'i ya da `""`.

## Örnek

```tsx
import { polygonPath } from "march/charts";

const scores = [0.9, 0.5, 0.7, 0.4, 0.8]; // five axes, 0..1
const R = 80;

export const Radar = () => (
  <svg viewBox="0 0 200 200">
    {/* three grid rings: every corner at the same radius */}
    {[0.33, 0.66, 1].map((k) => (
      <path d={polygonPath(100, 100, scores.map(() => R * k))} fill="none" stroke="var(--m-border)" />
    ))}
    {/* the data shape */}
    <path d={polygonPath(100, 100, scores.map((s) => R * s))} fill="var(--m-accent)" fill-opacity="0.3" />
  </svg>
);
```

## Sık yapılan hatalar

- `null` ya da `undefined` yarıçap vermek: koordinatlar `NaN` olur.
- İlk eksenin sağa bakmasını beklemek: yukarı bakar.
