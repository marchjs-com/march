`insertCue(track, at, options?)`, `at` zamanına yeni bir ipucu ekler. İpucu varsayılan olarak iki saniye sürer ve sonraki ipucunun başladığı yerde bitecek biçimde kısaltılır. Yeni parçayı ve yeni ipucunun sırasını döndürür; yazmak için seçebilirsiniz.

## Ne zaman kullanılır

- Bir düzenleyicide "Satır ekle" düğmesi ya da Insert tuşu.
- Bir parçaya sıfırdan başlamak: oynatma kafasına ekleyip yazmak.
- Düz metinden çok sayıda zamanlı satır eklemek için `linesToTrack()` kullanın.

## Parametreler

- `track`: bir `CueTrack`.
- `at`: saniye olarak başlangıç (negatif değerler 0'da durur).
- `options.duration`: saniye olarak uzunluk, varsayılan 2.
- `options.text`: başlangıç metni, varsayılan boş.
- `options.speaker`: bir konuşan adı.

## Dönüş değeri

`{ track, index }`. İpucu başlangıca göre sıraya konur, `index` düştüğü yerdir. Uzunluğu en az `MIN_CUE`'dur ve `at + MIN_CUE`'dan sonra başlayan sonraki ipucuna taşmaz.

## Örnek

```tsx
import { insertCue } from "march/player";

let track = { cues: [{ start: 0, end: 2, text: "One" }, { start: 5, end: 7, text: "Three" }] };

const r = insertCue(track, 3, { text: "Two", speaker: "Ece" });
track = r.track;
r.index; // 1: the new cue sits between the others, 3 s to 5 s
```

## Sık yapılan hatalar

- Yeni ipucunun sonda olduğunu varsaymak: sıraya yerleşir, `index` kullanın.
- Başka bir ipucunun içine ekleyip bölünmesini beklemek: ipuçları çakışır. Birini kesmek için `splitCue()` kullanın.
