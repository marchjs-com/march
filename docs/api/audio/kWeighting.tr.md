`kWeighting(rate)`, bir ses yüksekliği ölçerinin insan gibi "duymasını" sağlayan iki süzgeci döndürür. Ham sinyal gücü
algılanan yükseklikle uyuşmaz: kulak çok düşük frekanslara daha az, tizlere biraz daha duyarlıdır. LUFS'un arkasındaki
ITU-R BS.1770 standardı, ölçmeden önce sinyali bir yüksek raf ve ardından bir yüksek geçiren süzgeçten ("K
ağırlıklandırma") geçirerek bunu düzeltir. Bu işlev, o iki süzgecin katsayılarını herhangi bir örnekleme hızı için hesaplar.
`loudness()`'un yapı taşıdır; uygulama kodunda `loudness(source)` kullanıp sinyallerini oku.

## Ne zaman kullanılır

- Örnekleri kendin K ağırlıklandırıyorsan: bir `AudioWorklet` içinde, Web Worker'da ya da çözülmüş bir dosya gibi çevrimdışı
  bir tamponda ve `loudness()`'un kullandığı süzgecin aynısını istiyorsan.
- Canlı bir kaynağın yüksekliği gerekiyorsa: bunun yerine `loudness` kullan.

## Nasıl çalışır

Standart süzgeçlerini yalnızca 48 kHz için yayımlar. `kWeighting` bunları analog prototiplerinden her `rate` için yeniden
türetir (libebur128'in yaptığı gibi): 1. aşama yaklaşık 1,5 kHz üzerinde yaklaşık +4 dB'lik bir yüksek raftır (başın
etkisini modeller), 2. aşama yaklaşık 38 Hz'lik RLB yüksek geçirendir. Her aşama, `a0` 1'e normalize edilmiş
`[b0, b1, b2, a1, a2]` biçiminde bir biquad'dır. 48 kHz'de sayılar standardın tablosuyla örtüşür. Hesaplamak ucuzdur; yine
de örnekleme hızı başına bir kez hesapla ve sakla.

## Parametreler

- `rate` — örnekleme hızı, Hz (örneğin 44100 ya da 48000).

## Dönüş değeri

`[shelf, highPass]`, her biri 5 sayılık `[b0, b1, b2, a1, a2]` dizisi. Önce rafı, sonra yüksek geçireni doğrudan biçim I ile
uygula:

`y[n] = b0·x[n] + b1·x[n−1] + b2·x[n−2] − a1·y[n−1] − a2·y[n−2]`

## Örnek

```ts
import { kWeighting, lufs } from "march/audio";

// K-weight a block of mono samples and read its loudness
function blockLoudness(x: Float32Array, rate: number): number {
  const [shelf, high] = kWeighting(rate);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0, w1 = 0, w2 = 0, sum = 0;
  for (const v of x) {
    const y = shelf[0]! * v + shelf[1]! * x1 + shelf[2]! * x2 - shelf[3]! * y1 - shelf[4]! * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y;
    const z = high[0]! * y + high[1]! * z1 + high[2]! * z2 - high[3]! * w1 - high[4]! * w2;
    z2 = z1; z1 = y; w2 = w1; w1 = z;
    sum += z * z;
  }
  return lufs(sum / x.length);   // mono: one channel's mean square
}
```

## Sık yapılan hatalar

- Aşamaları yanlış sırada uygulamak ya da birini atlamak: okuma artık LUFS olmaz.
- Standardın 48 kHz sayılarını 44,1 kHz sinyal için kullanmak: gerçek `rate`'i ver.
- Ölçüme ilk örnekten başlamak: süzgeçlerin oturması için biraz zaman gerekir; `loudness()` bu yüzden her pencerenin ilk
  çeyreğini yok sayar.
