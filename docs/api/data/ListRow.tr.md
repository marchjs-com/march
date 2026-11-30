`ListRow`, listelerin yapıldığı tek satırdır: başta bir şey (ikon, avatar, durum noktası, küçük görsel), bir başlık,
isteğe bağlı ikinci bir satır ve sonda bir şey (rozet, klavye kısayolu, ok, saat). Aynı satır `href` verince bağlantı,
`onClick` verince düğme, davranışı listesi yönetiyorsa her rolü alabilen düz bir öge (seçenek, menü ögesi, ağaç ögesi)
olur. March'taki menüler, kenar çubukları, komut paletleri, dosya listeleri ve ağaçlar satırlarını bununla çizer;
böylece hepsi aynı görünür ve aynı davranır.

## Ne zaman kullanılır

- Gezinme listesi, ayarlar listesi, kişi listesi ya da arama sonuçlarındaki satır: **ListRow**.
- Görselli ve uzun metinli tıklanabilir kart: **Card** (küçük bir karo için `direction="column"` ile ListRow).
- Sütunları olan veri tablosu satırı: **DataGrid**.
- İç içe, açılıp kapanan hiyerarşi: **Tree** / **TreeView** (satırları için ListRow kullanırlar).
- Kayan metni yüklememesi gereken hafif bir bileşen: `PlainListRow` (iç kullanım, aynı prop'lar; uzun metin kesilir).

## Nasıl çalışır

`ListRow` bir kez çalışır ve elementini prop'lardan seçer: `href` → bağlantı (uygulamada yönlendirici varsa onun
`Link`'i, yoksa `<a>`); `as` olmadan `onClick` → `<button type="button">`; aksi hâlde `as` ile adı verilen öge
(varsayılan `<div>`). İçine dört yuva yerleştirir: `.m-listrow-lead`, `.m-listrow-text` (başlık ve alt metin),
`.m-listrow-trail` ve `.m-listrow-actions`.

- Her durum prop'u (`active`, `selected`, `disabled`, `size`, `color`, `align`, `direction`, `indicator`, `tooltip`)
  bir değer ya da erişimci alır; yalnızca ilgili sınıf ya da öznitelik güncellenir.
- Sığmayan düz metin başlık ya da alt metin, üzerine gelince ya da odaklanınca kayarak görünür (OverflowText); satır
  etkin ya da seçiliyken kaymayı sürdürür. Başlığın düz metin olup olmadığına satır kurulurken bir kez karar verilir;
  düğüm olduğu gibi yerleştirilir. `overflow="ellipsis"` metni keser, `"wrap"` alt satıra geçirir.
- `actions`, satır üzerinde iş gören denetimlerdir (sil, daha fazla). Bağlantının ya da düğmenin içine asla konmazlar
  (geçersiz HTML olur): bağlantı / düğme satırında bileşen ikisini `.m-listrow-wrap` içine alır ve eylemleri satırın
  yanına koyar; düz satırda sona yerleşirler.
- `selected`'ın nasıl bildirileceği ögeye bağlıdır: düğmede `aria-pressed`; `radio`, `checkbox`, `menuitemradio`,
  `menuitemcheckbox`, `switch` rollerinde `aria-checked`; `option`, `tab`, `treeitem`, `row`, `gridcell` rollerinde
  `aria-selected`. Uygun rolü olmayan düz öge yalnızca görünümü alır.
- `disabled` düğmeyi devre dışı bırakır, bağlantının `href`'ini kaldırır, diğer ögelerde `aria-disabled` yazar ve
  `onClick`'i etkisiz kılar.
- Satırın tanımadığı her prop (`role`, `aria-*`, `tabindex`, `data-*`, `id`, `ref`, `onKeyDown`…) satır ögesine geçer;
  böylece kapsayan liste gezici odak ve klavye yönetimini onun üzerinde kurabilir.

## Prop'lar

- `lead` — baş yuvası: `march/icons`'tan bir ikon, kısa metin (emoji) ya da bir düğüm (Avatar, StatusDot, görsel).
- `title` — ana satır: metin (sığmazsa kayar), düğüm ya da erişimci. `title` yoksa alt öğeler kullanılır.
- `sub` — ikinci satır; soluk ve daha küçük.
- `trail` — satırın içindeki son yuva: Badge, Kbd, Chevron, bir saat, bir sayı.
- `actions` — satır için denetimler (IconButton…); bağlantı / düğme satırının yanında, düz satırın sonunda.
- `href` — satırı bağlantı yapar. `onClick` — düğme yapar; `as` ile o ögeye tıklama dinleyicisi ekler.
- `as` — bağlantı ya da düğme olmayan satırın ögesi: `"div"` (varsayılan), `"li"`, `"span"` (kendi düğmenin içinde),
  `"label"`, `"article"` (karo) ya da dinleyicilerini kendisi kuran bir kapsayıcı için `"button"`.
- `titleAs` — `"h2"`…`"h6"`, `"p"`, `"div"`, `"span"` (varsayılan). Başlık ya da paragraf kaymaz, alt satıra geçer.
  `subAs` — `"p"`, `"div"`, `"span"` (varsayılan).
- `direction` — `"row"` (varsayılan: baş, metnin yanında) ya da `"column"` (karo: baş üstte, son yuva metnin altında).
- `active` — geçerli satır (bu sayfa, vurgulanan seçenek): renklenir; doğruyken bağlantı `aria-current="page"` alır.
- `selected` — seçilmiş satır: renklenir ve kalınlaşır, yukarıdaki gibi bildirilir.
- `disabled` — soluk ve kullanılamaz.
- `interactive` — tıklamayı kapsayıcının yönettiği düz satır için üzerine gelme görünümü ve işaretçi (liste kutusu
  seçeneği).
- `size` — `"xs"` (durum çubuğu ögesi), `"sm"`, `"md"` (varsayılan), `"lg"`.
- `color` — etkin / seçili renginin tema renk belirteci. Varsayılan: vurgu rengi.
- `align` — `"center"` (varsayılan) ya da `"start"` (uzun, alt satıra geçen metnin yanında baş ve son yuva üstte).
  Sütunda `"center"` karoyu ortalar.
- `overflow` — `"scroll"` (varsayılan), `"ellipsis"` ya da `"wrap"`. `marquee` — OverflowText seçenekleri
  (`{ mode: "loop" }`).
- `indicator` — etkin satırın başlangıç kenarında bir çubuk. Varsayılan `false`.
- `tooltip` — tarayıcının ipucu (HTML `title` özniteliği; `title` prop'u ana satırdır).
- `class` — satıra eklenen sınıflar.

## Olaylar

`onClick(event)` `MouseEvent`'i alır; devre dışı satırda çağrılmaz (varsayılan davranış da engellenir). Diğer
dinleyiciler (`onKeyDown`, `onPointerDown`…) doğrudan satır ögesine geçer.

## Örnek

```tsx
import { For } from "march";
import { ListRow } from "march/data";
import { Badge, Avatar, IconButton, Kbd } from "march/ui";
import { home, inbox, trash } from "march/icons";

function Sidebar(props: { path: string; unread: number; files: { id: string; name: string; size: string }[]; remove: (id: string) => void }) {
  return <nav>
    {/* links: active follows the current path, the trail shows a count */}
    <ListRow href="/" lead={home} title="Ana sayfa" active={props.path === "/"} indicator />
    <ListRow href="/inbox" lead={inbox} title="Gelen kutusu" active={props.path === "/inbox"}
      trail={<Badge count={props.unread} />} />
    {/* a button row with a person */}
    <ListRow lead={<Avatar name="Deniz Kaya" size="sm" decorative />} title="Deniz Kaya" sub="çevrim içi"
      onClick={() => console.log("open chat")} trail={<Kbd keys="mod+1" />} />
    {/* plain rows with an action beside the text */}
    <ul>
      <For each={props.files} key="id">{(file) =>
        <ListRow as="li" title={file().name} sub={file().size}
          actions={<IconButton icon={trash} label={`${file().name} dosyasını kaldır`} onClick={() => props.remove(file().id)} />} />
      }</For>
    </ul>
  </nav>;
}
```

## Erişilebilirlik ve klavye

Gezinen satır gerçek bir bağlantı, iş yapan satır gerçek bir `<button>`'dır; Tab, Enter ve Boşluk çalışır, ekran
okuyucu onları doğru tanıtır. `actions` içindeki denetimler satırın yanında ayrı odaklanabilir ögelerdir, içine asla
gömülmez. Düz satır listesinin gerektirdiği rolü alır (`option`, `menuitem`, `treeitem`…) ve klavye yönetimi o listenin
işidir (liste kutusu, Menu, Tree): `tabindex`, `ref` ve `onKeyDown`'u satıra geçir. Odak halkası satırın içine çizilir.
Kayan metin azaltılmış harekette durur.

## Sık yapılan hatalar

- Bağlantı satırının `trail`'ine IconButton koymak: bağlantının içindeki düğme geçersizdir ve ekran okuyucuyu
  şaşırtır. `actions` kullan.
- Düğme beklerken hem `href` hem `onClick` vermek: `href` kazanır, satır bağlantı olur (`onClick` yine çalışır).
- İpucu için `title` vermek: `title` ana satırdır; tarayıcı ipucu `tooltip`'tir.
- Düz `div` satıra `selected` verip ekran okuyucunun bilmesini beklemek: uygun `role`'ü ekle (`role="option"`) ya da
  düğme satırı kullan.
- Düğüm olarak verilen başlığın (`<b>Ana sayfa</b>`) kaymasını beklemek: yalnızca düz metin kayar; düğüm olduğu gibi
  yerleşir. `overflow="ellipsis"` ile kes ya da başlığı metin olarak ver.
