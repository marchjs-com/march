`followPath(el, path, options)`, bir öğeyi SVG yolu boyunca hareket ettirir: haritadaki yol üzerinde bir nokta, eğri
boyunca bir uçak, grafik çizgisi üzerinde bir işaretçi. Her karede yoldan o anki ilerlemedeki nokta ve yönü ister ve
öğeyi oraya yerleştirir; isteğe bağlı olarak öğeyi gidiş yönüne çevirir ve arkasında bir iz çizer.

## Ne zaman kullanılır

- Düz bir `transform` keyframe'inin anlatamayacağı, eğri boyunca hareket için.
- "Rota boyunca ilerleme" etkisi için; yolun yalnızca bir kısmını gezmek için `from` ve `to` kullanın.
- Yolun kendisini çizmek (beliren bir çizgi) için `drawPath()`, bir şekli diğerine dönüştürmek için `morphPath()`.
  İkisi de aynı SVG ailesindendir ve bir `timeline()` içinde `followPath` ile birlikte çalışabilir.

## Nasıl çalışır

Yol bir kez okunur: bir `d` dizesi ya da `d` özelliği çağrı anında okunan bir path öğesi. Düzleştirilip ölçülür; bu
yüzden 0 ile 1 arasındaki `p` ilerlemesi yol boyunca bir mesafeye karşılık gelir (parametreye değil uzunluğa göre,
dolayısıyla eğrilerde hız eşittir). Ardından `animateValue(from, to, …)` motor saatinde çalışır ve her karede `p` ile
bir yerleştirme fonksiyonu çağırır; böylece genel hız, "hepsini duraklat" ve azaltılmış hareket uygulanır. Öğe, oynatma
başlamadan önce hemen `from` konumuna yerleştirilir.

Yerleştirme biçimi öğeye göre değişir:

- **SVG öğesi**: `transform` özelliği, SVG'nin kullanıcı birimlerinde `translate(x y)` ve `rotate(r)` olarak yazılır.
- **HTML öğesi**: `style.transform`, `translate(xpx, ypx)` ve `rotate(rdeg)` olarak yazılır. Koordinatlar öğenin
  `offsetParent`'ına göredir; yolu o koordinat uzayında çizin ve öğeyi ebeveynin sol üstüne yerleştirin (örneğin
  `position: absolute; left: 0; top: 0`). Bu, öğedeki diğer `transform` değerlerinin yerini alır.

Dönüş `angle` kadardır; `rotate` true ise yolun teğeti de eklenir. `trail` verilirse çizgi öğesi `pathLength=1` ve bir
kesik çizgi deseni alır, dash offset'i ilerlemeyi izler; böylece çizgi öğeye kadar çizilir.

## Parametreler

- `el` (`Element`): hareket edecek öğe.
- `path` (`string | Element`): bir `d` dizesi ya da `<path>` öğesi. Tek ve sürekli bir alt yol kullanın: birden çok
  alt yol varsa düz sıçramalarla birleştirilir.
- `options`: tüm `animate()` zamanlama seçenekleri (`duration` varsayılan 2000, `easing` varsayılan `"in-out"`,
  `iterations`, `delay`, `onComplete`, …) ve ek olarak:
  - `rotate` (boolean, varsayılan false): teğetle birlikte dön.
  - `angle` (derece, varsayılan 0): ek dönüş; örneğin yukarı bakan çizilmiş bir ok için 90.
  - `from`, `to` (0..1, varsayılanlar 0 ve 1): yolun gezilecek kısmı.
  - `trail` (`Element`): aynı rota üzerindeki bir path, line ya da polyline; öğeye kadar çizilir.

## Dönüş değeri

Bir `Playback`.

## Örnek

```ts
import { followPath } from "march/motion";

const route = "M20 120 C 80 20, 160 20, 220 120 S 360 220, 420 100";
const svg = document.querySelector("svg")!;
const plane = svg.querySelector<SVGGElement>("#plane")!;
const trail = svg.querySelector<SVGPathElement>("#route-line")!; // same `d` as `route`, stroke only

// The plane flies the route, always pointing along it, leaving a line behind
const flight = followPath(plane, route, { rotate: true, angle: 0, trail, duration: 3000, easing: "linear" });
await flight.finished;
```

## Sık yapılan hatalar

- `offsetParent`'ının başlangıcına yerleştirilmemiş bir HTML öğesi kullanmak: translate öğenin doğal konumuna eklenir
  ve başka bir yere iner.
- Birden çok `M` komutu olan yolu ayrı etaplar sanmak: zincirlenirler.
- Animasyon sırasında öğeye kendi `transform` değerinizi yazmak: `followPath` onu her karede ezer.
