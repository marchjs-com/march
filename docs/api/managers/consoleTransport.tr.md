`consoleTransport()`, kayıtları tarayıcı konsoluna yazan günlük taşıyıcısını (transport) oluşturur. Taşıyıcı, günlük
yöneticisinin her kaydı gönderdiği yerdir; bu varsayılan ve en basit olanıdır: `info` kaydı `console.info`'ya, `warn`
`console.warn`'a gider, böyle sürer.

## Ne zaman kullanılır

- `configureLog({ transports: [...] })` çağırıyorsanız ve geliştirici araçlarında çıktı istiyorsanız:
  `consoleTransport()`'u `memoryTransport()` ya da `beaconTransport()` yanına listeye koyun.
- `transports` hiç vermediyseniz gerekmez: varsayılan liste `[consoleTransport()]`'dır.
- Kullanıcıların konsolda günlük görmesini istemiyorsanız üretimde dışarıda bırakın.

## Nasıl çalışır

Argüman almaz ve `{ name: "console", write }` biçiminde bir taşıyıcı nesne döner. Ayarlı seviyenin üstündeki her kayıt için
`write`, kaydın seviye adını taşıyan konsol yöntemini (`debug`, `info`, `warn`, `error`; yoksa `console.log`)
`[kapsam] mesaj` metniyle, veri varsa ikinci argüman olarak veri nesnesiyle çağırır. Kapsamsız kayıt `[app]` görünür.
Veri, herhangi bir taşıyıcıya ulaşmadan önce günlük yöneticisi tarafından gizli anahtarlardan arındırılmıştır.

## Dönüş değeri

Bir `Transport` (`{ name, write }`; `flush` ya da `dispose` yok).

## Örnek

```ts
import { configureLog, consoleTransport, memoryTransport, logger } from "march/managers";

const isDev = location.hostname === "localhost";

configureLog({
  level: isDev ? "debug" : "warn",
  transports: isDev ? [consoleTransport(), memoryTransport(200)] : [memoryTransport(200)],
});

logger().child("cart").info("added", { id: 7 }); // console shows: [cart] added { id: 7 }
```

## Sık yapılan hatalar

- `transports` listesini yalnız bir beacon ile değiştirip konsol çıktısı beklemek.
- Gizlediğiniz sırları konsolda aramak: gizleme taşıyıcıdan önce yapılır, değerler `[redacted]` görünür.
