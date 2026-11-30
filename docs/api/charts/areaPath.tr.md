`areaPath`, bir üst çizgi ile bir taban çizgisi arasındaki bandın kapalı dış hattını kurar: alan grafiğin dolgulu kısmı, yığılmış
bir seri, bir aralık ya da güven bandı. İki çizgi de ekran noktaları olarak verilir; taban aynı eğri boyunca geri çizilir,
böylece iki kenar uyuşur.

## Ne zaman kullanılır

- Çizgi altında dolgulu alan (taban = y'si 0 olan taban çizgisi), yığılmış katman (taban = alttaki katman) ya da min-maks
  bandı: **areaPath**.
- Yalnız üst kenarın çizgisi: **linePath** (alanın üstüne çizin).

## Nasıl çalışır

`top` ile `base` aynı uzunlukta olmalı; her ikisinde de `i` aynı x'i anlatır. İkisi de `null` olmayan her `i` çifti tutulur;
herhangi biri `null` (ya da eksik) olunca mevcut dizi kapatılır ve yenisi başlar; eksik veri eğim yerine boşluk bırakır.

Her dizi `M üst… L taban… Z` olur: üst çizgi ileri, taban geri, sonra kapanış. Eğri iki kenara da uygulanır. `"step-after"` ve
`"step-before"` için taban tersi yönde gezildiğinden zıt olanla çizilir; iki kenar aynı kalır. Koordinatlar bir ondalığa
yuvarlanır. Tek noktalık dizinin alanı yoktur.

## Parametreler

- `top` — üst kenar, `([x, y] | null)[]`.
- `base` — alt kenar, aynı uzunlukta.
- `curve` — `linePath`'tekiyle aynı: `"linear"` (varsayılan), `"smooth"`, `"step"`, `"step-before"` ya da `"step-after"`.

## Dönüş değeri

Bir yol string'i; çizilecek bir şey yoksa boş.

## Örnek

```tsx
import { areaPath, linePath, scaleLinear } from "march/charts";

const vals = [3, 5, 4, 8, 6];
const x = scaleLinear([0, vals.length - 1], [10, 190]);
const y = scaleLinear([0, 10], [90, 10]);
const top = vals.map((v, i) => [x(i), y(v)] as const);
const base = vals.map((_, i) => [x(i), y(0)] as const); // the baseline

export const AreaSpark = () => (
  <svg viewBox="0 0 200 100">
    <path d={areaPath(top, base, "smooth")} fill="var(--m-accent)" fill-opacity="0.2" />
    <path d={linePath(top, "smooth")} fill="none" stroke="var(--m-accent)" stroke-width="2" />
  </svg>
);
```

## Sık yapılan hatalar

- Farklı uzunlukta diziler: taban, üstün indeksiyle okunur ve eksik girişler alanı keser.
- Çizgi ve alan için farklı eğri kullanmak: kenar, çizgiyle hizalanmaz.
