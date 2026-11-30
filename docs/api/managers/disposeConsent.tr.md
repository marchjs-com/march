`disposeConsent()` onay (consent) yöneticisini kapatır. Yönetici, kullanıcının hangi çerez / gizlilik kategorilerini
(analitik, pazarlama, üçüncü taraf…) kabul ettiğini kaydeder ve kodu buna göre sınırlar. `disposeConsent()` dinleyicilerini
ayırır ve örneği unutur. Bir şey döndürmez ve onayı **geri çekmez**.

## Ne zaman kullanılır

- Test temizliği (`m.consent` depolama anahtarını temizlemekle birlikte).
- Uygulama politika `version`'ını ya da kategorileri değiştirince yöneticiyi yeniden kurmak: **configureConsent** bunu yapar.
- "Kullanıcı onayı geri çekti" için değil: kayıtlı veriyi silen ve dinleyicileri bilgilendiren `consent.withdraw()` çağır.

## Nasıl çalışır

Sekmeler arası `storage` dinleyicisini kaldırır ve kayıtlı dinleyicileri (`consent.on(...)`) temizler; sonra örnek unutulur.
Kayıtlı veri (`localStorage`, varsayılan anahtar `m.consent`) olduğu gibi kalır; sonraki `consent.has(...)` aynı kararı yeniden
okur. `consent.whenGranted(cat, start)` ile başlatılan iş dispose ile **durdurulmaz**, çünkü dinleyiciler yalnızca bırakılır;
iş hemen bitsin istiyorsan `whenGranted`'ın döndürdüğü fonksiyonu çağır. `consent.gate(cat, fn)` ile oluşturulan kapılar her
seferinde güncel yöneticiyi okur, yeni örnekle çalışmaya devam eder.

## Örnek

```ts
import { consent, disposeConsent } from "march/managers";

consent.acceptAll();
console.log(consent.has("analytics"));  // true

disposeConsent();                       // listeners gone, record still in storage

console.log(consent.has("analytics"));  // true: read again from storage by the new instance
```

## Sık yapılan hatalar

- `disposeConsent()`'in analitiği kapatmasını beklemek: `consent.withdraw()` ya da `rejectAll()` kullan.
- Dispose sırasında `whenGranted` temizliğinin çalışacağını sanmak: o, geri çekmede çalışır, dispose'ta değil.
