`spreadWords(cue, lang?, perPart?)`, yalnız başlangıcı ve bitişi olan bir ipucu için kelime zamanları üretir. Metin hecelere (Türkçe) ya da kelimelere bölünür ve `cue.start`'tan başlayan süre parçalar arasında harf sayısına göre paylaştırılır. `LyricsView` bunu, kelime zamanı olmayan bir satırın da karaoke gibi dolabilmesi için kullanır.

## Ne zaman kullanılır

- Düz bir LRC ya da SRT satırı üzerinde karaoke doldurma ya da kelime vurgusu.
- Düzenleyiciye sürüklenecek bir şey vermek: `timeWords()` buna dayanır.
- Dosyadaki gerçek kelime zamanlarını iyileştirmek için değil: onları kullanın.

## Parametreler

- `cue`: bir `Cue`; `text` ve `start` / `end` okunur. Metni ya da uzunluğu olmayan ipucu `[]` verir.
- `lang`: `"tr"` (varsayılan) hece kullanır; başka her değer kelime.
- `perPart`: bir parçanın alabileceği en çok saniye, varsayılan `0.45`. Yayılan süre en çok `max(0.6, parça * perPart)` saniyedir ve ipucunun kendi uzunluğunu aşmaz; böylece uzun tutulan bir satır boşluk boyunca sürünmek yerine şarkı hızında dolar.

## Dönüş değeri

`cue.start`'tan bitişik bir `CueWord[]` (`{ text, start, end }`); zamanlar yuvarlanmaz. Metinler birleşince ipucu metnini verir (yeni satırlar boşluk sayılır). Son kelime `cue.end`'e ulaşmak zorunda değildir.

## Örnek

```tsx
import { spreadWords } from "march/player";

const cue = { start: 10, end: 20, text: "araba geldi" };

const parts = spreadWords(cue, "tr"); // "a", "ra", "ba ", "gel", "di" over about 2.25 s from 10 s
const all = spreadWords(cue, "tr", Infinity); // spread over the whole 10 s
const words = spreadWords({ start: 0, end: 2, text: "Hello world" }, "en"); // two words
```

## Sık yapılan hatalar

- Kelimelerin bütün ipucunu doldurmasını beklemek: `perPart` ile sınırlıdır. Doldurmak için `Infinity` verin (`timeWords()` böyle yapar).
- Türkçe olmayan metin için `lang` vermeyi unutmak.
