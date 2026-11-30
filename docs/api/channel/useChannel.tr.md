`useChannel(ch)`, `scoped` bir kanalın, onu çağırdığınız bileşenin `<ChannelScope>` kapsamına bağlanmış bir kopyasını
döndürür. Scoped kanalı daha sonra, yani March'ın kodun hangi kapsama ait olduğunu artık bilemediği bir olay
işleyicisinden, zamanlayıcıdan ya da promise içinden kullanacaksanız gerekir.

## Ne zaman kullanılır

- `scoped: true` ile tanımlı, bir `<ChannelScope>` (ya da `channelScope()` çağıran) içindeki bileşende kullanılan ve
  tıklama işleyicisi, `setTimeout`, `await`… içinde gönderilen ya da dinlenen kanal: **useChannel**.
- Uygulama geneli kanal (`scoped` yok): gerekmez; elinizdeki tutamak her yerde çalışır.

## Nasıl çalışır

Scoped kanal, mesaj hattını kullanıldığı anda, *çalışan bileşenin* en yakın kapsamına bakarak bulur. Sonradan çalışan
kod (olaylar, zamanlayıcılar, `await` sonrası) çalışan bir bileşene sahip değildir; böyle bir çağrı sessizce
uygulama geneli veriyoluna düşer ve bileşen kendi diğer kopyalarının hepsiyle konuşur. `useChannel(ch)` aramayı bir
kez, kurulum sırasında yapar ve her zaman o kapsamı kullanan bir kanal döndürür. Üstte kapsam yoksa ya da kanal
`scoped` değilse uygulama geneli veriyoluna bağlanır; çağırmak zararsızdır.

Sonuç sıradan bir `Channel`'dır: `emit`, `on`, `once`, `last`, `history`, `toSignal`, `listeners`.

## Örnek

```tsx
import { channel, useChannel, ChannelScope } from "march/channel";

const saved = channel<{ id: string }>("editor.saved", { scoped: true });

function Editor(props: { id: string }) {
  const here = useChannel(saved);                       // bound now, during setup
  here.on((p) => console.log("saved in this editor:", p.id));
  // later, in an event handler: `saved.emit(...)` would hit the app-wide bus, `here.emit(...)` stays in the scope
  return <button on:click={() => here.emit({ id: props.id })}>Save</button>;
}

const App = () => <div>
  <ChannelScope><Editor id="a" /></ChannelScope>
  {/* does not hear editor "a" */}
  <ChannelScope><Editor id="b" /></ChannelScope>
</div>;
```

## Sık yapılan hatalar

- `useChannel`'ı tıklama işleyicisinin içinde çağırmak: çok geçtir; kurulum sırasında çağırın.
- Scoped bileşenlerin işleyicilerinde modül düzeyindeki `saved`'i doğrudan kullanmak: uygulama geneli veriyoluna gider.
