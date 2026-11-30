`projectGeo(collection, width?)`, bir GeoJSON `FeatureCollection`'ı (boylam ve enlemler), `ChoroplethMap`'in çizdiği düz SVG
şekillerine çevirir: her özellik için bir `{ id, name, d, cx, cy }` ve yanında bir `viewBox`. Derecelerden oluşan bir
harita doğrudan çizilemez; önce x / y koordinatlarına düzleştirilmesi gerekir. `projectGeo` en yalın işe yarar
düzleştirmeyi yapar (eşdikdörtgen; şekiller yana gerilmesin diye boylam, orta enlemin kosinüsüyle ölçeklenir).

Onu nadiren çağırırsın: bir GeoJSON koleksiyonunu `ChoroplethMap`'in `shapes`'i olarak vermek, izdüşümü senin yerine
yapar. Bir kez (derleme sırasında ya da yüklenirken) izdüşürüp sonucu yeniden kullanmak, şekilleri düzenlemek
(yeniden adlandırmak, süzmek, birleştirmek) ya da yolları grafik dışında kullanmak istediğinde kendin çağır.

## Parametreler

- `fc` — bir GeoJSON `FeatureCollection`. `Polygon` ya da `MultiPolygon` geometrili özellikler çizilir; başka
  geometriler ve geometrisi olmayan özellikler boş yol üretir. Delikler korunur.
- `width` — izdüşürülmüş haritanın çıktı birimindeki genişliği (varsayılan `1000`). Yükseklik şeklin en-boy oranından
  gelir.

## Dönüş değeri

`{ shapes, viewBox }`:

- `shapes` — özellik başına bir girdi, aynı sırada. `id`, özelliğin `id`'si; yoksa `properties.id`,
  `properties.iso_3166_2`, `properties.name`, yoksa sırasıdır. `name`, `properties.name`; yoksa id'dir. `d` SVG yoludur.
  `cx` / `cy` etiket noktasıdır, en büyük dış halkanın merkezi (özelliğin alanı yoksa konmaz).
- `viewBox` — `[width, height]`; `viewBox` olarak vereceğin koordinat kutusu (koordinatlar iki ondalığa yuvarlanır).

Boş koleksiyon `{ shapes: [], viewBox: [width, width / 2] }` verir.

## Örnek

```ts
import { projectGeo, ChoroplethMap } from "march/charts";

const regions = {
  type: "FeatureCollection" as const,
  features: [
    { type: "Feature", id: "north", properties: { name: "North" },
      geometry: { type: "Polygon", coordinates: [[[0, 5], [10, 5], [10, 10], [0, 10], [0, 5]]] } },
    { type: "Feature", id: "south", properties: { name: "South" },
      geometry: { type: "Polygon", coordinates: [[[0, 0], [10, 0], [10, 5], [0, 5], [0, 0]]] } },
  ],
};

// Project once and reuse; the chart would do the same if you passed `regions` as `shapes`
const { shapes, viewBox } = projectGeo(regions, 800);
const map = ChoroplethMap({ shapes, viewBox, data: [{ id: "north", value: 12 }, { id: "south", value: 7 }] });
```

## Sık yapılan hatalar

- Koordinatları ters sırada vermek: GeoJSON `[boylam, enlem]`'dir, `[enlem, boylam]` değil.
- Konik ya da Mercator görünümü beklemek: izdüşüm eşdikdörtgendir; bir ülke ya da bölge için yeterli, kutuplara yakın
  yerlerde zayıftır.
- `Point` ya da `LineString` özellikleri kullanmak: yalnızca çokgenler çizilir.
