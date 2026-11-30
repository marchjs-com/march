`flagsManager`, `flags()`'in arkasındaki yönetici nesnesidir. Uygulamanın tek özellik bayrağı örneğini ve yapılandırmasını
tutar. Uygulama kodu neredeyse her zaman `flags()`, `configureFlags()` ve `disposeFlags()` kullanır; `flagsManager`,
yöneticinin kendisine ihtiyaç duyan kod içindir: başlatılıp başlatılmadığını denetlemek, yapılandırmasını okumak ya da
genel araçlara vermek.

## Ne zaman kullanılır

- Bayrakları okumak için `flags()`, kural koymak için `configureFlags(...)` kullanın.
- `flagsManager`'ı bir bayrak hakkında değil, yönetici hakkında soru sormak için kullanın: `flagsManager.alive()` örnek
  oluşturmadan var olup olmadığını söyler (`flags()` çağırmak onu oluştururdu), `flagsManager.config()` güncel kuralları
  döndürür.
- Aynı biçimde kendi yöneticinizi yazmak için bu nesneyi üreten `defineManager`'a bakın.

## Nasıl çalışır

`defineManager("flags", ...)` ile üretilmiş bir `Manager<Flags, FlagsConfig>`'tir:

- `name` — `"flags"`; olaylarının da önekidir (`flags:exposure`, `flags:change`, `flags:load`).
- `get()` — ilk çağrıda oluşturulan örnek. `flags()` tam olarak budur.
- `alive()` — bir örnek varken `true`.
- `configure(partial)` — seçenekleri (`flags`, `user`, `overrideKey`) yapılandırmaya birleştirir; canlı örnek kapatılır ve
  sonraki `get()` yeni yapılandırmayla bir tane oluşturur. Birleştirme yüzeyseldir: `flags` vermek bütün kural haritasının
  yerini alır.
- `config()` — güncel yapılandırma (varsayılanlar ile verdikleriniz birleşmiş halde).
- `dispose()` — örneği bırakır; sonraki `get()` yeniden başlatır.

## Örnek

```ts
import { flagsManager, configureFlags, flags } from "march/managers";

configureFlags({ flags: { beta: false } });

flagsManager.alive();          // false: nothing has read a flag yet
flags().on("beta");            // creates the instance
flagsManager.alive();          // true
Object.keys(flagsManager.config().flags); // ["beta"]
```

## Sık yapılan hatalar

- Çalışıyor mu diye bakmak için `flagsManager.get()` çağırmak; bu onu başlatır. `alive()` kullanın.
- `flags` içine yalnızca yeni kuralı verip eskilerin kalmasını beklemek: bütün `flags` haritası değiştirilir.
