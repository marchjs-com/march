`splitLines`, bir metni satır dizisine böler; her satır kendi `"\n"` karakterini taşır. `march/git` içindeki her
farkın öncesindeki küçük adımdır: `diffLines`, `hunks`, `unifiedDiff`, `applyHunks` ve `merge3` bu biçimde üretilmiş
satırlarla çalışır.

## Ne zaman kullanılır

`diffLines`'ı kendin çağırdığında ya da bir dosyanın satırlarını gezip yine de birleştirince birebir özgün metni
elde etmek istediğinde (`lines.join("") === text`) kullan. Satır sonuyla ilgilenmediğin düz metin işlemlerinde
`text.split("\n")` yeterlidir; ama sonucunu `diffLines`'a verme.

## Nasıl çalışır

Fonksiyon ya "satır sonu dahil, o ana kadarki karakterler" ya da "sondaki kalan karakterler" kalıbını eşler. Fark için
önemli iki sonucu vardır:

- Boş metin `[""]` değil `[]` verir: boş dosyanın satırı yoktur.
- Metin satır sonuyla bitmiyorsa son öğede satır sonu olmaz (`"c\n"` yerine `"c"`). Bu yüzden `"a\nb"` ile
  `"a\nb\n"` farklı bir son satır üretir ve fark bunu gösterir; git de böyle yapar ("\ No newline at end of file").

Windows satır sonları düzeltilmez: `"a\r\n"` olduğu gibi kalır; LF'den CRLF'ye çevrilen bir dosyanın her satırı farklı
çıkar.

## Parametreler

- `s: string`: bölünecek metin.

## Dönüş değeri

`string[]`: sıralı satırlar; satır sonu olanlar `"\n"` ile biter.

## Örnek

```ts
import { splitLines } from "march/git";

splitLines("a\nb\n");   // ["a\n", "b\n"]
splitLines("a\nb");     // ["a\n", "b"]   (no final newline)
splitLines("");         // []

// Joining gives back the original text exactly
const text = "first\nsecond\n";
console.log(splitLines(text).join("") === text);   // true
```

## Sık yapılan hatalar

- Farktan önce `split("\n")` kullanmak: satır sonu kaybolur ve eksik son satır sonu fark edilmez.
- Karşılaştırmadan önce satırları kırpmak. Boşluk satırın parçasıdır; kırpmak gerçek değişiklikleri gizler ve
  `applyHunks`'ı bozar.
