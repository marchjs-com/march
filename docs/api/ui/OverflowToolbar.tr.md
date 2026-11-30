`OverflowToolbar`, genişliğine uyum sağlayan tek satırlık bir araç çubuğudur (bir düzenleyicinin, tablonun ya da
tuvalin üstündeki çubuk). Hiç alt satıra geçmez, düğmelerini hiç sıkıştırmaz: yer yetmeyince en düşük `priority`'li
öğeler sondaki "More" menüsüne (⋯) taşınır, yer açılınca kısa bir animasyonla geri gelir. Her öğe ya senin tanımladığın
düz bir düğmedir (`label`, `icon`, `onSelect`) ya da Command yöneticisinden bir **komut kimliği**; o durumda etiket,
ikon, kısayol, kullanılabilirlik, yetki ve meşgul durumu komuttan gelir; komut paleti, menüler ve bu araç çubuğu hep
aynı şeyi gösterir.

## Ne zaman kullanılır

- Dar ve geniş ekranlara aynı şekilde sığması gereken bir araç sırası: **OverflowToolbar**.
- Her zaman sığan iki-dört ilgili düğme: **ButtonGroup** (daha sade, ölçüm yok).
- Tek düğmenin arkasında komut listesi: **Menu**.
- Yalnızca geri al / yinele çifti: **UndoRedo** (ya da `undo` / `redo` komutlarını bu araç çubuğuna koy).

## Nasıl çalışır

Araç çubuğu üç parçalı bir `<div role="toolbar">`'dır: öğe sırası, More düğmesi ve isteğe bağlı `end` yuvası.

- **Bağlama.** Ayraç olmayan her öğe `commandBinding` ile bağlanır: kendi `label`, `icon`, `shortcut`, `disabled` ve
  `onSelect` değerlerin önce gelir; vermediklerin `command`'ın adlandırdığı komuttan gelir. Kullanıcının göremeyeceği
  (yetkisi olmayan) komutun öğesi tamamen çıkarılır. Kayıtlı olmayan bir komutu adlandıran öğe gösterilir ama komut
  ortaya çıkana kadar devre dışıdır.
- **Sığdırma.** Sıranın genişliği izlenir. Değişince araç çubuğu her öğeyi ölçer ve geri kalanlar ile More düğmesi
  sığana kadar en düşük öncelikli olanları (`hidden` özniteliğiyle) gizler. Ayraç, kendinden önceki öğenin önceliğiyle
  sayılır; gizli bir öğenin yanında ya da kenarda kalan ayraç da gizlenir.
- **More menüsü.** Tam olarak gizli öğeleri, sırasıyla, ikonları, kısayolları, `danger` ve devre dışı durumlarıyla
  listeleyen bir `Menu`'dür (ghost, küçük, ⋯ ikonlu, `bottom-end`'de açılır); ayraçlar menü ayracı olur. Hiçbir şey
  taşmıyorsa More düğmesinin kendisi gizlenir.
- **Düğmeler.** İkonu olan öğe, `showLabel` yoksa yalnız ikonludur (etiketi artı kısayoluyla adlandırılan, `Tooltip`'li
  bir `IconButton`); değilse etiketli, ghost bir `Button`. `pressed` aç/kapa yapar (`aria-pressed`), `shortcut`
  `aria-keyshortcuts` yazar, meşgul bir komut `is-busy` ekler.
- **Klavye.** Araç çubuğunun tek bir Tab durağı vardır; ← → Home End, More düğmesi dahil görünür ve etkin düğmeler
  arasında gezer (sağdan sola sayfalarda aynalanır).

## Prop'lar

- `items` — zorunlu. `ToolbarItem` listesi ya da erişimcisi: `{ id, label?, icon?, onSelect?, command?, pressed?,
  disabled?, shortcut?, priority?, showLabel?, danger?, separator? }`. `id` öğeyi adlandırır. `priority` (varsayılan
  0): yüksek olan daha uzun görünür kalır. `separator: true` dikey bir ayraç yapar (diğer alanlar yok sayılır).
  `label`, `pressed` ve `disabled` erişimci olabilir. `shortcut` yalnızca gösterilir.
- `label` — zorunlu. Araç çubuğunun erişilebilir adı ("Belge araçları").
- `size` — `"sm"` (varsayılan) ya da `"md"`; düğmeler buna uyar.
- `end` — öğelerden sonra gelen, hiç taşmayan içerik (arama alanı, kayıt durumu).
- `moreLabel` — More düğmesinin ve menüsünün adı. Varsayılan "More actions" (çevrilir).
- `moreIcon` — More düğmesinin ikonu. Varsayılan: üç nokta.
- `tooltips` — `false` yalnız ikonlu düğmelerin ipuçlarını kaldırır; erişilebilir adlar kalır. Varsayılan `true`.
- `motion` — bir öğenin More menüsünden nasıl geri geldiği: `"pop"` (varsayılan), `"fade"`, `"none"` / `false` ya da
  kendi animasyonunu çalıştırmak için `(el) => …`.
- `class` — araç çubuğuna eklenen sınıflar. `m:color` vurgu rengini belirler.

## Örnek

```tsx
import { OverflowToolbar } from "march/ui";
import { command } from "march/managers/command";
import { plus, columns, trash, search, save } from "march/icons";

// a command: its title, icon, shortcut and availability show in the toolbar, menus and palette
command({ id: "doc.save", title: "Save", icon: save, shortcut: "mod+s", run: () => api.save() });

function EditorBar(props: { create: () => void; remove: () => void }) {
  let $split = false;
  return <OverflowToolbar label="Document tools" items={[
    { id: "new", label: "New", icon: plus, onSelect: props.create, priority: 10 },
    { id: "save", command: "doc.save", priority: 9, showLabel: true },
    { id: "sep1", separator: true },
    // a toggle: aria-pressed follows the signal
    { id: "split", label: "Split view", icon: columns, pressed: () => $split, onSelect: () => { $split = !$split; } },
    { id: "delete", label: "Delete", icon: trash, danger: true, onSelect: props.remove },
  ]} end={<input type="search" placeholder="Find" aria-label="Find in document" />} />;
}
```

## Erişilebilirlik ve klavye

`aria-label`'lı `role="toolbar"`. Tek Tab durağı: ← ve → (sağdan sola metinde yer değiştirir), Home ve End More düğmesi
dahil düğmeler arasında gezer; gizli ve devre dışı düğmeler atlanır. Aç/kapa düğmeleri `aria-pressed` kullanır,
kısayollar `aria-keyshortcuts` ile bildirilir, yalnız ikonlu düğmelerin her zaman adı vardır (etiket artı kısayol) ve
üzerine gelince ve odakta ipucu gösterir. More menüsüne taşınan öğelere orada menü girdisi olarak ulaşılır.

## Sık yapılan hatalar

- Her öğeye aynı önceliği vermek: o zaman sondan başlayarak taşarlar. Önemlileri daha yüksek sırala.
- Bir öğenin `shortcut`'ının tuşu bağlamasını beklemek: araç çubuğu onu yalnızca gösterir (ipucu,
  `aria-keyshortcuts`, menü).
- More menüsünde basılı durumuna güvenmek: taşan bir aç/kapa öğesi onay işaretsiz düz bir menü girdisi olarak görünür;
  önemli aç/kapa öğelerine yüksek öncelik ver.
