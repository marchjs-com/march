`NODE_HEAD`, bir `FlowCanvas` düğümünün başlık şeridinin (ikon ve başlık) yüksekliğidir: 44 dünya birimi. `PORT_ROW`
ile birlikte kütüphanenin DOM'u ölçmeden her portun yerini bilmesini sağlar: ilk port satırı, düğümün üst kenarının tam
`NODE_HEAD` altında başlar.

## Ne zaman kullanılır

Kütüphane kodu (`portPoint`, tuval, varsayılan düğüm yüksekliği) kullanır. Uygulama kodunda yalnızca özel geometri
için önemlidir: başlığın altına konan bir süs, bir portun yerini hesaplayan test ya da portların hizalı kalması için
başlık yüksekliğini koruması gereken bir düğüm çizicisi. Port konumlarının kendisi için, zaten bunu ekleyen
`portPoint` çağrılır.

Aynı sayı `FLOW_NODE.head` olarak da açılır.

## Nasıl çalışır

Bir portun merkezi `node.y + NODE_HEAD + index * PORT_ROW + PORT_ROW / 2` noktasındadır. Başlık yüksekliği bu sabitle
ve stil dosyasıyla belirlenir; yalnızca sabiti değiştirirseniz kenarlar portlarından kayar. Tuval düğümü ölçmeden önceki
varsayılan yükseklik `NODE_HEAD + 2 * PORT_ROW + 16`'dır.

## Örnek

```ts
import { NODE_HEAD, PORT_ROW, createFlow } from "march/flow";

const flow = createFlow({ types });
const node = flow.node("hook")!;

// y of the second output port, written by hand (portPoint does the same sum).
const y = node.y() + NODE_HEAD + 1 * PORT_ROW + PORT_ROW / 2;
```

## Sık yapılan hatalar

- Bir tema ayarı sanmak: CSS'in etrafında yazıldığı bir geometri sabitidir.
- Değerin ekrandaki piksel değil, dünya birimi olduğunu unutmak.
