`zoomIn(el, options?)` her karakteri üç kat büyüklükten yerine küçülterek ve aynı anda soldurarak içeri getirir; metin
izleyiciye yakından sayfaya iniyor gibi görünür. Kısa, iri başlıklar için uygundur.

## Ne zaman kullanılır

- Her harfin yerine "oturması" gereken vurucu bir başlık: **zoomIn**.
- Küçük bir aşımla beliren harfler: `pop`. Alttan yükselen harfler: `rise`.
- Hiçbir maliyeti olmayan sade bir solma: `fade`.

## Nasıl çalışır

Metin karakterlere (grapheme) bölünür. Her biri `transform`'u `scale(3)`'ten `scale(1)`'e, `opacity`'yi 0'dan 1'e
götürür; yani kompozitörde çalışır. Her karakter kendi merkezi etrafında ölçeklenir; bu yüzden başlangıçta komşular
bir an üst üste biner: görünüm budur.

- Varsayılanlar: karakter başına `duration` 600 ms, `easing` `"expo"` (hızlı başlar, yumuşak oturur), karakterler arası
  `stagger` 30 ms; 20 harflik başlık toplamda yaklaşık 1,2 sn sürer.
- Seçenekler: `by` (`"word"` tüm kelimeleri yakınlaştırır), `from` (`"center"` ortadan dışa doğru indirir), `delay`,
  `out`, `iterations`, `keep`, `essential`.
- Sonunda düz metin geri konur (`keep: false`). `out: true` çıkış olarak oynatır: karakterler 3 kata büyüyüp solar ve
  `stop()`'a kadar gizli kalır.
- Ekran okuyucular gerçek metni gizli bir kopyadan okur; canlanan karakterler `aria-hidden`'dır.
- Azaltılmış harekette bitiş durumuna atlar.

## Dönüş değeri

`playback`, `split`, `finished`, `replay()` ve `stop()` içeren bir `TextAnimation`.

## Örnek

```tsx
import { zoomIn } from "march/motion/text";

function Launch() {
  let title!: HTMLElement;

  // Replay the entrance on every click; the previous run is stopped automatically
  const replay = () => zoomIn(title, { from: "center", stagger: 40 });

  return (
    <section>
      <h1 bind:this={title}>3, 2, 1, fırlatıyoruz</h1>
      <button on:click={replay}>Yeniden oynat</button>
    </section>
  );
}
```

## Sık yapılan hatalar

- Uzun bir paragrafı yakınlaştırmak: üç katlı karakterler üst üste binip lekeye döner; başlıklarda kullanın.
- Animasyon oynarken metni bir sinyalle değiştirmek: önce `stop()` çağırın, sonra metni güncelleyin.
- `overflow: hidden` ve dar dolgulu bir kapta kullanmak: iri başlangıç boyutu kenarlarda kırpılır.
