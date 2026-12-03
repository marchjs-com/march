`linesFromCues(track, from?, to?)`, bir zaman aralığına düşen ipuçlarının metin satırlarını toplar. Bir `LyricCard`'ın parçadan doldurulma yoludur: anı seçin, satırları alın.

## Ne zaman kullanılır

- Bir şarkıdan ya da podcast'ten paylaşılabilir alıntı: iki zaman arasındaki satırlar.
- Seçilen aralığın ne söylediğini önizlemek.
- Bütün metni almak için aralık `0` ile `Infinity` (varsayılan) olsun.

## Parametreler

- `track`: bir `CueTrack`, düz bir `Cue[]` ya da `null` / `undefined` (`[]` verir).
- `from`: saniye olarak aralığın başı, varsayılan 0.
- `to`: saniye olarak aralığın sonu, varsayılan `Infinity`.

## Dönüş değeri

Bir `string[]` satır. İpucu aralıkla çakışıyorsa sayılır: `from`'dan sonra biter ve `to`'dan önce başlar (kenarı değmesi sayılmaz). İpucu metinleri satır sonlarında bölünür, her satır kırpılır, boş satırlar atılır; sıra ipuçlarının zaman sırasıdır.

## Örnek

```tsx
import { LyricCard, linesFromCues } from "march/player";

const track = { cues: [
  { start: 0, end: 4, text: "First verse\nsecond line" },
  { start: 4, end: 8, text: "The chorus" },
  { start: 8, end: 12, text: "Last words" },
] };

linesFromCues(track, 3, 9); // ["First verse", "second line", "The chorus", "Last words"]
linesFromCues(track, 4, 8); // ["The chorus"]

export const Share = () => <LyricCard lines={linesFromCues(track, 4, 8)} title="Song" artist="Band" />;
```

## Sık yapılan hatalar

- İpuçlarının arasına düşen bir aralık vermek: boş dizi alırsınız.
- Kısmen örtüşen ipuçlarının kesilmesini beklemek: yalnız bir saniyesi örtüşse bile ipucu bütün olarak dahil edilir.
