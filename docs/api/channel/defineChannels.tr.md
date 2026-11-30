`defineChannels(spec)` bir uygulamanın tüm kanallarını tek nesnede tanımlar ve tipli bir grup olarak döndürür. Her ad ve
veri tipi tek dosyada (genellikle `channels.ts`) durur; yanlış ad ya da yanlış veri göndermek derleme hatasıdır ve
yazım hatası sessizce yeni bir kanal yaratamaz. Grup ayrıca birden çok kanalı birlikte dinlemek için tipli bir
`on("cart.*", …)` sunar.

## Ne zaman kullanılır

- Birkaçtan fazla kanalı olan ya da kanalları ekipler / modüller arasında paylaşılan uygulama: **defineChannels**.
- Tek ve yerel bir kanal: `channel()` yeter.

## Nasıl çalışır

`spec`, her kanal adını `of<Payload>(options)` ile eşler. Fonksiyon, her adın bir kanal olduğu bir nesne döndürür
(`ch["cart.changed"].emit(…)`, `.on(…)`, `.once()`, `.last()`… tıpkı `channel()` gibi) ve fazladan bir üye ekler:

- `ch.on(pattern, fn, opts?)` bir desen dinler: tam ad, `"prefix.*"` ya da `"*"`. Desen tanımlı adlara göre denetlenir
  ve `fn`, eşleşen kanalların birleşimi tipinde bir `Message` — `{ name, payload, from }` — alır; yani
  `if (m.name === "cart.changed")` ile `m.payload` daralır. Abonelikten çıkma fonksiyonunu döndürür ve sahibi olan
  bileşenle birlikte kaldırılır.
- Joker dinleyici geçerli veriyolunda (en yakın `<ChannelScope>`, yoksa uygulama geneli) çalışır. Mesajları oluştukça
  alır; abone olurken sticky değerlerle tekrarlanmaz.
- Kanal adları anahtarlardır; `channelDevtools`'ta görünen metinlerle aynıdır.

## Örnek

```ts
// channels.ts
import { defineChannels, of } from "march/channel";

export const ch = defineChannels({
  "cart.changed": of<{ count: number }>({ sticky: true }),
  "cart.cleared": of<void>(),
  "auth.signedOut": of<{ reason: "manual" | "expired" }>({ crossTab: true }),
});

// anywhere else
ch["cart.changed"].emit({ count: 3 });              // ch["cart.changed"].emit({ cnt: 3 }) is a compile error
ch.on("cart.*", (m) => {                             // m: the cart.changed message or the cart.cleared message
  if (m.name === "cart.changed") console.log(m.payload.count);
});
```

## Sık yapılan hatalar

- `ch`'ı başka bir nesneye yaymak (spread): `on` grubun bir özelliğidir, kanallar da diğer özellikleridir.
- `ch.on("cart.*")`'in abone olurken sticky değeri almasını beklemek: tekrar için kanalın kendi `on`'unu kullanın.
- Aynı adı iki yerde farklı seçeneklerle tanımlamak: ilk tanım geçerli olur ve uyarı yazılır.
