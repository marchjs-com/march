`Window`, sayfandaki bir alanın içinde masaüstü tarzı bir pencere çizer: başlık çubuğu ve gövdesi olan bir çerçeve;
kullanıcı onu başlık çubuğundan taşıyabilir, her kenarından ya da köşesinden boyutlandırabilir, bir kenara bırakarak
alanın bir yarısına yanaştırabilir, bütün alanı kaplatabilir, başlık çubuğuna kadar küçültebilir ve kapatabilir.
Masaüstü gibi çalışan araçlar içindir: bir panonun üstünde not penceresi, düzenleyicinin yanında terminal, sohbet
penceresi, birkaç yüzen denetçi. Üç görünüm hazırdır: `"hadi"` (varsayılan), `"mac"` (trafik ışığı düğmeler) ve
`"windows"` (kare düğmeler, kırmızı kapatma).

## Ne zaman kullanılır

- Kullanıcının tek bir alan içinde serbestçe yerleştirdiği yüzen paneller: **Window**.
- Devam etmeden önce yanıtlanması gereken modal bir soru ya da form: **Dialog** (sayfayı kilitler; Window kilitlemez).
- Bir yandan kayarak gelen panel: çekmece (`openDrawer`).
- Kullanıcının yalnızca boyutlandırdığı sabit bölmeler: **Splitter** ya da **DockLayout**.
- Pencerede terminal: `march/composite`'ten **TerminalWindow**; bir Window içindeki Terminal'dir.

## Nasıl çalışır

Pencere, kendi **alanında**, yani en yakın konumlandırılmış üst öğede mutlak konumlu bir `<section class="m-win">`'dir
(kapsayıcıya `position: relative` ve bir boyut ver). Yeri ve boyutu (`x`, `y`, `width`, `height`, px) iç bir sinyalde
durur ve CSS değişkenleri olarak yazılır. Geometri mantıksaldır: `x` satır başından ölçülür, sağdan sola bir sayfada
pencere aynalanır. İlk yerleşimde pencere konumlanır (varsayılan ortada, 32 × 20 rem) ve sonra izlenir: alan küçülünce
pencere, en azından başlık çubuğu içeride kalacak şekilde kayar ve küçülür.

Durum şunlardan biridir: `"normal"` (kendi yerinde ve boyutunda yüzer), `"maximized"` (alanı kaplar), `"start"` /
`"end"` (soldan sağa sayfada sol / sağ yarı), `"bottom"` (alt yarı) ya da `"minimized"` (alanın altında başlık çubuğuna
katlanmış, gövde gizli). Kaplarken ya da yanaşırken yalnızca durum değişir; yüzen geometri saklanır, "Eski boyutuna
getir" onu tam olarak geri getirir. Kaplamış ya da yanaşmış bir pencereyi çubuğundan sürüklemek onu işaretçinin altında
kendi boyutuna döndürür.

Taşıma: başlık çubuğunu sürükle. Alanın bir kenarına yakın (18 px) sürüklerken renkli bir önizleme nereye yanaşacağını
gösterir; oraya bırakmak durumu ayarlar (üst kenar = kapla). Boyutlandırma her kenar ve köşedeki bir `ResizeHandle`
tutamacıyla yapılır, yalnızca pencere `normal` iken. Bir penceredeki herhangi bir şeye tıklamak ya da odaklanmak onu
öne getirir (ortak bir z-index sayacı). `persist="notes"` yeri, boyutu ve durumu her taşıma, boyutlandırma ve durum
değişiminden sonra `localStorage`'da `m.win.notes` altına kaydeder ve bir sonraki ziyarette geri yükler.

Kapatma: `open` prop'u yoksa kapatma düğmesi pencereyi gizler (DOM'da kalır, gizlidir) ve `onClose`'u çağırır. `open`
varsa pencere `open` true iken görünür ve kapatma düğmesi yalnızca `onClose`'u çağırır; sinyalini false yapan sensin.

## Prop'lar

- `title` — başlık metni (canlı); ekran okuyucular için pencerenin adı da olur. `icon` — önündeki ikon.
- `chrome` — `"hadi"` (varsayılan), `"mac"` ya da `"windows"`. Canlıdır.
- `x`, `y`, `width`, `height` — px cinsinden başlangıç yeri ve boyutu. Varsayılan 32 × 20 rem, alanın ortasında.
- `minWidth`, `minHeight` — boyutlandırırken en küçük boyut, varsayılan 220 × 120 px.
- `state` — başlangıç durumu ya da dışarıdan yönetmek için bir erişimci. `persist` ile kaydedilmiş durum başlangıç
  değerinin önüne geçer; canlı bir `state`'in sonraki değişiklikleri yine uygulanır. `onStateChange(state)` — kullanıcı
  (ya da API) durumu değiştirince çağrılır.
