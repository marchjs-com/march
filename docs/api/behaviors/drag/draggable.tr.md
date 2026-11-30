`draggable(el, options)`, bir öğeyi fare, parmak ya da kalemle basıp sürüklenebilir yapar. Kendisi hiçbir şeyi taşımaz:
her basışta bir sürükleme oturumu başlatır ve işaretçinin ne kadar hareket ettiğini bildirir; bunun ne anlama geldiğine
(kartı taşımak, sütunu boyutlandırmak, tuvali kaydırmak) siz karar verirsiniz. March'ın boyutlandırma tutamakları,
sütun ve sekme yeniden sıralama, ağaç ve takvim öğeleri ve tuval düğümleri aynı işaretçi mantığını paylaşır.

## Ne zaman kullanılır

- Sürüklemeye tepki vermesi ve hareketin size bildirilmesi gereken kendi öğeniz: **draggable()**.
- Paneller arasındaki ayırıcı: **resizeHandle()** (klavye denetimi ve ARIA ekler).
- Bir alan içindeki değer (kaydırıcı, renk karesi, zaman çizelgesi başı): alan içindeki konumu 0–1 oranı olarak veren
  **track()**.
- Zaten kendi `pointerdown` işleyiciniz varsa: ondan `pointerDrag(event, options)` çağırın.

## Nasıl çalışır

`draggable`, `el`'e tek bir `pointerdown` dinleyicisi ekler ve onu kaldıran fonksiyonu döndürür. Eylem olarak da
çalışır: `<div use:draggable={[draggable, { … }]}>`. Süzgeçleri geçen her
basışta `pointerDrag(event, options)` çağırır; bu yüzden `pointerDrag`'in tüm seçenekleri burada da çalışır:
`threshold`, `hold`, `scroll`, `edge`, `onStart`, `onMove`, `onEnd`, `onClick`.

Süzgeçler (birini geçemeyen basış hiçbir şey başlatmaz):

- `disabled()` true döndürür.
- `button`'dan (varsayılan 0, birincil) farklı bir fare düğmesiyle basış. Dokunma ve kalem her zaman sayılır.
- `handle`: CSS seçici; basış onun üstünde (ya da içinde) olmalı. Varsayılan: öğenin her yeri.
- `ignore`: sürüklemeyi asla başlatmayan parçaların seçicisi. Varsayılan: öğe içindeki `input, textarea, select,
  button, a[href]` ve düzenlenebilir içerik; yani sürüklenebilir satırdaki düğmeye tıklamak yine tıklar.
- `onPress(event)` `false` döndürür.

Bir oturum şöyle işler: işaretçi `threshold` piksel (varsayılan 4) hareket edene kadar hiçbir şey olmaz; yani tıklama
tıklama kalır ve `onClick` çalışır; sonra `onStart(p)`, her hareket için `onMove(p)` ve `onEnd(p, cancelled)`.
İşaretçi yakalanır, Escape iptal eder ve `scroll` (kaydırılan bir kapsayıcı) verildiğinde işaretçi kenara yaklaşınca
(`edge`, varsayılan 48 px) otomatik kaydırılır; kaydırma mesafesi farklara eklenir. `DragPoint` olan `p` şunları
taşır: `dx`, `dy` (basıştan beri px), `di` (yazı yönünde dx: sağdan sola yazıda aynalanır), `clientX`, `clientY` ve son
`event`. Dokunmada `hold` (ms) verirseniz sürükleme yalnız uzun basıştan sonra başlar ve hızlı kaydırma sayfayı yine
kaydırır.

## Örnek

```tsx
import { draggable } from "march/behaviors/drag";

function Card() {
  let $x = 0;
  let $y = 0;
  let sx = 0, sy = 0;           // where the card was when the drag began
  return <div
    class="card"
    style={`transform: translate(${$x}px, ${$y}px)`}
    use:draggable={[draggable, {
      handle: ".grip",                                   // only the grip starts a drag
      onStart: () => { sx = $x; sy = $y; },
      onMove: (p) => { $x = sx + p.dx; $y = sy + p.dy; },
      onEnd: (_p, cancelled) => { if (cancelled) { $x = sx; $y = sy; } },   // Escape puts it back
    }]}
  >
    <span class="grip">⠿</span>
    <button>Edit</button>                                {/* a button keeps working: it is ignored */}
  </div>;
}
```

## Sık yapılan hatalar

- Her harekette `p.dx`'i geçerli konuma eklemek: `dx` basıştan itibaren ölçülür; `onStart`'ta kaydettiğiniz konuma ekleyin.
- Düz tıklamada `onEnd` beklemek: yalnız eşik aşıldıysa çağrılır; `onClick` kullanın.
- Parmakla sürüklenmesi gereken öğede CSS'te `touch-action: none` yazmayı unutmak: tarayıcı sayfayı kaydırabilir.
