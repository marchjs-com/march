`timeWords(track, i, lang?)`, kelime zamanı olmayan `i` ipucuna kelime zamanı verir; böylece kelime kelime zamanlanabilir (karaoke). Metin Türkçe için hecelere, diğer dillerde kelimelere bölünür ve ipucunun süresi harf sayısına göre parçalara dağıtılır.

## Ne zaman kullanılır

- Satır zamanlı düz bir dosyadan (SRT, LRC) gelen bir ipucunda ilk kelime düzeyi düzenlemeden önce.
- `tapStamp(..., "word")` için bir parçayı hazırlarken: işlev bunu damgaladığı ipucunda sizin için yapar.
- Var olan kelime zamanlarını iyileştirmek için değil: zaten `words` olan ipucuna dokunulmaz.

## Parametreler

- `track`: bir `CueTrack`.
- `i`: ipucunun sırası.
- `lang`: `"tr"` (varsayılan) hecelere böler; başka her değer kelimelere böler.

## Dönüş değeri

`i` ipucunun `words` aldığı yeni bir `CueTrack`; ipucu yoksa, zaten kelime zamanı varsa ya da metni veya süresi yoksa aynı parça. Zamanlar binde bire yuvarlanır ve `spreadWords()` varsayılanından farklı olarak parça başına sınırlanmaz (uzatılmış bir satır bütün ipucunu doldurur).

## Örnek

```tsx
import { timeWords } from "march/player";

const track = { cues: [{ start: 10, end: 12, text: "araba" }] };

const timed = timeWords(track, 0, "tr");
timed.cues[0].words?.map((w) => w.text); // ["a", "ra", "ba"]

const english = timeWords({ cues: [{ start: 0, end: 2, text: "Hello world" }] }, 0, "en"); // two words
```

## Sık yapılan hatalar

- İngilizce şarkı sözü için `lang` vermeyi unutmak: varsayılan `"tr"` onları Türkçe hecelere böler. `"en"` verin.
- Yeniden zamanlamak için çağırmak: kelime zamanı olan bir ipucunu hiç değiştirmez.
