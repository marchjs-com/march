`buildParagraphs(cues, options?)`, bir ipucu parçasını `TranscriptView`'un gösterdiği paragraflara ve kelime listesine çevirir. Konuşan değişince, uzun bir duraklamadan sonra ya da bir paragraf çok uzayınca yeni paragraf başlar. Her kelime bir zaman alır; böylece bir kelimeye tıklayıp oraya atlanabilir ve söylenen kelime vurgulanabilir.

## Ne zaman kullanılır

- Kendi dökümünüzü, okuma görünümünüzü ya da zamanlı kelimelerde aramanızı kurarken.
- Dışa aktarım için metin hazırlarken: `transcriptText()` ile düz metin elde edilir.
- Hazır görünüm için `TranscriptView` kullanın.

## Parametreler

- `cues`: bir `Cue[]` (örneğin `track.cues`). Bölüm ipuçları ve boş ipuçları atlanır.
- `options.gap`: bu saniyeden uzun duraklama yeni paragraf başlatır, varsayılan 2.
- `options.max`: bu saniyeyi aşacak paragraf yeni bir paragraf başlatır, varsayılan 60.
- `options.lang`: ipucunun dili olmayan paragraflara yazılan dil.

## Dönüş değeri

`{ paras, words }`. Her `TranscriptParagraph`, `id`, `speaker`, `start`, `end`, `text`, `first` (ilk kelimesinin `words` içindeki sırası), kendi `words` ve `lang` taşır. Her `TranscriptWord`, `text`, `start`, `end`, `para` ve `at` (paragraf metnindeki konum) taşır. Konuşan `cue.speaker`'dan ya da ses parçasından gelir. Kelime zamanı olmayan ipucunun kelimeleri uzunluklarına göre ipucuna yayılır.

## Örnek

```tsx
import { buildParagraphs, transcriptText } from "march/player";

const cues = [
  { start: 0, end: 3, text: "Welcome to the show.", speaker: "Mert" },
  { start: 3.2, end: 6, text: "Thanks for having me.", speaker: "Ece" },
  { start: 6.1, end: 8, text: "Let's begin.", speaker: "Ece" },
];

const { paras, words } = buildParagraphs(cues, { gap: 2 });
paras.length; // 2: Mert, then Ece (her two cues are one paragraph)
words[0]; // { text: "Welcome", start: 0, end: ..., para: 0, at: 0 }
```

## Sık yapılan hatalar

- Sırasız liste vermek: ipuçları, bir `CueTrack`'in tuttuğu gibi zaman sırasında olmalı.
- Noktalamanın ayrı kelime olmasını beklemek: kelimeler metnin yazıldığı gibi parçalarıdır.
