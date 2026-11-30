`linePath`, ekran noktaları listesini bir SVG yolunun `d` string'ine çevirir: çizgi grafiğin çizgisi ya da bir alanın dış
çizgisi. Çizginin noktalar arasında nasıl ilerleyeceğine (düz, yumuşatılmış ya da basamaklı) ve eksik verinin nasıl
gösterileceğine karar verir.

## Ne zaman kullanılır

- Zaten piksele çevirdiğiniz noktalardan (`scaleLinear`, `scaleTime`, `scaleBand` ile) bir çizgi serisinin çizgisi:
  **linePath**.
- Bir üst çizgi ile taban arasındaki dolgulu bant: **areaPath**.
- Yalnızca grafik kullanmak istiyorsanız: **LineChart** ve **AreaChart** bunu zaten yapar.

## Nasıl çalışır

Noktalar ekran koordinatında `[x, y]`'dir (y aşağı doğru büyür). `null` giriş ya da sonlu olmayan koordinatlı nokta bir
boşluktur.

- Varsayılan olarak ardışık noktaların her dizisi kendi alt yolunu (`M…`) oluşturur; boşluk çizgiyi böler.
- `connect = true` ile boşluklar kaldırılır ve çizgi kalan noktalardan tek parça geçer (`null` girişler ve sonlu olmayan
  noktalar birlikte atlanır; varsayılan kipteki boşluklar gibi).
- Tek noktalık dizi `M x,y` verir; çizilecek bir şey yoktur.

`curve` şunlardan biridir:

- `"linear"` (varsayılan): düz doğrular.
- `"smooth"`: monoton kübik (Fritsch-Carlson). Hiç taşmaz; eğri hiçbir zaman en düşük veri noktasının altına inmez. x'in
  artan olması gerekir.
- `"step"`: iki nokta arasının ortasında yatay basamak.
- `"step-before"`: çizgi sol x'te dikey gider, sonra bir sonraki noktaya yatay ilerler.
- `"step-after"`: çizgi sol noktadan yatay ilerler, sonraki noktanın x'inde dikey gider.

Koordinatlar bir ondalığa yuvarlanır.

## Parametreler

- `pts` — `([x, y] | null)[]`.
- `curve` — `Curve`, varsayılan `"linear"`.
- `connect` — boşlukları köprülemek için `true` (varsayılan `false`).

## Dönüş değeri

Bir yol string'i (nokta yoksa boş).

## Örnek

```tsx
import { linePath, scaleLinear } from "march/charts";

const data: (number | null)[] = [4, 7, null, 6, 9, 12];
const x = scaleLinear([0, data.length - 1], [10, 190]);
const y = scaleLinear([0, 12], [90, 10]);
const pts = data.map((v, i) => (v == null ? null : ([x(i), y(v)] as const)));

export const Spark = () => (
  <svg viewBox="0 0 200 100" fill="none" stroke="var(--m-accent)" stroke-width="2">
    <path d={linePath(pts, "smooth")} />          {/* two separate runs: a gap at index 2 */}
    <path d={linePath(pts, "smooth", true)} stroke-dasharray="3 3" /> {/* bridged */}
  </svg>
);
```

## Sık yapılan hatalar

- Piksel noktaları yerine veri değerleri vermek.
- `"smooth"`'u sırasız x ile kullanmak.
- Sonucu doldurmak: dolgu kapalı şekil ister; `areaPath` kullanın.
