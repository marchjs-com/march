`onScrollProgress(source, fn)`, sayfa (ya da kaydırılan bir kutu) her kaydırıldığında ya da yeniden boyutlandığında
`fn(progress)`'i 0 ile 1 arasında bir sayıyla çağırır. March'taki kaydırmayla yönlendirilen her efektin altındaki ölçüm
aracıdır: `scrollTimeline`, `parallaxLayers`, `stickyReveal` ve `scrollIndicator` hep bunun üstüne kuruludur. Kaydırma
konumundan kendin bir şey çizmek istediğinde doğrudan kullan: canvas, bir sayı ya da bir CSS değişkeni gibi.

## Ne zaman kullanılır

- Kendi çizimini kaydırma ilerlemesinden sürmek (sayaç, canvas karesi, CSS için `--progress`): **onScrollProgress**.
- İşaretlemede okuyabileceğin bir sinyal: aynı modüldeki `scrollProgress()`; bu fikri bir sinyale sarar.
- Anahtar karelerle kaydırmayla canlanan bir eleman: **scrollTimeline**.
- Bir eleman görünüme girince açılma, ilerleme sayısı olmadan: `use:inView` / `use:reveal`.

## Nasıl çalışır

Kaydırma ve yeniden boyutlandırma olayları yalnızca ölçme işaretidir. Biri gelince motor, bir sonraki karenin okuma
aşamasında bir ölçüm planlar (**measure**), ilerlemeyi hesaplar ve kaç olay tetiklenmiş olursa olsun `fn`'i bir kez çağırır.
Fonksiyon, kaydedildikten hemen sonra da bir kez çağrılır; kaydırmadan başlangıç değerini alırsın.

İlerlemenin anlamı `track`'e bağlıdır:

- `track` yok: kaydırmanın kendi konumu; kaydırılabilen alanın en üstünde 0, en altında 1.
- `track` elemanı varsa: o elemanın kaydırma alanından geçişi. Elemanın üst kenarı görünümün alt kenarındayken (yeni
  giriyor) 0, alt kenarı üste vardığında (az önce çıktı) 1 olur.

`range: [start, end]` bu pencereyi daraltır ya da kaydırır: ilerleme `start` 0, `end` 1 olacak biçimde yeniden eşlenir, sonra
sınırlanır. `axis: "x"` yatay kaydırmayı ölçer. `source` kaydırılan elemandır, sayfanın kendisi için `null`. Dinleyiciler
pasiftir.

## Parametreler

- `source` - tümü isteğe bağlı bir seçenek nesnesi:
  - `source` - kaydırılan eleman (varsayılan: sayfa).
  - `track` - geçişi ölçülen eleman (varsayılan: yok, yani kaydırma konumunun kendisi).
  - `range` - geçişin kesirleri olarak `[start, end]`, varsayılan `[0, 1]`.
  - `axis` - `"y"` (varsayılan) ya da `"x"`.
- `fn` - `(progress: number) => void`, ilerleme zaten 0..1'e sınırlanmıştır.

## Dönüş değeri

Dinleyicileri kaldıran ve sonraki kare için sıraya girmiş bir ölçümü de iptal eden bir durdurma fonksiyonu; durdurduktan sonra `fn` çağrılmaz.

## Örnek

```tsx
import { onScrollProgress } from "march/motion";

// An action that sets --p (0..1) on a section while it passes through the viewport,
// so CSS can use it: transform: translateX(calc(var(--p) * -200px)).
function scrollVar(el: HTMLElement) {
  return onScrollProgress({ track: el }, (p) => el.style.setProperty("--p", p.toFixed(3)));
}

export const Banner = () => <section class="banner" use:scrollVar>Sale ends soon</section>;
```

## Sık yapılan hatalar

- `source`'u kaydırılmayan bir elemana (`overflow`'u visible olan bir üst eleman) vermek: hiç tetiklenmez. İçeriği tutan
  `overflow: auto` elemanını ver.
- `fn` içinde ağır iş yapmak: kaydırma sürerken her karede çalışır. Ucuz yazmalarla sınırla.
- Dönen durdurma fonksiyonunu unutmak: bileşen gittikten sonra dinleyiciler sayfada kalır.
- "Hepsini durdur"da ya da azaltılmış harekette durmasını beklemek: yalnızca ölçer. Bunlara ne yapılacağına üstüne kurulan
  efektler karar verir.
