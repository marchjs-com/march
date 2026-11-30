`polar`, bir kutupsal koordinatı (bir merkezden açı ve uzaklık) SVG'de çizebileceğiniz `[x, y]` noktasına çevirir. Pasta,
radar, gösterge ve güneş patlaması gibi yuvarlak grafikler açılarla düşünür; ekran x ve y ile. `polar` aradaki köprüdür ve
`march/charts` içindeki diğer yay yardımcılarının hepsi aynı kuralı kullanır.

## Ne zaman kullanılır

- Bir çember üzerinde etiket, çentik ya da işaret konumu lazım olduğunda (pasta diliminin ortası, gösterge ibresinin ucu).
- Tam bir dilim ya da halka dış çizgisi lazımsa: **arcPath** (dolgulu) ya da **arcLine** (yalnız çizgi).
- Bir çember üzerindeki birkaç noktadan geçen kapalı şekil (radar): **polygonPath**.

## Nasıl çalışır

Açılar radyandır ve saat 12 yönünden saat yönünde ölçülür: `0` tam yukarı, `Math.PI / 2` sağa, `Math.PI` aşağıya bakar. SVG'de
y ekseni aşağı doğru büyür; formülün `[cx + r * sin(a), cy - r * cos(a)]` olmasının nedeni budur. Tam bir tur `Math.PI * 2`'dir. Hiçbir şey yuvarlanmaz: sonuç tam noktadır.

## Parametreler

- `cx`, `cy` — çemberin merkezi.
- `r` — yarıçap (merkezden uzaklık).
- `a` — radyan cinsinden açı, saat 12'den saat yönünde.

## Dönüş değeri

`[x, y]` ikilisi.

## Örnek

```tsx
import { polar } from "march/charts";

const [cx, cy, r] = [100, 100, 80];

// The middle of a slice that spans from 0 to a quarter turn
const mid = (0 + Math.PI / 2) / 2;
const [lx, ly] = polar(cx, cy, r * 0.6, mid);

export const Label = () => (
  <svg viewBox="0 0 200 200">
    <text x={lx} y={ly} text-anchor="middle">25%</text>
  </svg>
);
```

## Sık yapılan hatalar

- Derece kullanmak: `deg * Math.PI / 180` verin.
- Matematik kitaplarındaki gibi 0'ın saat 3'te olmasını beklemek: burada 0 saat 12'dedir ve açılar saat yönünde artar.
