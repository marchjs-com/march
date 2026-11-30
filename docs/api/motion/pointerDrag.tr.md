`pointerDrag`, bir `pointerdown` olayını aldığı andan işaretçi bırakılana kadar tek bir sürükleme oturumu yürütür.
March'ın kendi bileşenlerinin bir şeyi taşırken ya da yeniden boyutlandırırken kullandığı tek koddur (DataGrid sütun
genişlikleri, Scheduler olayları, Gantt çubukları, TreeView ve FileManager öğeleri). Kendisi hiçbir şeyi taşımaz:
işaretçinin ne kadar gittiğini ölçer ve geri çağrılarla size bildirir; bu mesafenin ne anlama geldiğine (genişlik
ayarlamak, kartı kaydırmak, listeyi sıralamak) siz karar verirsiniz.

## Ne zaman kullanılır

- Kendi bileşeniniz ya da eyleminiz bir şeyi sürükleyip mesafeyi bildirecekse: **pointerDrag**.
- Yalnızca bir öğenin sınırlar içinde işaretçiyi görsel olarak izlemesini ve bırakınca yaylanarak dönmesini
  istiyorsanız: `drag` eylemi (`<div use:drag={{ axis: "x" }} />`).
- Sıralanabilir liste, kanban panosu ya da bırakma alanı: `march/behaviors` içindeki sürükle-bırak yardımcıları;
  bunlar `pointerDrag` üzerine kuruludur.

## Nasıl çalışır

`pointerdown` işleyicisinden çağırır ve dönen `stop()` fonksiyonunu saklarsınız. Sonra belgede `pointermove`,
`pointerup`, `pointercancel` ve Escape tuşunu dinler; sürükleme bitince hepsini temizler.

- **Eşik.** İşaretçi basıldığı yerden `threshold` px (varsayılan 4) uzaklaşmadan hiçbir şey başlamaz. Daha önce
  bırakılırsa `onClick` çağrılır; yani sürüklenebilir bir öğeye tıklamak tıklama olarak kalır.
- **Yakalama.** `pointerdown`'u alan öğe işaretçiyi yakalar; işaretçi öğenin ya da pencerenin dışına çıksa da sürükleme
  sürer.
- **Dokunmada bekleme.** `hold: 300` ile parmağın sürüklemenin başlaması için 300 ms durması gerekir. Daha erken
  hareket eden parmak sayfaya bırakılır ve sayfa kayar. Fare ve kalem etkilenmez.
- **Otomatik kaydırma.** `scroll: kapsayıcı` verilirse işaretçi kenarlara `edge` px (varsayılan 48) yaklaşınca
  kapsayıcı kayar; bu hareket saatinde çalışır, yani genel duraklatma ve hız ayarı geçerlidir. Bildirilen `dx` / `dy`
  bu kaydırmayı da içerir, konumlar doğru kalır.
- **İptal.** Escape, `pointercancel` ya da `stop()` sürüklemeyi `cancelled = true` ile bitirir. `onEnd`, sürükleme
  gerçekten başladıysa çağrılır.

## Parametreler

- `down` — `pointerdown`'un `PointerEvent`'i.
- `options.threshold`, `hold`, `scroll`, `edge` — yukarıdaki gibi.
- `options.onStart(p)`, `onMove(p)` — eşik aşılınca ve her harekette çağrılır.
- `options.onEnd(p, cancelled)` — sonunda bir kez çağrılır.
- `options.onClick(e)` — eşikten önce bırakma.

Her `p` bir `DragPoint`'tir: `dx`, `dy` (başlangıçtan beri mesafe, artı kaydırma değişimi), `di` (`dx`'in yazı
yönündeki hali: satır sonuna doğru pozitiftir, RTL'de ters döner), `clientX`, `clientY` ve son `event`.

## Dönüş değeri

Sürüklemeyi iptal edilmiş sayarak durduran `() => void` fonksiyonu. İstediğiniz an, sürükleme bittikten sonra bile
güvenle çağrılabilir.

## Örnek

```tsx
import { pointerDrag } from "march/motion";

function ResizableColumn(props: { width: number; onResize: (w: number) => void }) {
  let $w = props.width;
  const start = (down: PointerEvent) => {
    const w0 = $w;
    pointerDrag(down, {
      threshold: 2,
      // di follows the writing direction, so the handle also works in RTL
      onMove: (p) => { $w = Math.max(48, w0 + p.di); },
      onEnd: (_p, cancelled) => { if (cancelled) $w = w0; else props.onResize($w); },
    });
  };
  return (
    <div style={{ width: `${$w}px` }} class="col">
      <span class="col-handle" on:pointerdown={start} />
    </div>
  );
}
```

## Sık yapılan hatalar

- `pointermove` ya da `click` içinden çağırmak: işaretçi kimliği ve başlangıç noktası için ilk `pointerdown` olayı
  gerekir.
- Düz tıklamada `onEnd`'in çağrılmadığını unutmak: bu durumu `onClick` ile ele alın.
- RTL'de de çalışması gereken yerde `dx` kullanmak: `di` kullanın.
- Kaydırmalı kapsayıcılar: `scroll`'a gerçekten kayan öğeyi verin, üstündekini değil.
