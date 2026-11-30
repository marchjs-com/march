`notificationManager`, bildirim yöneticisinin yaşam döngüsü tutamacıdır: `notifications()`'ın döndürdüğü örneği oluşturan,
yapılandıran ve kapatan nesne. Çoğu kodun buna ihtiyacı olmaz; `notifications()` ve `configureNotifications()` onun
kısayollarıdır. Örneğin var olup olmadığını öğrenmek, güncel seçenekleri okumak ya da bir yöneticiyi genel koda vermek
(yöneticileri listeleyen geliştirici paneli, test yardımcısı) için kullan.

## Ne zaman kullanılır

- Mesaj göstermek ve gelen kutusunu okumak için `notifications()`.
- Seçenekleri değiştirmek için `configureNotifications(opts)`. Bu, `notificationManager.configure(opts)`'tır.
- `alive()`, `config()` ve `dispose()` için `notificationManager`'ın kendisi.

## Üyeler

- `name`: `"notification"`; olaylarının önekidir (`notification:show`).
- `get()`: örnek; ilk çağrıda oluşturulur. Tepkiseldir: onu okuyan bir bağlama yeniden yapılandırılmış örneği izler.
- `alive()`: örnek varsa (oluşturulmuş ve kapatılmamışsa) `true`.
- `config()`: varsayılanlarla birleşmiş güncel seçenekler: `native` (`"hidden"`), `toast` (March'ın toast'ı), `keep` (50).
- `configure(partial)`: seçenekleri birleştirir. Canlı örnek kapatılır (açık sistem bildirimleri de kapanır), sonraki
  `get()` yeni seçeneklerle yeni bir örnek üretir. Gelen kutusu aktarılmaz.
- `dispose()`: açık sistem bildirimlerini kapatır ve örneği unutur. Sonraki `get()` yeni bir örnek başlatır.

## Örnek

```ts
import { notificationManager, configureNotifications } from "march/managers";

configureNotifications({ native: "always" });

console.log(notificationManager.config().native); // "always"
console.log(notificationManager.alive());         // false until the first notifications() call

notificationManager.get().notify({ title: "Hello" });
console.log(notificationManager.alive());         // true

notificationManager.dispose();                     // e.g. on sign-out: the inbox is dropped
```

## Sık yapılan hatalar

- `dispose()` ya da `configure()` çağırıp gelen kutusunun kalmasını beklemek.
- Bildirim göstermek için bunu kullanmak: `notifications().notify(...)` çağır.
