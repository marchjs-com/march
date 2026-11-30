`place(anchor, panel, placement, gap)`, kayan bir panelin (menü, açılır liste, ipucu, popover) onu açan öğenin
yanında nereye oturacağını hesaplar ve oraya koymak için `top` ve `left` değerlerini döndürür. İşin ince yanlarını da
yapar: yer yoksa öbür tarafa dönmek ve paneli görünür pencerenin içinde tutmak. March'ın menüleri, ipuçları ve
popover'ları onunla konumlanır; kendi kayan panelini yaparken sen de kullanırsın.

## Ne zaman kullanılır

- Kendi kayan öğeni bir tetikleyiciye göre konumlandırmak.
- Senin için yerleştirilen, çevrilen, dışarı basınca ve Escape ile kapanan, Portal içinde hazır bir kayan panel: aynı
  modüldeki `floating()` ya da **Popover**, **Menu**, **Tooltip** bileşenleri. Onlar `place`'i çağırır.
- İmleci ya da bir seçimi izleyen panel: `anchor` olarak bir `virtualAnchor` ver.
- Bir şeyi sayfa akışı içinde göstermek: sıradan CSS; `place` sabit konumlu katmanlar içindir.

## Nasıl çalışır

Çıpayı (`getBoundingClientRect`) ve paneli (yerleşmiş boyutu; giriş animasyonunun ölçeklediği boyut değil) ölçer ve
görünüm penceresi pikselinde **sabit** (fixed) bir konum hesaplar.

- `placement` `taraf-hizalama` biçimindedir: `bottom-start` (altta, sol kenarlar hizalı), `bottom-end`, `top-start`,
  `top-end` ya da yalnızca `top` / `bottom` (ortalı). `right-start` ve `left-start` paneli çıpanın yanına, üstü çıpanın
  üstüyle aynı hizada koyar (alt menüler, dikey araç çubukları).
- **Çevirme**: altta olması istenen panel, altta taşacaksa ve üstte yer varsa üste geçer; üstteki de aynı şekilde alta
  geçer. Yan paneller pencereden çıkacaksa taraf değiştirir.
- **Sıkıştırma**: son `left`, paneli pencere kenarlarından en az 8 px içeride tutar.
- `-start` ve `-end` yerleşimlerinde `min-width` çıpanın genişliğidir; açılır liste düğmesinden dar olmaz. Ortalı ve
  yan yerleşimlerde `null` döner.
- Bir `OverlayScope` içinde (kendi kutusu olan önizleme ya da panel) konum o kutuya göredir ve panel onun içinde kalır.
- Pencere kutusu, klasik kaydırma çubuğu hariç görünür alandır.

Fonksiyon saf bir ölçümdür; hiçbir şeyi taşımaz. Sonucu stil olarak sen uygularsın.

## Parametreler

- `anchor` — yerleştirmenin dayandığı öğe (ya da sanal çıpa).
- `panel` — kayan öğe; ölçülebilsin diye DOM'da olmalı. `null` ya da ölçülemezse boyutu sıfır sayılır.
- `placement` — yukarıdaki değerlerden biri; varsayılan `"bottom-start"`.
- `gap` — çıpa ile panel arasındaki piksel (varsayılan 6).

## Dönüş değeri

`{ top: string, left: string, "min-width"?: string | null }`: `px` cinsinden CSS değerleri. Stil nesnesi olarak kullan.
Satır içi stil özniteliğini yasaklayan bir CSP varsa bunları metin olarak değil stil nesnesi (CSSOM) ile ata.

## Örnek

```tsx
import { place } from "march/ui";

function HelpTip(props: { text: string }) {
  let $open = false;
  let trigger!: HTMLElement, tip!: HTMLElement;
  const show = () => {
    $open = true;
    // measure after the panel is in the DOM
    requestAnimationFrame(() => Object.assign(tip.style, { position: "fixed", ...place(trigger, tip, "top") }));
  };
  return <span>
    <button ref={trigger} type="button" on:mouseenter={show} on:mouseleave={() => { $open = false; }}>?</button>
    <If when={$open}><div ref={tip} role="tooltip" class="tip">{props.text}</div></If>
  </span>;
}
```

## Sık yapılan hatalar

- Panel DOM'a girmeden (ya da `display: none` iken) çağırmak: boyutu sıfır olur ve çevirme yanlış çalışır. Çizildikten
  sonra, ayrıca yeniden boyutlandırma ve kaydırmada yeniden yerleştir.
- Sonuç için `position: absolute` kullanmak: sayılar görünüm penceresi koordinatlarıdır, `position: fixed` ister.
- Kendiliğinden güncellenmesini beklemek: sayıları bir kez döndürür; çıpa ya da pencere değişince yeniden çalıştır.
