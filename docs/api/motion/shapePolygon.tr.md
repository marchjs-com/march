`shapePolygon`, adlandırılmış bir şeklin CSS `polygon(...)` dış çizgisini döndürür; böylece bir öğeyi `clip-path` ile o
şekle kesebilirsiniz. `circle`, `square`, `triangle`, `diamond`, `hexagon`, `star`, `blob` ve `flower` desteklenir. Her
şekil merkezin çevresinde aynı açılarda, aynı sayıda noktayla örneklenir; bu da herhangi bir şeklin diğerine pürüzsüz
dönüşmesini sağlar: tarayıcı iki `polygon()` değerini ancak nokta sayıları aynıysa nokta nokta ara değerler.

## Ne zaman kullanılır

- Bir avatarı, küçük resmi ya da süsü yıldız, altıgen ya da lekeye durağan olarak kırpmak: `clip-path:
  shapePolygon("hexagon")`.
- Bir şekilden diğerine animasyonlu değişim: `shapeMorph(el, "star")`; bu fonksiyonu sizin yerinize kullanır.
- Listede olmayan şekil: aynı nokta sayısıyla kendi `polygon()`'unuzu yazın ya da `morphPath` ile SVG yolu kullanın.

## Nasıl çalışır

`n` noktanın her biri için (varsayılan 60) fonksiyon merkez çevresinde üstten başlayarak yürür, şekle o açıdaki
yarıçapı sorar ve noktayı öğe kutusunun yüzdesi olarak yazar (merkez %50 %50'dir, 1 yarıçap %50'ye ulaşır). Sonuç
öğeyle birlikte ölçeklenir ve birim gerektirmez. `circle` her açıda 1 yarıçaplıdır; `square` ve `diamond` düz kenarlı
şekillerdir (kare, kutuyu doldursun diye 1,3 ile ölçeklenir); `triangle` ve `hexagon`
düzgün çokgenlerdir; `star`, iç yarıçapı %45 olan beş köşeli yıldızdır; `blob` yumuşak düzensiz bir çizgidir;
`flower` üç yuvarlak yapraklıdır. Bilinmeyen ad daireye düşer.

## Parametreler

- `shape` — yukarıdaki `ShapeName` değerlerinden biri.
- `n` — nokta sayısı, varsayılan 60. Aralarında dönüştürmek istediğiniz şekillerde aynı `n`'i kullanın.

## Dönüş değeri

`polygon(50% 0%, 53.14% 0.2%, …)` gibi, `clip-path`'e hazır bir dize.

## Örnek

```tsx
import { shapePolygon } from "march/motion";

function Avatar(props: { src: string }) {
  // the photo is cut into a hexagon; no extra markup or SVG mask
  return <img src={props.src} alt="" style={{ width: "96px", height: "96px", clipPath: shapePolygon("hexagon") }} />;
}
```

## Sık yapılan hatalar

- Nokta sayılarını karıştırmak: `shapePolygon("star", 60)` ile `shapePolygon("circle", 30)` dönüşemez; tarayıcı
  aralarında atlar.
- Gölge gibi taşan içeriği olan öğede kullanmak: `clip-path` kutunun dışındaki gölgeleri ve dış çizgileri de kırpar.
- Kare olmayan öğenin şeklin oranlarını koruyacağını beklemek: yüzdeler kutuyu izler; geniş kutu şekli gerer.
