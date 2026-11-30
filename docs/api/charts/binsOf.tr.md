`binsOf(values, options?)`, bir histogramın kutularını hesaplar: değerlerini kapsayan ve yuvarlak sayılarda duran eşit
genişlikte `[x0, x1)` aralıkları. `Histogram` içeride bunu kullanır; aynı kutulara grafik olmadan ihtiyaç duyduğunda
sen çağırırsın: aralıklardan oluşan bir tablo, bir canvas çizimi, grafiğin gösterdiğiyle örtüşmesi gereken bir sunucu
raporu ya da bir test. Her kutuya düşen değerleri saymak için `countBins` ile birlikte kullan.

## Ne zaman kullanılır

- Ham sayıları bir tablo ya da liste için aralıklara toplamak ("0–5 dk", "5–10 dk").
- `Histogram` ile aynı eşiklerle kendi histogramını (SVG, canvas) çizmek.
- Zaten elindeki kategoriler için değil: onları `march/data`'daki `groupRows` / `aggregate` ile grupla.

## Parametreler

- `values` — kutulanacak sayılar (`readonly number[]`). Kutular için yalnızca en küçük ve en büyük değer önemlidir.
- `options` (isteğe bağlı):
  - `count` — yaklaşık kaç kutu. Varsayılan: Sturges kuralı, `ceil(log2(n) + 1)`. Aralık kabaca bu kadar adımla düzgün
    çentiklere yuvarlanır; sonuç birkaç fazla ya da eksik olabilir.
  - `width` — kesin kutu genişliği; `count`'a üstün gelir. Kutular o zaman genişliğin bir katında başlar (domain
    verildiyse `domain[0]`'da).
  - `domain` — değerlerin kendi aralığı yerine kutulanacak `[min, max]`. Son yine tam kutulara dışa doğru yuvarlanır.

## Dönüş değeri

En düşükten başlayarak sıralı `{ index, x0, x1 }` dizisi. Her kutu aynı genişliktedir; bir kutunun `x0`'ı bir
öncekinin `x1`'idir; değerler 12 anlamlı basamağa yuvarlanır, etiketlerde `0.1 + 0.2` artıkları görünmez. Son kutunun
üst kenarını da içermesi amaçlanır (`countBins` böyle sayar). Değer ve domain yoksa `[]` döner; en fazla 500 kutu
üretir; tüm değerler eşitse o değerde başlayan tek bir kutu verir.

## Örnek

```tsx
import { binsOf, countBins } from "march/charts";

const minutes = [1, 2, 3, 7, 9, 12, 18, 23];

binsOf(minutes);
// [{ index: 0, x0: 0, x1: 5 }, { index: 1, x0: 5, x1: 10 }, … { index: 4, x0: 20, x1: 25 }]

binsOf(minutes, { width: 10 });
// [{ x0: 0, x1: 10 }, { x0: 10, x1: 20 }, { x0: 20, x1: 30 }]

// a plain table that matches the Histogram on the same page
function DurationTable(props: { values: number[] }) {
  const bins = () => binsOf(props.values, { width: 5 });
  const counts = () => countBins(props.values, bins());
  return <table>
    <tbody>{bins().map((b, i) => <tr><td>{b.x0}–{b.x1} dk</td><td>{counts()[i]}</td></tr>)}</tbody>
  </table>;
}
```

## Sık yapılan hatalar

- Tam olarak `count` kadar kutu beklemek: sayı, yuvarlak eşikler için bir hedeftir; kesin denetim için `width` kullan.
- `domain: [0, 97]`'nin 97'de bitmesini beklemek: son kenar tam bir kutuya yukarı yuvarlanır (burada 100).
- Metin vermek (CSV'den ya da formdan): metin olarak karşılaştırılır, `["9", "10", "100"]` anlamsız tek bir kutu verir.
  Önce `Number` ile çevir (`NaN` değerler yok sayılır).
- Bir veri kümesinin kutularıyla daha geniş aralıklı başka bir kümeyi saymak: ilk kutudan önceki ve son kenardan
  sonraki değerleri `countBins` saymaz.
