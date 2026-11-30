`NODE_W`, bir `FlowCanvas` üzerindeki her düğümün genişliğidir: 232 dünya birimi. Düğüm genişliği ölçülmez, sabittir;
böylece tuval, mini harita ve yerleşim DOM'a sormadan yerleştirme yapabilir.

## Ne zaman kullanılır

Uygulama kodu çoğu zaman buna ihtiyaç duymaz: `FlowCanvas` ve `Minimap` zaten kullanır. Akışın dünya koordinatlarında
kendi geometrinizi hesaplarken okuyun:

- bir düğümün yanında duran özel katman ya da araç çubuğu (`node.x() + NODE_W`);
- elle yazılmış yerleşim ya da "seçili düğümün yanına ekle" komutu;
- bir çıkış portunun yerini hesaplayan testler. Portlar için `portPoint` daha uygundur.

Aynı sayı `FLOW_NODE.width` olarak da bulunur.

## Nasıl çalışır

Dünya birimleri akışın kendi koordinatlarıdır (kayıtlı JSON'daki `x` ve `y`); tuval bunları yakınlaştırmayla (0,25 ile
2,5 arası) ölçekler. `x` mantıksaldır: satır sonuna doğru artar, bu yüzden sağdan sola sayfada çizim aynalanır;
düğümün çıkış portları `x + NODE_W`, giriş portları `x` konumundadır. Yükseklik port ve alan sayısına göre değiştiği için
ölçülür ve düğüm başına `NodeState.h` içinde tutulur; genişlik tek sabittir.

## Örnek

```ts
import { NODE_W, createFlow } from "march/flow";

const flow = createFlow({ types });
const first = flow.nodes()[0]!;

// Add the next node to the right of the first, one gap (96 units) away.
flow.addNode("mail", first.x() + NODE_W + 96, first.y());
```

## Sık yapılan hatalar

- Piksel cinsinden ekran boyutu sanmak. Dünya birimidir; piksel için `flow.viewport().zoom` ile çarpın.
- Sayıyı içe aktarmak yerine kendi kodunuza 232 yazmak.
