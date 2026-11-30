`ResizeHandle`, bir şeyin boyutunu değiştirmek için tuttuğun ince şerittir: bir kenar çubuğunun kenarı, iki bölme
arasındaki sınır, bir tablo sütununun yanı, bir pencerenin köşesi. Boyutlandırdığı şeyin bir kenarında durur; dururken
görünmez (ya da kıl kadar ince bir çizgidir), üzerine gelince, odaklanınca ya da sürüklenince doğru boyutlandırma
imleciyle bir çizgi gösterir. Ona şu anki boyutu (`value`) ve yeni boyutu uygulamanın yolunu (`set`) ver; tam bir
ayırıcı olur: sürüklenebilir, ok tuşlarıyla adım adım değişir, Home / End ile sınırlara gider, Enter ya da çift
tıklamayla sıfırlanır ve şu anki değerini ekran okuyuculara bildirir. `value` ve `set` olmadan yalnızca tutamaçtır;
hareketi kendisi yürüten bir bileşen içindir.

## Ne zaman kullanılır

- Kullanıcının boyutunu değiştirdiği bir kenar çubuğu, alt panel ya da sütun: `value` + `set` ile **ResizeHandle**.
- Bir alanı yüzdeyle paylaşan iki bölme: **Splitter** bunu zaten yapar (bölmelerin arasında bir ResizeHandle kullanır).
- Yanaşan (dock) düzende çok sayıda panel: **DockLayout**.
- Her kenarından ve köşesinden taşınıp boyutlanan yüzen bir kutu: **Window**.
- Aynı davranışı kendi çizdiğin bir elementte istemek: bu bileşenin sardığı, `march/behaviors/resize-handle`'daki
  `resizeHandle(el, options)` davranışı.

## Nasıl çalışır

Tutamaç, **konumlandırılmış** üst öğesinin bir kenarına mutlak konumla yerleşen bir `<span class="m-resize-handle">`'dır
(üst öğenin `position: relative` ya da benzeri olması gerekir). Dokunma şeridi 9 px genişliğindedir (dokunmatik
ekranlarda 17 px) ve kenarın tam üstüne ortalanır; görünen çizgi vurgu renginde 2 px'tir.

`ResizeHandle` boyutu hiçbir zaman saklamaz. Sürüklerken `başlangıç değeri + işaretçi mesafesi × scale` hesaplar,
`min` / `max` aralığına sıkıştırır ve her harekette `set(v, false)` çağırır; sürükleme bitince bir kez `set(value, true)`
çağırır, kaydetme anı budur. Sürüklerken Escape başlangıçtaki boyutu geri getirir. Klavyede her adım `set(v, true)`
çağırır. Yazı yönünü izler: sağdan sola bir sayfada `end` kenarını sola sürüklemek şeyi büyütür. `start` ve `top`
kenarlarında `invert` varsayılan olarak açıktır, çünkü başa doğru sürüklemek şeyi o yönde büyütür. Sürüklerken
`is-dragging` sınıfını taşır.

Köşe kenarı (`"bottom-end"` vb.) her zaman yalın tutamaçtır, çünkü köşe iki boyutu birden değiştirir; işaretçi
olaylarını sahibi işler ve klavye için `onStep` verebilir.

## Prop'lar

- `edge` — nerede durduğu: `"end"` (varsayılan), `"start"`, `"top"`, `"bottom"`, bir köşe (`"top-start"`, `"top-end"`,
  `"bottom-start"`, `"bottom-end"`) ya da `"between"`: iki flex öğesinin arasında, normal akışta (bölme çubuğu gibi).
