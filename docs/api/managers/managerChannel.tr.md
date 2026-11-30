`managerChannel`, March yöneticilerinin yaptıklarını bildirdiği tek kanaldır: bir oturumun başlaması, bir izin
durumunun değişmesi, bir kotanın dolması, bir komutun bitmesi. Her mesaj bir `ManagerMessage`'dır:
`{ manager, type, detail, topic, at }`. `topic` `"<manager>:<type>"` biçimindedir (örneğin `"session:expire"`), `at` ise
olayın üretildiği andaki `Date.now()` değeridir. Sıradan bir March kanalı olduğundan kanallarda çalışan her şey
(`on`, `once`, `last`) burada da çalışır.

## Ne zaman kullanılır

- Her şeyi tek yerden görmek istiyorsan: geliştirici paneli, denetim kaydı, analitik köprüsü. `managerChannel`'ı bir kez
  dinle, `topic`'e göre ayıkla.
- Yalnızca bazı olaylar lazımsa: `onManager("session:*", fn)`; bu, bu kanalın konu süzgeçli halidir ve `off` döndürür.
- Tek bir yönetici lazımsa: `managerChannelOf("undo")` yalnızca o yöneticinin olaylarını taşır.

## Nasıl çalışır

Yöneticiler geri çağrı (callback) almaz. Bildirmeye değer bir şey yaptıklarında `emit(manager, type, detail)` çağırırlar
(kendi yöneticin için `publisher("ad")` kullanılır) ve `emit` iki yere yayınlar: `managerChannel` ve
`managerChannelOf(manager)`. Her yönetici ayrıca örneği ilk oluşturulunca `start`, kapatılınca ya da yeniden
yapılandırılınca `dispose` bildirir. Dinleyiciler birbirinden yalıtılmıştır: hata atan bir dinleyici yöneticiyi bozmaz.

Kanal `replay: 50` ile oluşturulur: son 50 mesajı hatırlar. Böylece geç abone olan bir dinleyici (açılışta değil de sonradan
açılan bir geliştirici paneli) `{ replay: true }` ile bunları isteyebilir. Bu seçenek olmadan dinleyici yalnızca yeni
mesajları görür; `onManager` de `replay: true` vermezsen tekrar oynatılan mesajları atlar.

## Örnek

```ts
import { managerChannel } from "march/managers";

// Log everything the managers do, including the last 50 events that happened before this line.
const off = managerChannel.on(
  (m) => console.log(new Date(m.at).toISOString(), m.topic, m.detail),
  { replay: true },
);

// Stop listening (a listener created inside a component is removed with the component).
off();
```

## Sık yapılan hatalar

- Tek bir yönetici için `managerChannel`'ı dinleyip elle süzmek: `onManager("perf:*", fn)` ya da
  `managerChannelOf("perf")` daha kısadır.
- Düz `on(fn)` ile geçmişi beklemek: tekrar oynatma isteğe bağlıdır.
- Dinleyicide ağır iş yapmak: dinleyici yöneticinin çağrısı içinde eşzamanlı çalışır.
