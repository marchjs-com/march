`clipReveal(el, options)` bir öğeyi, ona bir pencere açarak gösterir: bir noktadan büyüyen daire, düz bir silme (wipe), elmas,
sahne perdesi, jaluzi ya da yuvarlak köşeli kutu. `hide: true` ile pencereyi bunun yerine kapatır. Öğenin kendisi hareket
etmez; yalnızca görünen kısmı (CSS `clip-path`) değişir. Bu yüzden biraz gösterişle belirmesi gereken kartlar, görseller,
paneller ve başlıklar için uygundur.

## Ne zaman kullanılır

- Bir öğeyi tek seferlik açmak ya da gizlemek: **clipReveal**.
- Solma ya da kayma: opacity veya transform anahtar kareleriyle `animate` (tarayıcı için daha ucuz).
- Öğe DOM'a girerken ya da çıkarken göstermek/gizlemek (`<If>`): bir `transition:` daha basittir; ya da `clipReveal`'i kendiniz
  çağırıp bitmesini bekleyin.
- Aynı şekiller sayfalar arasında: `circle`, `curtain`, `blinds`, `wipe` sayfa varyantları (`usePageTransitions` ile kaydedin).
- Yalnızca anahtar kareler ya da tek bir değer: **clipFrames**, **clipAt**.

## Nasıl çalışır

`clipReveal` anahtar kareleri `clipFrames` ile kurar ve `animate` ile oynatır; bu yüzden bir `Playback` döndürür ve küresel
hıza, "hepsini durdur"a ve azaltılmış harekete uyar (azaltılmış harekette animasyon sona atlar).

- Süre varsayılan 700 ms, easing `"in-out"`dur; verdiğiniz her `animate` seçeneği (`duration`, `delay`, `easing`, `fill`,
  `onComplete`...) bunları geçersiz kılar.
- Metin yönü öğeden okunur (`dir` taşıyan en yakın ata, yoksa `<html dir>`); `rtl` vermediyseniz. Bu yüzden `from: "start"` olan
  `"wipe"` sağdan-sola sayfalarda sağdan başlar.
- Şekil anahtarları (`shape`, `origin`, `from`, `count`, `vertical`, `radius`, `rtl`, `hide`) zamanlama seçeneği değildir; motor
  bunları yok sayar.
- Varsayılan `fill` `"none"`dur. Açılış zaten öğe tamamen görünür biterken, **gizleme** kırpmanın kalkmasıyla biter ve öğe yeniden
  görünür; gizlerken `fill: "forwards"` verin (ya da `hidden` ayarlayın).

## Parametreler ve dönüş

- `el`: açılacak ya da gizlenecek öğe.
- `options`: `clipAt` sayfasında anlatılan şekil seçenekleri (`shape`: varsayılan `"circle"`, `"wipe"`, `"diamond"`,
  `"curtain"`, `"blinds"`, `"inset"`), `hide` (boolean) ve herhangi bir animasyon seçeneği.
- Dönüş: `Playback`.

## Örnek

```tsx
import { clipReveal } from "march/motion";

function Gallery(props: { photos: { id: number; src: string }[] }) {
  let $open: number | null = null;

  const show = (id: number, event: MouseEvent) => {
    $open = id;
    const card = event.currentTarget as HTMLElement;
    // Grow a circle from the click position (in % of the card)
    const r = card.getBoundingClientRect();
    clipReveal(card, {
      shape: "circle",
      origin: { x: ((event.clientX - r.left) / r.width) * 100, y: ((event.clientY - r.top) / r.height) * 100 },
      duration: 600,
    });
  };

  return (
    <For each={props.photos} key="id">
      {(p) => <img src={p().src} on:click={(e) => show(p().id, e)} />}
    </For>
  );
}
```

## Sık yapılan hatalar

- `fill: "forwards"` olmadan gizlemek: animasyon bitince öğe yeniden belirir.
- `delay` verip `fill: "backwards"` vermemek: gecikme bitene kadar öğe tamamen görünür.
- `hide: true` kullanıp aynı turda öğeyi kaldırmak: önce `finished`'i bekleyin.
