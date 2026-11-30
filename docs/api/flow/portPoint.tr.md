`portPoint(flow, ref, side)`, bir portun merkezini dünya koordinatlarında döndürür: bir kenarın tam başlaması ya da
bitmesi gereken nokta. Tuval `"hook.out"` için çizgiyi nereye çekeceğini böyle bilir; siz de aynı noktada kendi çizgi
ya da katmanlarınızı çizebilirsiniz.

## Ne zaman kullanılır

- Belirli bir porta bağlı özel kenar, işaret ya da ipucu çizerken.
- Testte konum denetlerken: "taşımadan sonra `hook`'un çıkışı doğru yerde mi?".
- İki port arasındaki SVG yolunu kendiniz kurmak için `edgePath` ile birlikte.

Yalnızca düğümün dikdörtgeni gerekiyorsa `boundsOf` kullanın.

## Parametreler ve dönüş değeri

- `flow`: düğümü tutan `FlowStore`.
- `ref`: `"düğüm.port"`, örneğin `"hook.out"`.
- `side`: giriş portu için `"in"`, çıkış portu için `"out"`. Düğüm türünün hangi listesinde aranacağını ve noktanın
  düğümün hangi kenarında olacağını belirler.
- Dünya biriminde `{ x, y }` döndürür; düğüm yoksa ya da türü o portu o tarafta tanımlamıyorsa `null`. `x` mantıksaldır: satır sonuna doğru artar, bu yüzden
  tuval sağdan sola sayfalarda aynalar.

Konum: `x`, girişlerde düğümün `x` değeri, çıkışlarda `x + NODE_W`; `y` ise `node.y + NODE_HEAD + index * PORT_ROW +
PORT_ROW / 2`. Türün tanımlamadığı bir port adı `null` verir; çizmeden önce sonucu denetle.

## Nasıl çalışır

`node.x()` ve `node.y()` (sinyaller) okur; bu yüzden bir `effect` ya da reaktif çocuğun içinde düğüm sürüklenirken
sonuç güncellenir. Dışarıda çağırırsanız güncel değeri bir kez verir.

## Örnek

```ts
import { portPoint, edgePath } from "march/flow";

// A straight preview line from one port to another, drawn in your own SVG layer.
const a = portPoint(flow, "hook.out", "out");
const b = portPoint(flow, "check.in", "in");
if (a && b) {
  const d = edgePath(a, b); // "M…C…" for <path d={d} />
}
```

## Sık yapılan hatalar

- Porta yanlış `side` vermek: `"hook.out"` ile `"in"` girişlerde arar, bulamaz ve `null` döndürür.
- Sonucu ekran pikseli sanmak. Görünüm (`zoom`, `x`, `y`) ile çevirin ya da tuvalin kendi `flow.view` işlevlerini
  kullanın.
