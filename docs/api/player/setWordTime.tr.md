`setWordTime(track, i, w, at)`, `i` ipucunun `w` kelimesinin önündeki sınırı `at` zamanına taşır: `w` kelimesi artık orada başlar, `w - 1` kelimesi orada biter. Düzenleyicinin karaoke zamanlamasındaki kelime tutamacını sürüklemenin karşılığıdır.

## Ne zaman kullanılır

- Karaoke ya da hece zamanlarını elle inceltmek için.
- Şarkıcı kelimeye geldiğinde kelime listesine yapılan bir dokunuşu uygulamak için.
- Kelime zamanı olmayan bir ipucunun ilk damgası için önce `timeWords()` çağırın.

## Parametreler

- `track`: bir `CueTrack`.
- `i`: ipucunun sırası.
- `w`: `cue.words` içindeki kelime sırası. `0`, ipucunun kendi başlangıcını da taşır.
- `at`: yeni sınır zamanı, saniye.

## Dönüş değeri

Yeni bir `CueTrack`. Zaman komşular arasında tutulur: önceki kelimenin başlangıcına birkaç milisaniye eklenmiş değerden erken ve `w` kelimesinin bitişinden geç olamaz. İpucu ya da kelime yoksa parça değişmeden döner.

## Örnek

```tsx
import { setWordTime } from "march/player";

const track = {
  cues: [{ start: 0, end: 2, text: "Hello big world", words: [
    { text: "Hello ", start: 0, end: 0.7 }, { text: "big ", start: 0.7, end: 1.2 }, { text: "world", start: 1.2, end: 2 },
  ] }],
};

// "big" starts at 0.9: "Hello" now ends at 0.9
const next = setWordTime(track, 0, 1, 0.9);
```

## Sık yapılan hatalar

- `words` olmayan bir ipucu için çağırmak: hiçbir şey olmaz. Önce `timeWords()` ile kelime zamanı verin.
- Sonraki sınırın da kaymasını beklemek: yalnız `w` kelimesinin önündeki sınır değişir.
