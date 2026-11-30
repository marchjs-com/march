`touchSim(options)` bir yüzeyde (bir element ya da çerçevelenmiş bir sayfanın belgesi) fareyi bir ile üç arası parmağa
dönüştürür. Açıkken farenin o yüzeydeki kendi olayları durdurulur; oradaki kod gerçek `TouchEvent`'ler (`touches`,
`targetTouches`, `changedTouches`) ve `pointerType: "touch"` taşıyan `PointerEvent`'ler alır: her parmak için bir
işaretçi, gerçek dokunuş gibi örtük olarak yakalanmış (`setPointerCapture` onlarda çalışır). **DevicePreview**'in parmak
motorudur; araç yazarları için dışa açılmıştır.

## Ne zaman kullanılır

- Bir uygulamada **DevicePreview** kullan: yüzeyi, parmak izlerini, kumandanın parmak sayısını ve hareketlerini kendisi
  kurar ve her şeyi temizler.
- `touchSim`'i doğrudan yalnızca kendi çerçeven çevresinde kendi dokunma öykünücünü kuruyorsan kullan.

## Nasıl çalışır

Basış parmakları ekler, `pointerdown` ve `touchstart` gönderir; 6 px'ten uzun bir hareket onları yürütür ve
`pointermove` / `touchmove` gönderir; bırakış `pointerup` / `touchend` gönderir. Sürükleme, altındaki en yakın
kaydırılabilir elementi `touch-action`'ın izin verdiği eksenlerde kaydırır (`touchstart` ya da `touchmove`
engellenmediyse) ve hızlı bırakılınca fırlatır. Tek parmakla 550 ms kıpırdamadan durmak `contextmenu` atar. Hareket
etmiş bir sürükleme, çok parmaklı bir basış ya da engellenmiş bir dokunuş ardından gelen tıklamayı yutar. Shift +
sürükleme ikinci parmağı bir eksen noktası çevresinde aynalanmış yerleştirir (kıstırma ve döndürme).

## Parametreler

`options` bir `TouchSimOptions`'tır: `surface` (farenin dinlendiği yer), `layer` (parmak izlerinin çizildiği, konumlu
bir element), `toLayer(x, y)` / `fromLayer(x, y)` (yüzeyin istemci pikselleri ile katmanın pikselleri arasında çevirir;
cihaz küçültülmüşse önemlidir), `root()` (sayfanın kaydırma elementi), `on()` (dokunma şu an açık mı), `fingers()`
(1–3) ve isteğe bağlı geri çağrılar `onHover`, `onPress(down)`, `onGesture(name)` ve `skip(target)` (gerçek fareyi
koruyan elementler, ör. ekran klavyesi).

## Dönüş değeri

`{ play(gesture, at?), dispose() }`. `play`, **GESTURES**'tan birini katmanın ortası çevresinde ya da katman
pikselleriyle `at` noktasında oynatır ve parmaklar kalkınca çözülür. `dispose` basılı parmakları `pointercancel` /
`touchcancel` ile kaldırır, bütün dinleyicileri ve eksen noktasını siler.

## Örnek

```tsx
import { touchSim } from "march/ui";
import { onCleanup } from "march";

function TouchPad(props: { children?: unknown }) {
  const pad = <div class="touch-pad">{props.children}</div> as HTMLElement;
  // the dots are drawn on the pad itself, which is not scaled: the conversions only subtract its offset
  const sim = touchSim({ surface: pad, layer: pad, root: () => pad, on: () => true, fingers: () => 1,
    toLayer: (x, y) => { const r = pad.getBoundingClientRect(); return { x: x - r.left, y: y - r.top }; },
    fromLayer: (x, y) => { const r = pad.getBoundingClientRect(); return { x: x + r.left, y: y + r.top }; } });
  onCleanup(() => sim.dispose());
  return pad;
}
```

## Sık yapılan hatalar

- `dispose()`'u unutmak: yakalama aşamasındaki dinleyiciler fare olaylarını yemeye devam eder.
- Konumlu olmayan bir `layer` (`position: relative` ya da benzeri yok): parmak izleri yanlış yere düşer.
