`aggregates(rows, list)`, aynı satırlar üzerinde birkaç `aggregate()` sonucunu tek çağrıda hesaplar ve ada göre bir nesne
olarak döndürür: `{ total: 240, orders: 3, avgPrice: 80 }`. Bir grup başlığının ya da tablo altbilgisinin ihtiyacı olan şeydir:
tek bir satır kümesi hakkında birkaç rakam.

## Ne zaman kullanılır

- Aynı satırlar üzerinde birkaç sayı içeren altbilgi ya da özet şeridi.
- Tek bir sayı: doğrudan `aggregate(rows, value, kind)`.
- Grup başına rakamlar: `groupRows`, seçeneklerinde `aggregates` verirsen bunu her grup için çağırır ve sonucu her
  başlığa koyar (`header.aggregates`).

## Nasıl çalışır

`list` içindeki her girdi için `aggregate(rows, entry.value, entry.aggregate)` çalıştırır ve sonucu `entry.key` altında
saklar. Girdiler `GroupAggregate` nesneleridir:

- `key` — sonuç nesnesindeki ad (bir tabloda sütun anahtarı da).
- `value` — `(row) => unknown`: her satırdan ne okunacağı.
- `aggregate` — `"sum" | "avg" | "min" | "max" | "count" | "distinct"` ya da `(values, rows) => result`.

Boş ya da verilmeyen `list` `{}` döndürür. Her rakam `aggregate` kurallarına uyar (sayısal olmayanlar atlanır, sayısal
bir şey kalmazsa `null`). Hiçbir şey reaktif değildir: `rows` bir sinyalse çağrıyı `computed` içine al.

## Parametreler

- `rows` — özetlenecek satırlar.
- `list` — hesaplanacak toplamlar. Varsayılan: yok.

## Dönüş değeri

`Record<string, unknown>`: anahtar → sonuç.

## Örnek

```ts
import { aggregates } from "march/data";

const rows = [
  { sku: "A", price: 10, qty: 3 },
  { sku: "B", price: 25, qty: 1 },
];

const footer = aggregates(rows, [
  { key: "lines", value: (r) => r.sku, aggregate: "count" },
  { key: "units", value: (r) => r.qty, aggregate: "sum" },
  { key: "avgPrice", value: (r) => r.price, aggregate: "avg" },
  { key: "revenue", value: (r) => r.price * r.qty, aggregate: "sum" },
]);
// { lines: 2, units: 4, avgPrice: 17.5, revenue: 55 }
```

## Sık yapılan hatalar

- Aynı `key`'i iki kez kullanmak: sonraki girdi öncekini ezer.
- `"count"` türünün `value`'yu yok sayıp satırları saydığını unutmak.
