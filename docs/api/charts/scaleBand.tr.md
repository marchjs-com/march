`scaleBand`, kategorileri bir eksene yerleştirir. "Pzt, Sal, Çar" çubuk grafiği için her çubuğa bir x konumu ve genişlik
gerekir; çubuklar arasında ve uçlarda küçük bir boşlukla. `scaleBand` bunları kategori listesi ve piksel aralığından hesaplar.

## Ne zaman kullanılır

- Çubuk grafiklerin, gruplu çubukların, ısı haritası satır ve sütunlarının, kutu grafiklerinin kategori ekseni.
- Sayılar: **scaleLinear**. Tarihler: **scaleTime**.

## Nasıl çalışır

`scaleBand(domain, range, { paddingInner, paddingOuter })` aralığı her kategori için eşit bir adıma böler. Her adım bir bant
(çizilen genişlik) ve bir boşluk içerir:

- `paddingInner` (varsayılan 0,2) — adımın bantlar arasında boş kalan payı.
- `paddingOuter` (varsayılan 0,1) — ilk bandın öncesi ve son bandın sonrası boşluk, adım cinsinden.

Üyeler:

- `s(value)` — bandın sol (başlangıç) kenarı; tanım aralığında olmayan değer için `NaN`.
- `s.bandwidth` — her bandın genişliği.
- `s.step` — bir band başından diğerine uzaklık.
- `s.center(value)` — bandın ortası (etiket ya da nokta için).
- `s.invert(px)` — piksel konumuna en yakın kategori, ilk/son ile sınırlı; boş tanım aralığında `undefined`.
- `s.domain`, `s.range`.

`["a", "b", "c"]`, `[0, 300]` ve varsayılanlarla `step` 100, `bandwidth` 80'dir ve bantlar 10, 110 ve 210'da başlar. Tanım
aralığı değerleri kimlikle karşılaştırılır; string ya da sayı kullanın.

## Parametreler

- `domain` — gösterim sırasında kategoriler.
- `range` — piksel cinsinden `[başlangıç, bitiş]`.
- `options` — `{ paddingInner?, paddingOuter? }`.

## Dönüş değeri

Bir `BandScale`.

## Örnek

```tsx
import { scaleBand, scaleLinear } from "march/charts";

const sales = { Mon: 12, Tue: 30, Wed: 22 };
const days = Object.keys(sales) as (keyof typeof sales)[];
const x = scaleBand(days, [0, 300], { paddingInner: 0.3 });
const y = scaleLinear([0, 40], [140, 0]);

export const Columns = () => (
  <svg viewBox="0 0 300 160">
    {days.map((d) => (
      <g>
        <rect x={x(d)} width={x.bandwidth} y={y(sales[d])} height={140 - y(sales[d])} fill="var(--m-accent)" />
        <text x={x.center(d)} y="156" text-anchor="middle">{d}</text>
      </g>
    ))}
  </svg>
);
```

## Sık yapılan hatalar

- `s(value)`'yu merkez sanmak: sol kenardır; `center` kullanın.
- Tanım aralığında yinelenen değerler: yalnız sonuncusu bulunur.
- Tanım aralığında olmayan bir değeri sorgulamak: `NaN` (sessizce hiçbir şey çizmez).
