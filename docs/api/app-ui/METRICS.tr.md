`METRICS`, dock'un sabit **piksel ölçülerini** tutar: alanlar arası boşluk, katlanmış şeridin kalınlığı, grubun sekme
başlığının yüksekliği, dış kenardaki bırakma bandının genişliği ve çalışma alanının iç boşluğu. Geometri fonksiyonları
bunu varsayılan olarak okur.

## Ne zaman kullanılır

Modelin üstünde kendi geometrini ya da çizimini yaptığında: özel bir şerit boyutlamak, panelin üstündeki başlığa yer
bırakmak ya da `computeRects` ve `hitTest`'e değiştirilmiş değerler geçirmek için (ikisi de kısmi geçersiz kılma alır).
Dondurulmuştur: ortak varsayılanları değiştiremezsin, kendi sayılarını verirsin.

## Değer

Dondurulmuş bir `Metrics`: `{ gap: 6, strip: 28, header: 33, edge: 6, inset: 8 }`, hepsi px.

- `gap`: iki komşu arasındaki boşluk ve ayırıcının genişliği.
- `strip`: katlanmış şeridin kalınlığı.
- `header`: grubun sekme çubuğunun yüksekliği; içerik bunun altından başlar.
- `edge`: bırakmanın tüm çalışma alanına yerleştirdiği dış sınır bandının genişliği.
- `inset`: alanın çevresindeki kenar boşluğu; `DockLayout` bunu boş bırakır (ekranda da 8 kullanır).

## Örnek

```ts
import { METRICS, computeRects } from "march/app-ui";

// Bigger touch targets: a wider strip and gap, the other values kept.
const coarse = { strip: 36, gap: 10 };
const rects = computeRects(layout, { x: 8, y: 8, w: 1000, h: 600 }, coarse);

const contentTop = (groupId: string) => (rects.groups[groupId]?.y ?? 0) + METRICS.header;
```

## Sık yapılan hatalar

- Bir alana atama yapmak: nesne dondurulmuştur, atama hata verir ya da yok sayılır. Seçenek geçir.
- `computeRects` ile `hitTest`/`zoneRects`'te farklı `header` kullanmak: bırakma bölgeleri çizilenle uyuşmaz.
- `DockLayout`'un dokunmatik ekranda `strip` için 36, `gap` için 10 kullandığını unutmak.
