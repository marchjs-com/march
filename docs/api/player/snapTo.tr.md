`snapTo(t, targets, within)`, altyazı düzenleyicisi zaman çizelgesinin mıknatısıdır: `t`'ye en yakın hedef zamanı döndürür, ama yalnız `within` saniye içindeyse. Aksi halde `null` döner ve sürükleme serbest kalır.

## Ne zaman kullanılır

- Oynatma kafasına, komşu ipucu kenarlarına ya da vuruş zamanlarına yapışması gereken bir sürükleme işleyicisi için.
- Bir değerin yakındaki işaretlere sıçraması gereken her zaman tabanlı arayüz için.
- Bir ızgaraya yuvarlamak için değil: verdiğiniz listeden seçer, adım hesaplamaz.

## Parametreler

- `t`: sürüklenen zaman, saniye.
- `targets`: yapışılacak zamanlar: örneğin oynatma kafası, diğer ipuçlarının başı ve sonu ve `beats(...)`.
- `within`: erişim, saniye. Mıknatıs her yakınlaştırmada aynı hissedilsin diye önce pikselden çevirin (`6 / pixelsPerSecond`).

## Dönüş değeri

`within` ya da daha az uzaklıktaki en yakın hedef, yoksa `null`. Eşitlikte listede ilk gelen kazanır.

## Örnek

```tsx
import { beats, snapTo } from "march/player";

const pxPerSec = 80; // zoom of the timeline
const targets = [playhead, ...otherCues.flatMap((c) => [c.start, c.end]), ...beats(96, 240)];

// while dragging a cue edge at time `t`: stick to a mark within 6 px
const place = (t: number) => snapTo(t, targets, 6 / pxPerSec) ?? t;
```

## Sık yapılan hatalar

- Erişimi piksel olarak vermek: birim saniyedir, yakınlaştırmaya bölün.
- `null` değerinin "yapışma yok" demek olduğunu unutmak: `snapTo(...) ?? t` kullanın.
