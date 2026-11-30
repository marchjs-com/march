`storageManager`, verinin değil depolama yöneticisinin kendisinin tutamacıdır. `storage()`, `configureStorage()` ve
`disposeStorage()` bunun üzerindeki ince kısayollardır. March'taki her yönetici aynı kalıpla kurulur (tembel oluşturulan
tekil nesne ve genel bir ayar), bu yüzden `storageManager`, `viewportManager`, `syncManager` ve diğerleriyle aynı küçük
yüzeye sahiptir.

## Ne zaman kullanılır

- Depolamanın başlatılıp başlatılmadığını başlatmadan öğrenmek istiyorsun (`alive()`).
- Güncel seçenekleri okumak istiyorsun (`config()`).
- Yeniden başlatmayı izlemesi gereken kodda hub'a ihtiyacın var: `get()` bir sürüm sinyalini okur, bu yüzden
  `storageManager.get()` çağıran bir etki ya da bağlama `configure()` veya `dispose()` sonrasında yeniden çalışır.
- Günlük okuma ve yazma için `storage()`, kalıcı sinyal için `persisted()` kullan.

## Nasıl çalışır

Yönetici bir ayar (varsayılanlar: `prefix: "m."`, `version: 1`, `migrations: {}`, `dbName: null`) ve en fazla bir canlı
hub tutar. `get()` hub'ı ilk çağrıda, kendi reaktif kökünde oluşturur; bu yüzden onu ilk isteyen bileşenden uzun yaşar.
`configure(kısmi)` seçenekleri birleştirir ve canlı hub'ı kapatır; sonraki `get()` yeni seçeneklerle yenisini kurar.
`dispose()` hub'ın dinleyicisini kaldırır ve onu unutur. Her başlatma ve kapatma `managers` kanalına `storage:start` ya da
`storage:dispose` olayı olarak bildirilir.

## Dönüş değeri

Şu alanlara sahip bir nesne:

- `name`: `"storage"`.
- `get()`: hub (gerekirse oluşturur).
- `alive()`: hub varken `true`.
- `configure(kısmi)`: seçenekleri birleştirir; canlı hub'ı yeniden başlatır.
- `config()`: güncel seçenekler.
- `dispose()`: kapatır.

## Örnek

```ts
import { storageManager, storage } from "march/managers";

// Switch to a per-user prefix after sign-in; the next storage() call gets a fresh hub.
function onSignIn(userId: string): void {
  storageManager.configure({ prefix: `app.${userId}.` });
}

console.log(storageManager.alive());          // false until something calls storage()
console.log(storage().persistent("local"));   // true when localStorage works
console.log(storageManager.config().prefix);  // "app.<id>."
```

## Sık yapılan hatalar

- `storage()` sonucunu modül düzeyinde bir sabitte tutmak: `configure()` sonrasında o sabit kapatılmış hub'ı gösterir.
  `storage()`'ı kullandığın yerde çağır.
- `configure()`'ın var olan veriyi yeni öneke taşıyacağını sanmak: yalnızca sonraki okuma ve yazmaların nereye bakacağını
  değiştirir.
