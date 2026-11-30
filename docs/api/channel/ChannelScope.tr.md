`<ChannelScope>`, içindeki her şeye özel bir mesaj veriyolu verir. `scoped: true` ile tanımlanıp altında kullanılan kanalların
kendi dinleyicileri, kendi sticky değerleri ve kendi geçmişi olur; böylece aynı sayfadaki aynı bileşenin iki kopyası
(iki sohbet paneli, iki düzenleyici) birbirini duymaz. Bir alt ağaç için bileşen olarak yazılmış `channelScope()`'tur.

## Ne zaman kullanılır

- Birden çok kez çizilen ve içeride kanal kullanan bileşen: her kopyayı **ChannelScope** ile sarın, kanalları
  `scoped: true` yapın.
- Tüm uygulama için tek genel konuşma: kapsam kullanmayın; sıradan kanallar kullanın.
- Bir bileşenin kurulumunda, ek öğe olmadan: onun yerine `channelScope()` çağırın.

## Nasıl çalışır

Bileşen `channelScope(label)` çalıştırır ve `children`'ı döndürür (öğe eklemez). Yeni veriyolu bağlam (context) ile
sağlanır; sonradan oluşturulanlar dahil tüm alt ağaca ulaşır.

- `scoped` kanal, kendisini kullanan kodun üstündeki en yakın kapsama çözülür; hiçbir kapsamda değilse uygulama geneli
  veriyolunu kullanır. `scoped` olmayan kanallar kapsamları yok sayar.
- Kapsamlar iç içe geçer: en içtekisi kullanılır. Kapsam, üstündekinin veriyolunun mesajlarını görmez.
- Kurulumdan sonra çalışan kod (olaylar, zamanlayıcılar) kapsamında kalmak için `useChannel(ch)` kullanmalıdır.
- Joker dinleyiciler (`ch.on("*")`, `onChannels`) de oluşturuldukları kapsama aittir.

## Prop'lar

- `label` — kapsamın adı, devtools'ta görünür (`channelDevtools` trafiğinde her mesajın `scope` alanı). Varsayılan
  oluşturulma sırasına göre `"scope 1"`, `"scope 2"` …
- `children` — içerik ya da onu döndüren parametresiz bir fonksiyon. Fonksiyon biçimi kapsam oluştuktan sonra çalışır;
  dinleyen bileşenleri oluşturmak için en güvenli yerdir.

## Örnek

```tsx
import { ChannelScope, channel, useChannel } from "march/channel";

const typing = channel<{ who: string }>("chat.typing", { scoped: true });

function ChatPanel(props: { room: string }) {
  const here = useChannel(typing);
  here.on((p) => console.log(`${p.who} is typing in ${props.room}`));
  return <input on:input={() => here.emit({ who: "me" })} />;
}

const App = () => <>
  <ChannelScope label="room-a"><ChatPanel room="a" /></ChannelScope>
  <ChannelScope label="room-b"><ChatPanel room="b" /></ChannelScope>
</>;
```

## Sık yapılan hatalar

- Kanalda `scoped: true` yazmayı unutmak: uygulama geneli kalır ve iki panel yine birbirini duyar.
- Olay işleyicisinden `useChannel(ch)` yerine modül düzeyindeki kanalla göndermek.
