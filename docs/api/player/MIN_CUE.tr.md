`MIN_CUE`, altyazı düzenleyicisinin geride bıraktığı en kısa ipucu süresidir (saniye): `0.1`. Bir sürükleme, yeniden zamanlama ya da dokun-eşle damgası bundan kısa bir ipucu üretmez.

## Ne zaman kullanılır

- Bir `CueTrack` üzerinde kendi düzenleme adımınızı yazıyor ve `retimeCue`, `insertCue` ve `tapStamp` ile aynı tabanı istiyorsanız.
- Girdiyi doğrularken: `end - start >= MIN_CUE`.
- Okuma hızı kuralı değildir: bir ipucunun ne kadar hızlı okunduğu için `cps()`'e bakın.

## Nasıl çalışır

Düz bir sayı sabitidir. Düzenleme işlevleri onu bir ipucunun en düşük uzunluğu olarak (bölerken yarısını pay olarak) kullanır; böylece bir ipucu her zaman seçilip yeniden sürüklenebilir.

## Örnek

```tsx
import { MIN_CUE, retimeCue } from "march/player";

const track = { cues: [{ start: 1, end: 3, text: "Hello" }] };

// ask for a 10 ms cue: the editor keeps it at MIN_CUE (0.1 s)
const shorter = retimeCue(track, 0, 2, 2.01);
const length = shorter.cues[0].end - shorter.cues[0].start; // 0.1

const valid = (c: { start: number; end: number }) => c.end - c.start >= MIN_CUE;
```

## Sık yapılan hatalar

- Onu önerilen süre sanmak: bir taban değeridir, iyi bir uzunluk değil. Bir satır için iki saniye tipiktir.
- Milisaniyeyle karşılaştırmak: birim saniyedir.
