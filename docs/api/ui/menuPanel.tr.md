`menuPanel(options)`, bir menünün yüzen panelini tetikleyicisiz çizer. `Menu`, `ContextMenu` ve `DockLayout`'un
sekme menüsünün paylaştığı tek paneldir: bir bağlantı elementinin yanına yerleşen, `role="menu"`'lü bir `Popover`
paneli; girdileri `renderItem` ile listeler ve klavyeyi yönetir (↑ ↓ Home End girdiler arasında gezer, Escape kapatır
ve odağın geri dönmesini ister, Tab kapatır). Menüyü açmanın kendi yolun zaten varsa (bölünmüş düğme, bir tuval
tıklaması, özel bir tetikleyici) ve March menülerinin görünüm ve davranışını birebir istiyorsan kullanırsın.

Bileşen yazarları için dışa açılmış iç bir yapı taşıdır. Uygulama kodunda `Menu` (menülü düğme) ya da `ContextMenu`
(sağ tık) kullan.

## Parametreler

`options` bir nesnedir:

- `anchor` — zorunlu. `() => Element | undefined`: panelin yanına yerleştiği element.
- `open` — zorunlu. `() => boolean`: panelin gösterilip gösterilmediği. Genellikle senin tuttuğun bir sinyal.
- `close` — zorunlu. `(refocus?: boolean) => void`: panel kapanmak istediğinde çağrılır. Escape'ten ya da bir düğme
  girdisi seçildikten sonra `refocus` doğrudur; o zaman odağı geldiği yere geri taşı. `open` sinyalini burada false
  yap: panel kendini kapatmaz.
- `items` — zorunlu. `() => readonly MenuItem[]`: bu açılışın girdileri. Önce `itemVisible` ile süz; `menuPanel`
  girdileri kendisi gizlemez.
- `args` — `() => unknown[]`: `onSelect`'e ve eylemlere verilen argümanlar.
- `label` — panelin erişilebilir adı (metin ya da erişimci).
- `id` — panelin id'si (tetikleyicinin `aria-controls`'unu buna yönelt).
- `class` — panele eklenen sınıf (`m-menu`'ye eklenir).
- `placement` — varsayılan `"bottom-start"`; yer yoksa ters yöne geçer.
- `ref` — panel elementini alır (ilk girdiyi `menuItems` ile odaklamak için).

## Dönüş değeri

Bileşenine yerleştireceğin bir düğüm (Popover bölgesi). `open()` doğruyken paneli yüzen katmanda çizer, değilse hiçbir
şey çizmez.

## Örnek

Bölünmüş düğme: ana kısım varsayılan eylemi çalıştırır, ok diğer seçeneklerin menüsünü açar.

```tsx
import { signal } from "march";
import { Button, IconButton, menuPanel, menuItems, type MenuItem } from "march/ui";
import { chevronDown } from "march/icons";

function SplitSave(props: { save: () => void; items: MenuItem[] }) {
  const open = signal(false);
  let arrow: HTMLElement | undefined, panel: HTMLElement | undefined;
  return <span class="split">
    <Button variant="primary" on:click={props.save}>Save</Button>
    <IconButton ref={(el: HTMLElement) => { arrow = el; }} icon={chevronDown} label="More save options"
      aria-haspopup="menu" aria-expanded={() => String(open())} aria-controls="save-menu"
      on:click={() => { open.set(true); queueMicrotask(() => menuItems(panel)[0]?.focus()); }} />
    {menuPanel({
      id: "save-menu", label: "Save options", anchor: () => arrow, open, items: () => props.items,
      close: (refocus) => { open.set(false); if (refocus) arrow?.focus(); },
      ref: (el) => { panel = el; }, placement: "bottom-end",
    })}
  </span>;
}
```

## Sık yapılan hatalar

- `close` içinde `open`'ı false yapmamak: Escape, Tab ve seçimler paneli açık bırakır.
- Süzülmemiş girdi vermek: gizli girdiler ve kullanıcının kullanamayacağı girdiler görünür. `itemVisible` ile süz.
- Odağın panele kendiliğinden geçmesini beklemek: geçmez (Menu bunu `menuItems(panel)[0]?.focus()` ile yapar).
