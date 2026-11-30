`typeOf(value)` bir değerin JSON türünü altı sözcükten biriyle adlandırır: `"string"`, `"number"`, `"boolean"`, `"null"`,
`"object"` ya da `"array"`. JavaScript'in kendi `typeof`'u bunu yapamaz; `null` ve diziler için de `"object"` der.
`TreeEditor` her satırda rozeti, düzenleme denetimini ve rengi seçmek için bunu çağırır; `validateJson` da bir değeri
şemadaki `type` ile karşılaştırmak için kullanır.

## Ne zaman kullanılır

- Bir JSON değerini (yapılandırma, API yanıtı) dolaşıyorsun ve her parçanın ne olduğuna göre dallanıyorsun.
- `TreeEditor` ile aynı sözcük dağarcığı üzerine kendi JSON görünümünü ya da şema denetimini yazıyorsun.
- Sınıf örnekleri, tarihler, `Map`'ler ya da fonksiyonlar için değil: yalnız JSON'u bilir.

## Parametreler

- `v` — herhangi bir değer.

## Dönüş değeri

`"null"`, `"array"`, `"object"`, `"number"`, `"boolean"`, `"string"` değerlerinden biri. Tam sayı da kesirli sayı da
`"number"`'dır (şemadaki `"integer"` sözcüğü `validateJson` içinde ayrı bir denetimdir). JSON olmayan her şey, örneğin
`undefined`, fonksiyon ya da bigint, `"string"`'e düşer; `Date` ya da `Map` `"object"` bildirir.

## Örnek

```ts
import { typeOf } from "march/ui";

typeOf(null);        // "null"
typeOf([1, 2]);      // "array"
typeOf({ a: 1 });    // "object"
typeOf(3.5);         // "number"
typeOf(true);        // "boolean"
typeOf("hi");        // "string"

function describe(v: unknown): string {
  switch (typeOf(v)) {
    case "array": return `list of ${(v as unknown[]).length}`;
    case "object": return `object with ${Object.keys(v as object).length} keys`;
    default: return String(v);
  }
}
```

## Sık yapılan hatalar

- `typeof v === "object"` yazıp `null` ve dizileri unutmak; `typeOf` kullan.
- `"undefined"` beklemek: eksik değer `"string"` bildirir; olabiliyorsa önce `undefined` denetimi yap.
- `"integer"` aramak: asla döndürülmez, `Number.isInteger`'ı kendin denetle.
