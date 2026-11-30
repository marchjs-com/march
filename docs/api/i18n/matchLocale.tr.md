`matchLocale(wanted, available)`, bir kişinin istediği dillere karşılık uygulamanın sahip olduğu en uygun dili seçer.
`startLocale`'in eşleştirme adımıdır: `tr-TR` için `tr` bulunur, `en` için `en-GB`. Saf bir fonksiyondur: tarayıcıdan bir
şey okumaz, hiçbir şeyi değiştirmez; `navigator.languages` ile, bir `Accept-Language` başlığıyla ya da kaydedilmiş bir
değerle aynı şekilde kullanılabilir.

## Parametreler

- `wanted` — istenen dil kodları, en çok istenen başta; `navigator.languages`'in verdiği sırayla.
- `available` — sunabildiğin kodlar, örneğin `knownLocales()`.

## Dönüş değeri

`available` içindeki metinlerden biri (orada yazıldığı biçimiyle) ya da hiçbiri uymazsa `null`.

## Nasıl çalışır

İstenen diller sırayla denenir; bir şey bulan ilk dil kazanır. Tek bir istenen kod için üç denetim sırayla çalışır,
hepsi büyük/küçük harfe duyarsızdır ve temel dil için `-` ile `_` aynı sayılır:

1. aynı kod (`["tr-TR"]` içinde `"tr-TR"`);
2. temel dili (`"tr-TR"` için `"tr"`);
3. aynı dilin başka bir bölgesi (`"en"` ya da `"en-US"` için `"en-GB"`).

Ancak bundan sonra sıradaki istenen dile geçilir. Yani `["en", "de"]` karşısında `["fr", "en"]` `"en"` döndürür;
`["en", "de-CH"]` karşısında `["de-AT", "en"]` ise `"de-CH"` döndürür, çünkü Almanca ikinci isteğin önüne geçer.

## Örnek

```ts
import { matchLocale } from "march/i18n";

const available = ["en", "tr", "pt-BR"];

matchLocale(["tr-TR", "en"], available);   // "tr"     (base language)
matchLocale(["pt-PT"], available);         // "pt-BR"  (same language, other region)
matchLocale(["EN"], available);            // "en"     (case does not matter)
matchLocale(["ja", "fr"], available);      // null     (nothing in common)

// with the browser's own list, and a default when nothing matches
const code = matchLocale(navigator.languages, available) ?? "en";
```

## Sık yapılan hatalar

- Tek bir metin vermek: `wanted` bir dizidir; `[code]` kullan.
- En yakın bölgeyi beklemek: bir dilin birkaç bölgesi arasında `available` içinde ilk gelen kazanır, isteğe en yakın
  olan değil.
- `null`'ı unutmak: `startLocale`'in `default` ile yaptığı gibi her zaman bir varsayılan ver.
