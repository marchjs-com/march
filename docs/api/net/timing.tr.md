`timing()`, her isteğin ne kadar sürdüğünü ölçen ve sunucunun kendi süre raporunu okuyan bir ara katmandır (middleware).
Sonuçları `ctx.state` içine yazar; diğer ara katmanların, günlüklerin ya da bir hata ayıklama panelinin kullanabileceği
yer orasıdır. İstek ya da yanıtta hiçbir şeyi değiştirmez.

## Ne zaman kullanılır

- Canlı izlemede ya da geliştirme panelinde "bu uç ne kadar yavaş" sorusu için bir sayı istiyorsun.
- Sunucunun kendi işi hakkında söylediklerini (veritabanı süresi, önbellek süresi) tarayıcının toplam süresinin yanında
  görmek istiyorsun.
- İstek başına hızlı bir konsol satırı için `log()` süreyi zaten yazar; kodun sayılara ihtiyacı varsa `timing()` kullan.

## Nasıl çalışır

Başlangıç zamanını alır, `next()` çağırır ve bir `finally` bloğunda (istek hata verse de çalışır) şunları saklar:

- `ctx.state.ms`: toplam süre, milisaniye, yuvarlanmış; `performance.now()` ile ölçülür (yoksa `Date.now()`). Zincirde
  kendisinin altındaki her şeyi, yeniden deneme beklemeleri dahil, kapsar; bu yüzden ölçümün başlamasını istediğin yere koy.
- `ctx.state.serverTiming`: yalnızca yanıtta `Server-Timing` başlığı varsa. Başlık, her kaydın `dur=` değeriyle
  `{ ad: ms }` nesnesine ayrılır (`dur`'u olmayan kayıt `0` olur). `Server-Timing: db;dur=53, cache;desc="hit"` için
  `{ db: 53, cache: 0 }` elde edersin.

Tarayıcı `Server-Timing`'i JavaScript'e yalnızca aynı kaynaktan gelen yanıtlarda, ya da `Timing-Allow-Origin` gönderen
çapraz kaynaklı yanıtlarda gösterir; aksi hâlde başlık yoktur ve `serverTiming` yazılmaz. İsteğin `steps` listesini (istek
denetçisinin çizdiği) `net` ayrıca kendisi kaydeder.

## Parametreler

Yok.

## Dönüş değeri

`timing` adlı bir `Middleware`.

## Örnek

```ts
import { net, timing } from "march/net";

net.use(timing());                       // first: it measures everything after it
net.use(async (ctx, next) => {
  await next();
  const ms = ctx.state["ms"] as number;
  if (ms > 2000) console.warn(`${ctx.req.method} ${ctx.req.url} took ${ms} ms`, ctx.state["serverTiming"]);
});
```

## Sık yapılan hatalar

- `ctx.state.ms`'i `await next()` dönmeden okumak: değer ancak sonrasında yazılır.
- En sona ekleyip toplam istek süresini beklemek: kendisinin altındakini ölçer, üstündekini değil.
- `Timing-Allow-Origin` olmadan çapraz kaynaklı çağrılarda `serverTiming` beklemek: tarayıcı başlığı gizler.
