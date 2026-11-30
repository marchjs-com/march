`PORT_ROW`, bir düğümdeki tek port satırının yüksekliğidir: 26 dünya birimi. Her giriş ve çıkış portu, düğüm
başlığının altında bir satır alır; böylece `i`. portun yeri aritmetikle bilinir ve kenarlar DOM ölçümü olmadan çizilebilir.

## Ne zaman kullanılır

Tuval ve `portPoint` kullanır. Akışın dünya koordinatlarında kendiniz geometri hesaplarken de kullanın: özel kenar
katmanı, bir portun olması gereken yeri denetleyen test ya da düğüm yüksekliği tahmini (`NODE_HEAD + ports *
PORT_ROW`). Belirli bir portun noktası için toplamı yeniden yazmak yerine `portPoint` çağırın. Aynı sayı
`FLOW_NODE.row` olarak da vardır.

## Nasıl çalışır

`(x, y)` konumundaki bir düğümde `i` numaralı portun merkezi `y + NODE_HEAD + i * PORT_ROW + PORT_ROW / 2`'dir. Giriş
portları düğümün satır başı tarafında, çıkış portları satır sonu tarafında, düğüm türünün `inputs` / `outputs` sırasıyla
listelenir; iki listeden uzun olanı port alanının kaç satır olacağını belirler. Satır yüksekliği stil dosyasına da
işlenmiştir; yani seçenek değil, sabittir.

## Örnek

```ts
import { NODE_HEAD, PORT_ROW } from "march/flow";

// Smallest height a node with 3 outputs needs before its fields (the canvas measures the real one).
const portsHeight = NODE_HEAD + 3 * PORT_ROW;
```

## Sık yapılan hatalar

- Daha yüksek port satırları beklenerek değiştirmek: CSS ile kayıtlı geometri çelişir, kenarlar portları ıskalar.
- Alanlar için kullanmak: düğümün içindeki form alanlarının kendi yüksekliği vardır; bu satırı yalnızca portlar kullanır.
