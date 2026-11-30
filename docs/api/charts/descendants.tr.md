`descendants`, bir hiyerarşi düğümünün altındaki bütün düğümleri düz bir dizi olarak listeler; böylece bütün bir ağacı (ya da
birkaç seviyesini) özyinelemeli fonksiyon yazmadan sıradan `map` ya da `filter` ile gezebilirsiniz.

## Ne zaman kullanılır

- **hierarchy** ile kurulan ağacın tüm düğümlerini çizmek ya da saymak: her hücrenin etiketi, "kaç yaprak var".
- Yalnız doğrudan çocuklar: `node.children` kullanın.

## Nasıl çalışır

Ağacı derinlemesine gezer, ebeveynler çocuklarından önce gelir (pre-order): ebeveyn ilk çocuğunun hemen önünde yer alır.
Verdiğiniz `root` sonuca dahil değildir. `maxDepth`, `root`'un altında kaç seviye döneceğini sınırlar: `1` yalnız doğrudan
çocukları, `2` çocukları ve torunları verir; varsayılan sınırsızdır. Sınırın altındaki düğümler (kendi torunlarıyla)
atlanır. Her çağrıda yeni bir dizi döner; düğümler ağaçtakilerle aynı nesnelerdir.

## Parametreler

- `root` — bir düğüm (genelde `hierarchy`'nin döndürdüğü kök; alt ağaç için herhangi bir düğüm de olur).
- `maxDepth` — `root`'un altında dahil edilecek seviye sayısı (varsayılan `Infinity`).

## Dönüş değeri

`HNode[]`.

## Örnek

```ts
import { hierarchy, descendants } from "march/charts";

const root = hierarchy([
  { name: "Apps", children: [{ name: "Web", value: 4 }, { name: "Mobile", value: 6 }] },
  { name: "Docs", value: 2 },
]);

const leaves = descendants(root).filter((n) => n.children.length === 0);
console.log(leaves.map((n) => n.label)); // ["Web", "Mobile", "Docs"]

const firstLevel = descendants(root, 1); // Apps and Docs only
```

## Sık yapılan hatalar

- Kökün sonuçta olmasını beklemek.
- Yaprakları `depth` ile saymak: yapraklar farklı derinliklerde olabilir; `children.length === 0`'a bakın.
- Dönen diziyi değiştirip ağacın değişmesini beklemek: o, referansların bir kopyasıdır.
