`drawPath(targets, options)` SVG çizgilerini bir kalem iz sürüyormuş gibi çizer: kendi kendine yazılan bir imza, çerçevesi
çizilerek beliren bir simge, büyüyen bir grafik çizgisi. `path`, `line`, `polyline`, `polygon`, `circle`, `rect` ve `ellipse`
öğelerinde çalışır ve bir motor `Playback`'i döndürür; yani küresel hız, "hepsini durdur" ve azaltılmış hareket geçerlidir.
Şeklin uzunluğunu ölçmesine gerek yoktur.

## Ne zaman kullanılır

- Beliren bir çizgi çizim (logo hatları, onay işareti, güzergah çizgisi): **drawPath**.
- Bir yolun başka bir yola dönüşmesi: `morphPath` (aynı modül). Bir öğenin yol boyunca ilerlemesi: `followPath`.
- Bir çizgiyi silmek: `{ from: 1, to: 0 }` ile **drawPath**.
- Bir SVG öğesinde solma ya da dönüşüm: **animate**.

## Nasıl çalışır

Püf noktası çizgi tireleridir (stroke dash). Her öğe için `drawPath` `pathLength="1"` yazar (gerçek boyu ne olursa olsun tüm
çizginin uzunluğu artık 1'dir), `stroke-dasharray: 1 1` (çizgi uzunluğunda bir tire, sonra çizgi uzunluğunda bir boşluk) ayarlar
ve `stroke-dashoffset` değerini `1 - from`'dan `1 - to`'ya animasyonlar. Ofset 1 iken tire şeklin dışına itilmiştir (hiçbir şey
görünmez); 0 iken tüm çizgi görünür.

Yalnızca çizgiler (stroke) çizilir: öğenin `stroke` rengi ve `stroke-width`'i olmalıdır; dolgu etkilenmez, bu yüzden saf çizim için
`fill="none"` kullanın. `pathLength` üzerine yazıldığı için kendi verdiğiniz `pathLength`'e güvenmeyin.

## Parametreler

- `targets`: bir öğe, bir liste (`NodeList`, dizi, `HTMLCollection`) ya da CSS seçici metni (`options.root` ile çözülür, varsayılan belge).
- `options` (`DrawOptions`): `from` (varsayılan 0) ve `to` (varsayılan 1) başlangıç ve bitişte çizilen kesirdir; ek olarak herhangi bir
  `animate` seçeneği. Varsayılanlar: `duration` 900 ms, `easing` `"in-out"`, `fill: "forwards"`. Birkaç çizgiyi art arda çizmek için
  `stagger` kullanın.

## Dönüş değeri

`Playback`.

## Örnek

```tsx
import { drawPath } from "march/motion";

function Signature() {
  let svg!: SVGSVGElement;

  // Draw the strokes one after another when the button is pressed
  const write = () => drawPath(svg.querySelectorAll("path"), { duration: 1200, stagger: 150 });

  return (
    <div>
      <svg bind:this={svg} viewBox="0 0 200 60" fill="none" stroke="currentColor" stroke-width="3">
        <path d="M10 40 C 30 0, 50 60, 70 20" />
        <path d="M90 40 L 190 40" />
      </svg>
      <button on:click={write}>Write</button>
    </div>
  );
}
```

## Sık yapılan hatalar

- `stroke` (`stroke="currentColor"`) vermeyi unutmak: çizilecek bir şey olmaz.
- Kesikli çizgi beklemek: `drawPath` çizdiği öğelerin `stroke-dasharray` değerini devralır.
- Dolgulu bir şekli çizip dolgunun çizgiyi izlemesini beklemek: dolgu her zaman tamamen görünür.
