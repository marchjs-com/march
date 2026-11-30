`collapseMode(root, groupId)`, bir grup şimdi katlansa şeridinin **hangi yönde olacağını** söyler: `"vertical"` (dar bir
sütun; başlık -90 derece döner) ya da `"horizontal"` (başlık hizasında ince bir bant). Yön üst bölmeyi izler: bir
**row** içindeki grup yatayda daralır, şeridi dikey olur; bir **col** içindeki grup dikeyde daralır, şeridi yatay olur.

## Ne zaman kullanılır

Katlama gerçekleşmeden önce katla düğmesini çizmek ya da adlandırmak (sola ya da yukarı bakan ok) veya kendi şeridinin
yönünü belirlemek için. `computeRects` gerçek şeritleri kurarken aynı kuralı kullanır.

## Parametreler

- `root`: ağaç (`layout.root`).
- `groupId`: grubun id'si.

## Dönüş değeri

`"vertical"` ya da `"horizontal"`. Hâlâ açık başka çocuğu olan en yakın üst bölme belirler (row dikey, col yatay verir);
katlama tüm dalı kapatacaksa bir üstteki bölme belirler. Bilinmeyen id ya da tek başına grup `"horizontal"` verir.

## Örnek

```ts
import { collapseMode, groupOf } from "march/app-ui";

const g = groupOf(layout, "files")!;
const icon = collapseMode(layout.root, g.id) === "vertical" ? "chevron-left" : "chevron-up";
```

## Sık yapılan hatalar

- Zaten katlanmış bir grubun yönünü `collapseMode`'dan okumak: grup şimdi kapanıyormuş gibi sayılarak ALACAĞI şeridi anlatır.
- `layout.root` yerine tüm `DockTree`'yi vermek.
