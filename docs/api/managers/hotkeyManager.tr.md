`hotkeyManager`, `hotkeys`'in arkasındaki yönetici nesnesidir. Klavye kısayolları için tek örneği ve yapılandırmasını
tutar. Uygulama kodu `hotkeys`, `configureHotkeys()` ve `disposeHotkeys()` kullanır; `hotkeyManager`, yöneticinin
kendisine ihtiyaç duyan kod içindir.

## Ne zaman kullanılır

- Tuş bağlamak, kapsama girmek ya da kısayol listelemek için `hotkeys` kullanın.
- Bir dizinin tuşları arasında izin verilen beklemeyi değiştirmek için `configureHotkeys({ sequenceTimeout: 1500 })`
  kullanın.
- "Tuş dinleyicisi kurulu mu?" sorusunu kurmadan sormak için `hotkeyManager.alive()`, seçenekleri okumak için
  `hotkeyManager.config()` kullanın.

## Nasıl çalışır

`defineManager("hotkey", ...)` ile üretilmiş bir `Manager<Hotkeys, HotkeyConfig>`'tir:

- `name` — `"hotkey"`; olaylar `hotkey:bind`, `hotkey:run`, `hotkey:scope` ile `hotkey:start` ve `hotkey:dispose`'tur.
- `get()` — örnek. İlk çağrı `document` üzerine tek bir `keydown` dinleyicisi ekler; `hotkeys` nesnesi bunu sizin için
  çağırır.
- `alive()`, `config()` — örneğin var olup olmadığı ve güncel seçenekler (`sequenceTimeout`, varsayılan 1000 ms).
- `configure(partial)` — seçenekleri birleştirir ve canlı örneği kapatır. Kapatmak tüm bağlamaları ve kapsamları siler;
  bu yüzden başlangıçta, bağlamadan önce çağırın.
- `dispose()` — dinleyiciyi ve tüm bağlamaları kaldırır; sonraki kullanım boş başlar.

## Örnek

```ts
import { hotkeyManager, configureHotkeys, hotkeys } from "march/managers";

configureHotkeys({ sequenceTimeout: 1500 }); // "g" then "h" may be 1.5 s apart

hotkeyManager.alive();                   // false: nothing bound yet
hotkeys.bind("g h", goHome);
hotkeyManager.alive();                   // true
hotkeyManager.config().sequenceTimeout;  // 1500
```

## Sık yapılan hatalar

- Kısayolları bağladıktan sonra yapılandırmak: yönetici yeniden kurulur ve bağlamalar gider. Önce yapılandırın.
- `hotkeyManager.dispose()` çağırıp bileşenlerin bağlamalarının geri geleceğini sanmak; yeniden bağlayın.
