`openLayer(kind, node)`, March'ın **katman yığınında** bir şey göstermenin zorunlu (imperative) yoludur: bir DOM düğümü
verirsin, sayfanın üstüne çizer ve bir `close()` fonksiyonu döndürür. `<Portal layer="…">` bu fonksiyonun bileşen olarak
sarılmış hâlidir; Dialog, Menu, Popover, Tooltip, bildirimler ve komut paleti aynı yığında durur, bu yüzden birbirlerini
tutarlı biçimde sıralar ve engellerler.

## Ne zaman kullanılır

- Kendi kurduğun bir düğümü (bileşendeki JSX değil) sayfanın üstüne koyman gerekiyorsa: bir servis fonksiyonundan bildirim,
  sürükleme önizlemesi, olay işleyicisinden açılan ışık kutusu.
- Bileşen olmayan, dolayısıyla `<Portal>` asacak sahibi bulunmayan kod. (O zaman `close`'u çağırmak da sana düşer.)
- Bileşenlerin içinde `<Portal layer="dialog">` kullan: bileşen gidince kendisi kapanır.
- Hazır diyalog ve menüler için bileşenleri kullan.

## Nasıl çalışır

Her çağrı bir katman yaratır: düğümünü, pointer olaylarını geri veren bir `.m-portal` kutusunun içinde tutan, tüm görünüm
alanını kaplayan sabit bir öğe (`.m-layer`, `data-layer="kind"`); katmanın kendisi tıklamaları sayfaya geçirir. Katmanlar
`<body>`'deki (tam ekran öğesi etkinse onun içindeki, ya da `scope` olarak verdiğin bir `<OverlayScope>` içindeki) katman
köküne (`.m-layers`) eklenir. Sonra yığın yeniden düzenlenir:

- `z-index` açılış sırasını izler, son açılan üsttedir. `toast` daha yüksek bir banttadır, `fx` ve `drag` daha da yüksek;
  bildirimler ve efektler diyalogların üstünde görünür.
- Açık katmanlardan biri **modal** ise (`dialog`, `drawer`, `palette`, `lightbox`) aynı kapsamda en üstteki modalın dışındaki
  her şey ve altındaki katmanlar `inert` olur (bildirimler ve efektler hariç); tıklanamaz, odaklanamaz. Modal kapanınca
  `inert` kalkar.

Dönen `close()` katmanı kaldırır ve yığını yeniden hesaplar. İki kez çağırmak güvenlidir. `openLayer`, düğümün içinde
kurduğun hiçbir şeyi atmaz: onu kendin yap (ya da `createRoot` içinde kur ve `close` içinde at).

## Parametreler

- `kind` (`"popover" | "menu" | "tooltip" | "dialog" | "drawer" | "palette" | "lightbox" | "toast" | "fx" | "drag"`): bandı
  ve katmanın modal olup olmadığını belirler.
- `node` (`Node`): gösterilecek şey. `.m-portal` kutusu (`Portal`'ın yaptığı) olduğu gibi kullanılır; diğer düğümler sarılır.
- `scope` (`HTMLElement | null`, isteğe bağlı): içinde açılacak `<OverlayScope>` öğesi; sayfa için boş bırak.

## Dönüş değeri

`() => void`: katmanı kapatır.

## Örnek

```tsx
import { openLayer } from "march";

// a toast from plain code: no component, so we close it ourselves
export function toast(message: string): void {
  const el = document.createElement("div");
  el.setAttribute("role", "status");
  el.textContent = message;
  const close = openLayer("toast", el);
  setTimeout(close, 3000);
}

toast("Saved");
```

## Sık yapılan hatalar

- `close`'u hiç çağırmamak: katman kalır (modalsa sayfa inert kalır).
- Kapatma yolu ve odak yönetimi olmadan `dialog` açmak: sayfa kilitlenir. Dialog bileşenini kullan.
- Düğümü bileşen ya da kök dışında JSX ile kurmak: bağlamalarına sahip çıkan yoktur, kimse onları atmaz ve bileşenin bağlamı
  yoktur; bileşen içinde `<Portal>` kullan ya da `createRoot` içinde kur.
