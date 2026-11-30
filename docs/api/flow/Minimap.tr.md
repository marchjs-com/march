`Minimap`, bir `FlowCanvas`'ın köşesindeki küçük genel bakış haritasıdır: her düğüm türünün renginde küçük bir blok,
şu an baktığınız tahta bölümü ise bir çerçeve olarak çizilir. Üzerine tıklayarak ya da sürükleyerek oraya atlarsınız.
`FlowCanvas` zaten bir tane gösterir; bu, özel yerleşimler için parçanın kendisidir.

## Ne zaman kullanılır

- Hiçbir şey yapmayın: `minimap={false}` vermedikçe `FlowCanvas` bunu içerir.
- Kendi tuval çerçevenizi çiziyorsanız ya da tuval `minimap={false}` iken genel bakışı başka yerde (yan panel, alt çubuk)
  istiyorsanız doğrudan kullanın.

## Prop'lar

- `flow` (zorunlu): düğümlerini ve görünümünü çizdiği `FlowStore`.
- `size` (zorunlu): tuvalin piksel boyutunu döndüren işlev, `() => ({ w, h })`. "Görünen alan" çerçevesinin ne kadar
  büyük olacağını belirler. Mini harita bunu bilemeyeceği için tuval elemanından (örneğin `observeSize` ile) okuyun.
- `label`: erişilebilir adı döndüren işlev; varsayılan "Minimap: click to move the view".

## Nasıl çalışır

Harita sabit 168 x 112 boyutunda bir SVG'dir. Dünya kutusu, çizimin sınırlarının görünen alanla birleşimi artı 40
birimlik boşluktur ve sığacak şekilde ölçeklenir; bloklar `rect` elemanlarıdır, düğüm türünün rengi ve çalışma durumuyla
(`is-running`, `is-error` …) `m-flow-mm-*` sınıfları üzerinden renklenir. Çerçeve `flow.viewport`'u izler. Fareye
basmak görünümü tıklanan nokta ortada kalacak şekilde taşır; sürüklemek taşımaya devam eder. Tekerlek altındaki tuvali
yakınlaştırmaz. Sağdan sola sayfalarda aynalanır. `img` rolüyle odaklanabilir (`tabindex="0"`).

Her şey sinyallerden hesaplanır; düğümler taşındığında ya da görünüm kaydığında ek kod gerekmeden güncellenir.

## Örnek

```tsx
import { createFlow, FlowCanvas, Minimap } from "march/flow";

const flow = createFlow({ types });
let $size = { w: 800, h: 480 }; // update from your own size observer

<div class="stage">
  <FlowCanvas flow={flow} minimap={false} />
  <aside class="overview">
    <Minimap flow={flow} size={() => $size} label={() => "Overview"} />
  </aside>
</div>
```

## Sık yapılan hatalar

- Gerçek tuvalle uyuşmayan sabit bir `size` vermek: çerçeve yanlış görünen alanı gösterir.
- Hem tuvalin kendi mini haritasını hem sizinkini göstermek; tuvalde `minimap={false}` verin.
- Klavyeyle kaydırma beklemek: harita odak alır ama görünümü tuvalin kendi ok tuşları kaydırır.
