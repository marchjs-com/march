`niceTicks`, verinizin en küçük ve en büyük değerini alır ve ona düzgün bir eksen döndürür: dışa doğru yuvarlak sayılara
yuvarlanmış tanım aralığı, adım ve çentik değerleri. 3'ten 97'ye giden veri için 3'te başlayıp 97'de biten, çentikleri
tuhaf yerlerde bir eksen yerine 20'şer adımlarla 0'dan 100'e bir eksen alırsınız.

## Ne zaman kullanılır

- Çubuk ya da çizgiler kenara değmesin ve çentikler okunaklı olsun diye bir değer ekseninin tanım aralığını belirlemek.
- Yalnızca adım: **niceStep**. Mevcut bir ölçeğin çentikleri: `scaleLinear(...).ticks()`; yuvarlanmış aralıkta ölçek:
  `scaleLinear(...).nice()` (bunu çağırır).

## Nasıl çalışır

1. Sonlu olmayan `min` ya da `max` için `0` ve `1`'e düşülür. `min > max` ise yer değiştirirler.
2. İkisi eşitse aralık yoktur: 0 için aralık 0'dan 1'e olur; aksi halde yüksekliği sıfır eksen çıkmasın diye iki yanda
   değerin %10'u kadar genişler.
3. `step = niceStep(max - min, count)`.
4. `min` aşağı, `max` yukarı `step`'in katlarına yuvarlanır; çentikler yeni `min`'den yeni `max`'a `step` adımlarla gider.
   Değerler 12 anlamlı basamağa yuvarlanır; çentik tam `0.3` olur, `0.30000000000000004` değil.

`count`, çentik değil aralık sayısıdır; yaklaşık o kadar elde edersiniz.

## Parametreler

- `min`, `max` — verinin uç değerleri.
- `count` — istenen aralık sayısı (varsayılan 5).

## Dönüş değeri

`{ min, max, step, ticks }`: yuvarlanmış aralık, adım ve çentik değerleri (iki uç dahil).

## Örnek

```ts
import { niceTicks, scaleLinear } from "march/charts";

const values = [3, 41, 97, 66];
const t = niceTicks(Math.min(...values), Math.max(...values), 5);
// { min: 0, max: 100, step: 20, ticks: [0, 20, 40, 60, 80, 100] }

const y = scaleLinear([t.min, t.max], [200, 0]); // higher value, smaller y
const gridY = t.ticks.map((v) => y(v)); // [200, 160, 120, 80, 40, 0]
```

## Sık yapılan hatalar

- Boş veriden `NaN` vermek: sessizce 0 ile 1 alırsınız; önce boş veriyi kontrol edin.
- Aralığın genişleyeceğini unutmak: 97'lik çubuk ekseni doldurmaz; bu kasıtlıdır.
