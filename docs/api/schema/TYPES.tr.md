`TYPES`, `schema()`'nın bildiği alan türleri tablosudur: `text`, `email`, `money`, `date`, `pick`, `list`, `json` ve
diğerleri. Her kayıt, ham değerin nasıl temizlendiğini (`coerce`), "boş"un neye benzediğini (`empty`), boş olmayan değerin
nasıl denetlendiğini (`check`) ve tablonun onu nasıl gösterdiğini (`format`) söyler. Her şema alanlarının türünü burada
arar; bu yüzden `type`'taki yazım hatası hata fırlatır ve eklediğiniz bir tür her yerde kullanılabilir.

## Ne zaman kullanılır

- Tür eklemek için: bu tabloya yazan **fieldType**'ı çağırın. Uygulama kodunda `TYPES`'a kendiniz atama yapmayın.
- Nelerin var olduğunu görmek için: `Object.keys(TYPES)`; bir türün girdiyle ne yaptığını tam öğrenmek için kaydı okuyun.
- Şema kurmadan bir türün davranışını isteyen test ve araçlarda kaydı doğrudan okuyun.

## Nasıl çalışır

`TYPES` düz, değiştirilebilir bir `Record<string, FieldTypeDef>`'tir. Yerleşik türler:

- Metin benzerleri: `text`, `textarea`, `password`, `time` (`HH:MM`), `color` (`#RRGGBB`) değeri metin olarak tutar;
  `email`, `url` ve `phone` onu kırpar ya da temizler ve biçimini denetler (`url` `https://` kabul eder, alan `httpsOnly`
  vermedikçe `http://` de; `phone` rakamları ve baştaki `+`'yı tutar, 7 ile 15 arası rakam).
- Sayılar: `number`, `int` (kırpılır, tam sayı olmalı), `money` (alanın `currency`'sinde para olarak gösterilir, varsayılan
  USD), `percent`. `"1.234,50"`, `"12,5"` ve `"1,234.50"` gibi metinler anlaşılır; okunamayan metin "Enter a number"
  hatası olur. Boş değer `null`.
- `bool`, `true`, `"true"`, `"on"` ve `1` için true'dur; boş değeri `false`.
- `date` `"YYYY-MM-DD"` olur, `datetime` ISO metni; ikisi de boşken `null`.
- `pick` alanın seçeneklerinden birine eşit olmalı; `multi` onların dizisi; `list` metni virgül ve satır sonlarından
  bölüp kırpılmış metinlere çevirir (boşsa `[]`).
- `json` metni ayrıştırır (geçersiz metin "Invalid JSON" ile düşer), `file` bir `File` ya da `null` geçirir, `hidden`
  her şeyi geçirir ve tablolardan çıkarılır.
- Başka modüllerin eklediği türler (alt şemanın satırları olan `records` gibi), o modül yüklenince aynı tabloya kaydolur.

Bir kayıtta `coerce(value, field)`, `empty`, ileti ya da `null` döndüren isteğe bağlı `check(value, field)` (yalnız boş
olmayan değerlerde çağrılır), isteğe bağlı `format(field)` ve isteğe bağlı `hidden` (`true`: alan tablo sütunu almaz) bulunur.

## Örnek

```ts
import { TYPES, fieldType, schema } from "march/schema";

Object.keys(TYPES);                           // ["text", "textarea", …, "hidden"] plus anything registered
TYPES.bool!.empty;                            // false

const Order = schema({ qty: "int", total: { type: "money", currency: "EUR" } });
Order.parse({ qty: "12.9", total: "1.234,50" }); // { qty: 12, total: 1234.5 }
Order.columns()[1]!.format;                      // ["money", "EUR"]  (from TYPES.money.format)

// extend through the function, not by assigning
fieldType("slug", {
  coerce: (v) => String(v ?? "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-"),
  empty: "",
});
schema({ slug: "slug" }).parse({ slug: "Hello World!" }); // { slug: "hello-world-" }
```

## Sık yapılan hatalar

- Yerleşik bir kaydı yerinde değiştirmek (`TYPES.text.coerce = …`): kütüphane formları dahil uygulamadaki her şemayı
  değiştirir. Bunun yerine yeni bir ad kaydedin.
- Tablonun ada göre tiplenmiş olduğunu sanmak: `Record<string, FieldTypeDef>`'tir; `TYPES.nope` çalışma anında
  `undefined` olur ve böyle bir türü anan şema hata fırlatır.
