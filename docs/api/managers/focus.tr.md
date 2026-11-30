`focus`, uygulamada klavye odağı için tek yerdir. Bir diyalog açıkken odağı içinde tutar, kapanınca odağı eski yerine
geri verir, kişinin klavye kullanıp kullanmadığını bilir (odak halkaları yalnızca o zaman görünsün diye) ve bir araç
çubuğunu ya da listeyi ok tuşlarıyla gezilen tek bir Tab durağına çevirir. March'taki diyalog, çekmece, menü ve komut
paleti bunu kullanır; kendi katmanlarınız için siz de kullanabilirsiniz.

## Ne zaman kullanılır

- Odağı tutması gereken özel bir katman: `focus.trap(el)`.
- Bir şey kapandıktan sonra önceki öğeye dönmek: `focus.remember()`.
- Ok tuşlarıyla gezilen araç çubuğu, liste ya da ızgara: `focus.roving(container)` (ya da işaretlemede `focus:roving`).
- Odak halkasını yalnızca klavye kullanıcıları için göstermek: `focus.visible()` okuyun ya da
  `html[data-m-focus-visible]`'ı stilleyin.
- Yalnızca bir `Dialog` ya da `Drawer` açıyorsanız onlar odağı zaten sizin için tutar ve geri verir.

## Nasıl çalışır

`focus` ince bir nesnedir; her çağrı, ilk kullanımda oluşturulan tek odak yöneticisi örneğine gider. Örnek `document`
üzerinde (capture) `keydown`, `pointerdown`, `mousedown` ve `focusin` olaylarını dinler.

- **Kip.** Ctrl, Meta ya da Alt olmadan bir tuş basışı `"keyboard"` kipine geçirir; fare ya da işaretçi basışı
  `"pointer"` kipine döndürür. `visible()` `modality() === "keyboard"` demektir. Klavye kipindeyken `<html>` üzerine
  `data-m-focus-visible` özniteliği yazılır (`configureFocus({ markRoot: false })` ile kapatılır).
- **Tuzaklar üst üste biner.** `trap(el)` önce `opts.initial`'a, yoksa içindeki ilk `[data-autofocus]` ya da odaklanabilir
  öğeye, o da yoksa kabın kendisine odaklanır (odaklanabilir öğesi yoksa kaba `tabindex="-1"` verilir). Yalnızca en yeni
  tuzak etkindir: Tab ve Shift+Tab onun içinde döner, dışarı kaçan odak (dışarı tıklama, bir betik) `contain: false`
  değilse geri çekilir. `release()` tuzağı kaldırır ve `restore` `false` değilse ve bu en üstteki tuzaksa, öncesinde odakta
  olan öğeye odaklanır. Bir bileşen içinde tuzak, sahibiyle birlikte kendiliğinden bırakılır.
- **Gezinen tabindex.** `roving(container, { orientation })` yalnızca etkin öğeyi Tab ile ulaşılır yapar ve ok tuşlarıyla
  ilerler; sahibiyle birlikte bırakılır.

## API

- `trap(el, { initial?, restore?, contain? })` → `release()`. `trapped()` herhangi bir tuzak etkinken doğrudur.
- `remember()` → hatırlanan öğeye, hâlâ sayfadaysa, yeniden odaklanan bir fonksiyon.
- `focusIn(el)` — `el` içindeki ilk odaklanabilir öğeye odaklan.
- `visible()`, `modality()`, `active()` — reaktif; `active()` odaktaki öğedir.
- `roving(container, opts?)` → `stop()`.
- İşaretleme: `<div focus:trap>` monte olduğu sürece tuzaklar (`focus:trap={false}` atlar); `<ul focus:roving="horizontal">`
  (`"vertical"` varsayılan, ya da `"both"`).

## Örnek

```tsx
import { focus } from "march/managers";

// markup: the attribute traps focus while the element is mounted and gives it back when it goes away
export function Sheet(props: { open: () => boolean; close: () => void; children?: unknown }) {
  return (
    <If when={props.open}>
      <div role="dialog" aria-modal="true" focus:trap on:keydown={(e: KeyboardEvent) => e.key === "Escape" && props.close()}>
        {props.children}
      </div>
    </If>
  );
}

// code: the same for an element you already hold, released by hand
export function openPanel(panel: HTMLElement): () => void {
  const release = focus.trap(panel, { initial: panel.querySelector("input") });
  return release; // call it when the panel closes
}
```

## Sık yapılan hatalar

- Henüz sayfada olmayan bir öğeyi tuzaklamak: odak alabilmesi için bağlı olması gerekir (`focus:trap` özniteliği bunun için
  bir mikro görev bekler).
- Sahibi olmayan yerde (bileşen dışı) `release()` çağırmayı unutmak: tuzak kalır ve Tab'ı her yerde engeller.
- İki katman da tuzaklarken alttakinin Tab beklemesi: yalnızca en yeni tuzak etkindir.
