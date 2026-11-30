`swipeable(el, options)` bir elemanı parmakla (fare ya da kalemle de) sürüklenebilir yapar: işaretçiyi izler, ne kadar ve ne
hızla hareket ettiğini söyler, işaretçi bırakılınca sana devreder. March'ın "parmağı izle, sonra yerine otur" hareketlerinin
yazıldığı tek yerdir: Drawer sayfası, çekip yenileme, sohbette cevaplamak için kaydırma, hikâye gezinmesi. Neyin hareket
edeceğini sen yazarsın; sürüklemenin ne zaman başladığına ve nereye gittiğine `swipeable` karar verir.

## Ne zaman kullanılır

- İşaretçiyi izleyip sonra bir yere oturan sayfa, kart, satır ya da panel: **swipeable**; nereye ineceğini seçmek için
  **fling** ve **nearest** ile.
- Elemanın iki boyutlu sürüklenmesi, sınırlar ve gölge ile: `march/motion`'daki `drag` / `draggable` eylemleri.
- Hareketsiz düz dokunma ya da uzun basma: `swipeable` bunları da yönetir (`onTap`, `onHold`), ikinci bir dinleyiciye gerek yok.

## Nasıl çalışır

Elemanı ve bir dizi geri çağrıyı verirsin; işaretçi yakalama dışında eleman üzerinde hiçbir şey çizilmez ya da değiştirilmez.
`pointerdown`'da basış yalnızca not edilir (eleman içinde düğme, bağlantı, input, select, textarea, label, düzenlenebilir
metin ya da slider üzerinde başlayan basış yok sayılır; `ignore` bu seçiciyi değiştirir). İşaretçi `threshold` piksel (varsayılan
6) hareket edince ilk net yön ekseni belirler: `x` ya da `y`. `axis` yalnızca diğerine izin veriyorsa ya da `accept` `false`
dönerse basış bırakılır ve sayfa normal kayar. Aksi hâlde hareket sahiplenilir: işaretçi yakalanır, `onStart` çalışır ve
her hareket `onMove`'u `dx`, `dy` (sahiplenmeden beri mesafe), `di` (yazı yönü boyunca mesafe, sağdan sola sayfalarda
aynalanır), kilitli `axis` ve son 100 ms'den ölçülen px/ms cinsinden `vx`, `vy` hızıyla çağırır.

Bırakınca `onEnd(point, cancelled)` çalışır; `point` bırakma hızını taşır, `fling()`'in istediği budur. Hiç kaydırmaya
dönüşmeyen basış `onTap`'ı çağırır (`holdMs` verilmişse o süre sonunda `onHold`, basış bitince `onRelease`). Fare
kaydırmasını bitiren tıklama yutulur; böylece işaretçinin altındaki düğme etkinleşmez.

Dinleyicileri kaldıran bir işlev döndürür. Bileşen içinde dinleyiciler sahiple birlikte de gider; işlevi yalnızca erken
durdurmak için çağırırsın. Seçenekler: `axis`, `threshold`, `ignore`, `onPress` (`false` dönerse atlar), `accept`,
`onStart`, `onMove`, `onEnd`, `onTap`, `holdMs`, `onHold`, `onRelease`, `button` (fare düğmesi, varsayılan 0), `disabled`
(bir getter).

## Örnek

```tsx
import { swipeable, fling, nearest, rubberBand } from "march/behaviors/swipe";

export function Sheet() {
  let $y = 400; // the sheet's offset from the top, in px
  let start = 0;
  const stops = [0, 200, 400] as const;
  return (
    <div
      class="sheet"
      style={{ transform: `translateY(${$y}px)` }}
      use:swipeable={[swipeable, {
        axis: "y",
        onStart: () => { start = $y; },
        onMove: (p) => {
          const target = start + p.dy;
          // past the top the sheet resists instead of leaving the screen
          $y = target < 0 ? -rubberBand(-target) : target;
        },
        // where the sheet would rest if released now, then the closest stop
        onEnd: (p) => { $y = nearest(stops, fling($y, p.vy)); },
      }]}
    >
      …
    </div>
  );
}
```

`onStart` sayfanın nerede olduğunu hatırlar, çünkü `dy` hareketin sahiplenildiği andan itibaren sayılır.

## Sık yapılan hatalar

- Kaydırma çalışsın diye `touch-action: none`'ı her yere koymak: yalnızca elemanın eksenine koy (x'te kaydırırken `pan-y`),
  yoksa sayfa kayamaz.
- Kendi `onMove`'unda `preventDefault` çağırmak: hareket sahiplenilince davranış bunu zaten yapar.
- İkinci harekette `dx`'i toplam hareket sanmak: her hareket sahiplenildiğinde sıfırlanır.
