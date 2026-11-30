`Overlay` bir kutunun içine süs amaçlı bir katman ekler: bir arka plan fotoğrafı, sessiz ve döngülü bir video, bir SVG
deseni, bir işlevle çizdiğin canvas ya da sekiz hazır CSS efektinden biri (`glass`, `gradient`, `mesh`, `noise`,
`vignette`, `spotlight`, `grid`, `dots`). Bir ya da daha fazla `<Overlay>`'i kutunun alt öğesi olarak yerleştirirsin;
kutu onların konum ve yığın bağlamı olur, katmanlar yazdığın sırayla üst üste biner ve birini `front` diye
işaretlemedikçe kutunun içeriğinin *arkasında* durur. Katmanlar hiçbir zaman engel olmaz: tıklama, üzerine gelme,
dokunma ve kaydırma alttakine geçer, ekran okuyucular onları yok sayar.

## Ne zaman kullanılır

- Görsel bir arka plana ya da dokuya ihtiyaç duyan açılış bölümü, kart ya da afiş: **Overlay**.
- Hareketli bir arka planın üstünde buzlu cam panel: panelin içinde `<Overlay effect="glass" front />`.
- İçerik olan (bir şey anlatan) görsel: overlay değil, **Picture** ya da **Media**.
- Köşede küçük bir işaret: **CornerMark**. Sayfanın üstünde kalıcı bir katman: **Dialog**.

## Nasıl çalışır

`Overlay` bir kez çalışır ve üst öğesinin içinde mutlak konumlu bir `<div class="m-ov">` döndürür. Bir sonraki mikro
görevde üst öğeye `m-ov-host` sınıfını verir (`position: relative; isolation: isolate`); üst öğe senden bir şey
beklemez.

- **Tür** bir kez belirlenir: `draw` → canvas; `src` / `svg` olmadan `effect` → CSS efekti; `svg` → satır içi SVG;
  değilse `type` ya da `src` uzantısı (video uzantıları → video, `.svg` → SVG görseli, diğerleri → görsel).
- **Yığın.** Arka plan katmanları negatif `z-index` alır (içeriğin arkasında ama konağın kendi arka planının
  üstünde), `front` katmanlar pozitif; her grup içinde sıra ekleme sırası ya da `layer`'dır.
- **Geometri** (`inset`, kenarlar, `fit`, `position`, `blend`) satır içi `style` özniteliği olarak değil, CSSOM
  üzerinden CSS değişkenleri olarak yazılır; sıkı bir Content-Security-Policy altında da çalışır. `opacity` ve `front`
  sinyalleri izler; diğerleri bir kez okunur. Görselin `src`'si de sinyali izler.
- **Video** sessiz, döngülü, satır içi ve denetimsizdir; yalnız en az %5'i görünürken oynar. `poster`, video oynayana
  kadar görünür. Veri tasarrufu, 2G bağlantı ya da azaltılmış harekette (`quietMedia()`) video hiç yüklenmez, afiş
  kalır.
- **Canvas** katmanın boyutunda, aygıt pikseliyle (en çok 3×) boyutlanır ve boyutu değişince yeniden çizilir.
  `animate` ile görünürken hareket motorunun saatinde her karede yeniden çizilir; `quietMedia()` iken bir kez çizilip
  durgun kalır.
- `spotlight` ve `draw` işaretçiyi konak üzerinde izler (`--m-ov-x` / `--m-ov-y` ve `info.pointer`).
- Video ve canvas kodu yalnız kullanılınca ayrı bir parça olarak yüklenir; katmanın sahibi temizlenince her şey durur.

## Prop'lar

- `src` — görsel ya da video adresi; (görsellerde) sinyal alabilir. `type` — `"image"`, `"video"` ya da `"svg"`'yi
  zorla.
- `srcset` / `sizes` — duyarlı görsel kaynakları.
- `poster` — videonun durağan görseli; veri tasarrufu / azaltılmış harekette de yedektir.
- `alt` — görsel katmanın anlamlı açıklaması; katman o zaman yardımcı teknolojinin okuyabileceği bir görsel olur (`inert`
  değildir). Verilmezse katman `aria-hidden` olur.
