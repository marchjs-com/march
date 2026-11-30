`frame(options)` çıplak pencere çerçevesini, yani içinde panel olan örtüyü (`.m-overlay`) kurar ve March'taki her
pencerenin paylaştığı davranışı bağlar. `<Dialog>`, `<Drawer>`, `openDialog()` ve hazır pencerelerin altındaki yapı
taşıdır; aynı odak ve Escape kurallarıyla yeni türde bir kipli yüzey (bir ışık kutusu, tam ekran bir sihirbaz kabuğu)
gereken bileşen yazarları için dışa açılmıştır. Uygulama kodunda onun yerine `<Dialog>`, `<Drawer>` ya da
`openDialog()` kullan: onlar çerçeveyi pencere katmanına da yerleştirir ve ömrünü yönetir.

## Nasıl çalışır

`frame` reaktif bir sahibin içinde çalışmalıdır (bir bileşen, `createRoot`, bir `<If>` dalı). Çalışınca:

- odaktaki öğeyi hatırlar, ortak Escape yığınına bir kayıt ekler (böylece `closeAll()` ve `openDialogs()` onu görür) ve
  kipliyse `<html>`'e `m-scroll-lock` ekler;
- paneli `role` (varsayılan `"dialog"`), kipliyse `aria-modal`, başlığa giden `aria-labelledby` ya da `label`'dan
  `aria-label`, `title` verildiyse bir baş çubuğu (başlık + ×), gövde ve isteğe bağlı alt çubukla çizer;
- kipliyse Tab'ı panelde tutar; `dismissable` `false` olmadıkça Escape'te (yalnızca en üstteyse), ×'te ve örtüde
  başlayıp örtüde biten bir tıklamada `onClose`'u çağırır;
- bir mikro görevde `[data-autofocus]`'a, yoksa ilk odaklanabilir öğeye odaklanır;
- sahibi temizlenince yığından çıkar, başka kipli kalmadıysa kaydırma kilidini kaldırır ve hatırlanan öğeye odağı
  geri verir.

Kendini belgeye **eklemez**: dönen öğeyi bir `Portal`'a (ya da `openLayer`'a) koy.

## Parametreler

`FrameOptions`: `onClose` (zorunlu), `children`, `title`, `label`, `footer`, `size` (`sm` / `md` / `lg` / `full`,
sinyal olabilir), `dismissable` (değer ya da erişimci), `modal` (varsayılan `true`), `closeButton`, `closeLabel`,
`motion`, `role`, `class` ve `kind: "drawer"` (ortalanmış pencere yerine Drawer'ın panel sınıfları).

## Dönüş değeri

Örtü öğesi (`HTMLElement`); paneli ilk alt öğesidir.

## Örnek

```tsx
import { frame } from "march/ui";
import { Portal } from "march";

// a component author's lightbox: the dialog frame, own content, mounted in the dialog layer
// render it inside an <If> so closing disposes the frame (stack entry, scroll lock, focus restore)
function Lightbox(props: { src: string; alt: string; onClose: () => void }) {
  // built once, in the component's owner
  const overlay = frame({
    label: props.alt, size: "full", class: "lightbox", onClose: () => props.onClose(),
    children: <img src={props.src} alt={props.alt} />,
  });
  return <Portal layer="dialog">{overlay}</Portal>;
}
```

## Sık yapılan hatalar

- Sahip dışında çağırmak: temizlik hiç çalışmaz; yığın kaydı, kaydırma kilidi ve odağın geri dönmesi sızar.
- Portal'ı unutmak: çerçeve oluşur ama hiç görünmez.
