`clusterComments(comments, duration, width, gap)`, belirli genişlikte bir izde iğneleri üst üste binecek zamana sabitlenmiş yorumları gruplar. `TimedComments`, kalabalık anların bir avatar yığını yerine sayılı tek bir iğne olması için bunu kullanır.

## Ne zaman kullanılır

- Bir arama çubuğu, dalga biçimi ya da zaman çizelgesi boyunca kendi yorum işaretleriniz için.
- İz genişliği değiştiğinde (yeniden boyutlandırma, yakınlaştırma) yeniden kümelemek.
- Hazır bileşen için `TimedComments` kullanın.

## Parametreler

- `comments`: bir `TimedComment[]` (`{ id?, time, text, name, avatar?, color? }`). Sonlu olmayan `time` değerli öğeler yok sayılır; sıra önemli değildir.
- `duration`: saniye olarak ortam uzunluğu. 0 ya da daha azsa bütün konumlar aynı olur ve tüm yorumlar tek kümede toplanır.
- `width`: piksel olarak iz genişliği. 0 ya da daha azsa her yorum tek başına kalır.
- `gap`: iğneler arası en küçük mesafe, piksel; öncekinden bundan yakın bir yorum onun grubuna katılır. `0` ya da daha azı her yorumu ayrı tutar.

## Dönüş değeri

Zamana göre sıralı `{ key, time, items }` kümeleri dizisi. `time` grubun ilk yorumunun zamanıdır, `items` yorumları zaman sırasıyla. Anahtar yorum `id` değeri, yoksa `time:name`'dir; anahtarlar çalıştırmalar arasında kararlıdır.

## Örnek

```tsx
import { clusterComments } from "march/player";

const comments = [
  { time: 10, text: "Nice intro", name: "Ada" },
  { time: 10.4, text: "Yes!", name: "Ece" },
  { time: 120, text: "The solo", name: "Mert" },
];

// a 245 s track drawn 600 px wide: pins closer than 24 px join
const clusters = clusterComments(comments, 245, 600, 24);
clusters.map((c) => [c.time, c.items.length]); // [[10, 2], [120, 1]]
```

## Sık yapılan hatalar

- `width` değerini öğenin boyutu yokken ölçmek: yorum başına bir küme ya da hiç küme alırsınız; yerleşimden sonra ölçün.
- Grubun ilk iğnesi yerine son öğeyle karşılaştırmak: uzun bir zincir, her adım grubun ilk iğnesine karşı denetimi geçtiği sürece bir grupta kalır.
