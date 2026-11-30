`crud(path, seed, options?)`, mock sağlayıcı için tipik bir REST kaynağının altı işleyicisini kurar: liste, tek kayıt,
oluştur, değiştir, yamala ve sil. Veri bellekte durur ve uygulama yazdıkça **değişir**; kullanıcı oluşturan bir form ve
ardından onu gösteren bir liste, gerçeğiyle aynı davranır.

## Ne zaman kullanılır

- Liste / ayrıntı / düzenleme ekranlarını yaparken bir kaynağı tek satırda taklit etmek.
- Hep aynı nesneyi döndüren sabit tekil yanıtlar (bir GET): bunlar için düz işleyici yaz.
- Her çağrıda aynı kalması gereken bir mock: `replay` kullan.

## Nasıl çalışır

`crud("/users", seed)`, `/users` için (sondaki eğik çizgi yok sayılır) `mock()` işleyicilerine yayılacak bir işleyici
nesnesi döndürür:

- `GET /users` — liste. `?q=` herhangi bir metin alanı bu metni (büyük/küçük harf fark etmez) içeren satırları tutar;
  `?offset=` ve `?limit=` sonucu dilimler (varsayılan hepsi).
- `GET /users/:id` — tek satır ya da 404 `{ message: "Not found" }`.
- `POST /users` — gövdeyi, üretilmiş bir `id` ile yeni satır olarak ekler (gövdede kendi `id`'si varsa o kalır) ve satırla
  201 döner.
- `PUT /users/:id` — satırı değiştirir ama kimliğini korur. `PATCH /users/:id` — gövdeyi satırın üzerine birleştirir.
- `DELETE /users/:id` — satırı siler, 204 döner.

Satırlar ilk istekte tembel olarak oluşturulur. `seed` ya bir dizidir (kopyalanır) ya da tohumlu sahte veriyle satırları
üreten `(fake) => satırlar` fonksiyonudur; aynı tohum aynı satırları verir. Veri sayfa yenilenene dek kalır. Dönen nesnede
ayrıca testlerde doğrulama için güncel diziyi veren `rows()` vardır (henüz istek gelmediyse başlangıç verisini üretir).

## Parametreler

- `path` — koleksiyon yolu, örneğin `"/api/users"`.
- `seed` — başlangıç satırları (dizi) ya da bir `Fake`'ten onları üreten fonksiyon.
- `options.id` — kimlik alanının adı. Varsayılan `"id"`; metin olarak eşleşir, yani `"1"` ve `1` aynıdır.
- `options.seed` — başlangıç fonksiyonunun sahte verisi için tohum sayısı (verilmezse mock'un ortak üreteci kullanılır).

## Dönüş değeri

Bir işleyici nesnesi (`MockHandlers`) ve `rows(): T[]`.

## Örnek

```ts
import { net } from "march/net";
import "march/net/mock";
import { crud } from "march/net/mock";

const users = crud("/api/users", (f) => f.list(30, (i) => ({ id: String(i + 1), name: f.name(), email: f.email() })));
net.mock({ ...users });

await net.post("/api/users", { name: "Sam Reed" });                 // 201, id generated
const found = await net.get<{ name: string }[]>("/api/users", { query: { q: "sam", limit: 5 } });
console.log(users.rows().length);                                    // 31
```

## Sık yapılan hatalar

- `?q=` ile sayı alanında aramak: yalnızca metin alanları aranır.
- Verinin sayfa yenilenince kalmasını beklemek: bellektedir; kararlı demolar için aynı `seed`'i kullan.
- `crud(...)`'ı işleyicilerin içinde satır içi yazıp `rows()` çağıracak bir şey bırakmamak: değişkende tut.
