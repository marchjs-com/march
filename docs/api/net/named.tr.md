`named(name, middleware)`, bir middleware'e okunabilir bir ad verir ve aynı fonksiyonu döndürür. Ad, istek denetçisinin,
`ctx.steps`'in ve günlüklerin o adım için gösterdiği şeydir; böylece iz `middleware` ya da adsız bir ok fonksiyonu yerine
`auth` ya da `rate-limit` der.

## Ne zaman kullanılır

Kendi yazdığın her middleware'i sar. March'ın hazır olanlarının hepsi (`auth`, `cache`, `log` …) böyle kurulmuştur.
Davranışı hiç değiştirmez.

## Parametreler ve dönüş değeri

- `name` — bu adım için gösterilen etiket.
- `mw` — `(ctx, next) => …` biçimindeki middleware fonksiyonu.
- Aynı fonksiyonu (kopya değil) `name` değerli bir `mwName` özelliğiyle döndürür; tipi korunur.

`compose` önce `mwName`'e, sonra fonksiyonun kendi `name`'ine bakar, ikisi de yoksa `"middleware"` kullanır.

## Örnek

```ts
import { net, named } from "march/net";

// A middleware that adds a header with the app version to every request
const appVersion = (v: string) => named("app-version", (ctx, next) => {
  ctx.req.headers["x-app-version"] ??= v;
  return next();
});

net.use(appVersion("2.4.1"));

// ctx.steps of any finished request now contains { name: "app-version", ms, ok }
net.on("net:done", ({ ctx }) => console.table(ctx.steps));
```

## Sık yapılan hatalar

- `named()`'in middleware'i kaydetmesini beklemek: yalnız etiketler; `net.use()` ile ekle.
- İki middleware'e aynı adı vermek: izlerde ikisi de o adla görünür ve kafa karıştırır.
