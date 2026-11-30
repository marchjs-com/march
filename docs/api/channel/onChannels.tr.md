`onChannels(pattern, fn, opts?)` tek bir fonksiyonla birçok kanalı dinler: tam bir ad, `"cart.*"` gibi bir önek ya da geçerli
veriyolundaki her mesaj için `"*"`. Tipsiz, alt düzey joker dinleyicidir; `defineChannels()` ile `ch.on(pattern, fn)`
olarak tipli sürümünü alırsınız ve normalde istediğiniz odur.

## Ne zaman kullanılır

- Adını bilmediği kanalların mesajlarını görmesi gereken günlükçü, analitik kancası ya da geliştirici aracı:
  **onChannels**.
- `defineChannels` ile tanımladığınız grubun mesajları: o grubun tipli `ch.on("cart.*", …)` çağrısını kullanın.
- Tek kanal: kanalın kendi `channel.on(fn)` çağrısı.

## Nasıl çalışır

`*` ile biten `pattern`, yıldızdan önceki metinle başlayan her kanal adıyla eşleşir (`"cart.*"`, `cart.changed` ile
eşleşir; `"*"` hepsiyle). Başka desen kanal adına eşit olmalıdır. `fn` bir `Message` alır: `{ name, payload, from }`;
`from` `"local"` ya da `"tab"` (`crossTab` kanalı üzerinden başka sekmeden) olur.

- **Geçerli veriyolunu** dinler: çağıran bileşenin üstündeki en yakın `<ChannelScope>`, yoksa uygulama geneli.
  `scoped` bir kanalın mesajlarını yalnız aynı kapsamdaki joker dinleyiciler duyar.
- Mesajları gönderildikçe görür; abone olurken sticky ya da saklanan mesajlarla **tekrarlanmaz**.
- `opts.priority` onu diğer joker dinleyicilere göre sıralar (yüksek önce); `opts.async` mikro görevde iletir.
- Abonelikten çıkma fonksiyonu döndürür ve bileşen ya da etki içinde sahibiyle birlikte kaldırılır.
- Hata fırlatan dinleyici `setChannelErrorHandler` ile bildirilir ve diğerlerini durdurmaz.

## Örnek

```ts
import { onChannels } from "march/channel";

// call it during setup of a component (or at app start): it is removed with the owner
const stop = onChannels("cart.*", (m) => {
  console.log(`[${m.from}] ${m.name}`, m.payload);   // e.g. "[local] cart.changed { count: 3 }"
});

onChannels("*", (m) => analytics.track(m.name));      // every message on this bus
stop();                                               // unsubscribe by hand when you no longer need it
```

## Sık yapılan hatalar

- Abone olmadan önceki mesajları duymayı beklemek: sticky mesajları tekrar eden kanalın kendi `on`'unu kullanın.
- Olay işleyicisinden (sahipsiz) çağırmak: dönen fonksiyonu saklayıp kendiniz çağırın.
- `scoped` kanalın mesajlarını `<ChannelScope>` dışından almaya çalışmak: onlar başka bir veriyolundadır.
