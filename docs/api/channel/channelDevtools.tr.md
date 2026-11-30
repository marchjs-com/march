`channelDevtools`, geliştirirken kanal sisteminin içine bakmak için küçük bir nesnedir: gönderilen son mesajlar, yenilerinin
canlı akışı ve uygulama genelindeki kanalların dinleyici sayıları ve son değerleriyle bir tablosu. Her dinleyiciye
`console.log` eklemeden "bunu kim gönderdi, kim duydu, neden bir şey olmadı?" sorusunu yanıtlar.

## Ne zaman kullanılır

- Geliştirici paneli, hata ayıklama katmanı ya da tarayıcı konsolu: **channelDevtools.traffic()**, **watch()**,
  **channels()**.
- Testlerde doğrulama ("bu eylem `cart.changed`'i bir kez emit etti"): eylemden sonra `traffic()` okuyun.
- Üretim davranışı: ona güvenmeyin. `configure` ile açmadıkça kayıt yalnız `DEV.enabled` true iken açıktır.

## Nasıl çalışır

Her `emit` bir `TrafficEntry` olarak kaydedilir: `{ seq, time, name, payload, from, scope, listeners }` (`from`
`"local"` ya da `"tab"`, `scope` veriyolu etiketi, `listeners` joker dinleyiciler dahil mesajı alanların sayısı).
Varsayılan olarak en yeni 200 giriş tutulur. Üyeler:

- `traffic()` — kayıtlı girişlerin kopyası, eskisi önde.
- `watch(fn)` — bundan sonraki her mesaj için `fn(entry)` çağırır; abonelikten çıkma fonksiyonunu döndürür ve çağıran
  bileşenle birlikte kaldırılır. Hata fırlatan izleyici bildirilir, emit'leri bozmaz.
- `clear()` — günlüğü boşaltır.
- `configure({ enabled?, size? })` — kaydı açar/kapatır, tutulan giriş sayısını değiştirir (0 hiç tutmaz).
- `channels()` — **uygulama geneli** kanallar: `{ name, options, listeners, last, kept }`. Scoped veriyolları listelenmez.
- `wildcards()` — uygulama geneli veriyolundaki joker dinleyici sayısı.

## Örnek

```ts
import { channelDevtools, channel } from "march/channel";

const added = channel<{ id: string }>("cart.added");

channelDevtools.configure({ enabled: true, size: 50 });   // also record outside dev mode
const stop = channelDevtools.watch((e) => console.log(`#${e.seq} ${e.name}`, e.payload, `-> ${e.listeners} listeners`));

added.emit({ id: "a1" });
console.table(channelDevtools.channels());                  // name, listeners, last message…
console.log(channelDevtools.traffic().at(-1)?.scope);       // "app"
stop();
```

## Sık yapılan hatalar

- Üretimde `traffic()` okuyup boş bulmak: etkinleştirilmedikçe kayıt kapalıdır.
- Günlükte büyük verileri tutmak: girişler veriye referans tutar; `size`'ı dikkatle artırın.
- Scoped kanalları `channels()` içinde aramak: yalnız uygulama geneli veriyolunu listeler; `traffic()` kullanın
  (`scope` alanı vardır).
