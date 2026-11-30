`ibanLength(country)` verilen ülkede IBAN'ın kaç karakter olduğunu döndürür; ülke tabloda yoksa `undefined`. IBAN denetiminin
ve `iban()` maskesinin arkasındaki küçük arama tablosudur.

## Ne zaman kullanılır

- Bir ülkenin IBAN'ı için giriş uzunluğunu, ipucunu ya da testini belirlemek: **ibanLength**.
- IBAN'ın tamamını denetlemek: **iban**.

## Parametreler ve dönüş değeri

`country` iki harfli koddur, büyük küçük fark etmez (`"tr"` ile `"TR"` aynıdır). İki harf ve iki kontrol hanesi dahil toplam
karakter sayısını döndürür: `TR` 26, `DE` 22, `GB` 22, `FR` 27, `NL` 18, `NO` 15 (en kısa), `MT` 31 ve `LC` 32 (en uzun). Tablo
yaklaşık 80 ülkelik ISO 13616 kaydını izler ve çalışma anında güncellenmez; IBAN sistemine sonradan katılan ülke
`undefined` verir. IBAN kullanmayan ülkeler (ABD, Kanada, Japonya) de `undefined` döndürür.

## Örnek

```ts
import { ibanLength } from "march/mask/validators";

ibanLength("TR");   // 26
ibanLength("de");   // 22
ibanLength("US");   // undefined: no IBAN in the US

// the number of groups of four for a country
const groups = Math.ceil((ibanLength("TR") ?? 34) / 4); // 7
```

## Sık yapılan hatalar

- `undefined`'ı hata saymak: yalnızca uzunluk kuralının bilinmediği anlamına gelir; `iban()` o zaman uzunluk denetimini atlar.
- Ülke adı (`"Turkey"`) vermek; yalnızca iki harfli kodlar aranır.
