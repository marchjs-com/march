`TerminalWindow`, **taşınabilir ve yeniden boyutlandırılabilir bir `Window` içindeki `Terminal`**dir: kişinin sürükleyip
boyutlandırabildiği, kenara yapıştırabildiği, küçültüp büyütebildiği ve kapatabildiği, Windows, Mac ya da HADİ tarzı başlık
çubuklu yüzen bir konsol. Terminal pencereyi doldurur.

## Ne zaman kullanılır

- Bir sayfanın ya da uygulamanın üstünde yüzmesi gereken konsol (geliştirici konsolu, yardım masası kabuğu, demo "terminal
  uygulaması").
- Birkaç pencereli bir "masaüstü": pencerelere yer veren bir kapsayıcıya koy.
- Terminal sayfanın yerleşiminin bir parçasıysa (yerleştirilmiş bir panel) doğrudan **Terminal** kullan.

## Nasıl çalışır

`TerminalWindow` ince bir sarmalayıcıdır: prop'larını ikiye ayırır. Pencerenin kendi prop'ları `Window`'a gider: `title`
(varsayılan `"Terminal"`), `icon` (varsayılan terminal ikonu), `chrome` (görünüm: `"hadi"` varsayılan, `"mac"`,
`"windows"`), `x`, `y`, `width` (varsayılan 560), `windowHeight` (varsayılan 340), `minWidth` (varsayılan 280), `minHeight`,
`state` ve `onStateChange` (normal / küçültülmüş / büyütülmüş), `open` ve `onClose`, `minimizable`, `maximizable`,
`closable`, `movable`, `resizable`, `snap` ve `class`. Diğer her prop içteki `Terminal`'e gider (`commands`, `prompt`,
`scheme`, `welcome`, `fallback`, `ref`...); onun `height`'ı pencereyi doldurması için `100%` yapılır.

- **Canlı prop'lar canlı kalır.** Her prop reaktif bir getter olarak iletilir; `scheme`, `prompt`, `chrome` ya da `open` için
  verilen sinyal iki tarafta da çalışmaya devam eder.
- **`persist`** ikisini de anahtarlar: terminalin geçmişi `m.term.<persist>` altında, pencerenin konumu ve boyutu
  `term.<persist>` altında saklanır.
- Olay prop'ları (`onClose`, `onStateChange`, `ref`...) olduğu gibi iletilir.
- Pencere en yakın konumlandırılmış atasının içinde hareket eder; yüzmesini istiyorsan `position: relative` olan bir kapsayıcıya koy;
  kendini nasıl konumlandırdığı için `Window`'a bak.

Komutlar, çıktı araçları ve klavye için **Terminal**'e bak; oradaki her şey aynen geçerlidir.

## Prop'lar

Tüm `TerminalProps` ve ek olarak: `title`, `icon`, `chrome`, `x`, `y`, `width`, `windowHeight` (px), `minWidth`,
`minHeight`, `state`, `onStateChange`, `open`, `onClose`, `minimizable`, `maximizable`, `closable`, `movable`, `resizable`,
`snap`.

## Örnek

```tsx
import { TerminalWindow, Button, ansi } from "march/ui";

function Desk() {
  let $open = false;
  return <div style="position:relative;min-height:420px">
    <Button on:click={() => { $open = true; }}>Open console</Button>
    <TerminalWindow
      open={$open} onClose={() => { $open = false; }}
      title="Console" chrome="mac" x={40} y={60} width={520} windowHeight={300}
      persist="desk-console" welcome="[info] type help" prompt="~ "
      commands={{ time: (_a, io) => io.print(ansi.cyan(new Date().toLocaleTimeString())) }} />
  </div>;
}
```

## Sık yapılan hatalar

- `TerminalWindow`'a `height` verip pencerenin boyutlanmasını beklemek: `windowHeight` kullan; terminalin yüksekliği her zaman
  `100%`'dür.
- `open` vermeyip pencerenin neden geri gelmediğini merak etmek: `open` olmadan kapat düğmesi pencereyi yeniden çizilene dek kaldırır; `open` ve `onClose` ile yönet.
- `position: relative` olmayan bir kapsayıcıya koymak: `x` ve `y` o zaman başka bir atasına göre ölçülür.
