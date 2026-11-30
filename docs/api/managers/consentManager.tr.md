`consentManager`, `consent`'in arkasındaki yönetici tutamacıdır: tek onay örneğini oluşturan, yapılandıran ve kapatan
nesne. Uygulama kodu hemen her zaman bunun yerine `consent` (yöntemler) ve `configureConsent()` (seçenekler)
kullanır; `consentManager` testler, geliştirici araçları ve yaşam döngüsünün kendisine ihtiyaç duyan kod içindir.

## Ne zaman kullanılır

- Bir testte temiz durumdan başlamak için: durumlar arasında `consentManager.dispose()`.
- Yöneticinin başlayıp başlamadığını sormak (`alive()`) ya da birleşik seçenekleri okumak (`config()`) için.
- Yönlendiren `consent` nesnesi yerine gerçek örneğe ihtiyaç duyduğunuzda `consentManager.get()` için.
- Diğer her şey için: kararlarda `consent`, seçeneklerde `configureConsent`.

## Nasıl çalışır

March'taki her yönetici `defineManager(name, create, defaults)` ile yapılır ve aynı tutamacı taşır:

- `name` — `"consent"`.
- `get()` — örnek; yoksa şimdi oluşturulur (bir `consent:start` olayı yayar). Bir bağ içinde okumak bir sürüm sinyalini
  izler; bağlar yeniden oluşan örneği böyle takip eder.
- `alive()` — canlı bir örnek var mı?
- `config()` — varsayılanlarla birleşmiş güncel seçenekler.
- `configure(partial)` — seçenekleri birleştirir ve canlı örneği kapatır; sonraki `get()` yenisini kurar.
  `configureConsent()` bunu çağırır.
- `dispose()` — dinleyicileri kaldırır ve örneği unutur (`consent:dispose` yayar). Saklanan karar depoda kalır; sonraki
  başlangıç onu yeniden okur.

## Örnek

```ts
import { consentManager } from "march/managers";

// A test: start from nothing between cases
afterEach(() => {
  consentManager.dispose();
  localStorage.clear();
});

consentManager.configure({ version: "test", storage: null }); // keep the record in memory only
console.log(consentManager.alive()); // false until something calls get() or uses consent
console.log(consentManager.config().maxAgeDays); // 365
```

## Sık yapılan hatalar

- `get()` sonucunu saklamak: `configure()` sonrası kapatılmış örneği gösterir. Her zaman güncel olana yönlendiren
  `consent` kullanın.
- Uygulama kodunda ziyaretçiyi "çıkarmak" için `dispose()` çağırmak: saklanan kararı silmez; bunun için
  `consent.withdraw()` kullanın.
