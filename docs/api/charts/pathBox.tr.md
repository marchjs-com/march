`pathBox(d)`, bir SVG yol yazısını ölçer ve sınır kutusunu `[x0, y0, x1, y1]` (sol, üst, sağ, alt) olarak döndürür.
Yalnızca yol metnini okur; bu yüzden DOM olmadan, bir derleme betiğinde ya da sunucuda çalışır. `ChoroplethMap` onu,
verdiğin şekillerin kapsamını bulmak (harita çerçeveye sığsın diye) ve bir bölgenin etiket için yeterince büyük olup
olmadığına karar vermek için kullanır. Kendi haritan için `shapes` ya da `viewBox` hazırlarken sen de kullanabilirsin.

## Parametreler

- `d` — bir SVG yolunun `d` özniteliği. Mutlak ve göreli tüm komutlar anlaşılır: `M L H V C S Q T A Z`.

## Dönüş değeri

Yolun kendi birimlerinde bir `[x0, y0, x1, y1]` demeti. Boş ya da çözümlenemeyen yol için `[0, 0, 0, 0]` döner.

Kutu, yolun geçtiği noktalardan (her parçanın bitiş noktası) kurulur; eğrilerin kontrol noktaları ve yayların
şişkinliği yok sayılır. Çokgen benzeri harita yollarında (GeoJSON'dan türeyen düz çizgiler) tam sonuç verir; belirgin
eğrili bir yolda gerçek çizgi kutunun biraz dışına taşabilir.

## Örnek

```ts
import { pathBox } from "march/charts";

const [x0, y0, x1, y1] = pathBox("M10 20L110 20L110 70L10 70Z");
// [10, 20, 110, 70]

// Fit a viewBox around your own shapes
const shapes = [{ id: "a", name: "A", d: "M0 0H50V30H0Z" }, { id: "b", name: "B", d: "M60 10h40v40h-40z" }];
const boxes = shapes.map((s) => pathBox(s.d));
const width = Math.max(...boxes.map((b) => b[2]));
const height = Math.max(...boxes.map((b) => b[3]));
// ChoroplethMap({ shapes, viewBox: [width, height] }) -> viewBox [100, 50]
```

## Sık yapılan hatalar

- Eğrili bir yolun tam dış çizgisini beklemek: yalnızca bitiş noktaları sayılır.
- Bütün bir SVG öğesini ya da yol listesini vermek: tek bir yol yazısı alır (birkaç yolu kendin birleştir).
