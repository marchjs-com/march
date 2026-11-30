`disposeLayers()` katman yöneticisini kapatır. Katman yöneticisi, uygulamanın açık kaplamalara (diyalog, çekmece, popover)
bakışıdır: hangisi üstte, Escape ile kapanma sırası ve sayfa kaydırma kilidi. `disposeLayers()` `layer.open(...)` ile
açılan katmanları kapatır, kaydırma kilidini bırakır ve Escape işlemeyi durdurur. Bir şey döndürmez.

## Ne zaman kullanılır

- Test temizliği: bir testin açık bıraktığı popover ya da kaydırma kilidi sonrakini etkiler.
- Acil bir yolda (ölümcül hata ekranı) her şeyi tek çağrıyla kapatmak.
- `escape` ya da `keepGutter` değiştirmek: **configureLayers** senin yerine dispose eder.

## Nasıl çalışır

Belgeden yakalama aşamasındaki `Escape` dinleyicisini kaldırır, yığında bu yöneticinin `layer.open(...)` ile açtığı her
katmanı kapatır (her biri kendi kapanışını çalıştırır: öğe DOM'dan çıkar, kaydırma kilidi bırakılır), kilit sayısını sıfırlar
ve `<html>`'den `overflow` / `padding-inline-end` stillerini ve `data-m-scroll-locked` özniteliğini, eski değerleri geri
koyarak kaldırır. Başka kodun açtığı katmanlar (`Dialog`, toast, `Portal`) aynı yığındadır ama bu çağrıyla kapanmaz; kendi
kapanışlarını kendileri yönetir. Sonraki `layer.*` çağrısı yeni yönetici kurar.

## Örnek

```ts
import { layer, disposeLayers } from "march/managers";

const menu = layer.open("popover", menuEl, { onEscape: () => menu.close() });
const unlock = layer.lockScroll();
console.log(layer.scrollLocked());    // true

disposeLayers();                      // popover closed, scroll unlocked, Escape ignored

console.log(layer.scrollLocked());    // false
unlock();                             // harmless: the count cannot go below zero
```

## Sık yapılan hatalar

- Tek bir popover'ı kapatmak için kullanmak: o katmanın `close()`'unu çağır.
- Açık diyalogların kapanmasını beklemek: yalnızca `layer.open` ile açılan katmanlar kapanır.
