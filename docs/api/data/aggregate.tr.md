`aggregate(rows, value, kind)`, bir satır listesini tek bir sayıya (ya da tek bir sonuca) indirger: bir tutar sütununun
toplamı, ortalama puan, en yüksek fiyat, kaç satır olduğu. DOM ve sinyal içermeyen saf bir fonksiyondur; DataGrid grup
başlıklarının ve altbilgilerinin arkasında çalışır, grafik ve raporlar için de kullanışlıdır.

## Ne zaman kullanılır

- Bir satır listesinden tek sonuç: `aggregate(orders, (o) => o.total, "sum")`.
- Birkaç sonuç birden, ada göre: `aggregates(rows, [...])`.
- Satırları gruplara bölüp her gruba başlık koymak: `groupRows(rows, levels, { aggregates })`.
- Reaktif bir toplam: `computed` içine al (derlenmiş kodda `const $sum = aggregate($rows, …)`); fonksiyonun kendisi
  hiçbir şeyi izlemez.

## Nasıl çalışır

`value(row)`, her satırdan ölçülecek şeyi çıkarır. Sonra `kind`'a göre:

- `"count"` — satır sayısı (boş değerler dahil).
- `"distinct"` — `value`'nun kaç farklı değer döndürdüğü (`Set` ile karşılaştırılır; eşit iki `Date` nesnesi iki sayılır).
- `"sum"`, `"avg"`, `"min"`, `"max"` — sayısal. Sayılar olduğu gibi, sayısal string'ler çevrilerek kullanılır; `Date`
  zaman damgası olur. `null`, `undefined`, `""` ve sonlu sayı olmayan her şey **atlanır** (ortalamada sıfır sayılmaz).
  Hiç sayısal değer kalmazsa sonuç `null` olur.
- `(values, rows) => result` fonksiyonu — kendi toplamın; çıkarılan değerleri ve satırları alır.

## Parametreler

- `rows` — ölçülecek liste (salt okunur; değiştirilmez).
- `value` — `(row) => unknown`: satırın hangi kısmı okunacak.
- `kind` — `"sum" | "avg" | "min" | "max" | "count" | "distinct"` ya da bir fonksiyon.

## Dönüş değeri

Yerleşik türlerde bir sayı (sayısal değer yoksa `null`); fonksiyonda onun döndürdüğü her şey.

## Örnek

```ts
import { aggregate } from "march/data";

const orders = [
  { customer: "Ada", total: 120, paid: true },
  { customer: "Bo", total: 80, paid: false },
  { customer: "Ada", total: "40", paid: true },
];

aggregate(orders, (o) => o.total, "sum");        // 240 ("40" is converted)
aggregate(orders, (o) => o.customer, "distinct"); // 2
// your own: the share of paid orders
aggregate(orders, (o) => o.paid, (v) => v.filter(Boolean).length / v.length); // 0.666…
```

## Sık yapılan hatalar

- Boş listede `0` beklemek: sayısal toplamlar `null` döndürür; `?? 0` kullan.
- `distinct`'i tarihlerde kullanmak: ilkel bir değer ver (`d.getTime()`).
