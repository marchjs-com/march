`schema()` bir kayıt türünü (ürün, kullanıcı, ayarlar sayfası) düz bir nesneyle bir kez tarif eder: hangi alanlar var, her
alanın türü ne, hangileri zorunlu, sınırlar neler. March bu tek tariften, normalde üç kez yazılan her şeyi çıkarır:
varsayılan değerler, ham girdinin türlü değere çevrilmesi (coercion), okunur iletilerle doğrulama, `<Table>` sütunları ve
`<Form>` alanları. Kaydın TypeScript tipini de verir; böylece form, tablo ve kaydetme fonksiyonunuz birbirinden
kopmaz.

## Ne zaman kullanılır

- Aynı kayıt için form, düzenlenebilir tablo ya da API gövdesi: kaydı **schema** ile tarif edin, `<Form schema={…}>` ve
  `<Table schema={…}>` ile kullanın.
- Tek bir girdi ve tek bir kural ("bu bir e-posta mı?"): şema gerekmez; girdinin kendi prop'ları yeter.
- Birden çok alana bağlı kurallar ("bitiş tarihi başlangıçtan sonra olsun"): yine şema; tüm kaydı denetleyen `validate`
  seçeneğiyle (aşağıda).
- Henüz olmayan bir alan türü (IBAN, plaka): önce **fieldType** ile kaydedin, sonra adını `type` olarak yazın.

## Nasıl çalışır

`schema(spec, opts?)` bir kez çalışır ve düz bir nesne döndürür. İçinde reaktif bir şey yoktur; yalnızca normalleştirilmiş
alanlar ve saf fonksiyonlar bulunur. `spec`, alan adını seçeneklerine ya da yalnızca tür adına (`tags: "list"`) eşler.
Her alan normalleştirilir: `type` varsayılanı `"text"`, `label` varsayılanı adın başlık biçimi (`unitPrice` →
"Unit price"). Bilinmeyen bir `type` bilinen türlerin listesiyle birlikte hemen hata fırlatır; yani yazım hatası
kullanıcının önünde değil, başlangıçta patlar.

