`headersOf(headers)`, bir `Headers` nesnesini (`fetch`'in döndürdüğü) tüm anahtarları küçük harf olan düz bir nesneye çevirir.
`HttpTransport` her yanıtın `res.headers`'ını bununla doldurur; bu yüzden sunucu büyük küçük harfi nasıl yazmış olursa olsun
`res.headers["content-type"]` ya da `res.headers["retry-after"]` her zaman okunabilir. Yalnız kendi taşıyıcını yazarken ya da
test ederken gereken iç bir yardımcıdır.

## Parametreler ve dönüş değeri

- `h` — bir `Headers` örneği ya da `null` / `undefined`.
- `Record<string, string>` döndürür: her başlık adı küçük harf, değeri gönderildiği gibi. `null` ya da `undefined` için `{}`
  döner. Bir başlık birden çok kez geldiyse tarayıcı değerleri zaten virgülle birleştirmiştir.

## Ne zaman kullanılır

- `fetch` ya da `XMLHttpRequest` etrafında özel bir `Transport` yazarken: `NetResponse` oluşturmak için kullan.
- Testlerde, başlıkları harf büyüklüğünü düşünmeden karşılaştırmak için.
- Uygulama kodunda nadiren çağırırsın: `await net.send(...)` sonucunu al ve `res.headers`'ı kullan.

## Örnek

```ts
import { headersOf, type Transport, type NetResponse, type Ctx } from "march/net";

// A transport that adds a timestamp to every response
export const stamped: Transport = {
  name: "stamped",
  async send(ctx: Ctx): Promise<NetResponse> {
    const r = await fetch(ctx.req.url, { signal: ctx.signal });
    return { status: r.status, ok: r.ok, headers: { ...headersOf(r.headers), "x-received": String(Date.now()) }, data: await r.json() };
  },
};

headersOf(new Headers({ "Content-Type": "text/html", "X-Id": "7" }));
// { "content-type": "text/html", "x-id": "7" }
```

## Sık yapılan hatalar

- `res.headers["Content-Type"]` aramak: anahtarlar küçük harftir, `"content-type"` kullan.
- `Set-Cookie`'nin okunabilmesini beklemek: tarayıcı onu betiklerden gizler.
- Farklı kaynaklı (cross-origin) bir yanıtın her başlığı göstermesini beklemek: sunucunun başlığı
  `Access-Control-Expose-Headers` içinde listelemesi gerekir.
