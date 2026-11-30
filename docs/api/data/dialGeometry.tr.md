`dialGeometry(variant, sweep)`, bir Gauge'un SVG kadranında parçaların nerede durduğunu döndürür: ibre göbeğinin
merkezi, ölçeğin yarıçapı, viewBox'ın yüksekliği, göstergenin ve kadran yazısının dikey konumları. Bütün sayılar
viewBox birimindedir; her Gauge 200 birim genişliğindedir ve CSS ile `size` kadar px'e ölçeklenir.

## Ne zaman kullanılır

Gauge'un iç yapı taşıdır; bir Gauge'un üstüne (`inlay` ile) ya da yanına bir şey çizen ve onu göbekle ya da yayla
hizalaması gereken bileşen yazarları için dışa açılmıştır. Uygulama kodunun buna ihtiyacı yoktur: içeriği Gauge'un
kendi prop'larıyla (`readout`, `caption`, `inlay`) yerleştir.

## Parametreler

- `variant` — `"speedometer"`, `"tachometer"`, `"half"` ya da `"vu"` (`GaugeVariant` tipi).
- `sweep` — Gauge'a verilen ölçek açısı, derece (90–360).

## Dönüş değeri

Bir `{ cx, cy, r, h, readY, capY }` nesnesi:

- `vu`: `{ cx: 100, cy: 152, r: 112, h: 126, readY: 92, capY: 106 }` — göbek görünen alanın altında durur, böylece ibre
  bir VU ölçerdeki gibi salınır.
- `sweep > 180` olan diğer görünümler (yuvarlak kadran): `{ cx: 100, cy: 100, r: 88, h: 200, readY: 142, capY: 66 }`.
- 180° ya da daha dar açı (yarım kadran): `{ cx: 100, cy: 100, r: 88, h: 150, readY: 130, capY: 68 }`.

`readY / h`, Gauge'un göstergeyi yerleştirdiği yükseklik payıdır (CSS `top` yüzdesi olarak).

## Örnek

```tsx
import { Gauge, dialGeometry } from "march/data";

// a small logo centred above the hub of a 270° dial
const g = dialGeometry("speedometer", 270);
// the inlay box covers the whole face, so the SVG fills it with the same viewBox as the dial
const logo = <svg viewBox={`0 0 200 ${g.h}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
  <text x={g.cx} y={g.cy - 30} text-anchor="middle" font-size="10">TURBO</text>
</svg>;

<Gauge value={$speed} max={240} inlay={logo} />;
```

## Sık yapılan hatalar

- Pikselle viewBox birimini karıştırmak: bu değerler, kadranın `size`'ı ne olursa olsun 200 genişlikteki viewBox'tadır.
- Sonucun `min` / `max` ile değişmesini beklemek: yalnızca görünüm ve açı belirleyicidir.
