`publisher(name)`, tek bir yönetici için olay bildiren küçük bir fonksiyon döndürür:
`publisher("undo")("change", detail)`. Kendi yazdığın bir yöneticinin (ya da bir bileşen kütüphanesinin) yerleşik
yöneticilerin kullandığı olay sistemine katılmasının yoludur; böylece geliştirici araçları, `onManager` ve
`managerChannelOf` onun olaylarını da görür.

## Ne zaman kullanılır

- `defineManager` ile bir yönetici yazıyorsun ve `"change"`, `"error"`, `"blocked"` gibi anları bildirmesini istiyorsun.
- Yalnızca olaylara tepki veren uygulama kodunda gerekmez; `onManager` ya da `managerChannelOf` kullan.

## Nasıl çalışır

`publisher(name)`, `(type, detail?) => emit(name, type, detail)` döndürür. Olay `managers` kanalına
`"<name>:<type>"` konusuyla, `"managers.<name>"` kanalına ise `{ type, detail }` olarak gider. Hata atan bir dinleyici
yakalanır ve konsola yazılır; senin koduna fırlatılmaz. Modül ayrıca `managerChannelOf`'u ve `ManagerChannelMessage`
tipini yeniden dışa aktarır; böylece bir yönetici dosyası ikisini tek yerden alabilir.

## Parametreler ve dönüş değeri

- `name`: yöneticinin adı (`defineManager`'a verdiğin aynı metin).
- `(type: string, detail?: unknown) => void` döndürür.

## Örnek

```ts
import { publisher, defineManager } from "march/managers";

const pub = publisher("cart");

// A tiny manager: one instance, created on first use, reporting "add" events.
const manager = defineManager("cart", () => {
  const items: string[] = [];
  return {
    add(id: string) { items.push(id); pub("add", { id, count: items.length }); },
    dispose() { items.length = 0; },
  };
}, {});

manager.get().add("sku-1"); // managers channel: topic "cart:add"
```

## Sık yapılan hatalar

- Yöneticininkinden farklı bir ad kullanmak: olaylar başka bir konu altında gelir.
- `detail` olarak çok büyük nesneler yayınlamak: 50 mesajlık tekrar oynatma tamponunda tutulur.
