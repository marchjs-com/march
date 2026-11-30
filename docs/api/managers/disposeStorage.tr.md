`disposeStorage()` depolama yöneticisinin dinlemesini durdurur: diğer sekmelerde yapılan değişiklikleri bildiren `storage`
olay dinleyicisini kaldırır ve `onExternal` ile kaydedilmiş tüm geri çağrıları unutur. Saklanan verilere dokunmaz.

## Ne zaman kullanılır

- Testlerde, vakalar arasında sekmeler arası dinleyicileri sıfırlamak için. (Veriyi silmez: boş depo gerekiyorsa
  `localStorage.clear()`'ı kendiniz çağırın.)
- Sinyalleri artık diğer sekmeleri izlememesi gereken bir bölümü kaldırırken.
- Yeni `prefix`, `version` ya da `migrations` uygulamak için `configureStorage(...)` kullanın; o sizin için kapatır.

## Nasıl çalışır

`storage()` `local`, `session`, `memory` ve `idb` alanları üzerinde bir merkez döndürür. Merkez, `defineManager` ile
üretilmiş tembel bir tek örnektir. Kapatmak pencerenin `storage` dinleyicisini kaldırır, `onExternal` geri çağrı
kümesini boşaltır, örneği unutur ve `managers` kanalında `storage:dispose` yayımlar.

`localStorage`, `sessionStorage` ve IndexedDB içindeki değerler yerinde kalır; sonraki `storage()` çağrısı aynı veriyi
(aynı önek ve göçlerle) yeniden okur. Kaybolan şey yalnızca bellekte yaşayanlardır: `memory` alanı ve engellenmiş ya da
dolmuş bir tarayıcı deposu yüzünden bellekte tutulan kopyalar.

`persisted()` ile üretilmiş sinyaller sinyal olarak çalışmaya ve depoya yazmaya devam eder, ancak diğer sekmeleri
`onExternal` üzerinden izledikleri için kapatmadan sonra izlemeyi bırakırlar. Bunu geri istiyorsanız yeniden oluşturun
(ya da sayfayı yenileyin).

## Dönüş değeri

`void`.

## Örnek

```ts
import { storage, persisted, configureStorage, disposeStorage } from "march/managers";

configureStorage({ prefix: "shop.", version: 2 });
const theme = persisted("theme", "light"); // follows other tabs
storage().local.setSync("seen", true);

// tear down: no more cross-tab callbacks, the data stays in localStorage
disposeStorage();
storage().local.getSync("seen"); // true: a new instance reads the same data
```

## Sık yapılan hatalar

- Kapatmanın kayıtlı veriyi sildiğini sanmak. Bunun için `storage().area("local").clear()` kullanın.
- Eski bir `persisted()` sinyalinin kapatmadan sonra da diğer sekmeleri izleyeceğini beklemek.
