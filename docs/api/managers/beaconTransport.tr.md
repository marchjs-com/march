`beaconTransport(url, options?)`, günlük kayıtlarını sunucunuza toplu halde gönderen bir günlük taşıyıcısıdır. March'ın
logger'ı her kaydı taşıyıcılarına yazar; bu taşıyıcı onları toplar ve arka planda JSON olarak gönderir:
`navigator.sendBeacon` (sayfa kapanırken bile çalışır) ve yedek olarak `keepalive` ile `fetch` kullanır. Tarayıcı
hatalarını, sayfayı yavaşlatmadan kendi sunucunuza ulaştırmanın yoludur.

## Ne zaman kullanılır

- İzleme için `warn` ve `error` kayıtlarını (çökmeler, başarısız istekler) sunucunuza göndermek.
- `configureLog({ transports: [...] })` içine `consoleTransport()` ve `memoryTransport()`'in yanına eklemek.
- Sunucuya hiçbir şey göndermemek (yalnız yerel): kullanmayın.
- Cihazdan çıkan her şey onay gerektirebilir: `allow` kullanın (aşağıda).

## Parametreler ve dönüş değeri

`beaconTransport(url: string, o?)`, `name: "beacon"`, `write`, `flush`, `dispose` ve `queued()` (bekleyen kayıt sayısı)
içeren bir taşıyıcı döndürür. Seçenekler:

- `minLevel` (`Level`, varsayılan `"warn"`): altındaki kayıtlar yok sayılır; yani `debug` ve `info` varsayılan olarak
  hiç çıkmaz.
- `batch` (sayı, varsayılan `20`): bu kadar kayıt biriktiği anda gönderir.
- `interval` (ms, varsayılan `10000`): aksi halde ilk bekleyen kayıttan bu kadar sonra gönderir (zamanlayıcı yalnız
  kayıt beklerken çalışır).
- `allow` (`() => boolean`): gönderim anında denetlenir. `false` dönerse bekleyen kayıtlar **atılır** (sonraya
  saklanmaz) ve cihazdan hiçbir şey çıkmaz. Onay için kullanın: `allow: () => consent.has("analytics")`.
- `send` (`(url, body) => boolean`): göndericiyi değiştirir (testler, özel başlıklar). Kabul edilirse `true` döndürün.

Sekme gizlendiğinde, `flush()` ve `dispose()` ile de gönderilir. Gövde, logger'ın maskelemesi uygulanmış günlük
kayıtlarının (`{ level, scope, msg, data, at, seq }`) JSON dizisidir. Sonuçlar yönetici kanalında `log:send` ya da
`log:drop` olarak bildirilir.

## Örnek

```ts
import { configureLog, consoleTransport, beaconTransport, logger } from "march/managers";
import { consent } from "march/managers";

configureLog({
  level: "info",
  transports: [
    consoleTransport(),
    beaconTransport("/api/log", {
      minLevel: "error",                          // only errors leave the device
      batch: 10,
      allow: () => consent.has("analytics"),      // and only with consent
    }),
  ],
});

logger().error(new Error("Ödeme bileşeni yüklenemedi"));
```

## Sık yapılan hatalar

- Atılan kayıtların onay gelince sonradan gönderileceğini sanmak: `allow` `false` iken atılırlar.
- Logger `level`'ını `minLevel`'dan yüksek yapmak (örneğin `level: "error"`, `minLevel: "info"`): logger alt seviyeli
  kayıtları taşıyıcıya hiç vermez.
- `sendBeacon`, `application/json` ile `POST` kabul eden ve çapraz kökende CORS kurallarına uygun bir uç nokta ister.
