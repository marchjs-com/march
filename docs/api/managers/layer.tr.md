`layer`, sayfanın üstünde süzülen her şeyin (diyaloglar, çekmeceler, açılır pencereler, menüler, toast'lar) uygulamadaki
görünümüdür. March bunları bir katman yığınında çizer (her tür için bir kap, alttan üste sıralı); `layer` ile yığında kendi
katmanlarınızı açar, nelerin açık ve üstte olduğunu sorar, üstteki katmanı Escape ile kapatır ve bir modal gösterilirken
sayfa kaydırmasını kilitlersiniz. Her katman aynı yığından geçtiği için Escape her seferinde bir katmanı kapatır ve kaydırma
çubuğu her diyalog için ayrı değil, bir kez kilitlenir.

## Ne zaman kullanılır

- Yerleşik katmanlarla doğru istiflenmesi gereken özel bir yüzen panel: `layer.open("popover", node, { ... })`.
- "Bir modal açık mı?" sorusu (kısayolları, videoyu, yoklamayı duraklatmak için): `layer.modal()`. `hotkeys` bunu kendisi
  yapar.
- Kendi tam ekran arayüzünüz için sayfa kaydırmasını kilitlemek: `layer.lockScroll()`; sayılır.
- Standart bir diyalog ya da çekmece açmak için `Dialog` / `Drawer` bileşenlerini kullanın; onlar kendilerini buraya
  kaydeder.

## Nasıl çalışır

`layer`, ilk kullanımda oluşturulan tek bir katman yöneticisi örneğine yönlendirir. Örnek Escape için `document`
üzerine yakalayan tek bir `keydown` dinleyicisi ekler (`configureLayers({ escape: false })` ile kapatılır).

- `open(kind, node, opts)` `node`'u o tür için yığındaki kapta bağlar ve `{ el, kind, close(), isTop(), index() }`
  tutacağı döndürür. Bir bileşen içinde katman bileşenle birlikte kapanır. Türler portal yığınındakilerdir; modal türler
  (`dialog`, `drawer`, `palette`, `lightbox`) varsayılan olarak sayfa kaydırmasını kilitler (`lockScroll: false` ile
  kaçınılır) ve alttaki sayfayı etkisiz (inert) yapar.
- **Escape.** `onEscape`'i olan en üstteki katmanı kapatır. `onEscape` `false` döndürürse katman kalır ve tuş devam eder.
  Bir basış bir katmanı kapatır. Toast, `fx` ve `drag` katmanları "bantlıdır": Escape almaz ve asla "en üst" sayılmaz.
  Başka yerde açılan bir katman (`Dialog`) kendi Escape'ini kendisi işler.
- **Kaydırma kilidi.** `lockScroll()` kilidi açan bir fonksiyon döndürür; kilitler sayılır ve son kilit açılınca sayfa
  yeniden kayar. Kilitliyken `<html>` üzerinde `overflow: hidden`, `data-m-scroll-locked` ve (`keepGutter`, varsayılan açık)
  sayfa kaymasın diye kaydırma çubuğu genişliği kadar dolgu bulunur.
- **Okuma.** `stack()` (tüm açık katmanlar, alttan üste; `kind`, `el`, `label`, `escapable`, `modal`, `index`), `top()`,
  `modal()` ve `scrollLocked()` reaktiftir. `escape()` en üstteki kapatılabilir katmanı Escape gibi kapatır ve bir katman
  kapanıp kapanmadığını döndürür.

## Örnek

```tsx
import { layer } from "march/managers";

export function openQuickMenu(anchor: HTMLElement): void {
  const node = document.createElement("div");
  node.className = "quick-menu";
  node.textContent = "Quick actions";

  const handle = layer.open("popover", node, {
    label: "quick-menu",       // shows in devtools and layer.stack()
    onEscape: () => handle.close(),
  });
  anchor.addEventListener("blur", () => handle.close(), { once: true });
}

// anywhere: pause polling while a modal is open
const paused = () => layer.modal();
```

## Sık yapılan hatalar

- Katman bir bileşenin dışında açılmışken `handle.close()` çağırmayı unutmak; katman ve kaydırma kilidi kalır.
- `onEscape`'i olmayan bir katmanın Escape ile kapanmasını beklemek: atlanır.
- İki kez kilitleyip bir kez açmak: kilitler sayılır, her açma fonksiyonunu tam bir kez çağırın.
