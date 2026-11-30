`channelScope(label?)`, çağıran bileşen için özel bir mesaj veriyolu başlatır. O noktadan sonra, bu bileşenin içinde ve
çizdiği her şeyde kullanılan `scoped: true` kanalların kendi dinleyicileri, sticky değerleri ve geçmişi olur.
`<ChannelScope>`'un fonksiyon biçimidir: bileşenin zaten bir kurulum gövdesi varsa ve işaretlemede fazladan bir sarmalayıcı
istemiyorsanız bunu seçin.

## Ne zaman kullanılır

- Aynı sayfada birkaç kez görünebilen ve kanallarla kendi kendine konuşan bileşen: kurulumunun başında
  **channelScope()** çağırın.
- JSX'te dışarıdan kapsamlamak istediğiniz alt ağaç: `<ChannelScope>`.
- Tüm uygulamanın paylaşacağı kanallar: kapsam yok, `scoped` seçeneği de yok.

## Nasıl çalışır

Mevcut sahip (owner) için bağlam (`provide`) ile yeni bir veriyolu sağlar; bu yüzden bir bileşenin kurulumu sırasında
çalışmalıdır, daha sonra bir olay işleyicisinde değil. `label` veriyolunu devtools'ta adlandırır; varsayılan oluşturulma
sırasına göre `"scope 1"`, `"scope 2"`… Hiçbir şey döndürmez.

- Yalnız `scoped: true` kanallar kapsam arar; diğerleri her zaman uygulama geneli veriyolunu kullanır.
- Aynı bileşende iki kez çağırmak, ikinci çağrıdan sonra oluşturulanlar için veriyolunu değiştirir.
- Kapsamlar iç içe geçer; kanalı kullanan kodun üstündeki en yakını kazanır ve üst veriyolları duyulmaz.
- Kurulum dışında çalışan kod (işleyiciler, zamanlayıcılar) `useChannel(ch)` ile bağlanmış kanalı tutmalıdır.

## Örnek

```tsx
import { channel, channelScope, useChannel } from "march/channel";

const opened = channel<{ id: string }>("panel.opened", { scoped: true });

function Panel(props: { id: string }) {
  channelScope(`panel ${props.id}`);                 // everything below shares this private bus
  const bus = useChannel(opened);                    // use the bound one in handlers
  bus.on((p) => console.log("opened inside this panel:", p.id));
  return <div>
    <button on:click={() => bus.emit({ id: props.id })}>Open</button>
    {/* Child's scoped channels belong to the same scope */}
    <Child />
  </div>;
}
function Child() {
  opened.on((p) => console.log("child heard", p.id)); // setup time: resolves to the panel's scope
  return <span />;
}
```

## Sık yapılan hatalar

- Bileşen kurulumu dışında (işleyicide, modül düzeyinde) çağırmak: veriyolunu bağlayacak sahibi yoktur.
- Kanalı kullanan çocuklar oluşturulduktan sonra çağırmak: onlar dış veriyolunda oluşturulmuştur.
- Kanalda `scoped: true` yazmayı unutmak.
