`compose(middleware, terminal)`, bir middleware listesini ve son bir işleyiciyi zincir olarak çalışan tek bir fonksiyona
birleştirir. `Net`'in her istek için kullandığı motordur. Uygulama kodu onu çağırmaz: middleware'leri `net.use(...)` ile
kaydedersin. Kendi istemcisini yazanlar ya da bir middleware zincirini yalıtılmış test etmek isteyenler için dışa
aktarılmıştır.

## Middleware zincirleri nasıl çalışır

Her middleware `(ctx, next) => …` biçimindedir. `await next()`'ten önce iş yapabilir (istek hâlâ hazırlanıyor: başlık
koy, zamanlayıcı başlat) ve döndükten sonra da (yanıt `ctx.res`'tedir). `next()`'i çağırmamak zinciri durdurur:
`cache()` ve `replay()` ağ çağrısı yapmadan böyle yanıt verir. Hata fırlatmak zinciri başarısızlıkla bitirir; dıştaki bir
middleware onu `catch` edebilir (`auth()` belirteci yenilemek için bunu yapar). `next()` birden çok kez çağrılabilir: her
çağrı o middleware'in altındaki her şeyi yeniden çalıştırır; yeniden deneme böyle işler.

## Parametreler ve dönüş değeri

- `mws` — dıştan içe sıralı middleware listesi.
- `terminal` — tüm middleware'ler `next()` çağırdığında çalışan `(ctx) => Promise<void>` (`Net`'te taşıyıcı).
- `(ctx) => Promise<void>` döndürür. Bir `Ctx` ile çalıştır.

Her adım ölçülür ve `ctx.steps`'e `{ name, start, ms, ok }` olarak eklenir (istek denetçisi bunları çizer). Ad,
middleware'in `mwName`'inden (bkz. `named`), yoksa fonksiyon adından, o da yoksa `"middleware"`'dir; terminal
`transport:<ad>` olur.

## Örnek

```ts
import { compose, named, type Ctx } from "march/net";

const order: string[] = [];
const a = named("a", async (_ctx: Ctx, next) => { order.push("a before"); await next(); order.push("a after"); });
const b = named("b", async (_ctx: Ctx, next) => { order.push("b before"); await next(); order.push("b after"); });

const run = compose([a, b], async (ctx) => { order.push("transport"); ctx.res = { status: 200, ok: true, headers: {}, data: 1 }; });
await run(fakeCtx());
// order: a before, b before, transport, b after, a after
// fakeCtx().steps now holds timings for "a", "b" and "transport:http"
```

## Sık yapılan hatalar

- `await next()` (ya da `return next()`) unutmak: sonrasındaki kod zincirin geri kalanı bitmeden çalışır.
- İsteğe kendin yanıt vermeyi amaçlamadıkça `next()`'i hiç çağırmamak.
- Davranış eklemek için uygulama kodunda `compose` kullanmak: bir middleware yaz ve `net.use()` ile ekle.
