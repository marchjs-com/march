`matchRoute(routes, path)` bir yolun hangi rotaya ait olduğunu bulur ve o rotayı paramlarıyla döndürür; hiçbiri
eşleşmezse `null`. Yönlendiricinin eşleştirme adımıdır; gezinmeden aynı yanıta ihtiyaç duyan araçlar ve testler için
dışa açılmıştır.

## Ne zaman kullanılır

- "`/users/42` hangi sayfayla sunuluyor?" diye soran site haritası üreticisi, bağlantı denetleyici, ön işleme betiği ya
  da test: **matchRoute(router.routes, "/users/42")**.
- Gösterilen sayfanın paramlarını okumak: `params()`.

## Nasıl çalışır

`routes` derlenmiş listedir: `createRouter()`'ın döndürdüğü `routes` (zaten en yüksek puandan sıralı). Deseni eşleşen
ilk rota kazanır. Paramlar yüzde-kaçışları çözülmüş metin olarak gelir (`/files/a%20b` için `"a b"`), olmayan isteğe bağlı
param yalnızca yoktur, jokerin değeri eğik çizgilerini korur. Özel durum: **boş** jokerle eşleşen joker rota
(`/motion` için `/motion/*`) yalnızca yedektir; yolu başka bir rota eşleştiriyorsa o kazanır. Sonuç
`{ route, params, path }`'tır. `route` derlenmiş rotadır (`component`, `load`, `layouts`, `meta`), `path` sorduğun yoldur.
Sorgu ve `#hash` önceden ayrılmalıdır. Bozuk bir kaçış (`%E0%A4%A`) `decodeURIComponent`'in hata atmasına yol açar.

## Örnek

```ts
import { createRouter, matchRoute } from "march/router";

const router = createRouter({
  routes: { "/users/new": () => import("./new.tsx"), "/users/:id": () => import("./user.tsx") },
});

const hit = matchRoute(router.routes, "/users/42");
console.log(hit?.route.pattern, hit?.params);  // "/users/:id" { id: "42" }
console.log(matchRoute(router.routes, "/users/new")?.route.pattern); // "/users/new" (more specific)
console.log(matchRoute(router.routes, "/nope")); // null
```

## Sık yapılan hatalar

- `?query` ya da `#hash` içeren yol vermek: önce ayır.
- Derlenmiş rotalar yerine ham rota tablosu vermek: `createRouter(...).routes` kullan.
