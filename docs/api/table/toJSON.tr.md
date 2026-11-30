`toJSON(rows, columns, options?)` satırları bir JSON metnine çevirir: her satır için bir nesne içeren, nesnelerin sütun
anahtarlarıyla anahtarlandığı bir dizi. `toCSV` gibi hangi alanların dışa aktarılacağına tablonun sütun tanımlarıyla karar
verir; böylece dışa aktarımdan çıkarılan ve hesaplanan sütunlar iki biçimde de aynı davranır. Bir tablonun verisini başka
bir araca ya da API'ye vermek ya da "JSON olarak indir" düğmesi sunmak için kullanın.

## Ne zaman kullanılır

- Satırlar ve sütun tanımlarından JSON metni: **toJSON**.
- `<Table>`'ın gösterdiği: `table.toJSON()` ya da `table.exportJSON()` (dosyayı da indirir).
- Tablo programları için düz metin dosyası: `toCSV()`.
- Satırları tüm alanlarıyla olduğu gibi serileştirmek: düz `JSON.stringify(rows)`; bu fonksiyon yalnız dışa aktarılan
  sütunları tutar.

## Parametreler

- `rows` - dışa aktarılacak satırlar.
- `columns` - sütun tanımları. `export: false` olmayan her sütun dahil edilir ve bir `key` ya da `exportValue` gerekir.
  Her nesnedeki özellik adı `key`'dir; `key`'i olmayıp yalnız `exportValue`'su olan hesaplanmış sütun, CSV başlığındaki
  gibi `label` ile anahtarlanır.
- `options`:
  - `space` - `JSON.stringify`'a geçirilen girinti (varsayılan `2`; sıkışık tek satır için `0`).
  - `formatted` - değerler için ham değer yerine `format(row, col)` kullan (varsayılan `false`).
  - `format` - `formatted` için biçimleyici (varsayılan: `formatValue`, tablonun gösterdiği görüntü metni).

Sütunun `exportValue(row)`'u her zaman kazanır. `undefined` değer `null` yazılır.

## Dönüş değeri

Bir JSON metni. CSV'nin aksine ham değerler türünü korur: sayılar sayı, boolean'lar boolean, iç içe dizi ve nesneler yapı
kalır; `Date`'i `JSON.stringify` ISO metni olarak yazar.

## Örnek

```ts
import { toJSON } from "march/table";

const orders = [{ id: 1, customer: "Ada", total: 12.5, paid: true, note: undefined }];
const columns = [{ key: "id" }, { key: "customer" }, { key: "total" }, { key: "paid" }, { key: "note" }];

toJSON(orders, columns, { space: 0 });
// [{"id":1,"customer":"Ada","total":12.5,"paid":true,"note":null}]

toJSON(orders, columns, { space: 0, formatted: true });
// "paid" becomes "Yes" (display text), numbers become strings
```

## Sık yapılan hatalar

- İki hesaplanmış sütuna (`exportValue`, `key` yok) aynı `label`'ı vermek ya da hiç vermemek: aynı özellik adını paylaşıp
  birbirinin üstüne yazarlar. Her birine ayrı bir `label` ya da `key` verin.
- JSON'un arayüzde gizlediğiniz sütunları da içereceğini sanmak: verdiğiniz sütunları kullanır; gizlemek için `export: false`.
- `formatted: true`'dan ham değer beklemek: görüntü metni verir ("Yes", etiketler, biçimli tarihler), sayılar metin olur.
