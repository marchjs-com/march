`shapeMorph`, bir öğenin dış çizgisini bir şekilden diğerine pürüzsüzce değiştirir; örneğin üzerine gelince yıldıza
dönüşen daire avatar ya da seçiliyken altıgene dönüşen düğme. Öğenin `clip-path`'ini `shapePolygon`'dan gelen iki
`polygon()` çizgisi arasında, varsayılan olarak yay yavaşlamasıyla animasyonlar.

## Ne zaman kullanılır

- Siluetini değiştirmesi gereken rozet, avatar, simge kabı ya da süs: **shapeMorph**.
- Animasyonsuz durağan kesim: `clip-path: shapePolygon("star")`.
- Bir öğenin başka bir öğenin kutusundan büyümesi (düğmenin diyaloğa dönüşmesi): `morph`.
- Bir SVG yolunun diğerine dönüşmesi: `morphPath`; küçük simge dönüşümü (oynat → duraklat): `morphIcon`.

## Nasıl çalışır

Şekiller `circle`, `square`, `triangle`, `diamond`, `hexagon`, `star`, `blob` ve `flower`'dır; hepsi aynı sayıda
noktaya (60 ya da `options.points`) sahiptir, bu yüzden her çift ara değerlenebilir.

- Öğe mevcut şeklini `data-m-shape`'te hatırlar; ilk çağrı öğenin tüm kutusundan başlar (kırpılmamış
  öğenin henüz bir çizgisi yoktur); kare bir öğe kare olarak başlar ve sıçrama olmaz. Sonraki çağrılar, dönüşümün ortasında
  bile, ekrandaki çizgiden başlar.
- Bitiş çizgisi hemen satır içi `clip-path`'e yazılır ve animasyon önceki çizgiden ona gider; öğe yeni şekilde biter ve
  orada kalır.
- Dönüşüm sürerken yeniden çağırırsanız son hedefe atlamak yerine ekrandaki mevcut çizgiden devam eder.
- Varsayılan zamanlama 650 ms ve `spring` yavaşlamasıdır; `options` (tüm `animate` seçeneklerini kabul eder:
  `duration`, `easing`, `delay` …) bunu geçersiz kılar. Animasyon hareket motorunda çalışır; genel hız, duraklatma ve
  azaltılmış hareket geçerlidir.

## Parametreler

- `el` — kesilecek öğe.
- `to` — hedef `ShapeName`.
- `options` — animate seçenekleri ve `points` (varsayılan 60). Bir öğe için her çağrıda aynı `points`'i kullanın.

## Dönüş değeri

Dönüşümün `Playback`'i (`await p.finished`, `p.cancel()`).

## Örnek

```tsx
import { shapeMorph, type ShapeName } from "march/motion";

function ShapeBadge(props: { src: string }) {
  let $shape: ShapeName = "circle";
  let el: HTMLElement;
  const go = (s: ShapeName) => { $shape = s; shapeMorph(el, s); };
  return (
    <div class="badge-wrap">
      <img bind:this={el} src={props.src} alt="" class="badge"
        on:pointerenter={() => go("star")} on:pointerleave={() => go("circle")} />
      <p>{$shape}</p>
    </div>
  );
}
```

## Sık yapılan hatalar

- Öğeye `border-radius` verip ilk dönüşümün o yuvarlak çizgiden başlamasını beklemek: tüm kutudan başlar (yarıçap bir
  `clip-path` değildir). İlk çizgi farklı olacaksa aynı nokta sayılı bir `clip-path` poligonunu kendin ver.
- Çağrılar arasında `points` değiştirmek: nokta sayıları uyuşmaz ve tarayıcı dönüşmek yerine sıçrar.
- `clip-path` üzerine ayrıca CSS `transition` koymak: iki sistem aynı özelliği animasyonlar.
