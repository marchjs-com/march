`arcLine`, bir çember üzerinde bir açıdan diğerine giden açık bir SVG yolu döndürür. Dolgu alanı ve merkeze dönen çizgi yoktur:
`stroke` ile çizersiniz. Gösterge izi, ilerleme halkası, radyal eksen ya da bir grafiğin çevresindeki halkanın şeklidir.

## Ne zaman kullanılır

- Çizgiyle çizilecek eğri (gösterge bandı, halka ilerleme, yay eksen): **arcLine**.
- Dolgulu dilim ya da halka parçası: **arcPath**.

## Nasıl çalışır

Açılar radyandır, saat 12'den saat yönünde. Yol `a0` noktasından başlar, sonra `a1`'e tek bir dairesel yay çizer (aralık yarım
turdan büyükse "büyük yay" bayrağını kendisi seçer). Koordinatlar iki ondalığa yuvarlanır.

- Tam bir tur (2π) ya da daha büyük aralık, iki yarım yaydan oluşan eksiksiz, kapalı bir daire çizer (tek bir SVG yayı
  başladığı noktada bitemez, bu yüzden ortadan ikiye bölünür). Boşluk yoktur.
- `a1 <= a0` ise `""` döner.

İlerleme göstermek için izi tam aralıkla, değeri aynı başlangıç açısı ve daha kısa bitiş açısıyla çizin; sevimli görünmesi için
`stroke-linecap="round"` verin.

## Parametreler

- `cx`, `cy` — merkez.
- `r` — çizginin yarıçapı.
- `a0`, `a1` — radyan cinsinden başlangıç ve bitiş açısı.

## Dönüş değeri

Bir yol string'i; aralık boşsa `""`.

## Örnek

```tsx
import { arcLine } from "march/charts";

let $value = 0.72; // 0..1
const start = -Math.PI * 0.75, span = Math.PI * 1.5; // a three-quarter gauge, open at the bottom

export const Gauge = () => (
  <svg viewBox="0 0 200 200" fill="none" stroke-width="14" stroke-linecap="round">
    <path d={arcLine(100, 100, 80, start, start + span)} stroke="var(--m-surface-3)" />
    <path d={arcLine(100, 100, 80, start, start + span * $value)} stroke="var(--m-accent)" />
  </svg>
);
```

## Sık yapılan hatalar

- Doldurmak: açık yayın içi yoktur; dolgu için `arcPath` kullanın.
- Bir turdan uzun aralığın iki kez dolanmasını beklemek: bir turdan itibaren her şey aynı tek kapalı dairedir.
