`FLOW_NODE`, üç düğüm geometri sayısını tek nesnede toplar: `{ width: 232, head: 44, row: 26 }`, dünya biriminde.
`NODE_W`, `NODE_HEAD` ve `PORT_ROW` ile aynı değerlerdir; düğümleri elle yerleştiren kod için gruplanmıştır.

## Ne zaman kullanılır

- Düğüm genişliğine (`width`) ve portların yerine ihtiyaç duyan özel yerleşim ya da "sıradaki düğümü yerleştir"
  yardımcısında.
- Tuvalin geometrisini yeniden üretmesi gereken test ya da dışa aktarıcıda: başlık yüksekliği (`head`) ve bir port satırı
  (`row`).
- Bir düğümün portunu izleyen katmanda.

Yalnızca tek bir sayıya ihtiyacınız varsa adlandırılmış sabitleri tercih edin. Belirli bir portun konumu için, üçünü de
zaten uygulayan `portPoint`'i kullanın.

## Nasıl çalışır

Sabit değerli düz bir nesnedir; reaktif değildir ve düğümlerin görünümünü değiştirmek için değiştirilemez (stil dosyası
aynı sayıların etrafında yazılmıştır). `i`. portun merkezi `y + head + i * row + row / 2`'dir; çıkış portu `x + width`
konumundadır. Düğüm yüksekliği burada yoktur, çünkü port ve alanlara bağlıdır: `node.h()` üzerinden okuyun.

## Örnek

```ts
import { FLOW_NODE } from "march/flow";

// Height of the port area of a node type with three outputs.
const portArea = (outputs: number) => FLOW_NODE.head + outputs * FLOW_NODE.row;

// A node's output edge x position.
const rightEdge = (x: number) => x + FLOW_NODE.width;
```

## Sık yapılan hatalar

- Nesneyi değiştirmek. Tüm uygulama tarafından paylaşılır ve tuval sizin kopyanızı okumaz.
- `height` anahtarını aramak: düğüm yüksekliği değişir, `NodeState.h` kullanın.
