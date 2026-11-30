`scrollIndicator`, bir öğeyi okuma ilerleme çubuğuna çevirir. Sayfa (ya da kayan bir panel) kaydırıldıkça öğe boştan
doluya büyür: en üstte `scaleX(0)`, en altta `scaleX(1)`. Yalnızca `transform` animasyonladığı için akıcı kalır ve
metin yönünü hesaba katar.

## Ne zaman kullanılır

- Bir makale sayfasının üstüne sabitlenmiş, okuyucunun ne kadar kaydırdığını gösteren ince çubuk: **scrollIndicator**.
- Kayan bir panelin (diyalog gövdesi, belge paneli) içindeki ilerleme çubuğu: paneli `source` olarak verin.
- İlerlemeyi kendiniz çizeceğiniz sayı olarak: `scrollProgress` (sinyal) ya da `scrollFraction`.
- Kaydırmayı izleyen diğer efektler: `scrollTimeline`.

## Nasıl çalışır

Yardımcı, öğenin `transform-origin`'ini ayarlar (sol kenar; en yakın `[dir]` ya da belge `rtl` diyorsa sağ kenar; dikey
çubukta üst kenar) ve `scaleX(0)` ile `scaleX(1)` (`vertical` ise `scaleY`) arasında duraklatılmış, 1000 ms'lik doğrusal
bir animasyon oluşturur. Kaydırma ya da pencere boyutu değiştikçe ilerlemeyi kare başına bir kez ölçer ve animasyonu
oraya sarar. Animasyon **essential** işaretlidir: ilerleme göstergesi bilgi taşır, bu yüzden azaltılmış harekette de
çalışmaya devam eder. Genel duraklatma, her motor animasyonu gibi onu da durdurur.

Çubuğu (konum, yükseklik, renk) kendiniz biçimlendirirsiniz; yalnızca ölçek denetlenir.

## Parametreler

- `el` — çubuk öğesi.
- `options` — bir `IndicatorOptions`:
  - `vertical` — aşağı doğru büyüyen çubuk için `true` (`scaleY`).
  - `source` — kayan öğe; varsayılan sayfa.
  - `track` — kaydırma konumu yerine bir öğenin görünümden geçişini ölçer; varsayılan yok.
  - `range` — ilerleme oranı olarak `[başlangıç, bitiş]`, varsayılan `[0, 1]`.
  - `axis` — `"y"` (varsayılan) ya da `"x"` kaydırma.

## Dönüş değeri

Dinleyicileri kaldırıp animasyonu iptal eden bir durdurma fonksiyonu. Çubuk kalkarken çağırın (eylem olarak
sararsanız `use:` bunu sizin yerinize yapar).

## Örnek

```tsx
import { scrollIndicator } from "march/motion";

function ReadingBar() {
  // an action: the cleanup it returns runs when the element is removed
  const bar = (el: HTMLElement) => scrollIndicator(el);
  // fixed to the top, full width; scaleX is driven by the scroll
  return (
    <div class="reading-bar" aria-hidden="true" use:bar
      style={{ position: "fixed", insetBlockStart: "0", insetInline: "0", height: "3px", background: "var(--m-brand-blue)" }} />
  );
}
```

## Sık yapılan hatalar

- Çubuğa kendi `transform`'unu ya da CSS geçişi vermek: ölçeği animasyon yazar; ek dönüşümler onunla çatışır.
- Genişliği unutmak: boyutsuz bir çubuk hiçbir şey göstermez; öğe, biçimlendirdiğiniz kutunun ölçeğidir.
- Kaydırılmayan sayfada kullanmak: ilerleme 0'da kalır.