- `value` — şu anki boyut, herhangi bir birimde (px, yüzde). Sayı ya da erişimci; JSX'te `value={$width}` canlı kalır.
- `set` — `(v, done) => void`: sıkıştırılmış yeni boyutu uygula; `done` sürüklemenin sonunda ve her tuşta true'dur.
- `min`, `max` — sınırlar (aynı zamanda `aria-valuemin` / `aria-valuemax` ve Home / End'in gittiği yer).
- `step` — klavye adımı, varsayılan `16`. `bigStep` — Shift + ok ve Page Up / Page Down, varsayılan 4 × `step`.
- `scale` — `() => number`, işaretçi pikseli başına boyut birimi. Varsayılan 1 (px). Yüzdelik bir bölme
  `() => 100 / containerWidth` verir.
- `axis` — `"inline"` ya da `"block"`; kenardan çıkarılır (`top` / `bottom` blok'tur), yalnızca `"between"` için gerekir.
- `invert` — şey başa doğru büyür. `start` ve `top` için varsayılan `true`.
- `reset` — Enter ve çift tıklamada çağrılır (varsayılan boyutu kendisi ayarlamalıdır).
- `onStart`, `onEnd(cancelled)` — sürüklemenin başında ve sonunda; Escape'ten sonra `cancelled` true'dur.
- `onStep(dx, dy, e)` — yalın tutamaç için: ok tuşları onu px cinsinden bir adımla çağırır (16, Shift ile ×4; x RTL'de
  aynalanır) ve tutamacı odaklanabilir yapar.
- `label` — erişilebilir ad, varsayılan çevrilmiş "Resize" ("Boyutlandır"). Neyi boyutlandırdığını yaz: "Kenar çubuğu
  genişliği".
- `line` — `"hover"` (varsayılan: çizgi üzerine gelince, odakta ve sürüklerken), `"always"` (dururken de soluk bir
  çizgi) ya da `"none"`.
- `grip` — `true` ortaya kısa bir çubuk çizer, tutamaç dururken de görünür; bir düğüm kendi işaretini çizer.
- `disabled` — işaretçi olayı yok, Tab sırasında yok. Canlıdır.
- `ref` — elementle çağrılır. `class` — ek sınıflar.
- Geri kalan her şey (`onPointerDown`, `tabindex`, `data-*`) elemente gider. `m:color` çizginin rengini değiştirir.

## Olaylar

Yukarıdaki gibi `set(v, done)`, `onStart()`, `onEnd(cancelled)`, `reset()`, `onStep(dx, dy, e)`. Tutamaçtaki tıklama
yukarı kabarmaz; böylece arkadaki sıralanabilir bir tablo başlığı, boyutlandırmayı bitirdiğinde sıralama yapmaz.

## Örnek

```tsx
import { ResizeHandle } from "march/ui";

function Sidebar(props: { children: unknown }) {
  let $width = Number(localStorage.getItem("sidebar-width")) || 260;
  return <aside class="sidebar" style={{ position: "relative", width: `${$width}px` }}>
    {props.children}
    {/* drag the end edge, or focus it and use the arrows; Enter goes back to 260 */}
    <ResizeHandle
      value={$width}
      set={(w, done) => { $width = w; if (done) localStorage.setItem("sidebar-width", String(w)); }}
      min={180}
      max={480}
      reset={() => { $width = 260; }}
      label="Sidebar width"
      grip
    />
  </aside>;
}
```

## Erişilebilirlik ve klavye

`value` + `set` ile tutamaç, `aria-orientation`, `aria-valuenow`, `aria-valuemin` ve `aria-valuemax` taşıyan,
adı `label` olan, odaklanabilir bir `role="separator"`'dır. Tuşlar: ← → (blok kenarında ↑ ↓) adım atar, Shift + ok ve
Page Up / Down büyük adım atar, Home / End `min` / `max`'a gider, Enter sıfırlar, Escape sürüklemeyi iptal eder. Odağı
kendisi yöneten bir ızgara `tabindex="-1"` verebilir. `onStep` olmayan yalın tutamaç `aria-hidden`'dır ve
odaklanamaz: sahibi klavyeyle boyutlandırmanın başka bir yolunu sunmalıdır.

## Sık yapılan hatalar

- Üst öğeye `position: relative` vermeyi unutmak: tutamaç dışarıdaki başka bir elemente yapışır.
- `value={$width.peek()}` ya da hiç değişmeyen düz bir sayı vermek: tutamaç hep eski boyuttan boyutlandırmaya devam
  eder.
- Her `set` çağrısında depoya kaydetmek: yalnızca `done` true olduğunda kaydet.
- Köşe kenarına `value` + `set` verip çalışmasını beklemek: köşeler yalın tutamaçtır; kendi işleyicinde boyutlandır.
- Birden çok tutamaç varken varsayılan "Resize" adını bırakmak: her birine neyi değiştirdiğini söyleyen bir ad ver.
