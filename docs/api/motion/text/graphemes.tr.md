`graphemes(text)` bir dizeyi UTF-16 birimlerine değil, insanın tek karakter olarak gördüğü parçalara (grapheme kümeleri) böler. `"İ"`, `"ğ"`, bir bayrak, ten rengi değiştirilmiş bir emoji ya da aile emojisi tek öğe olarak çıkar. Metin animasyonları karakterleri bölmek için bunu kullanır; görünür karakterleri saymak, dilimlemek ya da dönmek gerektiğinde kendi kodunuzda da kullanın.

## Ne zaman kullanılır

- Kişinin gördüğü karakterleri saymak, kısaltmak ya da dönmek (isim alanı sınırı, daktilo, avatar baş harfi): **graphemes**.
- Bir öğenin DOM metnini canlandırılabilir parçalara bölmek: **splitText**.
- Yalnızca kod birimlerinin önemli olduğu düz ASCII: `text.split("")` yeter.

## Nasıl çalışır

- `granularity: "grapheme"` ile `Intl.Segmenter` kullanır (bir kez oluşturulur ve yeniden kullanılır). Tarayıcıda yoksa kod noktasına göre bölen `Array.from(text)`'e düşer: düz metin yine doğrudur ama birleşik emoji ve aksanlar bölünebilir.
- Yeni bir dize dizisi döndürür, girdiyi değiştirmez. Boş dize boş dizi verir.
- Aile emojisi `"👨‍👩‍👧"`'nin `.length` değeri 8, `[...text].length` değeri 5'tir; ama `graphemes(text).length` 1'dir.

## Parametreler

- `text` — bölünecek dize (`string`).

## Dönüş değeri

Her grapheme kümesi için bir öğe içeren, sıralı bir `string[]`. Birleştirince girdi geri elde edilir.

## Örnek

```ts
import { graphemes } from "march/motion/text";

const name = "İğdır 🇹🇷";

// Visible characters, each kept whole
console.log(graphemes(name));          // ["İ", "ğ", "d", "ı", "r", " ", "🇹🇷"]

// An avatar initial that never cuts a character in half
const initial = graphemes(name)[0];

// A length limit that counts what people see
const tooLong = graphemes(name).length > 20;
```

## Sık yapılan hatalar

- Baş harf için `text.slice(0, 1)` kullanmak: bir emojiyi ya da birleşik harfi ortadan bölüp bozuk simge gösterebilir.
- Her tuş vuruşunda çağırıp birden çok kopya tutmak: metin uzunluğuyla doğrusaldır, sorun değil; ama birden fazla gerekiyorsa diziyi saklayın.
