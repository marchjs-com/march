`arcPath`, bir çember ya da halka diliminin SVG yolunu (`d` özniteliği) döndürür: pasta dilimi, simit parçası, gösterge
bandı, güneş patlaması hücresi. Merkezi, yarıçapları, başlangıç ve bitiş açısını verirsiniz; size doldurulacak kapalı bir şekil
verir.

## Ne zaman kullanılır

- Dolgulu bir dilim ya da halka parçası: **arcPath**.
- Dolgusuz yalnız bir çizgi (gösterge izi, `stroke-width` ile çizilen ilerleme halkası): **arcLine**.
- Çember üzerinde tek bir noktanın konumu: **polar**.

## Nasıl çalışır

Açılar radyandır, saat 12'den saat yönünde (bkz. `polar`). `r` dış yarıçap, `r0` iç yarıçaptır.

- `r0 = 0` pasta dilimi çizer: dış kenarda bir yay, sonra merkeze düz çizgiler.
- `r0 > 0` halka kesiti (simit parçası) çizer: dış yay, iç yarıçapa çizgi, iç yay geri, kapanış.
- `a1 - a0` tam bir tura (2π) ulaşırsa sonuç iki yarım yaydan oluşan tam bir dairedir; `r0 > 0` ise halkadır (iç çember ters
  yönde çizilir, delik boş kalır).
- `a1 <= a0` ise aralık boştur ve `""` dönersiniz.

Koordinatlar iki ondalığa yuvarlanır. Fonksiyon animasyon yapmaz; bir dilimi animasyonlamak için açıları (örneğin `tween` ile)
ara değerleyin ve her kare için `arcPath`'i çağırın.

## Parametreler

- `cx`, `cy` — merkez.
- `r` — dış yarıçap.
- `r0` — iç yarıçap (pasta dilimi için 0).
- `a0`, `a1` — radyan cinsinden başlangıç ve bitiş açısı.

## Dönüş değeri

Bir yol string'i; boş aralık için `""`.

## Örnek

```tsx
import { arcPath } from "march/charts";

const parts = [30, 50, 20]; // values
const total = parts.reduce((a, b) => a + b, 0);
let from = 0;

const slices = parts.map((v, i) => {
  const to = from + (v / total) * Math.PI * 2;
  const d = arcPath(100, 100, 80, 50, from, to); // donut: outer 80, inner 50
  from = to;
  return <path d={d} fill={`var(--m-cat-${i + 1})`} />;
});

export const Donut = () => <svg viewBox="0 0 200 200">{slices}</svg>;
```

## Sık yapılan hatalar

- Yarıçapları ters vermek: `r` dış, `r0` iç yarıçaptır.
- Derece vermek.
- `a1 = a0 + TAU` ve `r0 > 0` ile tam daire çizip dolu disk beklemek: halka elde edersiniz.
