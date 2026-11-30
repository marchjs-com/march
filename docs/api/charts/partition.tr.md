`partition`, bir hiyerarşinin her düğümüne bir açı aralığı (başlangıç ve bitiş açısı) verir; böylece ağaç güneş patlaması
olarak çizilebilir: kök tam dairedir, çocukları onu değerleriyle orantılı paylaşır, onların çocukları ebeveynlerinin diliminini
paylaşır ve dışarı doğru böyle sürer.

## Ne zaman kullanılır

- Güneş patlaması ya da radyal ağaç: **hierarchy** ile kurun, `partition` hesaplayın, her aralığı **arcPath** ile çizin;
  halka yarıçapı için düğümün `depth`'ini kullanın.
- Dikdörtgen treemap: **squarify**.

## Nasıl çalışır

Kökten `[a0, a1]` ile başlanır; her düğümün aralığı çocukları arasında sırayla, `child.value / node.value` oranıyla bölünür;
ilk çocuk düğümün başlangıç açısından başlar. Değeri 0 olan düğüm çocuklarına sıfır aralık verir. Varsayılan aralık tam
turdur, `0`'dan `2π`'ye; ama dairenin bir parçasını verebilirsiniz (örneğin yarım daire güneş patlaması). Açılar radyandır,
`polar` ve `arcPath` gibi saat 12'den saat yönünde.

Sonuç, düğümden `[start, end]`'e bir `Map`'tir; düğümü `map.get(node)` ile bulursunuz. Kök de içindedir. Derinliği ne olursa olsun
tüm düğümleri içerir; gerekirse `descendants` ya da `node.depth` ile süzün.

## Parametreler

- `root` — kök düğüm (alt ağaç kökü de olur).
- `a0` — başlangıç açısı (varsayılan 0).
- `a1` — bitiş açısı (varsayılan `2π`).

## Dönüş değeri

`Map<HNode, [number, number]>`.

## Örnek

```tsx
import { hierarchy, partition, descendants, arcPath } from "march/charts";

const root = hierarchy({
  name: "All",
  children: [
    { name: "A", children: [{ name: "A1", value: 2 }, { name: "A2", value: 1 }] },
    { name: "B", value: 3 },
  ],
});
const spans = partition(root);
const ringW = 40;

export const Sunburst = () => (
  <svg viewBox="0 0 240 240">
    {descendants(root).map((n) => {
      const [a0, a1] = spans.get(n)!;
      return <path d={arcPath(120, 120, n.depth * ringW, (n.depth - 1) * ringW, a0, a1)} fill={`var(--m-cat-${n.branch + 1})`} />;
    })}
  </svg>
);
```

## Sık yapılan hatalar

- Başka bir ağacın düğümünü aramak: `Map` nesne kimliğini kullanır.
- Kökün tüm daireyi kapladığını unutmak: ortası boş istiyorsanız onu atlayın (`descendants` zaten atlar).
