`deepEqual(a, b)`, iki düzenlenmiş değerin "içerik olarak aynı" olup olmadığını söyler; nesne ve dizilerin içine bakar,
referansları karşılaştırmaz. Form motoru bir formun **kirli** (yüklenenden değişmiş) olup olmadığına ve hangi alanların
`changed` olarak gönderileceğine bununla karar verir; "kullanıcı gerçekten bir şey değiştirdi mi?" denetimi için siz de kullanabilirsiniz.

## Ne zaman kullanılır

- Düzenlenmiş taslağı kayıtlı kayıtla karşılaştırmak: `deepEqual(draft, saved)`.
- Kaydet düğmesini açmak ya da sayfadan çıkarken uyarmak için kararı vermek: sonucu tersleyin.
- İki ilkel değeri karşılaştırmak için doğrudan `===` kullanın. Sınıf örneklerini, Map'leri ya da Date'leri içerikle
  karşılaştırmak için bu araç değildir (kurallara bakın).

## Parametreler

- `a`, `b`: herhangi iki değer.

## Dönüş değeri

Bu kurallara göre eşitse `true`, değilse `false`:

- Özdeş değerler (`Object.is`): `NaN`, `NaN`'a eşittir, `0` ise `-0`'a eşit değildir.
- `null`, `undefined` ve boş metin `""` birbirine eşit sayılır: boş bir form girdisi ile eksik değer bir "değişiklik" değildir.
- İki **düz nesne**, aynı anahtarlara sahipse ve her değer derinlemesine eşitse; iki **dizi**, uzunlukları aynıysa ve öğeler
  aynı sıradaysa eşittir. Bir dizi hiçbir zaman nesneye eşit olmaz.
- Diğer her şey (Date, File, Map, sınıf örnekleri, fonksiyonlar) yalnız **aynı nesne** ise eşittir.

## Örnek

```ts
import { deepEqual } from "march/ui";

deepEqual({ a: [1, 2] }, { a: [1, 2] });        // true
deepEqual({ name: "" }, { name: null });         // true: empty is empty
deepEqual({ a: 1, b: 2 }, { b: 2, a: 1 });       // true: key order does not matter
deepEqual([1, 2], [2, 1]);                       // false: array order does
deepEqual(new Date(0), new Date(0));             // false: two different Date objects
deepEqual(0, "");                                 // false: only null, undefined and "" are empty

// Enable Save only when something really changed
let $draft = { title: "Hello", tags: ["a"] };
const saved = { title: "Hello", tags: ["a"] };
const canSave = () => !deepEqual($draft, saved);
```

## Sık yapılan hatalar

- `0` ya da `false` değerinin boş değere eşit olmasını beklemek: yalnız `null`, `undefined` ve `""` boş sayılır.
- Date'leri karşılaştırmak: önce `.getTime()` ile kendiniz karşılaştırın ya da tarihleri ISO metni olarak saklayın (March'ın
  tarih girdileri böyle yapar).
- `null` ile `""` farklı anlam taşıyan verilerde genel amaçlı eşitlik olarak kullanmak.
