`parseNumber(text)` bir metindeki ilk sayıyı bulur ve değerini, kaç ondalığı olduğunu ve çevresindeki metni verir. Türk
usulü ("12.500,75") ve İngilizce usul ("1,250.5") ayraçlarını hangisinin kullanıldığı söylenmeden anlar. `counter` neye
kadar sayacağını bununla bilir; siz de biçimli metinlerden sayı okumak için kullanabilirsiniz.

## Ne zaman kullanılır

- Fiyat etiketi, "₺12.500,75" ya da "Seviye 7 / 10" gibi bir metinden sayı okumak: **parseNumber**.
- Bilinen bir yerelde form alanı girdisini okumak: onun yerine `Intl.NumberFormat` bilgisi ya da sayı girdisi
  kullanın; `parseNumber` ayraçları metinden tahmin eder.

## Parametreler

- `text` - herhangi bir metin. Yalnızca içindeki ilk sayı okunur.

## Dönüş değeri

Hiç rakam yoksa `null`, aksi halde `{ value, decimals, before, after }`:

- `value` - sayı (`-` ile başlıyorsa negatif).
- `decimals` - yazılan ondalık basamak sayısı (tam sayı için `0`).
- `before` - sayıdan önceki metin ("₺").
- `after` - sayıdan sonraki metin (" / 10").

## Nasıl çalışır

Sayı, rakamlar arasında `.`, `,` ve boşluk (ayrılmaz boşluk dahil) içerebilen bir rakam dizisidir. Boşluklar atılır.
Son `.` ya da `,` ondalık işaretidir; ancak ardından tam üç rakam geliyorsa binlik ayracıdır, çünkü "1.250" ve "1,250"
neredeyse her zaman bin iki yüz elli demektir. Diğer tüm ayraçlar binlik sayılır ve silinir. Böylece `"₺12.500,75"`
12500.75 (2 ondalık), `"1,250.5"` 1250.5, `"3.14"` 3.14 verir.

## Örnek

```ts
import { parseNumber } from "march/motion/text";

parseNumber("₺12.500,75");   // { value: 12500.75, decimals: 2, before: "₺", after: "" }
parseNumber("Level 7 of 10"); // { value: 7, decimals: 0, before: "Level ", after: " of 10" }
parseNumber("no digits");     // null
```

## Sık yapılan hatalar

- Üç ondalık: "3.141" 3141 (binlik ayracı) olarak okunur. Kesir demek istiyorsanız "3,141" ya da "3.14" yazın.
- Her sayıyı beklemek: yalnızca ilki döner; fazlası için metni kendiniz bölün.
