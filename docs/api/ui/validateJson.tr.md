`validateJson(value, schema)`, bir JSON değerini bir JSON Schema'ya göre denetler ve bulduğu her sorunu, ilgili değerin
yolu ve okunabilir bir iletiyle döndürür. Boş liste "geçerli" demektir. En yaygın kurallar için küçük bir doğrulayıcıdır,
tam bir JSON Schema motoru değildir. `TreeEditor` her değişiklikte bunu çalıştırarak geçersiz satırları işaretler ve
"Valid / N problems" durumunu gösterir; aynı iletiler JsonEditor'da da görünür.

## Ne zaman kullanılır

- JSON düzenliyor ya da alıyorsun (yapılandırma, form tanımı) ve değerlerin yanında gösterilecek alan düzeyinde iletiler istiyorsun.
- Zaten `TreeEditor` kullanıyorsan `schema` ver; listeyi de istemiyorsan bunu kendin çağırmana gerek yok.
- Şemanın anlatamadığı kurallar için `TreeEditor`, aynı `JsonError` biçimini döndüren bir `validate` fonksiyonu alır.
- `$ref`, `oneOf`, `allOf`, `if/then` ya da `uniqueItems` gereken her şey için tam bir doğrulayıcı kullan.

## Parametreler

- `value` — denetlenecek JSON değeri.
- `schema` — bir `JsonSchema` ya da `undefined` (kural yok: sorun yok).
- `path` — `value`'nun yolu, varsayılan `[]`. Özyineleme için kullanılır: iç değerlerin hataları `path` + kendi adımlarını
  alır. Yalnız büyük bir belgenin bir parçasını doğrulayıp mutlak yol istiyorsan ver.

## Dönüş değeri

`{ path, message }` dizisi; `path` bir `JsonPath`'tir (metne `pointer` ile çevir). Denetlenen anahtar sözcükler:

- `type` (tek ya da liste; `"integer"` tam sayı, `"number"` her sayıyı kabul eder). Yanlış tür tek ileti verir ve o
  değerin diğer kuralları atlanır.
- `enum` (değerler JSON metinleriyle karşılaştırılır), `minimum` / `maximum` (uçlar dahil).
- Metin: `minLength` (1 ise "Cannot be empty"), `maxLength`, `pattern` (`u` bayraklı düzenli ifade; geçersiz desen
  bildirilmez), `format` (`email`, `uri`, `date`, `date-time`: basit bir biçim denetimi, takvim denetimi değil; bilinmeyen
  biçimler yok sayılır).
- Listeler: `minItems`, `maxItems` ve her elemana uygulanan `items`.
- Nesneler: `required` (anahtarın var olduğunu denetler), `properties` ve `additionalProperties` (`false` listede olmayan
  anahtarları "Field not allowed here" diye işaretler, şema verirsen onları doğrular). `description` kural değil, ipucudur.

İletiler İngilizcedir; Türkçe yerel ayar etkinse March'ın i18n'i ile çevrilir.

## Örnek

```ts
import { validateJson, pointer, type JsonSchema } from "march/ui";

const schema: JsonSchema = {
  type: "object",
  required: ["name", "email"],
  properties: {
    name: { type: "string", minLength: 1 },
    email: { type: "string", format: "email" },
    age: { type: "integer", minimum: 0 },
  },
  additionalProperties: false,
};

const errors = validateJson({ name: "", email: "nope", age: -2, extra: 1 }, schema);
for (const e of errors) console.log(pointer(e.path) || "(root)", e.message);
// /name   Cannot be empty
// /email  Not a valid email
// /age    At least 0
// /extra  Field not allowed here
```

## Sık yapılan hatalar

- Desteklenmeyen anahtar sözcüklerin hata vermesini beklemek: sessizce yok sayılırlar, veri onlar için geçerli sayılır.
- `required`'ın boş metni ya da `null`'ı reddedeceğini sanmak: yalnız anahtarın var olduğuna bakar.
- Çok büyük bir belgede her tuş vuruşunda çağırmak: her seferinde tüm değer dolaşılır; geciktir ya da değişen parçayı
  `path` ile doğrula.
- `errors.length === 0`'ı "veri güvenli" saymak: sunucuda yeniden doğrula.
