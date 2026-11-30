`Menu`, yüzen bir seçenek listesi açan düğmedir: tablo satırının sonundaki "⋯", bir belgenin üstündeki "Eylemler"
düğmesi, "Sırala" seçicisi. Girdileri veri olarak tanımlarsın (`items`); Menu tetikleyiciyi, paneli, her girdiyi ve
bir ARIA menüsünün bütün klavye ve ekran okuyucu davranışını çizer. Bir girdi; etiketi ve işleyicisi olan düz bir
nesne, bir bağlantı, onay işaretli bir aç/kapa seçimi, bir ayraç ya da bir `action()` nesnesi olabilir; eylemse yetki
kontrolü, onayı, meşgul durumu ve bildirimleri de birlikte gelir.

## Ne zaman kullanılır

- Tek düğmenin arkasında komut ya da bağlantı listesi: **Menu**.
- Düğmenin arkasında başka türlü yüzen içerik (filtre formu, renk seçici, kısa bir açıklama): **Dropdown**.
- Bir alanda sağ tık ya da uzun basışla açılan menü: **ContextMenu** (Menu'nün panelini paylaşır).
- Form alanı için değer seçmek: **Select** / **Combobox**; menü eylemler içindir, form değerleri için değil.
- Her zaman görünen iki üç eylem: düz **Button**'lar ya da bir **ButtonGroup**; onları menüye saklamak bir tıklamaya
  mal olur.

## Nasıl çalışır

Menu iki düğüm döndürür: tetikleyici ve panel bölgesi. Tetikleyici bir `Button`'dır (yalnız `icon` verirsen
`IconButton`); `aria-haspopup="menu"`, `aria-expanded` ve panele işaret eden `aria-controls` taşır. Menu tek bir
sinyal tutar: "açık".

- **Açılış:** tıklama paneli açar ve odağı ilk girdiye taşır; tetikleyicide ↓ ilk girdide, ↑ son girdide açar.
  Tetikleyiciye yeniden tıklamak kapatır.
- **Panel**, tetikleyiciye göre yerleşen (`placement`, varsayılan `bottom-start`; yer yoksa ters yöne geçer), yüzen
  katmandaki `role="menu"`'lü bir `Popover` panelidir. Yalnızca açıkken vardır: kapanınca girdileri sayfadan kalkar.
- **Girdiler** panel her çizildiğinde hesaplanır: `items` (liste ya da erişimci) okunur ve `itemVisible(girdi, args)`
  false dönen her girdi çıkarılır: `hidden` bir girdi, kullanıcının `can` yetkisine sahip olmadığı bir girdi ya da
  `visible(...args)` false dönen bir eylem. Ayraçlar kalır.
- **Seçmek:** düğme girdisini seçmek menüyü kapatır, odağı tetikleyiciye geri verir, sonra `onSelect(...args)`'ı
  çağırır. Eylem girdisi `action.run(...args)`'ı çağırır; hataları zaten bildirim olarak gösterildiğinden Menu onları
  yok sayar. Bağlantı girdisi (`href`) gezinir (yönlendirici varsa onunla) ve tıklamadan hemen sonra menüyü kapatır.
- **Kapatmak:** Escape kapatır ve odağı tetikleyiciye döndürür; Tab kapatır ve odağın ilerlemesine izin verir; dışarıya
  basmak kapatır.

Her girdi bir `ListRow` (`role="menuitem"`) olarak çizilir: başta ikon, etiket, isteğe bağlı `sub` satırı, sonda onay
işareti (`checked` için) ve `Kbd` biçiminde kısayol.

## Prop'lar

- `items` — zorunlu. Girdiler; bir liste ya da liste döndüren erişimci. Her girdi şunlardan biridir:
  - `{ label, onSelect?, icon?, href?, danger?, disabled?, hidden?, can?, shortcut?, checked?, radio?, current?, sub? }`.
    `label`, `disabled`, `hidden`, `checked`, `current` ve `sub` erişimci olabilir. `disabled` düğme girdilerinde
    geçerlidir. `checked` (`false` bile olsa) bir `menuitemcheckbox` yapar, `radio: true` ile `menuitemradio`.
    `current` kullanıcının şu an bulunduğu yerin girdisini renklendirir. `shortcut` yalnızca gösterilir (`"mod+e"`,
    Ctrl+E ya da ⌘E olarak görünür).
  - bir `action()` nesnesi: etiket, ikon, tehlike, kısayol (`key`), devre dışı ve görünürlük ondan gelir.
  - `"-"` ya da `{ separator: true }`: ayraç.
