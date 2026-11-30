`NavMenu`, büyük bir uygulamanın kenar çubuğu menüsüdür: gruplara ("Yönetim", "Faturalama") ayrılmış onlarca sayfa ve
üstte bir süzme kutusu. Ona düz bir sayfa listesi verirsin; her sayfanın bir başlığı, adresi, istersen grubu, ikonu
ve sayı rozeti olur. Bileşen gruplu listeyi kurar, yönlendiricinin yolundan bulunduğun sayfayı vurgular, kullanıcının
sık kullandığı sayfaları sabitlemesine izin verir ve son ziyaret ettiklerini hatırlar. 900px'ten dar ekranlarda menü
bir menü düğmesiyle açılan çekmeceye taşınır; sayfalar komut paletinde de sunulur.

## Ne zaman kullanılır

- Çok sayfalı, yönlendirici kullanan bir uygulamanın ana menüsü: **NavMenu**.
- Aynı çekmeceyi kullanan daha zengin bir kenar çubuğu (bölümler, hesap alanı, daha çok yerleşim denetimi):
  **NavSidebar**.
- Düzenleyicide yan görünümleri değiştiren ikon şeridi: **ActivityBar**.
- Başlık çubuğunda birkaç üst düzey sayfa: düz yönlendirici **Link**'leri ya da **Tabs**.
- Bir hiyerarşide bulunulan sayfanın yolu: **Breadcrumbs** (çoğu zaman NavMenu'nun yanında).

## Nasıl çalışır

NavMenu bir kez çalışır; menü düğmesini ve bir `<nav>`'ı taşıyan bir sarmalayıcı çizer. Yönlendirici gerekir: etkin
öğe `path()`'ten hesaplanır, satırlar yönlendirici bağlantılarıdır.

- **Öğeler.** `items` dizi ya da erişimcidir; `null`, `undefined` ve `false` girdiler atlanır, yani
  `isAdmin && { … }` yazabilirsin. `hidden` doğruyken ya da `can` geçmezken (`<Can>` ile aynı `can()` denetimi) öğe
  listeden çıkar.
- **Gruplar ve sıra.** `group`'u olmayan öğeler önce düz bir liste olarak gelir; diğerleri, grubu açıp kapatan bir
  başlık düğmesinin altında toplanır. `sort="alpha"` (varsayılan) öğeleri ve grupları geçerli dilin sıralamasıyla
  başlığa göre dizer (`Ç`, `C`'den sonra; `10`, `9`'dan sonra); `"none"` senin sıranı korur; bir fonksiyon öğeleri
  karşılaştırır.
- **Etkin öğe.** `href`'i (sorgu kısmı yok sayılır) yola eşit olan ya da yolun en uzun ön eki olan öğe etkindir:
  `/users/42`, `/users`'ı etkinleştirir. Satırı `aria-current="page"` alır.
- **Sabitlenenler ve Son açılanlar.** Her satırın yanındaki yıldız onu sabitler (en çok `maxPinned`; en eskisi
  düşer). Bir gruba ait her ziyaret edilen öğe Son açılanlara eklenir (en çok `maxRecent`), bulunduğun sayfa hariç.
  İki blok da grupların üstünde görünür.
- **Süzgeç.** Yazdıkça öğeler başlık, anahtar kelimeler ve grup adına göre sıralanır; büyük/küçük harf ve aksan yok
  sayılır (`ü` `u`'yu, `I` `ı`'yı bulur). Enter ilk sonucu açar, Escape kutuyu temizler.
- **Kalıcılık.** Sabitlenenler, son açılanlar, katlanmış gruplar ve ray durumu `storageKey` anahtarıyla
  `localStorage`'a yazılır. İki menü için farklı anahtar kullan.
- **Dar ekran.** 900px'in altında `<nav>` sayfadan çıkar ve menü düğmesinden açılan bir `Drawer` içinde görünür
  (Drawer kodu ilk açılışta yüklenir). Bir sayfaya geçmek çekmeceyi kapatır.
- **Ray.** `collapsible` ile marka satırındaki bir düğme kenar çubuğunu ikonlara indirir; satırlar o zaman başlıklarını
  ipucu olarak gösterir.
- **Komut paleti.** `palette={false}` değilse görünen öğeler komut paletine sayfa olarak kaydedilir.

## Prop'lar

- `items` — `{ id, title, href, icon?, group?, badge?, keywords?, can?, hidden? }[]` ya da erişimci. Zorunlu.
- `brand`, `footer` — menünün üstü (logo, ürün adı) ve altı (kullanıcı, sürüm) için düğümler.
- `filter` — `false` süzme kutusunu kaldırır. Varsayılan `true`.
- `collapsible` — kenar çubuğunu ikon rayına katlayan düğmeyi gösterir. Varsayılan `false`.
- `groupsCollapsed` — gruplar kapalı başlar; etkin sayfanın grubu kendiliğinden açılır. Varsayılan `false`.
- `groupIcons` — `{ "Billing": wallet }`: başlık ikonları; ikonu olmayan grup öğelerinin ikonu da olur.
- `sort` — `"alpha"` (varsayılan), `"none"` / `false` ya da `(a, b) => number`.
- `maxPinned` / `maxRecent` — varsayılan `8` / `5`; `maxRecent={0}` Son açılanlar bloğunu kaldırır.
- `pins` — `false` yıldızları ve Sabitlenenler bloğunu kaldırır. Varsayılan `true`.
- `icons` — `menu`, `pin`, `pinned`, `chevron`, `search`, `rail` için kendi işaretlerin; `chevron: false` /
  `search: false` onları kaldırır.
- `labels` — kendi metinlerin: `filter`, `filterPlaceholder`, `noMatches`, `pinned`, `recent`, `menu`,
  `expandSidebar`, `collapseSidebar` (metin ya da erişimci) ve yıldızın adı için `pin(title)` / `unpin(title)`.
- `label` — `<nav>`'ın erişilebilir adı. Varsayılan `"Main"` (çevrilir).
- `palette` — `false`: sayfalar komut paletine kaydedilmez.
- `storageKey` — `localStorage` anahtarı. Varsayılan `"m.nav"`.
- `class` — sarmalayıcıya eklenen sınıf.

## Örnek

```tsx
import { NavMenu } from "march/ui";
import { inbox, users, wallet, settings } from "march/icons";

function AppMenu(props: { unread: () => number }) {
  return <NavMenu
    brand={<strong>Acme</strong>}
    collapsible
    groupIcons={{ Billing: wallet, Admin: settings }}
    items={[
      // the badge follows the accessor
      { id: "inbox", title: "Inbox", href: "/inbox", icon: inbox, badge: props.unread },
      { id: "invoices", title: "Invoices", href: "/billing/invoices", group: "Billing", keywords: "receipts" },
      { id: "plans", title: "Plans", href: "/billing/plans", group: "Billing" },
      // shown only while the signed-in user has this permission (setAccess)
      { id: "users", title: "Users", href: "/admin/users", icon: users, group: "Admin", can: "users.manage" },
    ]}
  />;
}
```

## Erişilebilirlik ve klavye

`label` ile adlandırılan bir `<nav>` bölgesidir. Satırlar Tab sırasındaki bağlantılardır; etkin olan
`aria-current="page"` taşır. Grup başlıkları `aria-expanded` ve `aria-controls` taşıyan düğmelerdir; yıldız
`aria-pressed`'li bir aç/kapa düğmesidir ve "Pin Invoices" gibi bir adı vardır. Süzgeç etiketli bir arama kutusudur:
Enter ilk sonucu açar, Escape temizler. Dar ekranda menü düğmesi etiketlidir; çekmece odağı içinde tutar, Escape ya da
arka perdeye tıklama ile kapanır.

## Sık yapılan hatalar

- Yönlendirici olmadan kullanmak: etkin öğe yönlendiricinin yolundan gelir, satırlar yönlendirici bağlantılarıdır.
- İki öğeye aynı `id`'yi vermek: sabitlenenler ve son açılanlar id ile saklanır, ikisi tek sayfayı gösterir.
- Sayfaları CSS ile gizlemek: `hidden` ya da `can` kullan; böylece süzgeçten, sabitlenenlerden ve paletten de çıkarlar.
- Gizli sayfaları yalnız `can` ile korumak: o yalnız bağlantıyı gizler; isteği sunucu yine reddetmelidir.
- Varsayılan `storageKey` ile iki NavMenu: birbirinin sabitlenenlerini ve gruplarını ezer.
