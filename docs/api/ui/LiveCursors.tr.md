`LiveCursors`, başkalarının imleçlerini herhangi bir alanın üstüne çizer: her kişinin renginde bir ok (ya da bir metin
imleci) ve adı, seçimleri, tıkladıklarında bir dalga ve istenirse imlecin yanında bir sohbet balonu. Konumlar genellikle
ağdan saniyede 10–20 kez gelir; LiveCursors her imleci tek bir yay üzerinde son konumuna kaydırır, böylece güncellemeler
düzgün olmasa bile hareket akıcı görünür.

## Ne zaman kullanılır

- Aynı anda birkaç kişinin çalıştığı bir beyaz tahta, tasarım tuvali, paylaşılan harita ya da belge.
- Kimin burada olduğunu avatar olarak göstermek: **PresenceStack** (ikisini birlikte kullan).
- Kendi imlecin: asla çizilmez; konumunu göndermek için `onLocalMove` / `trackCursor()` sana verir.

## Nasıl çalışır

`LiveCursors`'ı konumlandırılmış bir kabın içine koy; onu dolduran, tıklama almayan ve ekran okuyuculardan gizlenen bir
katman olarak çalışır. Ona `cursors` (`{ id, name?, x, y, … }[]`, canlı okunur) ver ya da kanalına hangisi uyuyorsa,
konumları `api` üzerinden (`peerCursor(id, pos)`) ilet. `units="ratio"` (varsayılan) ile x ve y kabın kesirleridir; bu
yüzden farklı ekran boyutlarındaki insanlar aynı noktayı gösterir; `"px"` ile onları sen dönüştürürsün (kaydırma ve
yakınlaştırma).

İmleç düğümleri id ile tutulur; yalnız `transform`'ları değişir, paylaşılan animasyon saatinde, böylece çok sayıda imleç
ucuz kalır. `idleAfter` ms boyunca kımıldamayan bir imleç solar; `hidden` onu bir sonraki hareketine kadar gizler. Bitiş
kenarına yakın bir imlecin etiketi içeri döner. `selection` dikdörtgenleri, `chat` metni ve artan bir `clicks` sayacı
(bir dalga) herhangi bir güncellemeyle gelebilir.

## Prop'lar

- `cursors`, `units`, `smooth`, `spring`, `idleAfter`, `shape`, `caretHeight`, `blink`.
- Parçalar: `tags`, `pointer`, `selections`, `ripples`, `chat`; renkler: `palette`, `colorOf`.
- Senin imlecin: `onLocalMove`, `onLocalClick`, `throttle`, `area`.
- `announce`, `labels`, `motion`, `enter`, `leave`, `ripple`, `api`.

## Örnek

```tsx
import { LiveCursors } from "march/ui";

function Board(props: { room: Room }) {
  let $cursors: RemoteCursor[] = [];
  props.room.on("cursors", (list) => { $cursors = list; });
  return <div style={{ position: "relative" }} class="board">
    <Canvas />
    <LiveCursors cursors={$cursors} onLocalMove={(p) => props.room.send({ cursor: p })} />
  </div>;
}
```

## Sık yapılan hatalar

- `position: relative` olmayan bir kap: katman o zaman uzaktaki bir üst öğeyi kaplar.
- Farklı pencere boyutlarındaki insanlar arasında px konumları göndermek: varsayılan oran birimlerini kullan.
- Her işaretçi olayını göndermek: `throttle` (50 ms) işini yapsın; yay boşlukları doldurur.
