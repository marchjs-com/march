`LYRIC_CARD_SIZES`, her `LyricCard` düzeninin ölçek 1'deki piksel boyutunu listeler: `square` 1080 x 1080, `story` 1080 x 1920 (9:16) ve `wide` 1920 x 1080 (16:9). Kısa kenar her zaman 1080 pikseldir.

## Ne zaman kullanılır

- Bir kart için `LyricCard` ile aynı oranlarda kendi tuvalinizi ya da dışa aktarımınızı yaparken.
- Bir görüntünün boyutunu bir sosyal ağın beklediğiyle karşılaştırmak.
- Bir düzenin en-boy oranını CSS için okumak.

## Nasıl çalışır

Düzen adından `[genişlik, yükseklik]` değerine sabit bir kayıttır. `lyricCardImage()` bunu `options.scale` ile çarpar (varsayılan 1; 2, bir kare için 2160 x 2160 verir) ve `drawLyricCard()` verdiğiniz her boyutta çizer; bu tablo bir başlangıç noktasıdır, sınır değil.

## Örnek

```tsx
import { LYRIC_CARD_SIZES } from "march/player";

const [w, h] = LYRIC_CARD_SIZES.story; // 1080, 1920
const ratio = w / h; // 0.5625

// a canvas for a 2x square card
const [sw, sh] = LYRIC_CARD_SIZES.square;
const canvas = Object.assign(document.createElement("canvas"), { width: sw * 2, height: sh * 2 });
```

## Sık yapılan hatalar

- Kartları yeniden boyutlandırmak için girdileri değiştirmek: kayıt paylaşılan bir varsayılandır. Bunun yerine görüntünün `scale` seçeneğini kullanın.
- Dizinin `[yükseklik, genişlik]` olduğunu sanmak: `[genişlik, yükseklik]`'tir.
