`sortRows(rows, sort, columns, locale?)` satırları bir sıralama listesinin istediği sırayla döndürür: tek sütuna ya da birkaç
sütuna göre (önce duruma, sonra tarihe göre). Tablonun tarayıcıda uyguladığı sıralamadır ve bir veri tablosundan beklenen
davranışı taşır: sayılar sayı olarak, tarihler zaman noktası olarak, metin dilin kendi alfabesiyle ve "item 2" "item 10"'dan
önce karşılaştırılır; boş değerler her zaman sonda yer alır. Verdiğiniz diziyi değiştirmez.

## Ne zaman kullanılır

- Bir diziyi tablonun sütun kurallarıyla sıralamak: **sortRows**.
- Tablonun içinde sıralamak: `createTable` / `<Table>`'a `sort` verin, başlık düğmeleri onu değiştirsin.
- Sayıların düz, tek seferlik sıralaması: `Array.prototype.toSorted` yeter.
- Sunucu tarafı sıralama: tablo sıralama listesini `source`'unuza gönderir; bunu çağırmazsınız.

## Parametreler

- `rows` - satırlar.
- `sort` - sıralama listesi: `[{ key, dir }]`, `dir` `"asc"` ya da `"desc"`. Önceki girdiler kazanır; sonrakiler eşitliği bozar.
- `columns` - sütun tanımları. Her sıralama girdisi sütununu `key` ile bulur; eşleşen sütunu olmayan girdi yok sayılır. Sütunun
  `sortValue(row)`'u karşılaştırılacak değeri verir (yoksa ham `value` / `row[key]`).
- `locale` - metin karşılaştırması için dil (varsayılan: çalışma ortamının dili). Tablo etkin dili geçirir.

## Dönüş değeri

Yeni, sıralı bir dizi; girdiye dokunulmaz. Sıralama listesi boşsa ya da hiçbir sütunla eşleşmezse aynı girdi dizisi döner
(kopya değil); yeni sanıp üzerinde değişiklik yapmayın.

Değerler şöyle karşılaştırılır:

- sayılar sayısal, boolean'lar 0 ve 1 olarak, `Date`ler ve tarih benzeri değerler zamana göre;
- metin, büyük/küçük harf ve aksanları yok sayan, rakam öbeklerini sayısal sıralayan bir `Intl.Collator` ile, verilen dilde;
- `null`, `undefined` ve `""` iki yönde de her zaman sona gider;
- eşit değerler özgün sırasını korur (kararlı sıralama).

## Örnek

```ts
import { sortRows, type Column } from "march/table";

type Task = { title: string; due: string | null; priority: number };
const tasks: Task[] = [
  { title: "Task 10", due: "2025-06-01", priority: 2 },
  { title: "task 2", due: null, priority: 1 },
  { title: "Écrire", due: "2025-05-20", priority: 2 },
];
const columns: Column<Task>[] = [{ key: "title" }, { key: "due" }, { key: "priority" }];

// priority high to low, then title A-Z
sortRows(tasks, [{ key: "priority", dir: "desc" }, { key: "title", dir: "asc" }], columns, "en");
// Écrire, Task 10, task 2   (öncelik 2 önce; "É" "e" ile sıralanır, "T"den önce; öncelik 1 en sonda)

// null due dates stay last even when descending
sortRows(tasks, [{ key: "due", dir: "desc" }], columns);
```

## Sık yapılan hatalar

- `sort`'un bir sütun anahtarı olduğunu sanmak: `{ key, dir }` nesnelerinin listesidir.
- `sortValue`'suz hesaplanan sütuna göre sıralamak: `key` ve değer okuyucu yoksa karşılaştıracak bir şey yoktur.
- Sıralama listesi boşken sonucu değiştirmek: o, verdiğiniz dizinin ta kendisidir.
