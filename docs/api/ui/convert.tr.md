`convert(value, to)`, bir JSON değerini başka bir JSON türüne çevirir ve mantıklı olduğu kadarını korur: `"42"` metni `42`
sayısı olur, liste nesneye, sayı kendi metnine dönüşür. Hata fırlatmaz; anlamlı hiçbir şey korunamıyorsa yeni türün boş
değerine düşer. `TreeEditor`, satırın tür rozetinden başka bir tür seçtiğinde bunu çağırır; böylece "sayı"yı "metin"e
çevirmek yazdığını silmez.

## Ne zaman kullanılır

- Kendi JSON düzenleyicin ya da şemadan beslenen formun için "türü değiştir" eylemi kuruyorsun.
- Gevşek girdiyi (bir metin kutusu) şemanın beklediği türe, bağışlayıcı kurallarla çeviriyorsun.
- Katı ayrıştırma için değil: `Number("abc")` burada `0` olur; hatalar gizlenir. Yanlış girdi bildirilecekse kendi
  doğrulamanı kullan.

## Parametreler

- `v` — herhangi bir JSON değeri.
- `to` — hedef: `"string"`, `"number"`, `"boolean"`, `"null"`, `"object"` ya da `"array"`. (`"integer"` hedef değildir.)

## Dönüş değeri

Değer zaten o türdeyse olduğu gibi döner. Değilse:

- `string`'e: nesne ve listeler JSON metni olarak (`JSON.stringify`), `null` `""` olarak, sayı ve boolean `String` ile.
- `number`'a: metin sayı olarak okunur (ondalık işareti olarak bir virgül kabul edilir, `"3,5"` `3.5`), `true` / `false`
  `1` / `0` olur; geri kalan her şey ya da sayı olmayan metin `0` verir.
- `boolean`'a: metin `true`, `1`, `yes`, `evet`, `on` ise (büyük/küçük harf fark etmez, kırpılır) `true`, değilse `false`;
  diğer değerler doğruluk değerine göre, `0`, `null` ve boş nesne ya da liste `false`.
- `null`'a: her zaman `null`.
- `array`'e: nesne değerlerini verir; `null` ve `""` `[]` verir; diğer her şey sarılır: `[değer]`.
- `object`'e: liste `{ "0": …, "1": … }` verir; `null` ve `""` `{}` verir; diğer her şey `{ value: … }` olur.

## Örnek

```ts
import { convert } from "march/ui";

convert("3,5", "number");        // 3.5
convert("abc", "number");        // 0
convert("Yes", "boolean");       // true
convert({ a: 1 }, "string");     // '{"a":1}'
convert(7, "array");             // [7]
convert(["x", "y"], "object");   // { "0": "x", "1": "y" }
convert(null, "string");         // ""
```

## Sık yapılan hatalar

- Gidiş-dönüş beklemek: metni listeye, sonra geri çevirmek özgün metni vermez.
- Başarısız sayı çevirisinin verdiği `0`'ı gerçek girdi saymak.
- Listelenmeyen her metnin `false` olduğunu unutmak: `"false"` ve `"hayır"` dahil yalnız beş sözcük `true` verir.
