`layerManager`, `layer`'ın arkasındaki yönetici nesnesidir. Tek katman yığını örneğini (Escape dinleyicisi ve kaydırma
kilidi) ve yapılandırmasını tutar. Uygulama kodu `layer`, `configureLayers()` ve `disposeLayers()` kullanır;
`layerManager`, yöneticinin kendisine ihtiyaç duyan kod içindir.

## Ne zaman kullanılır

- Katman açmak, yığını okumak ya da kaydırmayı kilitlemek için: `layer`.
- Escape işleyicisini ya da kaydırma çubuğu boşluğunu kapatmak için: `configureLayers({ escape: false, keepGutter: false })`.
- Yöneticiyi başlatmadan hakkında soru sormak için: `layerManager.alive()` ve `layerManager.config()`.

## Nasıl çalışır

`defineManager("layer", ...)` ile üretilmiş bir `Manager<Layers, LayerConfig>`'tir:

- `name` — `"layer"`; olaylar `layer:open`, `layer:close`, `layer:escape` ve `layer:scroll-lock` (`{ locked }`), ayrıca
  `layer:start` / `layer:dispose`'tur. Yönetici üzerinden açılan tüm katmanlar bunları yayımlar; günlük ya da analitik
  kancası izleyebilir.
- `get()` — ilk çağrıda oluşturulan örnek. `alive()` — örnek varken `true`.
- `configure(partial)` — `escape` (varsayılan true) ve `keepGutter` (varsayılan true) değerlerini birleştirir ve canlı
  örneği kapatır.
- `config()` — seçenekler. `dispose()` — Escape dinleyicisini kaldırır, yöneticinin `layer.open` ile açtığı tüm katmanları
  kapatır, kilit sayısını 0 yapar ve `<html>`'in overflow ve dolgusunu eski haline getirir. `Dialog` ya da `Portal` ile
  açılan katmanlar o bileşenlere aittir; bununla kapanmazlar.

## Örnek

```ts
import { layerManager, configureLayers, layer, onManager } from "march/managers";

configureLayers({ keepGutter: false }); // do not pad for the scrollbar

layerManager.alive();                    // false until something touches `layer`
layer.modal();                           // starts it
layerManager.config().escape;            // true

onManager("layer:*", (m) => console.log(m.topic, m.detail));
```

## Sık yapılan hatalar

- Katmanlar açıkken yeniden yapılandırmak: örnek yeniden kurulur, açtığı katmanlar kapanır ve Escape dinleyicisi
  değiştirilir.
- Çalışıyor mu diye `layerManager.get()` çağırmak; bu onu başlatır. `alive()` kullanın.
