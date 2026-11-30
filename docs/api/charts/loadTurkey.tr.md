`loadTurkey()`, Türkiye'nin hazır haritasını indirir ve bir söz (promise) olarak döndürür. Harita (SVG yolları olarak 81
il) kendi parçasında durur; böylece Türkiye'yi hiç çizmeyen sayfalar bunun bedelini ödemez. `ChoroplethMap` hazır
haritaya ilk ihtiyaç duyduğunda `loadTurkey`'i kendisi çağırır, gelene kadar iskelet gösterir, sonra çizer. Onu yalnızca
il listesine kendi kodunda ihtiyaç duyarsan ya da haritayı grafik görünmeden önce hazır etmek istersen sen çağırırsın.

## Dönüş değeri

Şunları taşıyan modülün `Promise`'i:

- `TURKEY` — 81 ilin dizisi: `{ id, code, name, d, cx, cy }`. `id` `"tr34"` gibidir, `code` plaka kodu (1–81), `name`
  Türkçe ad, `d` SVG yolu, `cx` / `cy` etiket noktasıdır.
- `TURKEY_VIEWBOX` — `[1000, 423]`, bu yolların koordinat kutusu.

İçe aktarma bir kez yapılır; sonraki her çağrı aynı sözü döndürür, yani yeniden çağırmak bedavadır.

## Örnek

```ts
import { loadTurkey, ChoroplethMap } from "march/charts";

// Warm the chunk while the page is idle, so the map appears without a skeleton
requestIdleCallback(() => { void loadTurkey(); });

// Build sample data for every province, using the loaded list
async function sample() {
  const { TURKEY } = await loadTurkey();
  const rows = TURKEY.map((p) => ({ id: p.code, value: p.code % 10 }));
  document.body.append(ChoroplethMap({ data: rows, title: "Sample" }));
}
void sample();
```

## Sık yapılan hatalar

- Çizmeden önce beklemek: `ChoroplethMap` buna ihtiyaç duymaz, yüklemeyi kendisi halleder.
- Kendi `shapes`'ini veren bir sayfada çağırmak: Türkiye parçasını boşuna indirir.
- `TURKEY`'yi GeoJSON sanmak: 1000 x 423 birimlik alana zaten izdüşürülmüş SVG yol yazılarıdır.
