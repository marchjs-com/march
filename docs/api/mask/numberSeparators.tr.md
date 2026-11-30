`numberSeparators(locale)`, bir dilin sayı yazarken kullandığı iki ayracı verir: ondalık ayraç ve binlik (grup) ayracı.
Türkçe `{ dec: ",", grp: "." }`, İngilizce `{ dec: ".", grp: "," }` verir. `number()` maskesi sayıları göstermek ve
okumak için bunu kullanır; siz de "ondalık için , kullanın" ipucu yazmak ya da sayıları kendiniz ayrıştırmak için
kullanabilirsiniz.

## Ne zaman kullanılır

- Kişiye hangi ondalık tuşunu kullanacağını söylemek ya da maskenin yanında özel bir sayı alanı kurmak.
- Sayı biçimlendirmek için değil: `Intl.NumberFormat` ya da `formatMask(value, number({ locale }))` kullanın.

## Parametreler

- `loc` — dil etiketi (`"tr"`, `"de-CH"`, `"en"`).

## Dönüş değeri

`{ dec, grp }`; 12345,6 sayısını `Intl.NumberFormat` ile biçimlendirerek bulunur. Bazı dillerde (Fransızca, Lehçe) grup
ayracı görünür nokta ya da virgül değil, bölünmeyen ya da dar bir boşluktur. Dil bilinmiyorsa varsayılan `.` ve `,` döner.
Sonuçlar dil başına önbelleğe alınır.

## Örnek

```ts
import { numberSeparators } from "march/mask";

numberSeparators("tr");   // { dec: ",", grp: "." }
numberSeparators("en");   // { dec: ".", grp: "," }
numberSeparators("fr");   // { dec: ",", grp: " " }: a narrow no-break space

const { dec } = numberSeparators(document.documentElement.lang || "en");
const hint = `Write decimals with "${dec}"`;
```

## Sık yapılan hatalar

- `grp`'yi normal boşlukla karşılaştırmak: bazı dillerde bölünmeyen boşluk karakteridir.
- Nesneyi canlı sanmak: önbelleğe alınır; aynı dille yeni çağrı aynı değerleri döndürür.
