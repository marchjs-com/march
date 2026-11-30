`fillPath(pattern, values)` bir rota deseninden, `:param` ve `*joker` yerlerine değer koyarak gerçek bir yol kurar:
`fillPath("/users/:id", { id: 7 })` sonucu `"/users/7"` verir. Paramlı rotalara bağlantı yazmanın güvenli yoludur.

## Ne zaman kullanılır

- Paramlı bir rotaya bağlantı: `navigate(fillPath("/users/:id", { id }))`; değer senin için kaçırılır.
- Yönlendirme tabloları: `redirects: { "/old/:id": "/new/:id" }` paramları taşımak için bunu içeride kullanır.
- Basit kimlikler için düz şablon metinleri (`` `/users/${id}` ``) de olur; değerler boşluk, `?`, `#` ya da başka özel
  karakter içerebiliyorsa `fillPath` kullan.

## Nasıl çalışır

Desendeki her `:name`, `:name?` ya da `*name` (adlar harf, rakam ve `_`) `values` içindeki değerle değiştirilir ve
`encodeURIComponent`'ten geçirilir; eğik çizgiler (`%2F`) `/` olarak korunur; bu yüzden `"docs/a b"` gibi bir joker değeri
`docs/a%20b` olur. Sayılar `String` ile çevrilir. `values`'ta olmayan ad boş metin olur; isteğe bağlı kısımlar böylece
düşer. Sondaki eğik çizgiler silinir, boş sonuç `"/"` olur. Desenin sabit parçalarına dokunulmaz.

## Örnek

```ts
import { fillPath, navigate } from "march/router";

console.log(fillPath("/users/:id", { id: 7 }));                       // "/users/7"
console.log(fillPath("/search/:q", { q: "a/b & c" }));                // "/search/a/b%20%26%20c"
console.log(fillPath("/docs/*rest", { rest: "guide/intro" }));        // "/docs/guide/intro"
console.log(fillPath("/shop/:cat?", {}));                             // "/shop"

void navigate(fillPath("/users/:id", { id: 42 }));
```

## Sık yapılan hatalar

- Bir değeri vermeyi unutmak: yer tutucu boşalır ve yol başka bir rotayla eşleşebilir.
- Değeri önceden kendin kodlamak: iki kez kodlanır. Ham değeri ver.
- Sorgu metni için kullanmak: yalnızca yolu doldurur. `?…`'i kendin ekle ya da `setQuery` kullan.
