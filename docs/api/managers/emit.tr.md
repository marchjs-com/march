`emit(manager, type, detail?)`, bir yöneticinin uygulamanın geri kalanına "bir şey oldu" demesinin yoludur: bir oturum
doldu, bir katman açıldı, bir sekme lider oldu. Olay ortak bir `managers` kanalına ve yalnızca o yöneticiye ait bir
kanala gider; böylece bir toast, günlük, geliştirici araçları ya da analitiğiniz, yönetici kimin dinlediğini bilmeden
dinleyebilir.

Uygulama kodunda genellikle `emit` çağırmazsınız. Yerleşik yöneticilerin kullandığı yapı taşıdır; `defineManager` ile
yazdığınız bir yöneticinin de aynı şekilde bildirim yapabilmesi için dışa açılmıştır.

## Ne zaman kullanılır

- Kendi yöneticinizin içinde, uygulamanın başka bir parçasının ilgilenebileceği her durum değişikliği için.
- Bileşenler arası genel olay yolu olarak değil: bunun için `march/channel`'den bir `channel` (ya da sinyal) kullanın.
- Olayları almak için `onManager("session:*", fn)` ya da `managerChannelOf("undo").on(fn)` kullanın; `emit` değil.

## Nasıl çalışır

Tek çağrı iki mesaj yayımlar:

- `managers` kanalında (`managerChannel`) `{ manager, type, detail, topic: "<manager>:<type>", at: Date.now() }`
  mesajı. Son 50 mesaj saklanır; geç başlayan bir dinleyici de görebilir (`onManager(..., { replay: true })`).
- `managers.<manager>` kanalında (`managerChannelOf(manager)`) `{ type, detail }` mesajı. `detail` `undefined` ise
  `detail` anahtarı eklenmez.

Hata fırlatan bir dinleyici yöneticiyi bozmaz: çağrının tamamı `try/catch` içindedir ve hata `console.error`'a gider.
`emit` bir şey döndürmez ve asla hata fırlatmaz.

## Parametreler

- `manager` — yöneticinin adı, örneğin `"cart"`. Konunun (topic) ilk yarısı olur.
- `type` — ne olduğu, örneğin `"add"`. Kısa, küçük harfli kelimeler kullanın.
- `detail` — olayı açıklayan isteğe bağlı veri. Küçük ve serileştirilebilir tutun.

## Dönüş değeri

`void`.

## Örnek

```ts
import { defineManager, emit, onManager } from "march/managers";

const cart = defineManager("cart", () => {
  const items: string[] = [];
  return {
    add(id: string) {
      items.push(id);
      emit("cart", "add", { id, count: items.length }); // topic "cart:add"
    },
  };
}, {});

// anywhere else: the listener goes away with the component that owns it
onManager("cart:*", (m) => console.log(m.topic, m.detail));

cart.get().add("sku-1");
```

## Sık yapılan hatalar

- `defineManager` adından farklı bir ad yayımlamak: o yöneticiye göre süzen dinleyiciler olayı kaçırır.
- `detail` içine büyük nesneler ya da DOM düğümleri koymak: tekrar-oynatma belleğinde saklanır.
- Olayı akış kontrolü için kullanmak. Yayımlanan olaylar bildirimdir; çağıran dinleyicileri beklemez.
