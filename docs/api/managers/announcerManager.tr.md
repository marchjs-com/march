`announcerManager`, duyurucunun yaşam döngüsü tutamacıdır. Her March yöneticisi gibi duyurucu da tek bir ortak örnektir:
ilk kullanımda tembel oluşturulur, genel olarak yapılandırılır; `announcerManager` bu örneği tutan nesnedir. Uygulama
kodu normalde `announce` ve `announcer`'ı kullanır, seçenekleri `configureAnnouncer` ile verir.

## Ne zaman kullanılır

- Bir şey söylemek: `announce`. Geçmişi okumak ya da temizlemek: `announcer`. Seçenekler: `configureAnnouncer`.
- Duyurucunun başlayıp başlamadığına bakmak, çözülmüş yapılandırmayı okumak ya da testte ham örneği almak:
  `announcerManager`.

## Üyeler

- `name`: `"announcer"`, yönetici olaylarının öneki (`announcer:start`, `announcer:announce`, `announcer:dispose`).
- `get()`: örnek, gerekiyorsa şimdi, kendi reaktif kökünde oluşturulur (çağıran bileşene ait değildir).
- `alive()`: örnek var mı.
- `config()`: varsayılanlarla birleşmiş güncel seçenekler: `clearAfter` 7000, `historySize` 20, `dedupeMs` 250.
- `configure(partial)`: seçenekleri birleştirir; canlı örnek kapatılır (bölgeleri kaldırılır), sonraki kullanım yenisini
  kurar.
- `dispose()`: kapatır; sonraki kullanım yeniden başlatır.

## Örnek

```ts
import { announcerManager, announce, onManager } from "march/managers";

// Every announcement is also a manager event: log them for support
onManager("announcer:announce", (m) => console.debug("spoken:", m.detail));

announce("Profil kaydedildi");
console.log(announcerManager.alive());  // true: created by the first announce
console.log(announcerManager.config()); // { clearAfter: 7000, historySize: 20, dedupeMs: 250 }
announcerManager.dispose();             // regions removed; the next announce() recreates them
```

## Sık yapılan hatalar

- `announcerManager.get()` sonucunu `configure` çağrısının ötesinde bir değişkende tutmak: o örnek kapatılmıştır.
- Metni silmek için `dispose()` kullanmak; bölgeleri ve geçmişi de kaldırır. `announcer.clear()` kullanın.
