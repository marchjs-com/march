`NavSidebar`, bir uygulamanın yan menüsüdür: üstte uygulama adı, bir arama kutusu, canlı rozetli isteğe bağlı öne
çıkan öğeler, son ziyaret ettiğin sayfalar ve açılıp kapanan kategoriler altında gruplanmış bütün sayfalar. Menüyü bir
öğe listesi olarak tanımlarsın (`id`, `label`, `href` ya da `onSelect`, `group`, ...); bileşen onları sıralar, hangisinin
geçerli sayfa olduğunu izler, aranabilir yapar, nelerin açık olduğunu hatırlar ve yer daralınca ikon şeridine ya da
çekmeceye dönüşür.

## Ne zaman kullanılır

- Birkaç sayfadan fazlası ve birkaç kategorisi olan bir uygulamanın ya da dokümantasyon sitesinin ana gezinmesi:
  **NavSidebar**.
- Yatay bir çubukta birkaç üst düzey bağlantı: **NavMenu** ya da **Tabs**.
- İnsanların açıp seçtiği dosya ya da kayıt ağacı: **TreeView**.
- Tıklayınca açılıp kaybolan menü: **Menu** / **Dropdown**.
- Klavye komut satırıyla her yere atlamak: **CommandPalette**. NavSidebar onu besleyebilir (`hotkey` ve `palette`'e bak).

## Nasıl çalışır

`items` tek zorunlu prop'tur ve reaktiftir (bir erişimci ya da sinyale bağlı değer ver): `false`, `null`, `hidden`
olan ya da `can` yetki denetiminden geçemeyen öğeler, hiçbir şey çizilmeden önce atılır.

- **Gruplama ve sıra.** Öğenin `group`'u kategorisidir; grubu olmayanlar tek başına listelenir. Kategoriler alfabetik
  sıralanır (`groupOrder`: `"alpha"`, `"none"` ya da öne alınacak adların dizisi), içlerindeki öğeler de (`itemOrder`).
  `parent`'ı başka bir öğenin `id`'sine eşit olan öğe, onun altında girintili listelenir ve onunla birlikte katlanır.
- **Geçerli sayfa.** `href`'li öğelerde, geçerli yönlendirici yoluyla eşleşen (ya da yolun üstündeki) en uzun href etkin
  öğedir (`aria-current="page"`); kategorisi ilk ziyarette açılır. Yalnızca `onSelect`'i olan öğe seçilince etkin olur.
- **Seçme.** `href`'li öğe yönlendiriciyle gezinir; `onSelect`'li öğe geri çağrıyı çalıştırır (ikisi birden varsa ikisi
  de olur). Seçilen öğeler "Recent" listesine gider (`recent`, varsayılan 5, `0` kapatır).
- **Arama.** Arama kutusu bütün öğeler arasında, yazım hatalarına toleranslı süzer; etiket, `keywords`, grup ve `sub`
  ile eşleşir. Escape temizler. `hotkey`, Ctrl/Cmd+K'nin ne yapacağını belirler: `"focus"` (varsayılan) kutuya odaklanır,
  `"palette"` tuşu bir CommandPalette sahiplendiği için yalnızca ipucunu gösterir, `false` kısayolu ve ipucunu kaldırır.
  `palette={false}` demedikçe href'li öğeler komut paletine de sunulur.
- **Hatırlanan durum.** Açık kategoriler, son ziyaretler, ikon şeridi tercihi ve genişlik `storageKey` altında
  (varsayılan `"m.sidebar"`) `localStorage`'a kaydedilir; bir sitedeki her kenar çubuğu için farklı anahtar kullan.
- **Dar ekranlar.** Menü, bir menü düğmesiyle açılan Drawer'a taşınır (`menuButton`, `sheetSide`); ya da
  `menuButton={false}` ile `open` / `onOpenChange` üzerinden kendin sürersin.

## Prop'lar

- `items` — girdiler (yukarıya bak); her birinde `id`, `label`, `sub`, `icon`, `href`, `onSelect`, `badge` (0'da gizlenen
  sayı ya da kısa metin), `badgeTone`, `group`, `keywords`, `can`, `hidden`, `parent` olabilir.
- `title`, `subtitle`, `footer` — üst ve alt içerik. `featured` — üstte öne çıkan öğeler.
- `defaultOpen` — ilk ziyarette açık kategoriler: `"active"` (varsayılan), `"all"`, `"none"`. `visibleGroups` — yalnız bu
  kategorileri listeler (diğerleri aranabilir kalır).
- `collapsible` — bir düğme ikon şeridine daraltır; `collapseBelow` — bu px'ten dara sürüklemek aynısını yapar.
  `resizable` ile `width`, `minWidth` (200), `maxWidth` (480), `persist`, `onResize` — iç kenarda bir tutamak.
- `search`, `headings`, `expandAll`, `groupCounts`, `groupHeads`, `nestedSubs`, `groupIcons` — listenin parçalarını
  gösterir ya da gizler. `itemSize` (`"md"` / `"lg"`), `subOverflow` (`"scroll"`, `"marquee"`, `"ellipsis"`) — satır görünümü.
- `subMenus` (`"inline"` ya da `"flyout"`) ve `pinCurrent` — bir öğenin altındaki sayfaların nasıl açılacağı; `floating`,
  `glass` — kart ve buzlu cam görünümleri.
- `labels`, `label`, `placeholder`, `shortcut` — metinler ve kısayol (varsayılan `"mod+k"`). `class` — sarmalayıcıya.

## Örnek

```tsx
import { NavSidebar, type NavSidebarItem } from "march/ui";
import { home, settings, users } from "march/icons";

const items: NavSidebarItem[] = [
  { id: "home", label: "Overview", href: "/", icon: home },
  { id: "inbox", label: "Inbox", href: "/inbox", badge: 3, badgeTone: "danger", group: "Work" },
  { id: "team", label: "Team", href: "/team", icon: users, group: "Work", keywords: "people members" },
  { id: "prefs", label: "Preferences", href: "/settings", icon: settings, group: "Account" },
  // an item with no href runs a callback instead of navigating
  { id: "help", label: "Help", group: "Account", onSelect: () => openHelp() },
];

function Shell() {
  return <NavSidebar title="Acme" subtitle="Admin" items={items} collapsible resizable storageKey="m.acme.nav" />;
}
```

## Erişilebilirlik ve klavye

Menü bir `<nav>` bölgesidir (adı `label`, varsayılan "Main"); geçerli sayfada `aria-current="page"` vardır; arama
sonuçları etiketli bir listedir. Yukarı / Aşağı / Home / End satırlar arasında gezdirir, Sağ bir kategoriyi (ya da altında
sayfa olan öğeyi) açar, Sol onu kapatır ya da bir öğedeyken kategorisine döner, Enter etkinleştirir; arama kutusuna
yazmak süzer. İkon şeridinde her satırın etiketli bir ipucu balonu vardır. Boyutlandırma tutamağı klavyeyle de
kullanılır (Sol / Sağ / Home / End).

## Sık yapılan hatalar

- İki kenar çubuğunda aynı `storageKey`: birbirlerinin açık kategorilerini ezerler.
- Benzersiz `id`'si olmayan öğeler: satırları, son ziyaretleri ve üst öğeleri id'ler bağlar.
- `hidden` ya da `can`'in öğeyi yalnızca soluklaştıracağını sanmak: öğeyi menüden, aramadan ve paletten çıkarır.
- Listede olmayan bir `parent` id'si: çocuk kaybolmaz, üst düzeyde gösterilir.
