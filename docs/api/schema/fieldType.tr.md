`fieldType(name, def)` şemalara yeni bir alan türü öğretir. Yerleşik türler metin, sayı, tarih, seçim, liste vb. kapsar;
uygulamanızın kendi değer türü olduğunda (IBAN, plaka, sabit biçimli telefon, kayıt listesi) onu burada bir kez tarif eder,
sonra adını herhangi bir `schema()` içinde `type` olarak kullanırsınız. Şema bu alanı yerleşik türler gibi dönüştürür,
doğrular ve biçimler; şemadan kurulan `<Form>` ve `<Table>` da onu kendiliğinden tanır.

## Ne zaman kullanılır

- Birden çok yerde kullandığınız, kendine özgü temizleme ve denetleme kuralı olan değer: bir **fieldType** kaydedin.
- Tek alana özgü kural: o alanın `validate(value, values)` ya da `pattern` seçeneğini kullanın; yeni tür gerekmez.
- Var olan türe başka bir girdi denetimi (sayı için kaydırıcı): alana `control` verin ya da denetimi `registerInput` ile
  kaydedin; alan türü yalnızca veriyi tarif eder, neyin çizileceğini değil.

## Nasıl çalışır

`fieldType`, tanımınızı ortak `TYPES` tablosuna (yerleşiklerin de durduğu tablo) koyar; bu yüzden `schema()` çağırmadan
önce kaydedin: bilinmeyen bir tür adı veren şema oluşturulurken hata fırlatır. Var olan bir adı kaydederseniz, yerleşik
olsa bile, sonradan oluşturulan tüm şemalar için onun yerine geçer. Bir şey döndürmez.

`def` bir `Partial<FieldTypeDef>`'tir; eksik parçalar şu varsayılanları alır: `coerce` değeri olduğu gibi döndürür, `empty`
`null`'dır. Parçalar:

- `coerce(value, field)` — ham girdiyi (genelde girdiden ya da URL'den gelen metin) türlü değere çevirir. Her ayrıştırma
  ve doğrulamada çalışır; bu yüzden her şeyi kabul etmeli, asla hata fırlatmamalıdır.
- `empty` — alanın `default`'u yoksa `defaults()`'un verdiği değer. Dizi ve nesneler her seferinde kopyalanır.
- `check(value, field)` — hata iletisi ya da `null` döndürür. Yalnız boş olmayan değerde, `coerce`'dan sonra çalışır;
  boşluğu ve `required`'ı şema ondan önce halleder. İkinci argüman alandır (tüm seçenekleriyle), yani tür kendi
  seçeneklerini okuyabilir.
- `format(field)` — `<Table>` sütununun değeri nasıl göstereceği: bir pipe adı ya da `[pipe, ...args]`.
- `hidden` — tanım üzerinde bir bayrak (yerleşik `password` ve `hidden` türleri ayarlar). `schema()` onu okur: böyle bir
  türdeki alan tablo sütunu almaz; alanın kendi `hidden` seçeneği ya da `column: false` ile aynıdır.

Özel tür, `registerInput("iban", IbanInput)` (`march/forms`'tan) ile bir bileşen kaydetmediğiniz ya da alana `control`
vermediğiniz sürece metin girdisiyle çizilir.

## Örnek

```ts
import { schema, fieldType } from "march/schema";

// a plate such as "34 abc 123": cleaned on input, checked after
fieldType("plate", {
  coerce: (v) => String(v ?? "").toUpperCase().replace(/\s+/g, " ").trim(),
  empty: "",
  check: (v: string) => (/^\d{2} [A-Z]{1,3} \d{2,4}$/.test(v) ? null : "Use the format 34 ABC 123"),
});

const Vehicle = schema({
  plate: { type: "plate", required: true, label: "Licence plate" },
  owner: "text",
});

Vehicle.validate({ plate: "34 abc 123", owner: "Ada" }).ok; // true
Vehicle.validate({ plate: "hello" }).errors.plate;           // "Use the format 34 ABC 123"
```

## Sık yapılan hatalar

- Şema oluşturulduktan sonra kaydetmek: şema bilinmeyen tür için zaten hata fırlatmıştır. Kaydı modül yüklenirken,
  şemalardan önce yapın.
- Boşluk denetimini `check` içinde yapmak: `check` boş değeri hiç görmez. Alanda `required` kullanın.
- Garip girdide hata fırlatan `coerce` (`undefined` üzerinde `value.trim()`): girdiler, URL'ler ve JSON hepsi onu besler;
  `null` ve metin olmayanlara karşı koruyun.
- Geçersizliği `check`'ten `false` ya da `undefined` döndürerek anlatmak: ileti metni döndürün; `null` geçerli demektir.
