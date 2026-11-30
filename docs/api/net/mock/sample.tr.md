`sample(schema, doc, fake, key?)`, bir JSON şeması (OpenAPI'de olduğu gibi bir değerin biçim tarifi) için örnek veri üretir:
alanları olan bir nesne, öğelerden oluşan bir dizi, biçimli bir metin vb. Örneği olmayıp şeması olan her yanıt için
`fromOpenApi()`'nin çağırdığı fonksiyondur. Kendin nadiren çağırırsın; bir şemanın ne üreteceğini önizlemek ya da
kendi işleyicilerini sözleşmeden doldurmak için kullan.

## Ne zaman kullanılır

- OpenAPI belgendeki bir şemayı yine de izlemesi gereken elle yazılmış mock işleyicileri.
- Bir testte ya da hikâyede tek bir şemanın üretilen verisine hızlıca bakmak.
- Tüm belge için `fromOpenApi(doc)`; düz uydurma satırlar için doğrudan `fake()`.

## Nasıl çalışır

Şemada gezer ve uygulanan ilk kuralı şu sırayla döndürür:

1. `$ref` — `doc` içindeki `#/components/schemas/Ad`'ı izler ve o şemayla sürer.
2. `example`; sonra `oneOf` / `anyOf` (ilk dal kullanılır); sonra `allOf` (her parça üretilir ve nesneler tek nesnede
   birleştirilir); sonra `enum` (bir değer seçilir); sonra `default`.
3. `type`'a göre: `array`, `items`'tan 3 ila 6 öğe üretir; `object` her `properties` alanını kurar; `integer`
   `minimum` / `maximum` kullanır (varsayılan 1 ile 1000); `number` aynısını iki ondalıkla (0 ile 1000); `boolean`
   rastgeledir.
4. Geri kalan her şey metin sayılır ve `format`'a ya da özellik adı `key`'e göre seçilir: `email` biçimi ya da içinde
   "email" geçen anahtar e-posta verir; `date` ve `date-time` tarih verir; `uuid` biçimi ya da `id` anahtarı kimlik
   verir; içinde "name" geçen anahtar bir kişi adı verir; yoksa iki kelime.

İç içelik 6 düzeyden sonra durur ve `null` döndürür (özyinelemeli şemalara karşı korur). Şema yoksa `null` döner. Değerler
verdiğin `Fake`'ten gelir; tohumlu bir `fake()` her seferinde aynı veriyi verir.

## Parametreler

- `schema` — JSON şema nesnesi (ya da `undefined`).
- `doc` — `$ref` çözmek için gereken OpenAPI belgesi (referanssız şemada `undefined` olabilir).
- `fake` — bir `Fake` (`fake(seed)`'den ya da işleyicideki `req.fake`).
- `key` — metin sezgileri için özellik adı; en üst düzeyde boş bırak. İç `depth` parametresini sen ayarlamazsın.

## Dönüş değeri

Üretilen değer (JSON ile uyumlu herhangi bir tür).

## Örnek

```ts
import { sample, fake } from "march/net/mock";

const doc = {
  components: { schemas: { User: {
    type: "object",
    properties: { id: { type: "string" }, name: { type: "string" }, email: { type: "string", format: "email" }, age: { type: "integer", minimum: 18, maximum: 65 } },
  } } },
};

const f = fake(11);
const user = sample({ $ref: "#/components/schemas/User" }, doc, f);
// { id: "1abc12", name: "Sam Reed", email: "kai.hart@example.com", age: 41 }  (same values on every run)
```

## Sık yapılan hatalar

- Başvurulan şemayı içermeyen bir `doc` vermek: `$ref` hiçbir şeye çözülmez ve `null` verir. Tüm belgeyi ver.
- `required`, `pattern` ya da `minLength`'in dikkate alınmasını beklemek: yok sayılırlar. `oneOf` / `anyOf` yalnız ilk dalı verir.
- Tek bir `Fake`'i yeniden kullanıp aynı sonucu iki kez beklemek: akış ilerler; her çağrı için yeni `fake(seed)` kur.
