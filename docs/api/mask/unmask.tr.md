`unmask(text, spec)`, görünen metni, yapıştırılan bir metni ya da saklanan bir değeri alır ve maskenin ham değerini
döndürür: yalnız kişinin seçtiği karakterler, maskenin eklediği ayraçlar olmadan. `"(555) 123 45 67"` metni
`"5551234567"` olur. `formatMask`'in tersidir; sunucuya gönderdiğiniz ya da veritabanına yazdığınız değerdir.

## Ne zaman kullanılır

- Biçimli bir metni (panodan, CSV'den, sorgu dizesinden) temiz değere çevirmek: **unmask**.
- Ham değeri göstermek: `formatMask`.
- Alanı bağlamak: `TextInput mask` ham değeri zaten varsayılan olarak yazar (`maskValue="raw"`).

## Parametreler

- `text` — herhangi bir metin ya da değer; `null` / `undefined` `""` verir. Önce maskenin `prepare` kancası çalışır ve
  baştaki yinelenen sabit çerçeve (`(999) 999` deseninde yapıştırılan `(555) 123`) iki kez yazılmaz.
- `spec` — herhangi bir `MaskSpec`.

## Dönüş değeri

Ham metin. Hiçbir yuvaya uymayan karakterler atılır; `9` yuvası Arapça ve Farsça rakamları ASCII olarak alır.
`number()` maskesinde düz sayı metni (`"-1234.5"`), tarihte alanların rakamlarıdır.

## Örnek

```ts
import { unmask, number } from "march/mask";

unmask("(555) 123 45 67", "(999) 999 99 99");        // "5551234567"
unmask("555 123 45 67", "(999) 999 99 99");           // "5551234567": digits found anywhere
unmask("1.234,50", number({ decimals: 2, locale: "tr" }));  // "1234.50"
```

## Sık yapılan hatalar

- Sunucuya görünen metni göndermek: `unmask(…)`'ı saklayın, gösterirken yeniden biçimlendirin.
- Doğrulama beklemek: kısa değer olduğu gibi döner. Tamamlığı `maskInfo(…).complete` ile denetleyin.
