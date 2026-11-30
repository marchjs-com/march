`PROP_RANGE`, bir `KeyframeTimeline`'daki her canlandırılan özellik için yazılabilecek değerleri veren bir arama
tablosudur. Anahtarı `TimelineProp`'tur (`"x"`, `"y"`, `"scale"`, `"rotate"`, `"opacity"`) ve her girdi bir `[min, max]`
çiftidir:

| Özellik | Aralık |
|---|---|
| `x` | -200 ile 200 arası (px) |
| `y` | -120 ile 120 arası (px) |
| `scale` | 0 ile 3 arası |
| `rotate` | -360 ile 360 arası (derece) |
| `opacity` | 0 ile 1 arası |

## Kim kullanır

`KeyframeTimeline` bunu anahtar kare denetçisinde okur: değer alanının `min` / `max`'ı buradan gelir ve yazılan sayı
aralığa kırpılır. Düzenleyicinin çevresindeki kendi araçların (içe aktarılan modeller için bir doğrulayıcı, kendi sayı
alanın, bir "rastgele" düğmesi) aynı sınırlar içinde kalabilsin diye dışa açılmıştır. Yalnızca bir zaman çizelgesi
gösteren uygulama kodunda ihtiyacın olmaz.

## Örnek

```ts
import { PROP_RANGE, type TimelineProp } from "march/ui";

// keep an imported value inside what the editor itself would accept
function clampValue(prop: TimelineProp, value: number): number {
  const [min, max] = PROP_RANGE[prop];
  return Math.min(max, Math.max(min, value));
}

clampValue("opacity", 1.4); // 1
clampValue("rotate", -720); // -360
```

## Dikkat edilecekler

- Bu, **denetçinin** sınırıdır; modelin ya da oynatmanın değil. Verdiğin model aralığın dışında bir değer taşıyabilir;
  şeritler, sahne ve `sample` onu olduğu gibi kullanır.
- Girdiler yalnızca `[min, max]`'tır; denetçinin kullandığı adım (1, `scale` ve `opacity` için 0.05) tabloda yoktur.
- Değiştirme: sayfadaki bütün zaman çizelgeleri aynı nesneyi paylaşır.
