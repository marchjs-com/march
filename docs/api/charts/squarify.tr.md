`squarify`, treemap yerleşimini hesaplar: bir dikdörtgeni her değer için alanı değerle orantılı daha küçük bir dikdörtgene
böler ve her dikdörtgeni mümkün olduğunca kareye yakın tutmaya çalışır ("squarified" algoritması); çünkü kareler uzun ince
şeritlere göre gözle daha kolay karşılaştırılır.

## Ne zaman kullanılır

- Bir hiyerarşi düğümünün çocuklarını ebeveynlerinin alanına yerleştirmek: `squarify(children.map(c => c.value), rect)`; iç içe
  treemap için her çocuğun içinde tekrarlayın.
- Bütünün parçalarını açıyla göstermek: **partition**.

## Nasıl çalışır

Değerleri içeride büyükten küçüğe sıralar ama dikdörtgenleri `values`'ınızın sırasıyla döndürür (`result[i]`, `values[i]`'ye
aittir). Sonra dikdörtgeni satır satır doldurur: kısa kenar boyunca, satırdaki en kötü en-boy oranı iyileştiği sürece öğeleri
mevcut satıra ekler, sonra kalan alanda yeni satır başlatır. Negatif değerler 0 sayılır. Değeri 0 olan öğe, `r`'nin başlangıç noktasında sıfır
genişlik ve yükseklikli bir dikdörtgen alır.

Tüm değerler 0 ise ya da dikdörtgenin genişliği/yüksekliği yoksa sonuçların hepsi dikdörtgenin başlangıcında boş `{ x, y, w: 0,
h: 0 }` olur. Sonuçların toplam alanı `r`'nin alanına eşittir; boşluk eklenmez (aralık için sonuçları kendiniz içeri
çekin). Değerler yuvarlanmaz.

## Parametreler

- `values` — her öğe için bir sayı.
- `r` — `{ x, y, w, h }`: doldurulacak alan.

## Dönüş değeri

`values` ile aynı sıra ve uzunlukta `Rect[]` (`{ x, y, w, h }`).

## Örnek

```tsx
import { squarify } from "march/charts";

const items = [
  { name: "Rent", value: 1200 },
  { name: "Food", value: 600 },
  { name: "Travel", value: 300 },
  { name: "Other", value: 100 },
];
const rects = squarify(items.map((i) => i.value), { x: 0, y: 0, w: 400, h: 240 });

export const Tiles = () => (
  <svg viewBox="0 0 400 240">
    {rects.map((r, i) => (
      <g>
        <rect x={r.x + 1} y={r.y + 1} width={Math.max(0, r.w - 2)} height={Math.max(0, r.h - 2)} fill={`var(--m-cat-${i + 1})`} />
        <text x={r.x + 6} y={r.y + 18}>{items[i]!.name}</text>
      </g>
    ))}
  </svg>
);
```

## Sık yapılan hatalar

- Sonucun büyüklüğe göre sıralı olmasını beklemek: girdi sırasını izler.
- Etiketleri gizlememek: küçücük öğe de dikdörtgen alır; `w` ya da `h` küçükse metni gizleyin.
- Sayı yerine düğüm vermek.
