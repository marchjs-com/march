`syllables(text, lang?)`, bir metni hecelere ayırır. Türkçe için (varsayılan) dilin ünlü kurallarını izler; diğer dillerde kelime başına bir parça döndürür. `LyricsView`, dosyada yalnız satır zamanı olduğunda karaokeyi hece hece doldurmak için bunu kullanır.

## Ne zaman kullanılır

- Bir satırın zamanını karaoke için hecelere yaymak (`spreadWords()` bunu sizin için yapar).
- Türkçe metin için satır sonu bölme ipuçları ya da hece saymak.
- Diğer diller için genel bir heceleyici değildir: yalnız kelimeye böler.

## Parametreler

- `text`: metin.
- `lang`: Türkçe heceler için `"tr"` (varsayılan); başka her değer kelimeye böler.

## Dönüş değeri

Bir `string[]`. Birleştirildiğinde parçalar metni olduğu gibi geri verir: boşluk ve noktalama kendinden önceki parçada kalır. Türkçe kurallar: her hecede bir ünlü; arada ünsüz olmayan iki ünlü arasında kesim ikinci ünlüden önce düşer (`sa-at`); bir ünsüz sonraki ünlüyle gider (`a-ra-ba`); iki ya da daha çok ünsüzün sonuncusu sonraki ünlüyle gider (`kar-deş`, `Türk-çe`).

## Örnek

```tsx
import { syllables } from "march/player";

syllables("araba"); // ["a", "ra", "ba"]
syllables("kardeş"); // ["kar", "deş"]
syllables("saat"); // ["sa", "at"]
syllables("Hello big world", "en"); // ["Hello ", "big ", "world"]
syllables("Türkçe şarkı").join(""); // "Türkçe şarkı": the parts give the text back
```

## Sık yapılan hatalar

- İngilizce için kullanmak: hece değil kelime alırsınız.
- Türkçe metindeki yabancı kelimelerin kendi dillerinin kurallarıyla bölünmesini beklemek: Türkçe kurallar her kelimeye uygulanır.
