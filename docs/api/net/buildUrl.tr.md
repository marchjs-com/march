`buildUrl(url, params?, query?)`, bir URL şablonunu ve değerleri bitmiş bir URL dizesine çevirir. Yoldaki `:name` yer
tutucularını doldurur ve her değeri kodlayarak bir sorgu dizesi ekler. `Net` bunu her istek için kullanır; aynı adrese
istek dışında da ihtiyacın olduğunda (bir bağlantı, `<img src>`, indirme düğmesi, önbellek anahtarı) kendin çağır.

## Parametreler ve dönüş değeri

- `url` — isteğe bağlı `:name` yer tutucuları olan yol ya da URL (`"/users/:id/posts"`). Yer tutucu, iki nokta ve ardından
  harf ya da alt çizgi ile devam eden kelime karakterlerinden oluşur.
- `params` — yer tutucular için değerler: `{ id: 7 }`. Her değer `encodeURIComponent`'ten geçer. Değeri olmayan (eksik, `null`
  ya da `undefined`) yer tutucu URL'de yazıldığı gibi kalır.
- `query` — sorgu dizesi için nesne. `null`, `undefined` ya da `""` olan değerler atlanır. Dizi anahtarı tekrarlar (`{ tag:
  ["a", "b"] }` için `tag=a&tag=b`). Anahtarlar ve değerler kodlanır. URL zaten `?` içeriyorsa parametreler `&` ile eklenir.
- Dizeyi döndürür. URL'yi doğrulamaz ve `baseUrl` eklemez (o `net.normalize()` içinde olur).

## Örnek

```ts
import { buildUrl } from "march/net";

buildUrl("/users/:id/posts", { id: 7 }, { page: 2, tag: ["a", "b"], q: "" });
// "/users/7/posts?page=2&tag=a&tag=b"

buildUrl("/search?lang=tr", undefined, { q: "çay & kahve" });
// "/search?lang=tr&q=%C3%A7ay%20%26%20kahve"

// A download link that uses the same address as the API call
export const csvHref = (projectId: string) => buildUrl("/api/projects/:id/export", { id: projectId }, { format: "csv" });
```

## Sık yapılan hatalar

- Yola kodlanmamış bir değeri kendin koymak: eğik çizgi ve boşluklar kodlansın diye `params` ile ver.
- `0` ya da `false`'un atlanmasını beklemek: yalnız `null`, `undefined` ve boş dize atılır.
- `query` içindeki iç içe nesnelerin açılmasını beklemek: değerler `String()` ile çevrilir; `{ a: { b: 1 } }`
  `a=%5Bobject%20Object%5D` verir. Önce düzleştir.