Alan seçenekleri: `type`, `label`, `required` (ve `requiredMessage`), `min` / `max` (sayılarda değer, metin ve listelerde
uzunluk), `minLength` / `maxLength`, `pattern` (RegExp, `patternMessage` ile), `mask` (bir `march/mask` maskesi: girdi onunla
biçimlenir, doğrulama onu denetler), `options` (`pick` / `multi` için: değerler ya da `{ value, label, hint }`; ya da bunları
döndüren bir fonksiyon), `default` (bir değer ya da her seferinde çağrılan fonksiyon), `help`, `placeholder`, `readonly`,
`hidden`, `column` (`false` tablo sütununu gizler, nesne sütunu ezer), `format`, `currency`, `httpsOnly` (url'ler),
`validate(value, values)` (kendi kuralınız: ileti ya da null döndürün) ve `when(values)` (koşullu alan). Bilinmeyen ek
anahtarlar saklanır; özel alan türleri ve düzenleyiciler kendi seçeneklerini oradan okuyabilir.

## Dönüş değeri

Şema nesnesi:

- `fields`, `field(name)`, `names()` — normalleştirilmiş alanlar, ada göre bir alan ve sıralı adlar.
- `defaults()` — yeni bir kayıt: her alanın `default` değeri (fonksiyonsa çağrılır), yoksa türün boş değeri (metinde `""`,
  sayı, tarih ve pick'te `null`, bool'da `false`, listede `[]`). Her çağrıda yeni dizi/nesne.
- `parse(values)` — ham girdiyi (girdilerin ve URL'lerin verdiği metinleri) türlü değerlere çevirir. Yalnız verdiğiniz
  anahtarlar döner; alan olmayan anahtarlar atılır. `"1.234,50"` ve `"1,234.50"` ikisi de `1234.5` olur.
- `validateField(name, value, values?)` — tek alanın iletisi ya da `null`.
- `validate(values)` — tüm alanları doğrular ve `{ ok, errors, values }` döndürür: `errors` alan adını iletiye eşler,
  `values` ayrıştırılmış kayıttır.
- `columns(overrides?)` — `<Table>` için sütun tanımları: anahtar, etiket, tür, biçim, sıralanabilirlik, süzgeç türü,
  seçenekler ve hizalama; hepsi alandan alınır. `overrides` `{ alanAdı: { …sütun seçenekleri } }` biçimindedir.
- `pick(…names)`, `omit(…names)`, `extend(more)` — bundan türetilen yeni şemalar (daha az alanlı bir oluşturma formu,
  yönetici ekranı için üst küme). Tüm kayıt `validate`'ini korurlar.
- `isActive(name, values)` — koşullu (`when`) bir alanın şu an etkin olup olmadığı.

İkinci argüman `{ validate(values) }`, alan denetimlerinden sonra çalışan tüm-kayıt denetimidir. Ayrıştırılmış değerleri
alır, alan adına göre ek hatalar döndürür (ya da hiçbir şey); bu hatalar alanın kendi hatasının yerine geçer.

## Doğrulama sırası

Bir alanda ilk bulunan sorun kazanır. Salt okunur alan ya da `when`'i false dönen alan atlanır ve asla hata vermez. Boş
değer (`null`, `""`, boş liste) `required` yoksa geçer (ileti: `requiredMessage` ya da "This field is required"). Aksi
halde denetimler şu sırayla çalışır: sayı/tarih geçersiz mi, türün kendi denetimi (e-posta biçimi, tam sayı, `HH:MM`,
`#RRGGBB`…), `min` / `max`, `minLength` / `maxLength`, `pattern`, `mask` ve son olarak sizin `validate`'iniz. İletiler `t`
üzerinden geçer, yani etkin dili izler.

## Örnek

```ts
import { schema, type Infer } from "march/schema";

const Product = schema({
  title: { type: "text", required: true, max: 80 },
  price: { type: "money", currency: "USD", min: 0 },
  // `as const` keeps "draft" | "live" as a literal union in the type
  status: { type: "pick", options: ["draft", "live"] as const, default: "draft" },
  discount: { type: "percent", when: (v) => v.status === "live" },
  tags: "list",
}, {
  // whole-record rule: return errors by field name
  validate: (v) => (v.status === "live" && !v.price ? { price: "A live product needs a price" } : undefined),
});

type ProductValues = Infer<typeof Product>;

Product.defaults();                                     // { title: "", price: null, status: "draft", discount: null, tags: [] }
Product.validate({ title: "", price: "-3" });           // { ok: false, errors: { title: "This field is required", price: "Must be at least 0" }, … }
Product.columns({ title: { pin: "left" } });            // ready for <Table columns={…}>
const Quick = Product.pick("title", "price");           // a smaller schema for a quick-add dialog
```

```tsx
import { Form } from "march/ui";
import { Table } from "march/table";

<Form schema={Product} onSubmit={(v: ProductValues) => save(v)} />
<Table schema={Product} rows={$products} />
```

## Sık yapılan hatalar

- `options`'a `as const` yazmamak: alanın tipi sabit birleşim yerine `string | null` olur.
- `validate()`'in varsayılanları doldurmasını beklemek: yalnız verdiğiniz anahtarları ayrıştırır. `{ ...Product.defaults(),
  ...input }` kullanın.
- İki alana bağlı kuralı tek alanın `validate`'ine yazmak: koşullu alan için `when`, ilişkiler için tüm-kayıt `validate`
  kullanın.
- `bool` alanında `required`: `false` bir değerdir, boş sayılmaz; her zaman geçer.
- Metinde `min` / `max`'ı değer sınırı sanmak: metin ve listelerde uzunluğu sınırlarlar.
