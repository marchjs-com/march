`format(message, values, locale?)`, ICU tarzı bir iletiyi değerlerle doldurur ve bitmiş metni döndürür. `t()`'nin
altındaki motor budur: `t("cart.items", { n: 3 })` iletiyi bulur, sonra `format`'ı çağırır. İleti bir katalogdan
gelmiyorsa (sunucudan gelen metin, veritabanında saklı ileti, birim testi) ya da etkin dil yerine belirli bir dil
gerekiyorsa `format`'ı kendin çağırırsın.

## Ne zaman kullanılır

- Elinde bir ileti ve değerler var, metni hemen istiyorsun: **format**.
- İleti çevirilerinde duruyor ve etkin dili reaktif olarak izlemeli: **t**.
- Cümlesi olmayan tek bir sayı ya da tarih: doğrudan `Intl.NumberFormat` / `Intl.DateTimeFormat` daha basittir.

## Parametreler

- `msg` — ileti. Süslü parantezli yer tutucular içeren düz metin.
- `vals` — adlarıyla değerler (`{ n: 3, name: "Ada" }`). Etiketli şablonlu `t`'de adlar `0`, `1`… olur.
- `loc` — çoğul kuralları ile sayı/tarih biçimleri için dil; varsayılan etkin dil (izleme olmadan okunur).

Desteklenen yer tutucular:

- `{name}` — değer metin olarak. Değer yoksa yer tutucu yazıldığı gibi kalır (`{name}`).
- `{n, plural, =0 {yok} one {# öğe} other {# öğe}}` — dilin çoğul kuralına göre seçer (`Intl.PluralRules`); önce tam
  `=N` dalı denenir; `#` sayının dile göre biçimlenmiş hali olur; `other` yedektir. `selectordinal` aynı şekilde sıra
  sayısı kurallarıyla çalışır (1., 2. …).
- `{g, select, female {…} male {…} other {…}}` — değerin metnine göre seçer.
- `{n, number}`, `{n, number, percent}`, `{n, number, integer}`, `{n, number, currency/EUR}` — dile göre sayı biçimleri.
- `{d, date, short|medium|long|full}` ve `{d, time, …}` — `Date`, zaman damgası ya da tarih metni; varsayılan `medium`;
  geçersiz tarih boş metin verir.

Dallar başka yer tutucular içerebilir (`one {# {thing}}`). Kesme işareti düz karakterdir (`"It's"` olduğu gibi kalır);
geçerli yer tutucu olmayan `{` metinde kalır.

## Dönüş değeri

Bitmiş metin.

## Örnek

```ts
import { format } from "march/i18n";

const msg = "{n, plural, =0 {Your cart is empty} one {# item, {total, number, currency/USD}} other {# items, {total, number, currency/USD}}}";

format(msg, { n: 0, total: 0 });          // "Your cart is empty"
format(msg, { n: 3, total: 59.9 }, "en"); // "3 items, $59.90"
format("Hello {name}", {});               // "Hello {name}" (a missing value stays as written)
```

## Sık yapılan hatalar

- Çoğul ya da select'te `other` dalını unutmak: hiçbirine uymayan değer boş metin verir.
- Süslü parantezi kaçırmak için ICU kesme işareti kullanmak; March bunu tanımaz.
- `format`'ın reaktif olmasını beklemek: bir kez hesaplar. Dil değişimini izlemek için JSX içinde `t()` kullan.
