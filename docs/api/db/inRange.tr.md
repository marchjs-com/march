`inRange(key, query)` "bu anahtar sorgunun anahtar koşullarını sağlıyor mu?" sorusunu yanıtlar. Bir `DbQuery`'nin `eq`,
`gt`, `gte`, `lt`, `lte` ve `prefix` koşullarını tek bir anahtarla denetler ve `true` ya da `false` döndürür. `march/db`'nin
bellek içi arka ucu kayıtları seçmek için kullanır; elinizdeki kayıtları veritabanının yapacağı gibi süzmek için
siz de kullanabilirsiniz.

## Ne zaman kullanılır

- Bir veritabanı sorgusunu bellekteki veriye uygulamak (önbelleğe alınmış liste, test):
  `rows.filter((r) => inRange(r.updated, q))`.
- `store.find`'a verdiğiniz sorguyu yansıtan kendi canlı süzgecinizi yazmak.
- Veritabanından okumak için: `store.find(query)` kullanın; büyük depolarda IndexedDB'ye sormak daha hızlıdır.

## Nasıl çalışır

Sorguda bulunan her koşul sağlanmalıdır; olmayanlar yok sayılır. Anahtarlar `compareKeys` ile karşılaştırılır; yani yalnız
sayı ve dizgi değil, tarihler ve diziler de çalışır.

- `eq`: anahtar ona eşittir.
- `gt` / `gte`: anahtar ondan büyüktür / büyük ya da eşittir.
- `lt` / `lte`: anahtar ondan küçüktür / küçük ya da eşittir.
- `prefix`: anahtar onunla başlayan bir **dizgidir**. Sayı ya da tarih anahtar hiçbir `prefix` ile eşleşmez.

Yalnızca bu altı alan okunur. `index`, `order`, `limit`, `offset` ve `filter` burada yok sayılır: `inRange` anahtarla
ilgilidir; hangi indeksten geldiğiyle, sayfalamayla ya da sıralamayla değil.

## Parametreler ve dönüş değeri

- `k`: sınanacak anahtar (`DbKey`).
- `q`: bir `DbQuery` (yalnız anahtar koşulları önemlidir).
- `boolean` döndürür.

## Örnek

```ts
import { inRange, keyAt } from "march/db";

interface Task { title: string; due: number }
const tasks: Task[] = [
  { title: "Pay rent", due: 5 },
  { title: "Call Ada", due: 12 },
  { title: "Plan trip", due: 20 },
];

// The same condition you would pass to store.find({ index: "due", gte: 10, lt: 20 })
const query = { gte: 10, lt: 20 };
const dueMid = tasks.filter((t) => inRange(keyAt(t, "due"), query));
// [{ title: "Call Ada", due: 12 }]
```

## Sık yapılan hatalar

- `limit` ya da `order`'ın uygulanmasını beklemek: yalnız anahtar koşulları denetlenir.
- `prefix`'i dizgi olmayan anahtarlarla kullanmak: `false` döner.
- Bir aralıkta anahtar türlerini karıştırmak (dizgi anahtara `gt: 5`): farklı türdeki anahtarlar türe göre sıralanır;
  dizgi her sayıdan büyüktür.