- `svg` — satır içi bir SVG öğesi (ya da bileşen sonucu); `m:color`'ın rengini alır.
- `draw` — `(ctx, info) => void`. `info` içinde `width`, `height` (CSS px), `dpr`, `time` (başlangıçtan beri ms),
  `theme` (CSS rengi olarak `primary`, `text`, `surface`, `bg`, `cat[8]`) ve `pointer` (`{ x, y }` ya da `null`) var.
- `animate` — `draw` ile her karede yeniden çiz. Varsayılan `false`.
- `effect` — sekiz CSS efektinden biri; `m:color` ile renklendir (`spotlight`, `vignette`, `dots`, `grid`).
- `fit` / `position` — görsel / videonun `object-fit`'i (varsayılan `"cover"`) ve `object-position`'ı (varsayılan
  `"center"`).
- `inset`, `top`, `bottom`, `start`, `end`, `left`, `right` — kenarlara uzaklık: sayı bir boşluk adımıdır
  (`2` → `--m-space-2`), metin herhangi bir CSS uzunluğu. Varsayılan `0`. `start` / `end` metin yönünü izler.
- `opacity` — 0–1, sinyal alabilir. `blend` — bir `mix-blend-mode` değeri.
- `front` — içeriğin üstünde. Varsayılan arkasında. `layer` — açık sıra numarası.
- `interactive` — katmanın işaretçi girdisi almasına izin ver (nadiren). Varsayılan `false`.
- `class` — katmana eklenen sınıflar.

## Örnek

```tsx
import { Overlay, Button } from "march/ui";

function Hero() {
  return <section class="hero">
    {/* bottom to top: video (poster on slow connections), darkening, then the content */}
    <Overlay src="media/waves.webm" poster="media/waves.jpg" />
    <Overlay effect="vignette" />
    <h1>Ship faster</h1>
    <Button variant="primary" href="/start">Get started</Button>
  </section>;
}

// a canvas that follows the pointer, in the theme's colours
const Glow = () => <div class="card">
  <Overlay animate draw={(ctx, { width, height, pointer, theme }) => {
    const p = pointer ?? { x: width / 2, y: height / 2 };
    ctx.fillStyle = theme.cat[1]!;
    ctx.globalAlpha = 0.25;
    ctx.beginPath(); ctx.arc(p.x, p.y, 80, 0, Math.PI * 2); ctx.fill();
  }} />
  <Overlay effect="glass" front inset={2} />
  <p>Card content stays clickable.</p>
</div>;
```

## Erişilebilirlik ve klavye

Katmanlar süstür: `aria-hidden`, `inert`, `pointer-events: none`; hiçbir zaman odaklanmaz, okunmaz, tıklanmaz. Tek istisna
anlamlı `alt`'ı olan görseldir: `inert` değildir ve görsel olarak okunur (tıklamaları yine geçirir).
Okunması gereken metni katmana koyma; içerikte tut. Videolar ve canlandırılan canvas'lar ekran dışında durur,
azaltılmış hareket ya da veri tasarrufunda durgun kalır.

## Sık yapılan hatalar

- Yalnız süs olan bir katmana `alt` vermek: `alt`'lı katman okunur; bu yüzden doku ya da arka plan fotoğrafında `alt`
  verme. Önemli görselleri Picture ile içeriğe koy.
- `src`'yi sonradan görselden video adresine çevirmek: tür katman kurulurken sabitlenir; yenisini çiz.
- Hiç oynamayan video: tarayıcılar yalnız sessiz videoyu kendiliğinden oynatır (Overlay sessize alır) ve Overlay onu
  veri tasarrufu ve azaltılmış harekette atlar; her zaman `poster` ver.
- Overlay'i kendisi `position: absolute` ya da `fixed` olan bir konağa koymak: `m-ov-host` sınıfı
  `position: relative` yazar ve senin kuralına üstün gelebilir. İçeriği iç bir öğeye sar, katmanı oraya koy.
