`plateTR()` Türkiye araç plakası için maskedir: il kodu, bir ila üç harf ve iki ila dört rakam; `34 ABC 123` gibi. Büyük
harf yazar, boşlukları ekler ve olmayan ili reddeder.

## Ne zaman kullanılır

- Türk plakası isteyen form (otopark, sigorta, filo): **plateTR**.
- Başka ülkenin plakası: kendi desenini yaz, `pattern("AAA-999", { name: "plate" })`.

## Nasıl çalışır

Desen `99 L[LL] 99[99]`'dur: iki rakam, boşluk, bir ila üç harf, boşluk ve iki ila dört rakam. Harfler İngiliz alfabesinin
`a-z`'sidir (`ç`, `ş`… yok), Türkçe kurallarla büyütülür ve noktalı `İ` `I`'ya çevrilir; yani `i` yazınca `I` çıkar. İlk iki
rakam yazılırken denetlenir: 01 ile 81 arası bir il olmalı (9 ile başlayan ya da 81'i aşan sayı reddedilir).

`check` tam değerde çalışır ve yalnız gerçek kombinasyonları bırakır: bir harf dört rakam ister (`34 A 1234`), iki harf
üç ya da dört (`06 AB 123`), üç harf iki ya da üç (`34 ABC 12`). Diğerleri "Invalid plate" verir. Maske plakanın verilmiş
olup olmadığını bilmez.

Ham değer boşluksuz metindir (`"34ABC123"`). Klavye metin klavyesidir.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { plateTR } from "march/mask/presets";

export function Vehicle() {
  let $plate = "";
  return (
    <Field label="Plaka">
      <TextInput bind:value={$plate} mask={plateTR()} />
    </Field>
  );
}
```

## Sık yapılan hatalar

- `34 ABC 1234`'ün geçmesini beklemek: üç harfle en çok üç rakam olur.
- Ham plakayı verindeki boşluklu plakayla karşılaştırmak; iki yanda aynı biçimi kullan.
