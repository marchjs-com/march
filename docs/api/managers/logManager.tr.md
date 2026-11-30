`logManager`, `logger()`'ın arkasındaki yönetici nesnesidir. Tek günlük merkezini (düzey, taşıyıcılar, gizleme listesi) ve
yapılandırmasını tutar. Uygulama kodu `logger()`, `configureLog()` ve `disposeLog()` kullanır; `logManager`, yöneticinin
kendisine ihtiyaç duyan kod içindir.

## Ne zaman kullanılır

- Günlük yazmak için: `logger()`. Taşıyıcı ya da düzeyi değiştirmek için:
  `configureLog({ level, transports, redact, captureErrors })`.
- Yöneticiyi başlatmadan hakkında soru sormak için: `logManager.alive()` ve `logManager.config()`.

## Nasıl çalışır

`defineManager("log", ...)` ile üretilmiş bir `Manager<LogHub, LogConfig>`'tir:

- `name` — `"log"`; merkez yazılan her kaydı `log:entry` (`{ level, scope, msg }`), düzey değişimini `log:level`,
  ayrıca `log:start` / `log:dispose` olarak bildirir. Beacon gönderimi `log:send` ve `log:drop` (`count` ile) bildirir.
- `get()` — ilk çağrıda oluşturulan merkez. `alive()` — merkez varken `true`.
- `configure(partial)` — seçenekleri birleştirir ve merkezi kapatır: `transports` bütün olarak değiştirilir ve eski
  taşıyıcıların `dispose()`'u çalışır (bu bir beacon kuyruğunu önce boşaltır). Eski merkezden üretilmiş alt günlükçüler
  eski taşıyıcılara yazmaya devam eder; onları yeniden oluşturun.
- `config()` — varsayılanlar: düzey `"info"`, bir konsol taşıyıcısı, `password`, `token`, `secret`, `authorization`,
  `card`, `cookie` gizleme listesi, `captureErrors` false. `dispose()` — hata dinleyicilerini kaldırır ve her taşıyıcıyı
  kapatır.

## Örnek

```ts
import { logManager, configureLog, logger, memoryTransport, consoleTransport, onManager } from "march/managers";

configureLog({ transports: [consoleTransport(), memoryTransport(50)], level: "debug" });

logManager.alive();                    // false until the first logger() call
logger().info("started");
logManager.alive();                    // true

onManager("log:entry", (m) => console.log("logged", m.detail)); // { level, scope, msg }
```

## Sık yapılan hatalar

- Alt günlükçüler kullanımdayken yapılandırmak: kapatılmış merkeze bağlıdırlar; `logger().child(...)` ile yenilerini alın.
- Çalışıyor mu diye `logManager.get()` çağırmak; bu onu oluşturur. `alive()` kullanın.
