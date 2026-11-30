`sessionManager`, oturum yöneticisinin yaşam döngüsü tutamacıdır; `session()`'ın arkasındaki nesnedir. Oturumu başlatmak,
uzatmak, bitirmek ve geri sayımı okumak için `session()` kullan; var olup olmadığını kontrol etmek, seçeneklerini okumak ya
da yıkmak (örneğin kullanıcı çıkış yapıp uygulama sıfırlanırken) için bu tutamacı kullan.

## Ne zaman kullanılır

- Başlatmak, uzatmak, bitirmek, geri sayımı okumak: `session()`.
- Seçenek ayarlamak: `configureSession({ duration, warnBefore, onExpire, ... })`; bu, `sessionManager.configure(...)`'tır.
- Kontrol etmek ya da durdurmak: `alive()`, `config()`, `dispose()`.

## Üyeler

- `name`: `"session"`; olaylarının önekidir (`session:start`, `session:extend`, `session:warn`, `session:expire`,
  `session:end`).
- `get()`: ilk çağrıda oluşturulan örnek (başka bir sekmenin başlattığı oturumu da alır). Tepkiseldir: bağlamalar yeniden
  oluşturulan örneği izler.
- `alive()`: örnek var mı.
- `config()`:
  - `duration` oturum süresi (ms), varsayılan 30 dakika;
  - `warnBefore` `warning()`'in bitişten bu kadar ms önce true olması, varsayılan 2 dakika;
  - `extendOnActivity` varsayılan `true`;
  - `extendEvery` etkinlikle uzatma bu kadar ms'de en çok bir kez, varsayılan 30 000;
  - `storageKey` sekmelerin paylaştığı localStorage anahtarı, varsayılan `"m.session"`, yalnız bu sekme için `null`;
  - `onExpire` oturum bitince bir kez çağrılır, varsayılan `null`.
- `configure(partial)`: seçenekleri birleştirir ve canlı örneği kapatır. Çalışan geri sayım onunla durur; bitiş zamanı
  `storageKey` altında saklandığından yeni örnek oluşturulurken hâlâ geçerli bir bitişi alır.
- `dispose()`: tiki, etkinlik dinleyicisini ve storage dinleyicisini durdurur. Saklı bitişi silmez ve `onExpire`'ı çağırmaz;
  kullanıcı çıkış yaparken önce `session().end()` çağır.

## Örnek

```ts
import { sessionManager, configureSession, session } from "march/managers";

configureSession({ duration: 15 * 60_000, extendOnActivity: false });
console.log(sessionManager.config().duration); // 900000

session().start();
// ... on explicit sign-out:
session().end();            // other tabs end too
sessionManager.dispose();   // stop timers in this tab
```

## Sık yapılan hatalar

- Çıkışta `end()` yerine `dispose()` çağırmak: diğer sekmeler geçerli bir bitiş zamanı tutmaya devam eder.
- `start()`'tan sonra yapılandırıp çalışan geri sayımın yeni `duration`'ı kullanmasını beklemek: sonraki `start()` ya da
  `extend()`'e kadar saklı bitişi korur.
