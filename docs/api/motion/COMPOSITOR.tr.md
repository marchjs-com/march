`COMPOSITOR`, tarayıcının yerleşim (layout) ya da boyamayı (paint) yeniden yapmadan compositor iş parçacığında
animasyonlayabildiği CSS özellik adlarının bir `Set`'idir: `transform`, `opacity`, `translate`, `scale`, `rotate`, `filter` ve
`backdrop-filter` (`backdropFilter` olarak da yazılır). Hareket motoru bunu iki iş için kullanır; okuyabilmeniz ya da
genişletebilmeniz için dışa aktarılmıştır.

Motorun içsel bir yapı taşıdır. Uygulama kodunda ihtiyacınız yoktur: animasyonlarken bu özellikleri tercih etmeniz yeterlidir.

## Neden önemli

Compositor özelliklerinin animasyonları, ana iş parçacığı meşgulken bile (ayrıştırma, uzun bir betik, ağır bir render) akıcı
çalışır; çünkü her kareyi tarayıcının compositor'ı kendisi çizer. `width`, `height`, `top`, `left`, `margin` ya da renk
animasyonları her karede ana iş parçacığında yerleşim ya da boyama zorlar ve takılma olasılığı daha yüksektir.

## Motor bunu nasıl kullanır

- **Uyarı**: `animate`, kümede olmayan bir DOM özelliğini oynattığında motor özellik başına yalnızca geliştirme kipinde bir uyarı
  yazar (`motion: "width" is not compositor-only; prefer transform / opacity / filter`). Özel özellikler (`--x`) muaftır.
- **`will-change` ipuçları**: kümedeki bir özelliğin animasyonu sürerken motor onu öğenin `will-change` değerine ekler ve o
  özelliğin son animasyonu bitince kaldırır. Küme dışındaki özelliklere ipucu verilmez.

Adlar kebab-case (`backdrop-filter`) karşılaştırılır; ama iki yazım da listededir.

## Örnek

```ts
import { COMPOSITOR } from "march/motion";

// Check before animating a property you receive from outside
function isSmooth(prop: string) {
  return COMPOSITOR.has(prop);
}

isSmooth("transform"); // true
isSmooth("height");    // false: prefer transform: scaleY(...) when you can

// A project that animates `clip-path` on purpose can silence the hint and get will-change for it
COMPOSITOR.add("clip-path");
```

## Sık yapılan hatalar

- Kümeye bir özellik ekleyip onun compositor dostu olmasını beklemek: küme yalnızca uyarıyı ve `will-change` ipucunu belirler;
  tarayıcının boyama biçimini değiştirmez.
- Uyarıyı uzun listelerde görmezden gelmek: yüz satırın `height` animasyonu tam olarak uyarının hedeflediği durumdur.
