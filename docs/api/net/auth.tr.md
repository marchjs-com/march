`auth(options)`, her isteği imzalayan ve oturum süresi dolduğunda toparlayan bir middleware'dir. İstek çıkmadan önce
`token()` fonksiyonundan güncel belirteci ister ve bir başlığa yazar (varsayılan `authorization: Bearer <token>`).
Sunucu 401 dönerse ve bir `refresh()` fonksiyonu verdiysen `refresh()`'i çağırır, belirteci yeniden okur ve aynı isteği
bir kez daha gönderir; çağrıyı yapan kod bunu fark etmez.

## Ne zaman kullanılır

- Taşıyıcı belirteç (ya da başlıktaki herhangi bir belirteç) kullanan arka uç: `net.use(auth({ token: () =>
  session.token }))`.
- Süresi dolan ve yenilenebilen erişim belirteçleri: `refresh` ekle.
- Aynı istemcideki herkese açık uç noktalar (giriş, sağlık kontrolü): `skip` kullan.
- Çerez tabanlı oturumlarda `auth()` gerekmez; tarayıcı çerezleri kendisi gönderir.

## Parametreler

`auth({ token, refresh?, header?, scheme?, skip? })`:

- `token` — `() => string | null | undefined`, ya da aynısının `Promise`'e sarılmışı. Her denemeden önce çağrılır; bu
  yüzden daha önce yakalanmış bir kopya değil güncel değeri döndür (`() => session.token`). Boş (falsy) belirteç
  `Bearer undefined` göndermek yerine başlığı kaldırır.
- `refresh` — `() => Promise<unknown>`. 401'den sonra çağrılır; `token()`'ın döndürdüğü belirteci yenilemelidir. Hepsi 401
  alan eşzamanlı istekler tek bir `refresh()` çağrısını paylaşır. `refresh` yoksa 401 doğrudan hata olur.
- `header` — başlık adı, varsayılan `"authorization"`.
- `scheme` — belirteçten önceki önek, varsayılan `"Bearer"`. Çıplak belirteç göndermek için `""` ver (`header:
  "x-api-key"`).
- `skip` — `(ctx) => boolean`; true dönerse isteğe dokunulmaz (başlık yok, yenileme yok).

## Nasıl çalışır

Middleware zincirinde durur ve `next()`'i sarar. Yenile-ve-tekrarla istek başına bir kez olur (döngüyü `ctx.state`'teki bir
bayrak önler): yeniden denemede de 401 gelirse hata `auth` tipinde bir `AppError` olarak yayılır. 401 dışındaki hatalar
olduğu gibi geçer. `refresh()` kendisi reddederse o hata fırlatılır. `auth()`'u `net.use(...)` içinde başa koy ki sonraki
middleware'ler (örneğin `cache`) başlığı görsün.

## Örnek

```ts
import { net, auth } from "march/net";

net.use(auth({
  token: () => session.accessToken,
  refresh: async () => {
    const t = await net.post<{ accessToken: string }>("/auth/refresh", undefined, { report: false });
    session.accessToken = t.accessToken;
  },
  skip: (ctx) => ctx.req.url.startsWith("/auth/"),   // never sign the auth endpoints themselves
}));
```

## Sık yapılan hatalar

- Belirteci başlangıçta bir kez okumak (eskimiş bir sabiti döndüren `token: () => savedToken`): fonksiyon istek başına
  çalışır, güncel değeri döndür.
- `refresh` içinde kendisi de `auth()`'tan geçen bir uç nokta çağırmak: `skip` ile dışarıda bırak, yoksa 401'de döngüye
  girebilir.
- Yenilemeden sonraki tekrarın `net:retry` olaylarında yeni bir istek sayılmasını beklemek: tekrar middleware'in içinde
  yapılır.
