`edgePath(a, b)`, bir akış kenarı için SVG yol metnini üretir: `a` noktasından satır sonuna doğru çıkıp `b` noktasına
satır başı yönünden varan yumuşak bir kübik Bezier eğrisi. Bir `FlowCanvas` üzerindeki her bağlantının biçimi budur.

## Ne zaman kullanılır

Bir kenarı tuvalle aynı dünya koordinatlarında kendiniz çizerken: özel araç sürüklenirken önizleme çizgisi, vurgulu bir
rota, SVG dışa aktarma. Uç noktaları `portPoint`'ten alın. Olağan düzenlemede kenarları `FlowCanvas` çizer, siz bunu
çağırmazsınız.

## Parametreler ve dönüş değeri

- `a`: başlangıç noktası `{ x, y }` (bir çıkış portu).
- `b`: bitiş noktası `{ x, y }` (bir giriş portu).
- `<path d={...} />` için hazır, `"M0 10C48 10 -48 90 0 90"` gibi bir `d` metni döndürür.

## Nasıl çalışır

Eğri `M a C (a.x + dx, a.y) (b.x - dx, b.y) b` biçimindedir. Tutamaç uzunluğu `dx` en az 48'dir, noktalar arasındaki
yatay mesafenin yarısına kadar büyür; `b`, `a`'nın *gerisinde* kaldığında (önceki bir düğüme dönüş) 160'a kadar daha
da büyür, böylece kenar düğümlerin içinden geçmek yerine dışarıdan kavis yapar. Tutamaçlar hep yataydır; kenarlar
portlara dik gelir.

Saf bir işlevdir: aynı noktalar, aynı metin. Noktalar mantıksal `x` kullanır; sağdan sola sayfada tuval çizimin
tamamını aynaladığından siz bir şeyi ters çevirmezsiniz.

## Örnek

```ts
import { edgePath, portPoint } from "march/flow";

// A path that can be put into <path d={d()} />, redrawn when either node moves.
const d = () => {
  const a = portPoint(flow, "hook.out", "out");
  const b = portPoint(flow, "check.in", "in");
  return a && b ? edgePath(a, b) : "";
};
```

## Sık yapılan hatalar

- Ekran koordinatı (piksel) vermek. Dünya koordinatı kullanın ve yolu tuvalin kenarlarıyla aynı dönüştürülmüş katmana
  koyun.
- Argümanların yerini değiştirmek: eğri simetrik değildir, tutamaç `a`'dan satır sonuna doğru çıkar.
