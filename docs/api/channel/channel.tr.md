`channel<Payload>(name, options?)` tek bir tipli mesaj kanalı oluşturur: birbirini tanımayan uygulama parçalarının
konuşabildiği adlandırılmış bir hat. Bir parça `emit(payload)` der, istediği kadar parça `on(fn)` ile dinler.
Göndericiyi kimsenin içe aktarması, prop'ların aşağı taşınması gerekmez: bir sepet düğmesi, başlıktaki rozete, bir
bildirime ve bir analitik modülüne "sepet değişti" diyebilir; hiçbiri ötekilere başvurmaz.

## Ne zaman kullanılır

- Kullanıldıkları kodun yanında tanımlanan bir iki kanal: **channel()**.
- Çok kanallı uygulama: hepsini **defineChannels** ile birlikte tanımlayın; böylece her ad ve veri tek dosyada olur ve
  joker dinleyiciler (`"cart.*"`) tiplenir.
- Birçok parçanın *okuduğu* durum (oturum açmış kullanıcı, sepet kalemleri): bir store ya da sinyal. Kanal olay
  ("bir şey oldu") taşır; `sticky` kanal yalnızca geç gelen dinleyiciler için son olayı hatırlar.
- Aynı bileşenin iki kopyası birbirini duymamalı: `scoped: true` ve `<ChannelScope>`.

## Nasıl çalışır

`channel` yalnızca bir tutamak oluşturur; mesaj hattının kendisi (dinleyiciler, son değer, saklanan mesajlar) bir
veriyolunda (bus) yaşar ve ilk kullanımda yaratılır. Aynı adla iki kez `channel("x")` çağırmak aynı hatta ulaşır;
ama seçenekleri bir kez tanımlayın: farklı seçeneklerle ikinci tanım geliştirmede uyarı verir ve ilki geçerli olur.

- `emit(payload)` tüm dinleyicilere eşzamanlı iletir; önce en yüksek `priority`, sonra abone olma sırasıyla. `void`
  kanalı argüman almaz. Hata fırlatan dinleyici diğerlerini durdurmaz (bkz. `setChannelErrorHandler`).
- `on(fn, opts?)` abone olur ve abonelikten çıkma fonksiyonunu döndürür. Bir bileşen ya da etki içinde sahibiyle
  birlikte kaldırılır, elle temizlemezsiniz. `once(fn)` tek mesaj dinler; fonksiyonsuz `once()` sıradaki mesajın
  sözünü (promise) döndürür.
- `last()`, `history()` ve `toSignal()` saklanan mesajı, saklanan listeyi ve her emit'te (eşit veriyle bile) güncellenen
  bir sinyali okur. `listeners()` abone sayısını verir. `off(fn)` dinleyiciyi referansla kaldırır.
- Seçenekler: `sticky` son mesajı saklar ve sonradan abone olana hemen verir (`replay: 1` gibi); `replay: n` son n
  mesajı saklar (eskisi önde); `crossTab` aynı origin'in diğer sekmelerine de `BroadcastChannel` ile iletir (veri
  yapısal olarak kopyalanabilir olmalı; yeni sekme sticky değere yetişir; bu mesajlar `from === "tab"` ile gelir);
  `async` mikro görevde iletir; `scoped` en yakın `<ChannelScope>`'u kullanır.
- Bir dinleyici `{ replay: false }` ile tekrarı reddedebilir ya da tek başına asenkron olabilir.
- Dinleyicilerin döngüyle emit etmesi 100 iç içe emit sonrası durdurulur ve hata olarak bildirilir.

## Örnek

```tsx
import { channel } from "march/channel";

// declared once, in a shared module
export const cartChanged = channel<{ count: number }>("cart.changed", { sticky: true });

function AddToCart(props: { id: string }) {
  let $count = 0;
  return <button on:click={() => { $count++; cartChanged.emit({ count: $count }); }}>Add</button>;
}

function CartBadge() {
  let $n = 0;
  // removed automatically when CartBadge is disposed; sticky: gets the last count at once
  cartChanged.on((p) => { $n = p.count; });
  return <span class="badge">{$n}</span>;
}
```

## Sık yapılan hatalar

- Kanalı depo olarak kullanmak: güncel durumu store ya da sinyalden okuyun; kanalı "bu oldu" için kullanın.
- `on`'u olay işleyicisinde ya da zamanlayıcıda çağırmak: bunlar sahipsiz çalışır, dinleyici asla kaldırılmaz. Kurulum
  sırasında abone olun ya da dönen fonksiyonu saklayıp çağırın.
- Sticky mesajın zaten duymuş dinleyicilere yeniden gönderilmesini beklemek: yalnız geç abone olanlara verilir.
- `crossTab` kanalından fonksiyon, DOM düğümü ya da sınıf örneği geçirmek: kopyalanamazlar ve hata bildirilir.
