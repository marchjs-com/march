`ScrollToTop`, okur uzun bir sayfada aşağı indikten sonra köşede beliren ve basılınca en üste kaydıran yuvarlak "başa
dön" düğmesidir. Bir kez eklersin; kaydırmayı kendisi izler, kısa bir animasyonla belirip kaybolur, yumuşakça kaydırır
(kullanıcı azaltılmış hareket tercih ediyorsa sıçrar) ve kendini sayfanın alt-son köşesine, diğer köşe denetimlerinin
yanına yerleştirir; böylece birbirlerinin üstüne binmezler.

## Ne zaman kullanılır

- İnsanların baştan sona okuduğu uzun sayfalar (makaleler, belgeler, akışlar): uygulama başına bir kez **ScrollToTop**.
- Bir `Layout` içinde: çoğunlukla hiç gerekmez; Layout'un `scrollToTop` özelliği (varsayılan açık) onu senin için
  ekler.
- Sayfa içinde kayan uzun bir kutu (log paneli, sohbet): `inline` ve `target={box}` ile, o kutunun çerçevesi içinde
  çizilen `ScrollToTop`.
- "Bölüme atla" bağlantısı: düz bir çapa bağlantısı ya da yönlendirici; ScrollToTop yalnızca en üste gider.

## Nasıl çalışır

`ScrollToTop` bir `IconButton` çizer (`variant="raised"`, `shape="round"`, `size="lg"`, yukarı ok ikonu, adı "Back to
top"). `inline` verilmedikçe yazıldığı yerde durmaz: düğmeyi sayfanın alt-son köşesine (`BottomRightControls`,
`order`'a göre sıralı) ekler ve kendi yerinde boş bir yorum bırakır.

- **Neyi izler.** Belgedeki tek bir `scroll` dinleyicisi (yakalama evresinde, pasif) her kaydırmayı görür. `target`
  yoksa yalnızca sayfaya tepki verir: pencereye ya da sayfanın ana kayan alanı olan bir elemente (`<main>`, bir uygulama
  kabuğunun `.m-shell-main`'i ya da `data-m-scroll-root` taşıyan her şey) ve en son hangisinin kaydığını hatırlar.
  Sayfa içinde kayan bir kutu (demo, liste, kod bloğu) yok sayılır. `target` ile yalnızca o elementi (ya da pencereyi)
  izler. Dinleyici, bileşenin sahibi temizlenince kaldırılır.
- **Ne zaman görünür.** Kaydırılan mesafe `threshold`'dan (varsayılan 320px) büyük olunca ya da okur o kadar
  kayamayan bir şeyin (kısa bir makale) sonuna gelince. `threshold={0}` onu hep görünür tutar.
- **Gizli durum.** Gizliyken düğme `inert`'tür (Tab sırasının ve erişilebilirlik ağacının dışında) ve
  `data-shown="false"` taşır. Belirme ve kaybolma `motion` hazır ayarını oynatır.
- **Basmak**, hatırlanan kaydırıcıyı tarayıcının kendi yumuşak kaydırmasıyla en üste götürür; bu kaydırma yukarıdaki
  içeriğin yüksekliği değişse de hedefini korur ve kullanıcı kaydırınca durur. `smooth={false}` ile ya da azaltılmış
  harekette hemen sıçrar.

## Prop'lar

- `threshold` — düğmenin belirdiği kaydırma mesafesi (piksel). Varsayılan `320`; `0` hep görünür demektir.
- `order` — köşe denetimleri arasındaki yeri; küçük olan kenara daha yakındır. Varsayılan `0`.
- `inline` — `true` düğmeyi köşe yerine yazıldığı yerde çizer.
- `target` — izlenecek ve kaydırılacak element (ya da `window`). Varsayılan: sayfa (pencere ya da ana kayan alan).
- `label` — erişilebilir ad ve ipucu (metin ya da erişimci). Varsayılan "Back to top" (çevrilir).
- `icon` — kendi ikonun ya da düğümün. Varsayılan: yukarı ok.
- `motion` — nasıl belirip kaybolduğu: `"pop"` (varsayılan: büyüyerek 12px yükselir), `"fade"`, `"slide"`, `"none"` /
  `false` (CSS ile anında gösterilir ve gizlenir) ya da kendi animasyonunu çalıştırmak için `(el, shown) => …`.
- `smooth` — `false` kaydırmak yerine en üste sıçrar. Varsayılan `true`.
- `class` — düğmeye eklenen sınıflar (`.m-to-top`). `m:color` ikonu ve üzerine gelme kenarlığını boyar.

## Örnek

```tsx
import { If } from "march";
import { ScrollToTop } from "march/ui";
import { chevronUp } from "march/icons";

function ArticlePage(props: { title: string; body: unknown }) {
  return <article>
    <h1>{props.title}</h1>
    {props.body}
    {/* once per page: appears after 600 px, sits nearest the corner edge */}
    <ScrollToTop threshold={600} order={-1} icon={chevronUp} motion="fade" label="Back to the title" />
  </article>;
}

// a scrolling log box with its own button inside the frame
function LogPanel(props: { lines: string[] }) {
  let $box: HTMLElement | null = null;
  return <div class="log-frame">
    <pre class="log" ref={(el: HTMLElement) => { $box = el; }}>{props.lines.join("\n")}</pre>
    {/* drawn once the box exists, so `target` is the element */}
    <If when={$box}>{(box: HTMLElement) => <ScrollToTop inline target={box} threshold={200} />}</If>
  </div>;
}
```

## Erişilebilirlik ve klavye

Adı olan bir `IconButton`'dır: Tab ona yalnızca görünürken ulaşır (gizliyken `inert`'tür), Enter ve Space basar.
Kaydırmadan sonra odak düğmede kalır; sayfa içeriği odaklanmaz. Azaltılmış harekette geri kaydırma anında olur.

## Sık yapılan hatalar

- `scrollToTop` özelliği zaten açık bir `Layout` içine eklemek: köşede iki düğme çıkar.
- Tek sayfalı bir uygulamada her sayfa bileşenine koymak: köşedeki düğme, bileşeni kaldırılınca köşeden çıkarılmaz; her
  takılışta bir tane daha eklenir. Uygulamanın kökünde bir kez ekle.
- `inline` olmadan bir kutu için `target` vermek: düğme yine kutudan uzakta, sayfa köşesine gider.
