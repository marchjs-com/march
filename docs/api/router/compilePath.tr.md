`compilePath(pattern)` `"/users/:id"` gibi bir rota desenini eşleştiriciye çevirir: bir düzenli ifade, param adları ve
desenin ne kadar belirli olduğunu söyleyen bir puan. `createRouter` her rota için bunu kullanır; sen yalnızca
yönlendiricinin kuralıyla yönlendirici dışında yol eşleştirmek istediğinde çağırırsın.

## Ne zaman kullanılır

- Yönlendiriciyle aynı desenleri anlaması gereken bir araç yazarken (bağlantı denetleyici, site haritası üretici, test):
  **compilePath**, ardından **matchRoute**.
- Uygulamada geçerli adresi eşleştirmek: gerekmez; `params()` ve `route()` kullan.

## Nasıl çalışır

Desen, parçaları şunlardan biri olan bir yoldur:

- sabit (`users`): tam bu metinle eşleşir (özel karakterler kaçırılır);
- `:name`: bir parça, `/` dışında herhangi bir metin; `:name?` parçayı isteğe bağlı yapar;
- `*name`: yolun kalanı, eğik çizgiler dahil, boş da olabilir (yalnız `*` param adını `rest` yapar).

Sondaki eğik çizgi hem desende hem yolda isteğe bağlıdır; `"/"` kökle eşleşir. `{ pattern, keys, re, score }` döndürür:
`keys` sırayla param adları, `re` derlenmiş `RegExp` (grupları `keys` ile hizalı), `score` her sabit parça için 3, her
param için 2, joker için 1 ekler. Rotalar en yüksek puandan başlayarak denenir; böylece `/users/new` (6),
`/users/:id`'yi (5), o da `/users/*rest`'i (4) yener.

## Örnek

```ts
import { compilePath } from "march/router";

const c = compilePath("/users/:id/*rest");
console.log(c.keys);        // ["id", "rest"]
console.log(c.score);       // 3 + 2 + 1 = 6
console.log(c.re.exec("/users/42/posts/7")?.slice(1)); // ["42", "posts/7"]
```

## Sık yapılan hatalar

- `re` gruplarını kendin okumak: ham (çözülmemiş) gelirler. `matchRoute` bunları senin için çözer.
- Desende düzenli ifade sözdizimi kullanmak: yalnızca `:name`, `:name?` ve `*name` özeldir.
