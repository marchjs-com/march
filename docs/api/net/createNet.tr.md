`createNet(config?)` yeni, kullanıma hazır bir `Net` kurar: üç standart taşıyıcısı kayıtlı bir istek istemcisi
(`HttpTransport` `http` adıyla, `WsTransport` `ws`, `SseTransport` `sse`). Ortak `net` dışa aktarımı tam olarak bir kez
çağrılmış `createNet()`'tir. Kendi ayarları, middleware'i ve sayaçları olan başka bir istemci gerektiğinde kullan.

## Ne zaman kullanılır

- Farklı `baseUrl`, zaman aşımı ya da kimlik doğrulaması olan ikinci bir arka uç: `createNet({ baseUrl:
  "https://billing.example.com" })`.
- Her test için temiz bir istemci gereken testler (ortak önbellek ve middleware yok).
- Standart taşıyıcıları istiyorsan. Yalın `new Net()`'te hiçbiri yoktur; bu yüzden her istek `No transport "http"`
  hatasıyla düşer.

Tek arka uç yetiyorsa ortak `net`'i yapılandır.

## Parametreler ve dönüş değeri

- `config` (isteğe bağlı): kısmi bir `NetConfig`: `baseUrl` (varsayılan `""`), ms cinsinden `timeout` (varsayılan 30000),
  `retry` (`{ count: 2, delay: 300, max: 10000, factor: 2 }`, verdiğin kısmi değerler birleştirilir), `maxConcurrent`
  (varsayılan 6) ve her isteğe eklenen `headers` (varsayılan `{}`).
- `Net` döndürür; `.use(...)`, `.transport(...)` zincirine devam edebilirsin.

Her örneğin kendi middleware listesi, önbelleği, olay dinleyicileri, `pending()` sayaçları, çevrimdışı kuyruğu ve
`online` sinyali vardır; `net` ile durum paylaşmazlar. `Api` sınıfları, `api(MyApi, { net: seninki })` vermedikçe ortak
`net`'i kullanır.

## Örnek

```ts
import { createNet, auth, cache, api, Api } from "march/net";

const billing = createNet({ baseUrl: "https://billing.example.com", timeout: 10_000, headers: { "x-app": "portal" } })
  .use(auth({ token: () => session.billingToken }), cache());

class InvoicesApi extends Api {
  base = "/invoices";
  list = this.get<Invoice[]>("/", { cache: "1m" });
}

// This Api talks to the billing client, not to the shared net
export const invoices = api(InvoicesApi, { net: billing });
```

## Sık yapılan hatalar

- İkinci istemcinin ilkinin `net.pending()` değerini ya da önbelleğini paylaşmasını beklemek: her `Net` yalıtılmıştır.
- `config`'te `retry: false` vermek: `config.retry` seçenek nesnesi alır; `false` istek başına bir seçenektir.
- Bir bileşende her çizimde yeni `Net` oluşturmak: modül düzeyinde bir kez oluştur.
