`schemaAt(schema, path)`, bir JSON Schema'nın verideki tek bir yere uygulanan parçasını bulur. Tüm belgenin şemasını ve bir
değerin yolunu verirsin; o değeri anlatan alt şemayı döndürür. Böylece açıklamasını ipucu olarak gösterebilir ya da
`enum` değerlerini bir seçicide sunabilirsin. `TreeEditor`, şemanın `description`'ını değerin ipucu olarak göstermek için
bunu kullanır.

## Ne zaman kullanılır

- Elinde bir şema ve bir yol var (satır, hatanın `path`'i) ve yalnız o değerin kuralları gerekiyor.
- Bir değerin çevresindeki şemaya bağlı ipucu, seçici ya da yer tutucu kuruyorsun.
- Veriyi şemaya göre denetlemek için `validateJson`; o şemayı kendi başına izler.

## Parametreler

- `schema` — bir `JsonSchema` (desteklenen alt küme) ya da `undefined`.
- `p` — bir `JsonPath`. Boş dizi şemanın kendisini verir.

## Dönüş değeri

Alt şema; hiçbiri uygulanmıyorsa `undefined`. Her adım şöyle izlenir: sayı adımı `items`'tan geçer; metin adımı
`properties[anahtar]`'dan, o anahtar listede yoksa `additionalProperties` bir şemaysa (nesne; `true` / `false` değil)
ondan geçer. Bir adım hiçbir şey bulamazsa oradan sonrası `undefined`'dır.

## Örnek

```ts
import { schemaAt, type JsonSchema } from "march/ui";

const schema: JsonSchema = {
  type: "object",
  properties: {
    name: { type: "string", description: "Shown on the invoice" },
    items: { type: "array", items: { type: "object", properties: { qty: { type: "integer", minimum: 1 } } } },
  },
};

schemaAt(schema, ["name"])?.description;          // "Shown on the invoice"
schemaAt(schema, ["items", 3, "qty"])?.minimum;   // 1: any index follows `items`
schemaAt(schema, ["other"]);                      // undefined
schemaAt(undefined, ["name"]);                    // undefined
```

## Sık yapılan hatalar

- Dizi indekslerini metin olarak vermek (`"3"`): `items`'a yalnız gerçek sayı gider; metin `properties`'e gider.
- `$ref`, `oneOf` ya da `allOf`'un izleneceğini beklemek: yalnız desteklenen alt küme izlenir.
- `undefined` sonucunu unutmak: çoğu yerin şeması yoktur.