- `args` — her `onSelect`'e, eylemlere ve onların `visible` / `disabled` kontrollerine verilen argümanlar (liste ya da
  erişimci). Tipik olarak `args={[row]}`.
- `label` — tetikleyici metni; hem tetikleyicinin hem panelin erişilebilir adı.
- `icon` — yalnız ikonlu bir tetikleyici çizer (`label` onun adı olur).
- `trigger` — tetikleyicinin kendi içeriğin (bir düğüm ya da metin olarak kullanılan bir string).
- `variant` / `size` — tetikleyicinin Button görünümü ve boyutu (varsayılan `secondary`, `md`).
- `disabled` — tetikleyiciye basılamaz (boolean ya da erişimci).
- `placement` — panelin yönü; ör. sağ kenardaki bir menü için `"bottom-end"`. Varsayılan `"bottom-start"`.
- `class` — tetikleyicinin sınıfları; `panelClass` — panelin sınıfı.

## Örnek

```tsx
import { Menu, action } from "march/ui";
import { more, edit, copy, trash } from "march/icons";

type File = { id: string; name: string; locked: boolean };

const remove = action("Delete", (f: File) => api.remove(f.id), { danger: true, icon: trash, confirm: true, can: "files.delete" });

function FileRow(props: { file: File; rename: (f: File) => void; duplicate: (f: File) => void }) {
  let $sort = "name";
  return <tr>
    <td>{props.file.name}</td>
    <td>
      {/* icon-only trigger; args are passed to every handler and to the action */}
      <Menu icon={more} label={`Actions for ${props.file.name}`} placement="bottom-end" args={[props.file]} items={[
        { label: "Rename", icon: edit, shortcut: "F2", onSelect: props.rename, disabled: () => props.file.locked },
        { label: "Duplicate", icon: copy, onSelect: props.duplicate },
        "-",
        remove, // hidden without the permission, asks before running
      ]} />
      {/* on / off choices: radio items with a check mark */}
      <Menu label="Sort" variant="ghost" size="sm" items={["name", "date", "size"].map((k) => (
        { label: k, radio: true, checked: () => $sort === k, onSelect: () => { $sort = k; } }))} />
    </td>
  </tr>;
}
```

## Erişilebilirlik ve klavye

Tetikleyici bir menü açtığını ve açık olup olmadığını duyurur. Panelde ↑ ↓ etkin girdiler arasında gezer (uçlarda
başa döner), Home ve End ilk ve son girdiye atlar, Enter ya da Space çalıştırır, Escape kapatır ve odağı tetikleyiciye
döndürür, Tab kapatır ve devam eder. Devre dışı girdiler atlanır. İşaretli girdiler `aria-checked` taşır; tikin kendisi
süstür. Ayraçlar `role="separator"`'dır. Panelin adı `label`'dır.

## Sık yapılan hatalar

- `checked` bir girdinin kendiliğinden değişmesini beklemek: sinyalini `onSelect`'te değiştir; Menu yalnızca
  `checked`'i yansıtır.
- `label` olmadan yalnızca `icon` vermek: tetikleyicinin erişilebilir adı olmaz.
- Menu'ye form alanları ya da uzun içerik koymak: `Dropdown` kullan; menü paneli yalnızca menü girdileri arasında gezer.
- `href` girdisinde `disabled`'ın onu engellemesini beklemek: bağlantı girdileri bunu yok sayar; girdiyi `hidden` ile
  çıkar.
- Eylem girdisinin hatalarını Menu'nün çevresinde yakalamaya çalışmak: eylem onları bildirim olarak gösterir, yeniden
  fırlatılmaz.
