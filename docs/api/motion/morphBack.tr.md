`morphBack(from, to, options?)`, `morph`'un tersidir: ekranda olan bir eleman (diyalog, sayfa, ayrıntı paneli) başka bir
elemanın (geldiği düğmenin) kutusuna küçülür ve o eleman yeniden gösterilir. `morph`'un açtığını kapatırken çağır; böylece
panel yok olmak yerine geldiği yere uçarak döner.

## Ne zaman kullanılır

- **morph** ile açılmış bir paneli kapatmak: iki eleman yer değiştirmiş olarak **morphBack**.
- `morph` ile açılmamış bir paneli bir denetime doğru kapatmak: o da olur; DOM'da iki eleman olması yeter.
- Kapanışta düz bir solma ya da kayma: **animate**.

## Nasıl çalışır

`from` şu an görünen elemandır; `to` içine küçüldüğü elemandır. Animasyon başlarken `to` gizlenir (`visibility: hidden`),
yani ikisinden yalnızca biri görünür; sonunda `to` yeniden gösterilir. Animasyon, `morph`'un `"clip"` ya da `"scale"` kare
çiftinin geriye oynatılmasıdır: `from`, `to`'nun kutusuna küçülür, köşe yarıçapı ve arka plan rengi `to`'ya doğru
geçer ve clip kipinde alt öğeleri sürenin ilk %35'inde söner. Varsayılanlar `duration: 420`, `easing: "in-out"`,
`fill: "forwards"`.

Küçülmüş son durum, senin `finished` işleyicilerin çalışana kadar tutulur; sonra morph'un `from`'a koyduğu her etki ve
satır içi stil kaldırılır. Böylece `from`'u gizlemek ya da kaldırmak için bir an kalır, yalnızca gizlediğin bir `from` bir
sonraki açılışta temiz başlar. Bu sürerken iki elemandan birinde daha yeni bir morph başlarsa bu iptal edilir (durum
`"idle"`) ve `finished`'ı çözülür.

## Parametreler

- `from` - gösterilen ve küçülen eleman.
- `to` - kutusuna küçüleceği eleman; kendi yerinde ve yerleşimde olmalı (`display: none` değil).
- `options` - `morph` ile aynı: `mode` (`"clip"` varsayılan ya da `"scale"`), `fadeContent` ve `animate`'in kabul ettiği her
  şey. `hideSource` burada kullanılmaz.

## Dönüş değeri

Bir `Playback`; `autoplay: false` değilse oynar. `from`'u kaldırmadan ya da gizlemeden önce `finished`'ı bekle.

## Örnek

```tsx
import { morph, morphBack, nextFrame } from "march/motion";

function Gallery(props: { photos: { id: number; src: string }[] }) {
  let $openId: number | null = null;
  let thumb: HTMLElement | undefined;
  let big: HTMLElement | undefined;

  const show = (id: number, el: HTMLElement) => {
    thumb = el;
    $openId = id;
    // scale mode: the same picture moves and scales from the thumbnail to the large view
    nextFrame(() => morph(thumb!, big!, { mode: "scale" }));
  };
  const hide = async () => {
    await morphBack(big!, thumb!, { mode: "scale" });
    $openId = null;
  };

  return <div class="gallery">
    <For each={props.photos} key="id">{(p) =>
      <img src={p().src} on:click={(e) => show(p().id, e.currentTarget as HTMLElement)} />}
    </For>
    <If when={$openId !== null}>
      <img class="lightbox" ref={(el) => { big = el; }} src={props.photos.find((p) => p.id === $openId)?.src}
           on:click={hide} />
    </If>
  </div>;
}
```

## Sık yapılan hatalar

- `from`'u animasyon bitmeden kaldırmak: panel yolun ortasında kaybolur. `await` sonrasında kaldır.
- Argümanları açılıştaki sırayla vermek (`morphBack(button, dialog)`): ilk argüman küçülen elemandır.
- Açarken ve kapatırken farklı `mode` kullanmak: hareketin kendini yansıtması için ikisine de aynı `mode`'u ver.