- `open` — true iken görünür (canlı). `onClose()` — kapatma düğmesine basıldı.
- `minimizable`, `maximizable`, `closable` — `false` o düğmeyi gizler. `maximizable={false}` çubuğa çift tıklamanın
  ve Enter tuşunun alanı kaplatmasını da durdurur.
- `movable` — `false` yeri sabitler (sürükleme ve ok tuşları bir şey yapmaz; düğmeler çalışır).
- `resizable` — `false` boyutlandırma tutamaçlarını ve Shift + ok ile boyutlandırmayı kaldırır.
- `snap` — `false` bırakınca yanaşmayı kapatır.
- `persist` — `localStorage` anahtarının bir parçası.
- `labels` — kendi metinlerin: `{ close, minimize, restore, maximize, move, moveHint }` (varsayılanlar çevrilir).
- `icons` — kendi düğme ikonların: `{ close, minimize, maximize, restore }`; her biri bir ikon, metin ya da düğüm.
- `color` — çerçeve vurgusu için bir renk belirteci: başlık ikonu, düğme üzerine gelme, yanaşma önizlemesi.
- `stripe` — `false`, "hadi" görünümünün marka şeridini kaldırır.
- `animated` — `false`: yer ve boyut geçişsiz, hemen değişir.
- `class` — `.m-win`'e eklenen sınıflar. Parçalar: `.m-win-bar`, `.m-win-title`, `.m-win-buttons`, `.m-win-btn`
  (`.m-win-close`, `.m-win-min`, `.m-win-max`), `.m-win-body`, `.m-win-snap`.
- `ref` — pencerenin API'sini alır: `state()`, `set(state)`, `restore()`, `close()`, `focus()` (öne getir + çubuğa
  odaklan).
- `children` — gövde.

## Olaylar

`onStateChange(state)` ve `onClose()`. `ref`, koddan açmak, kaplatmak ya da odaklamak için API'yi verir.

## Örnek

```tsx
import { If } from "march";
import { Window, Button, type WindowApi } from "march/ui";

function Desk(props: { notes: unknown; chat: unknown }) {
  let $chatOpen = true;
  let notes: WindowApi | undefined;
  return <div class="desk" style={{ position: "relative", height: "600px" }}>
    <Button on:click={() => notes?.focus()}>Show notes</Button>
    {/* place, size and state come back after a reload */}
    <Window title="Notes" chrome="mac" persist="notes" x={24} y={48} width={360} height={280} ref={(api) => { notes = api; }}>
      {props.notes}
    </Window>
    {/* controlled visibility: the close button sets the signal to false */}
    <Window title="Chat" open={$chatOpen} onClose={() => { $chatOpen = false; }} minimizable={false} snap={false}>
      {props.chat}
    </Window>
    <If when={!$chatOpen}><Button on:click={() => { $chatOpen = true; }}>Open chat</Button></If>
  </div>;
}
```

## Erişilebilirlik ve klavye

Pencere, başlığıyla etiketlenen (`aria-labelledby`) bir `<section>`'dır. Başlık çubuğu odaklanabilir
(`role="toolbar"`, adı "Pencereyi taşı", tuşlarını anlatan bir açıklamayla). Odaktaki çubukta: oklar pencereyi 16 px
taşır (Alt: 1 px), Shift + oklar boyutlandırır, Enter alanı kaplatır ya da eski boyutuna getirir (`maximizable={false}` iken değil), Escape kaplamış,
yanaşmış ya da katlanmış bir pencereyi eski hâline getirir. Her düğmenin durumu izleyen bir adı vardır ("Alanı kapla" /
"Eski boyutuna getir", "Küçült" / "Eski boyutuna getir"). Sistemin hareketi azaltma ayarı geçişleri kısaltır.

## Sık yapılan hatalar

- Konumlandırılmış kapsayıcı olmaması: pencere dışarıdaki başka bir elemente (ya da sayfaya) yerleşir. Alana
  `position: relative` ve bir yükseklik ver.
- `open` verip `onClose`'da onu hiç false yapmamak: kapatma düğmesi o zaman hiçbir şey yapmıyor gibi görünür.
- Kapatılan (`open`'sız) pencerenin kaldırılacağını sanmak: yalnızca gizlenir; kaldırmak için `<If>` içinde çiz.
- `persist` ile `state`'i birlikte kullanmak: başta kaydedilmiş durum `state` prop'unun önüne geçer (kişinin son düzeni
  döner); canlı bir `state` erişimcisinin sonraki değişiklikleri yine uygulanır.
