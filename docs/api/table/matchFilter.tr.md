`matchFilter(row, col, value)` bir satırın bir sütunun süzgecini geçip geçmediğini söyler. Tablonun tarayıcıda süzerken
uyguladığı tek kuraldır; bu yüzden kendi kodunuzda aynı sonucu alırsınız: özel bir liste, bir süzgecin kaç satırı
tutacağının sayımı, bir test. Beş süzgeç türünü, özel `filterFn`'i ve sütunun `options` etiketlerini anlar.

## Ne zaman kullanılır

- Tek satırı bir süzgeçle sınamak: **matchFilter**.
- Tüm tabloyu süzmek: bunu `createTable` / `<Table>` yapsın (verdiğiniz satırlar sizin yerinize süzülür, sıralanır ve
  sayfalanır).
- Aynı süzgeci kendi döngünüzde birçok satıra uygulamak: bu her çağrıda süzgecin sınırlarını yeniden hesaplar; başarım
  önemliyse bir tablo durumu üzerinden süzün.
- Süzgecin açık olup olmadığına karar vermek (çip, "temizle" düğmesi): `isEmptyFilter()`. `matchFilter` boş değerde her
  satırı geçirir.

## Parametreler

- `row` - satır.
- `col` - sütun tanımı: `filter` türü (`true` metin demektir; süzgeci olmayan metin sayılır), `options` ve isteğe bağlı
  `filterValue(row)` (hücrenin ham değeri yerine sınanacak şey) ile `filterFn(row, value)` (kendi sınamanız: varsa her şeye o
  karar verir).
- `value` - süzgeç değeri, denetimin ürettiği biçimde. Boş değer (`isEmptyFilter`: `""`, `null`, `[]`, uçları boş aralık)
  süzgeç sayılmaz: her satır geçer. Sütunun kendi `filterFn`'i istisnadır, değeri olduğu gibi alır.

## Dönüş değeri

Satır geçerse `true`. Türe göre:

- `range`: hücrenin sayısı `min` ile `max` arasında (biri eksik olabilir). Sayısı olmayan satır geçemez.
- `dateRange`: hücrenin takvim günü (yerel) `from` ile `to` arasında, `YYYY-MM-DD` olarak karşılaştırılır. Tarihi olmayan satır
  geçemez.
- `select`: hücre seçilen değerlerden birine eşit ya da metin olarak eşit; dizi tutan hücre, öğelerden biri eşleşince geçer.
- `bool`: hücrenin doğruluğu süzgece eşit (`true` ya da `"true"` evet demektir).
- metin (varsayılan): hücrenin (ya da seçenek etiketinin) katlanmış metni, katlanmış süzgeç metnini içerir. Katlama büyük/küçük
  harfi, aksanları ve Türkçe noktalı / noktasız i'yi yok sayar.

## Örnek

```ts
import { matchFilter } from "march/table";

const orders = [
  { id: 1, total: 20, status: "open", placed: "2025-03-02" },
  { id: 2, total: 80, status: "paid", placed: "2025-04-11" },
];

matchFilter(orders[0], { key: "total", filter: "range" }, { min: 10, max: 50 });        // true
matchFilter(orders[1], { key: "total", filter: "range" }, { min: 10, max: 50 });        // false
matchFilter(orders[1], { key: "status", filter: "select" }, ["paid", "late"]);          // true
matchFilter(orders[0], { key: "placed", filter: "dateRange" }, { from: "2025-04-01" }); // false

const shown = orders.filter((o) => matchFilter(o, { key: "status", filter: "text" }, "PAI")); // case-insensitive
```

## Sık yapılan hatalar

- Boş değerin bir şeyi eleyeceğini sanmak: süzgeç sayılmaz, her satır geçer. Süzgecin açık olup olmadığını bilmek için
  `isEmptyFilter` kullanın.
- `filter` türü olmayan sütun: "süzgeç yok" değil, metin sayılır.
- Satırın eksik alanlarını yok sayan `filterFn`: yerleşik kuralın tamamen yerini alır.
