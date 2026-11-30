`isAudioSource(x)`, bir değerin zaten bir `AudioSource` mu (`audioSource()`'un ürettiği şey) yoksa hâlâ ham bir girdi mi
(`"mic"`, bir `<audio>` öğesi, `MediaStream`, Web Audio düğümü ya da sayı işlevi) olduğunu söyler. Aynı zamanda bir
TypeScript tür koruyucusudur; `if` içinde değerin türü `AudioSource` olur.

## Ne zaman kullanılır

- `source` prop'u iki biçimi de kabul eden bir bileşen ya da yardımcı yazıyorsan ve buna göre dallanman gerekiyorsa.
- "Ne verildiyse bana bir kaynak ver" istiyorsan: bunun yerine `toAudioSource` çağır; bu kontrolü ve dönüşümü tek adımda
  yapar, yeni kaynağı da geçerli sahibe bağlar.

## Nasıl çalışır

Yalnızca March'ın özel işaretini taşıyan nesneler için true döndürür (`audioSource`'un koyduğu, `Symbol.for("march.audioSource")`
ile kaydedilmiş bir sembol). `level` ya da `start` var mı diye bakmaz; yani kendi yazdığın benzer bir nesne false'tur.
Sembol genel olduğu için, sayfada kütüphanenin birden çok kopyası olsa bile kontrol çalışır.

## Parametreler

- `x` — herhangi bir değer.

## Dönüş değeri

`x` bir `AudioSource` ise `true`; `null` ve `undefined` dahil geri kalan her şey için `false`.

## Örnek

```ts
import { audioSource, isAudioSource, type AudioSourceLike } from "march/audio";

// accept a ready source or anything a source can be made from
function listen(input: AudioSourceLike) {
  const src = isAudioSource(input) ? input : audioSource(input);   // narrowed to AudioSource in the true branch
  return src;
}

isAudioSource(audioSource("demo"));   // true
isAudioSource("demo");                // false: still an input
isAudioSource({ level: () => 0 });    // false: only real sources count
```

## Sık yapılan hatalar

- Bu kontrol olmadan `audioSource(input)` ile yeni kaynak üretmek: aynı mikrofon için ikinci bir kaynağa sahip olur ve onu
  durdurmak zorunda kalırsın; kaynakları olduğu gibi geçir.
- `false` dalında kendi ürettiğin kaynağı durdurmayı unutmak; `toAudioSource` bunu senin yerine yapar.
