`toD(points, closed)` düz bir koordinat listesini SVG yol metnine (`<path>` öğesinin `d` özniteliği) çevirir. `march/motion`
içindeki yol yardımcılarının son adımıdır: bir şekli yeniden örnekledikten, düzleştirdikten ya da ara değerini hesapladıktan
sonra düz noktalara indirgenmiş halini `M x y L x y ... Z` biçiminde geri yazar ve sonucu bir `<path>` içine koyabilirsin.

## Ne zaman kullanılır

- Noktaları kendin hesapladın (çokgen, dalga, grafik çizgisi) ve `d` metni gerekiyor: `toD`.
- Elinde `d` metni var ve noktaları istiyorsun: `flatten(d)` ya da `resample(d, n)` çoklu çizgileri verir.
- İki şeklin arasında bir yol istiyorsun: `interpolatePath(a, b)` zaten `d` metni üreten bir işlev döndürür (yeniden
  örneklenmesi gereken şekillerde içeride `toD` kullanır).
- Yumuşak eğriler: `toD` yalnızca düz çizgi parçaları yazar; çok nokta kullan ya da eğri komutlarını (`C`, `Q`) kendin yaz.

## Nasıl çalışır

`points` düz bir dizidir: `[x0, y0, x1, y1, ...]` (sıradan dizi ya da `Float64Array` gibi tipli dizi); `{ x, y }`
nesnelerinden oluşan dizi değildir. İlk çift `M` (git), sonraki her çift `L` (çizgi çiz) olur. `closed` doğruysa sona `Z`
eklenir ve son nokta ilk noktaya bağlanır. Her sayı iki ondalığa yuvarlanır; böylece metin kısa kalır. Boş liste boş metin
verir. Sonda tek kalan sayı y'si eksik bir çift gibi okunur (uzunluğun çift olduğundan emin ol).

İşlev saftır: DOM'a dokunmaz ve her çağrıda yeni bir metin döndürür.

## Parametreler

- `points` - düz koordinatlar: `[x0, y0, x1, y1, ...]`. Herhangi bir `ArrayLike<number>`.
- `closed` - şekli `Z` ile kapatmak (çokgen) için `true`, açık bırakmak (çizgi) için `false`.

## Dönüş değeri

`"M0 0L10 20L30 5Z"` gibi bir yol metni.

## Örnek

```tsx
import { toD } from "march/motion";

// A sine wave sampled at 60 points, as one open polyline.
function Wave(props: { width: number; height: number; amplitude: number }) {
  const n = 60;
  const pts: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * props.width;
    const y = props.height / 2 + Math.sin((i / (n - 1)) * Math.PI * 4) * props.amplitude;
    pts.push(x, y);
  }
  return <svg width={props.width} height={props.height}>
    <path d={toD(pts, false)} fill="none" stroke="currentColor" stroke-width="2" />
  </svg>;
}
```

## Sık yapılan hatalar

- `[{ x, y }, ...]` nesneleri vermek: düz bir sayı dizisi bekler.
- Tek sayıda eleman: son sayının eşi olmaz ve metinde `NaN` çıkar.
- Eğri ya da çok hassas bir şekil beklemek: değerler 0,01'e yuvarlanır ve yalnızca çizgi çizilir.
