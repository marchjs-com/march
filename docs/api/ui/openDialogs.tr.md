`openDialogs()` şu anda kaç pencere çerçevesinin açık olduğunu döndürür: her `<Dialog>`, `<Drawer>` ve `openDialog()`,
`openDrawer()`, `confirm()`, `prompt()` ya da `askReason()` ile açılmış her pencere, kipli olsun olmasın. Açılır
pencereler, menüler, ipuçları ve bildirimler sayılmaz.

## Ne zaman kullanılır

- Bir pencere açıkken çalışmaması gereken genel bir klavye kısayolu (ör. kullanıcı bir prompt'a yazarken sayfa
  aramasına odaklanan `/`).
- Gezinmeden ya da kendiliğinden başka bir pencere göstermeden önce bir koruma ("Yenilikler penceresini yalnızca başka
  bir şey açık değilse göster").
- Bir akışın arkada pencere bırakmadığını denetleyen testler.

## Nasıl çalışır

Pencere çerçevelerinin açıkken kaydolduğu ortak yığının uzunluğunu okur. Yığın düz bir dizidir, **sinyal değildir**:
`openDialogs()` o anki sayıyı verir; onu okuyan bir JSX bağı ya da etki, bir pencere açılıp kapanınca güncellenmez.
Bağın içinde değil, olay işleyicilerinde ve denetimlerde çağır.

## Dönüş değeri

`number`: açık pencere yoksa `0`.

## Örnek

```tsx
import { openDialogs } from "march/ui";

// a page-wide shortcut that stays quiet while any dialog is open
function installSearchShortcut(focusSearch: () => void): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "/" || openDialogs() > 0) return;
    e.preventDefault();
    focusSearch();
  };
  document.addEventListener("keydown", onKey);
  return () => document.removeEventListener("keydown", onKey);
}
```

## Sık yapılan hatalar

- `<If when={openDialogs() > 0}>` yazmak: bir kez hesaplanır ve hiç değişmez. Arayüzün pencerelere tepki vermesi
  gerekiyorsa kendi sinyalini tut.
- *Kendi* pencerenin açık olup olmadığını bununla anlamaya çalışmak: bunu kendi `open` sinyalinde ya da bekleyen sözde
  tut.
