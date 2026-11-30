`countBins(values, bins)`, `values`'tan kaçının `binsOf` ile yapılmış bir listedeki her kutuya düştüğünü sayar. İkisi
birlikte bir histogramın iki adımıdır (aralığı böl, sonra say) ve hiçbir şey çizmeden kullanılabilir: aralıklardan
oluşan bir tablo, bir dışa aktarım, sunucu tarafında bir rapor, bir test ya da `Histogram` ile örtüşmesi gereken kendi
SVG / canvas çizimin için.

## Ne zaman kullanılır

- `binsOf`'tan sonra bir histogramın çubuk yüksekliklerini (sayıları) almak.
- İkinci bir veri kümesini ilkiyle aynı kutulara saymak (eşit aralıklarda önce / sonra karşılaştırması).
- Doğrudan yoğunluk ya da birikimli toplam için değil: onları sayılardan hesapla (`sayı / (n × genişlik)`, birikimli
  toplam) ya da `density` / `cumulative` ile `Histogram`'a bırak.

## Parametreler

- `values` — sayılacak sayılar (`readonly number[]`).
- `bins` — `binsOf`'un döndürdüğü kutular (`{ index, x0, x1 }[]`). Eşit genişlikte ve sıralı olmalıdır: bir değerin
  yeri arama yapılarak değil, ilk `x0`, son `x1` ve kutu sayısından hesaplanır.

## Dönüş değeri

Kutu başına bir sayı, aynı sırada (`number[]`, `bins` ile aynı uzunlukta). `v` değeri `x0 ≤ v < x1` olan kutuya düşer;
son `x1`'e eşit bir değer son kutuda sayılır. İlk `x0`'dan küçük ya da son `x1`'den büyük değerler sayılmaz, `NaN`'lar
da sayılmaz. Kutu yoksa `[]` döner.

## Örnek

```tsx
import { binsOf, countBins } from "march/charts";

const before = [3, 4, 4, 6, 8, 9, 12];
const after = [2, 2, 3, 3, 4, 5, 7];

// one set of bins for both, so the counts compare range by range
const bins = binsOf([...before, ...after], { width: 2 });
const a = countBins(before, bins);
const b = countBins(after, bins);

countBins([0, 5, 10], binsOf([0, 10], { width: 5 }));
// [1, 2]: 0 is in [0, 5); 5 and 10 are in [5, 10] (the last edge is included)

function Comparison() {
  return <table>
    <thead><tr><th>Aralık</th><th>Önce</th><th>Sonra</th></tr></thead>
    <tbody>{bins.map((bin, i) => <tr><td>{bin.x0}–{bin.x1}</td><td>{a[i]}</td><td>{b[i]}</td></tr>)}</tbody>
  </table>;
}
```

## Sık yapılan hatalar

- Farklı genişlikte kutuları elle kurmak (`[0, 1)`, `[1, 10)`): sayım eşit genişlik varsayar, değerler yanlış kutulara
  düşer. `binsOf` kullan ya da eşit olmayan aralıkları kendi döngünle say.
- Kutuların dışındaki değerlerin ilk ya da son kutuya sıkıştırılmasını beklemek: atılırlar. Tüm veri kümelerini
  birlikte kutula (yukarıdaki gibi) ya da `binsOf`'a onları kapsayan bir `domain` ver.
- Sonucu toplayıp `values.length` beklemek: aralık dışı değerler ve `NaN`'lar toplamda yoktur.
