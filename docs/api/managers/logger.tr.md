`logger()` uygulamanın günlükçüsünü döndürür: iletileri (`debug`, `info`, `warn`, `error`) yazdığınız ve nereye
gideceklerine karar verilen tek yer. Dağınık `console.log` çağrıları yerine günlükçüden yazarsınız; uygulama ne olacağını
seçer: geliştirmede konsola yazdırır, uygulama içi bir panel için son kayıtları bir listede tutar, üretimde hataları
sunucunuza gönderir. Ekleyeceğiniz verideki sırları da gizler ve adlandırılmış alt günlükçüler oluşturmanıza izin verir.

## Ne zaman kullanılır

- Saklamak ya da göndermek istediğiniz her şey: hatalar, önemli olaylar, tanılama.
- Uygulama içi hata ayıklama paneli: `memoryTransport()` ekleyin ve reaktif `entries()`'ini gösterin.
- Hata raporlama: `beaconTransport("/log", { allow: () => izinVar })` ve `captureErrors: true` ekleyin.
- Kodlarken çabuk atılacak çıktılar için `console.log` yeter; yayına giden her şey için günlükçüyü kullanın.

## Nasıl çalışır

`logger()` günlük merkezini döndürür (tembel oluşturulan tek örnek). Her çağrı (`log.info("paid", { total: 42 })`) şunu yapar:

1. Düzeyi güncel asgari düzeyin altındaysa atlar (varsayılan `"info"`; bkz. `LEVELS`).
2. `{ level, scope, msg, data, at, seq }` biçiminde bir kayıt kurar. İlk argüman bir `Error` ise ileti onun `message`'ı olur
   ve hata (ad, ileti, yığın) `data.error` içine girer.
3. Alt günlükçünün alanlarını çağrının `data`'sı ile birleştirir ve **gizler**: `password`, `token`, `secret`,
   `authorization`, `card`, `cookie` gibi adlı her anahtar (büyük/küçük harf duyarsız, 5 düzeye kadar iç içe) `"[redacted]"`
   olur. Listeyi `configureLog({ redact: [...] })` ile değiştirirsiniz.
4. Kaydı her taşıyıcıya verir; hata fırlatan taşıyıcı `console.error`'a bildirilir ve diğerlerini durdurmaz.

Yerleşik taşıyıcılar: `consoleTransport()` (varsayılan), `memoryTransport(size)` (reaktif liste, en yeni başta) ve
`beaconTransport(url, opts)` (toplu halde `sendBeacon` ile gönderir; `minLevel` varsayılan `"warn"`; `allow()` göndermeyi
denetler, hayır dediği sürece kuyruk atılır).

## Metotlar

- `debug`, `info`, `warn`, `error(msg, data?)`.
- `child(scope, fields?)` — kayıtları kapsamı (`.` ile birleşir: `checkout.pay`) ve ek alanları taşıyan günlükçü.
- `setLevel(level)` ve `level()` (reaktif) — asgari düzeyi yeniden başlatmadan değiştirir. `flush()` — her taşıyıcıyı
  boşaltır.

## Örnek

```ts
import { logger, configureLog, consoleTransport, memoryTransport, beaconTransport } from "march/managers";

const memory = memoryTransport(200);
configureLog({
  level: "info",
  captureErrors: true, // also logs uncaught errors and unhandled rejections
  transports: [consoleTransport(), memory, beaconTransport("/log", { allow: () => hasAnalyticsConsent() })],
});

const log = logger().child("checkout", { cartId: "c-17" });
log.info("paid", { total: 42, card: "4242 4242" }); // card is stored as "[redacted]"
log.error(new Error("payment failed"));              // keeps name, message and stack

// in a panel: memory.entries() is a signal
```

## Sık yapılan hatalar

- İlk `logger()` çağrısından sonra `configureLog` çağırıp mevcut alt günlükçülerin uyum sağlamasını beklemek: yapılandırma
  merkezi kapatır; `logger()` ile yenisini alın.
- Sırları `redact` listesinde olmayan bir anahtar altında yazmak: anahtarı ekleyin ya da değeri yazmayın.
- `debug`'ın varsayılan olarak görüneceğini sanmak: düzey `"info"`'dur; `setLevel("debug")` ile indirin.
