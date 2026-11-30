`of<Payload>(options?)`, `defineChannels()` içinde tek bir kanalı tanımlar: mesajın tipini ve kanalın nasıl
davranacağını belirtir. Kendi başına hiçbir şey oluşturmaz ya da göndermez; kanal listesindeki bir satırın sağ tarafıdır:
`"cart.changed": of<{ count: number }>({ sticky: true })`.

## Ne zaman kullanılır

Yalnız `defineChannels({ … })` içinde. Tek başına kanal için aynı seçenekleri alan `channel<Payload>(name, options)`
kullanın.

## Nasıl çalışır

Tip parametresi mesaj verisidir: `of<{ id: string }>()`; veri taşımayan olay için `of<void>()` (`emit()` argüman almaz).
Varsayılan `void`'dir. Seçenek nesnesi verildiği gibi saklanır ve kanal oluşturulurken kullanılır:

- `sticky` — son mesajı sakla; sonradan abone olan dinleyici onu hemen alır.
- `replay: n` — son n mesajı sakla ve geç gelen dinleyiciye eskisi önde ver.
- `crossTab` — bu origin'in diğer sekmelerine de ilet (veri yapısal olarak kopyalanabilir olmalı).
- `async` — `emit()` sırasında değil mikro görevde ilet.
- `scoped` — en yakın `<ChannelScope>`'un kendi veriyolunu kullan; kapsam dışında uygulama geneli.

## Örnek

```ts
import { defineChannels, of } from "march/channel";

export const ch = defineChannels({
  "toast.show": of<{ text: string }>(),                    // plain event
  "theme.changed": of<"light" | "dark">({ sticky: true }),   // late listeners get the current theme
  "editor.saved": of<void>({ scoped: true }),                // each editor instance has its own
  "session.ended": of<void>({ crossTab: true }),             // every open tab hears it
});
```

## Sık yapılan hatalar

- `of()`'u `defineChannels` dışında çağırıp kanal beklemek: yalnız bir tanım döndürür.
- "Son değer" olmayan bir şey için `sticky` seçmek: eski mesajın yeni dinleyiciye tekrar oynatılması `toast.show` gibi
  tek seferlik olaylarda şaşırtıcı olabilir.
- `<void>` yazmayıp `emit()`'i argümansız çağırmak: varsayılan tip `void` olduğu için çalışır; ama tipli veride
  argümanı vermek zorunludur.
