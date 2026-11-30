`idleManager`, `idle()`'ın arkasındaki yönetici nesnesidir. Boşta izleyen tek örneği ve yapılandırmasını tutar. Uygulama
kodu `idle()`, `configureIdle()` ve `disposeIdle()` kullanır; `idleManager`, yöneticinin kendisine ihtiyaç duyan kod
içindir: girdi dinleyicilerinin var olup olmadığını sormak, yapılandırmayı okumak ya da genel araçlara vermek.

## Ne zaman kullanılır

- Boşta durumunu okumak, abone olmak ya da sıfırlamak için: `idle()`.
- Süreyi ya da etkinlik sayılan olayları değiştirmek için: `configureIdle({ timeout: 120_000 })`.
- Yöneticiyi başlatmadan hakkında soru sormak için: `idleManager.alive()` (`idle()` çağırmak dinleyicileri eklerdi) ve
  `idleManager.config()`.

## Nasıl çalışır

`defineManager("idle", ...)` ile üretilmiş bir `Manager<Idle, IdleConfig>`'tir:

- `name` — `"idle"`; olaylar `idle:idle` ve `idle:active` (ms cinsinden `{ after }` ile), ayrıca `idle:start` /
  `idle:dispose`'tur.
- `get()` — ilk çağrıda oluşturulan örnek. `idle()` budur.
- `alive()` — bir örnek varken `true`.
- `configure(partial)` — seçenekleri (`timeout`, `events`, `throttle`, `hiddenIsIdle`) birleştirir ve canlı örneği
  kapatır; sonraki `get()` yenisini kurar. Eski örnekte `onIdle` / `onActive` / `onActivity` ile kaydedilen geri
  çağrılar düşer; yapılandırdıktan sonra yeniden abone olun.
- `config()` — güncel seçenekler. `dispose()` — dinleyicileri ve geri çağrıları kaldırır.

Oturum yöneticisi boşta örneğini bir etki üzerinden okur; bu yüzden yeniden yapılandırılan boşta yöneticisini
kendiliğinden izler.

## Örnek

```ts
import { idleManager, configureIdle, idle, onManager } from "march/managers";

configureIdle({ timeout: 2 * 60_000, hiddenIsIdle: true });

idleManager.alive();          // false: no listeners yet
idle().onIdle(() => console.log("away"));
idleManager.alive();          // true

// the same information as an event
onManager("idle:idle", (m) => console.log("idle after", (m.detail as { after: number }).after, "ms"));
```

## Sık yapılan hatalar

- `onIdle` ile abone olduktan sonra `configureIdle` çağırmak: abonelikler eski örnekle birlikte kaybolur.
- Yalnızca denetlemek için `idleManager.get()` kullanmak; bu dinleyicileri başlatır. `alive()` kullanın.
