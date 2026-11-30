`focusManager`, `focus`'un arkasındaki yönetici nesnesidir. Tek odak örneğini (tuzaklar, kip, gezinen tabindex) ve
yapılandırmasını tutar. Uygulama kodu `focus`, `configureFocus()` ve `disposeFocus()` kullanır; `focusManager`, yöneticinin
kendisine ihtiyaç duyan kod içindir: çalışıp çalışmadığını sormak, yapılandırmasını okumak ya da genel araçlara vermek.

## Ne zaman kullanılır

- Odağı tuzaklamak, hatırlamak ya da gezdirmek için `focus` kullanın.
- `data-m-focus-visible` özniteliğini kapatmak için `configureFocus({ markRoot: false })` kullanın.
- Yönetici hakkında soru sormak için `focusManager` kullanın: `focusManager.alive()` dinleyicileri oluşturmadan var olup
  olmadıklarını söyler, `focusManager.config()` güncel seçenekleri döndürür.

## Nasıl çalışır

`defineManager("focus", ...)` ile üretilmiş bir `Manager<Focus, FocusConfig>`'tir:

- `name` — `"focus"`; olaylarının da önekidir (`focus:modality`, `focus:trap`, `focus:release`, `focus:start`,
  `focus:dispose`).
- `get()` — örnek (ilk çağrıda oluşturulur). `focus` nesnesi her metotta bunu sizin için çağırır.
- `alive()` — bir örnek varken `true`.
- `configure(partial)` — seçenekleri (`markRoot`) birleştirir ve canlı örneği kapatır; sonraki kullanım yenisini kurar.
  Kapatmak tuzak listesini temizlediği için etkin tuzaklar bunu atlatamaz.
- `config()` — güncel seçenekler. `dispose()` — örneği bırakır; ayrıca `<html>`'den `data-m-focus-visible`'ı kaldırır.

## Örnek

```ts
import { focusManager, focus, onManager } from "march/managers";

focusManager.alive();                 // false until something uses focus
focus.trap(document.querySelector("#panel") as HTMLElement);
focusManager.alive();                 // true

// react to the keyboard / pointer switch, for example to log it
onManager("focus:modality", (m) => console.log(m.detail)); // { modality: "keyboard" }
```

## Sık yapılan hatalar

- Bir diyalog açıkken `focusManager.configure(...)` çağırmak: örnek yeniden kurulur ve tuzağı kaybolur. Başlangıçta
  yapılandırın.
- Çalışıyor mu diye `focusManager.get()` çağırmak; bu onu oluşturur. `alive()` kullanın.
