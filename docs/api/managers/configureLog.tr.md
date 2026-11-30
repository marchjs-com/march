`configureLog`, uygulamanın günlükçüsünün ne yazacağını, nereye yazacağını ve hangi değerleri gizleyeceğini belirler.
Günlük yöneticisi (`logger()`) `debug`, `info`, `warn` ve `error` yöntemlerini, kapsamlı alt günlükçüleri ve yapılandırılmış
alanları verir. Her kayıt taşıyıcılara (transport) iletilir: konsol, bir hata ayıklama paneli için bellekte liste ya da
sunucunuza toplu gönderim. Bu fonksiyon en düşük seviyeyi, taşıyıcıları ve gizli anahtar adlarını seçer.

## Ne zaman kullanılır

- Uyarı ve hataları sunucunuza göndermek (`beaconTransport`) ve üretimde konsolu sessiz tutmak.
- Yönetici panelinde son günlükleri göstermek (`memoryTransport`).
- Kendi gizli anahtar adlarınızı gizleme listesine eklemek ya da yakalanmamış hataları kaydetmeye başlamak.
- Yalnız seviyeyi çalışırken değiştirmek için yeniden yapılandırmayın: `logger().setLevel("debug")` çağırın.

## Nasıl çalışır

`configureLog(config)` seçenekleri birleştirir ve çalışan yöneticiyi kapatır: genel hata dinleyicileri kaldırılır ve her
taşıyıcının `dispose()` yöntemi çalışır (beacon taşıyıcısı elindekini gönderir). Sonraki `logger()` çağrısı yeni bir
merkez kurar. Verdiğiniz taşıyıcılar yeniden kullanılır; bir daha yapılandıracaksanız onları bir kez oluşturup saklayın.

Her çağrı önce seviyeyi denetler, sonra kapsamın alanlarını verilerle birleştirir ve gizlenen anahtarların (her
derinlikte, 5 düzeye kadar, büyük/küçük harf duyarsız) değerlerini `"[redacted]"` ile değiştirir. Bir `Error`
`{ name, message, stack }` olur.

## Parametreler

- `config.level` — `"debug"`, `"info"`, `"warn"` ya da `"error"`. Altındaki kayıtlar atılır. Varsayılan `"info"`.
- `config.transports` — `Transport[]`; her biri `name` ve `write(entry)` taşır. Varsayılan: `[consoleTransport()]`.
  Verdiğiniz liste varsayılanın yerine geçer; konsolu da istiyorsanız `consoleTransport()` ekleyin.
- `config.redact` — değerleri gizlenecek anahtar adları. Varsayılan `password`, `token`, `secret`, `authorization`,
  `card`, `cookie`. Eşleşme tam anahtar adıyladır; `cardNumber` kullanıyorsanız onu da ekleyin.
- `config.captureErrors` — `true`: yakalanmamış hatalar ve işlenmemiş promise reddleri `"window"` kapsamıyla `error`
  kaydı olarak yazılır. Varsayılan `false`.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { configureLog, consoleTransport, memoryTransport, beaconTransport, logger } from "march/managers";
import { consent } from "march/managers";

export const logs = memoryTransport(200); // logs.entries() feeds a debug panel

configureLog({
  level: "info",
  captureErrors: true,
  transports: [consoleTransport(), logs, beaconTransport("/log", { allow: () => consent.has("analytics") })],
});

logger().child("checkout").warn("payment retry", { attempt: 2, token: "abc" }); // token is redacted
```

## Sık yapılan hatalar

- `transports` verip `consoleTransport()` koymamak ve konsolun neden boş olduğuna şaşırmak.
- `card` anahtarını gizleyip `cardNumber` yazmak: yalnız tam anahtar adları eşleşir.
