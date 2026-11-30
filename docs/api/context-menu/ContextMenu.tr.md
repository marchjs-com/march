`ContextMenu`, sayfanın bir alanında tarayıcının sağ tık menüsünün yerine kendi menünü koyar: bir dosya listesinde
Yeniden adlandır / Çoğalt / Sil, bir tuvalde Kopyala / Yapıştır, bir tablo satırında Yeni sekmede aç. Sağ tıklamada
(ya da tarayıcının uzun basmayı `contextmenu`'ye çevirdiği yerlerde uzun basışta) işaretçinin olduğu yerde, Shift+F10
ya da Menü tuşuyla odaktaki öğede açılır; yani fare olmadan da çalışır. Girdiler `Menu`'nün kullandığı `MenuItem`'ların
aynısıdır ve her açılışta tıklanan öğeden kurulur; böylece tek bir ContextMenu bütün bir listeye hizmet edebilir.

## Ne zaman kullanılır

- İşaretçinin altındaki şey üzerindeki işlemler, insanların sağ tık beklediği bir uygulamada (dosya yöneticileri,
  düzenleyiciler, panolar, tablolar): **ContextMenu**.
- Aynı işlemlere sağ tıklamayı bilmeden de ulaşılabilmeli: satıra görünür bir **Menu** ("⋯" düğmesi) de ekle. Sağ tık
  menüsü bir kısayoldur, tek yol değildir.
- Bir düğmenin altında menü: **Menu**. Denetimlerden oluşan bir panel: **Popover**.

## Nasıl çalışır

ContextMenu alt öğelerin çevresinde `display: contents` olan bir ev sahibi `<div class="m-ctxmenu">` (kutu eklemez,
düzenini değiştirmez) ve menünün ona göre yerleştirildiği sıfır boyutlu sabit bir nokta öğesi çizer. Ev sahibinin
içindeki bir `contextmenu` olayında `when(target)`'ı çağırır; `false` dönerse hiçbir şey olmaz ve tarayıcının kendi
menüsü açılır. Aksi hâlde tarayıcı menüsünü engeller, noktayı işaretçiye taşır (dönüştürülmüş bir üst öğe ya da bir
`<OverlayScope>` için düzelterek), odaktaki öğeyi hatırlar ve açılır. Ev sahibinin içindeki bir öğede Shift+F10 ya da
Menü tuşu, menüyü o öğenin sol üst köşesine yakın açar; `when` o öğe için `false` döndürürse tuş tarayıcıya bırakılır (hiçbir
şey engellenmez).

`items(target, point)` her açılışta bir kez, sağ tıklanan öğeyle (en içteki öğe: satırını bulmak için
`target.closest(...)` kullan) ve işaretçinin `{ x, y }`'siyle çağrılır; gizli girdiler (`hidden`, geçemeyen bir `can`
ya da `visible` olmayan bir eylem) dışarıda kalır. Panel, Menu'deki `menuPanel()`'dir: menü katmanında `role="menu"`
olan bir `PopoverPanel`. Bir girdi seçmek, Escape ya da Tab kapatır; dışarıya basmak da kapatır. Escape ve bir seçim,
odağı önceden odaklı olan öğeye geri verir.

## Prop'lar

- `items` — `(target, point) => MenuItem[]`. Zorunludur. Her girdi bir `MenuItemSpec` (`label`, `onSelect`, `icon`,
  `shortcut`, `danger`, `disabled`, `hidden`, `can`, `checked`, `radio`, `sub`, `href`), bir `action()` ya da bir
  ayraçtır (`"-"` ya da `{ separator: true }`). Girdiler argüman almaz; geri çağrılarında `target`'ı kapanış (closure)
  ile kullan.
- `when` — `(target) => boolean`. O hedef için tarayıcının menüsünü korumak için `false` döndür (metin alanları,
  bağlantılar, kaydedilmek istenen resimler).
- `label` — menünün erişilebilir adı (ör. "File actions").
- `menuClass` — yüzen panele (`.m-menu`) ek sınıflar.
- `class` — alt öğelerin çevresindeki ev sahibine ek sınıflar.
- `children` — sağ tıklamaya yanıt veren alan.

## Örnek

```tsx
import { For } from "march";
import { ContextMenu } from "march/context-menu";
import { prompt, confirm } from "march/ui";

type File = { id: string; name: string };

function FileList(props: { files: () => File[]; rename: (id: string, name: string) => void; remove: (id: string) => void }) {
  const fileOf = (target: Element) => props.files().find((f) => f.id === target.closest("[data-id]")?.getAttribute("data-id"));
  return <ContextMenu label="File actions"
    // keep the browser menu outside the rows
    when={(target) => !!target.closest("[data-id]")}
    items={(target) => {
      const file = fileOf(target)!;
      return [
        { label: "Rename", shortcut: "F2", onSelect: async () => {
          const name = await prompt({ title: "Rename file", value: file.name });
          if (name) props.rename(file.id, name);
        } },
        "-",
        { label: "Delete", danger: true, onSelect: async () => {
          if (await confirm({ title: `Delete ${file.name}?`, danger: true, ok: "Delete" })) props.remove(file.id);
        } },
      ];
    }}>
    <ul class="files">
      <For each={props.files} key="id">{(f) => <li data-id={f().id} tabindex="0">{f().name}</li>}</For>
    </ul>
  </ContextMenu>;
}
```

## Erişilebilirlik ve klavye

Panel, `label` ile adlandırılmış ve `menuitem`'lardan (işaretli girdiler için `menuitemcheckbox` / `menuitemradio`)
oluşan bir `menu`'dür. İlk girdi odak alır; ↑ ↓ Home End girdiler arasında gezer, Enter birini çalıştırır, Escape
kapatır ve odağı geri verir, Tab kapatır. Shift+F10 ve Menü tuşu menüyü odaktaki öğede açar; klavye kullanıcılarının
ulaşabilmesi için satırlar odaklanabilir olmalıdır (`tabindex="0"`, bir bağlantı ya da düğme).

## Sık yapılan hatalar

- Girdileri `items` dışında kurmak: hangi öğenin tıklandığını bilemezler. Satırı her açılışta `target`'tan oku.
- `target`'ı doğrudan satırın sanmak: o en içteki öğedir (bir metin span'ı, bir ikon). `target.closest(...)` kullan.
- İşlemleri yalnızca sağ tık menüsünde sunmak: dokunmatik ve klavye kullanıcıları onları hiç bulamayabilir. Başka bir
  yerde de göster.
- Tarayıcı menüsünü her yerde kapatmak: girdiler ve bağlantılar için `when`'den `false` döndür.
