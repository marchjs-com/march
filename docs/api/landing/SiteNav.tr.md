`SiteNav`, bir web sitesinin üst çubuğudur: bir yanda marka, ortada sayfa bağlantıları, diğer yanda düğmeler (giriş yap,
ana eylem çağrısı) ve dar ekranlarda bağlantıları bir çekmecede açan menü düğmesi. Sayfa kayarken en üstte kalır ve
kaydırmaya göre değişebilir: hero görselinin üstünde şeffaf başlayıp katı cama dönmek, daha alçak bir çubuğa küçülmek ya
da kullanıcı aşağı kaydırınca kayıp gizlenip yukarı kaydırınca geri gelmek. Yumuşak bir hap, bağlantıların altında
imleci izler ve geçerli sayfada durur.

## Ne zaman kullanılır

- Tanıtım ya da dokümantasyon sitesinin başlığı: **SiteNav**.
- Eşleşen alt bilgi: **SiteFooter**.
- Uygulama içi gezinme (kenar çubuğu, sekmeler, ekmek kırıntıları): **NavSidebar**, **Tabs**, **Breadcrumbs**.
- Yalnız bir düğme kümesi, site çerçevesi yok: **ButtonGroup** ya da **OverflowToolbar**.

## Nasıl çalışır

Marka, bağlantılardan oluşan bir `<nav>`, bir eylem yuvası ve menü düğmesi olan bir `<header>` çizer. Kaydırma durumu iki
sinyaldir (`scrolled`, `hidden`); bunlar CSS'in görünüme çevirdiği sınıfları (`is-scrolled`, `is-hidden`) açıp kapatır.

- **Kipler.** `solid` (varsayılan) hep opaktır; `transparent`, `threshold` pikselden (varsayılan 12) fazla
  kaydırılana dek arka plansızdır, sonra cam olur; `floating` ortalanmış cam bir haptır. `shrink` ile (varsayılan)
  kaydırılınca çubuk alçalır; `hide` aşağı kaydırınca kaydırıp gizler, yukarı kaydırınca geri getirir.
- **Kaydırma kaynağı.** Varsayılan sayfadır. Siten bir kapsayıcı içinde kayıyorsa onu `source` olarak ver (bir element
  ya da onu döndüren işlev; çubuk yerleştikten sonra okunur).
- **Bağlantılar.** `{ label, href, active? }`. `active` (boolean ya da erişimci) geçerli sayfayı `aria-current="page"` ile
  işaretler; yönlendiricin ya da kaydırma gözcünle canlı tut. `href`'i `#` ile başlayan bağlantı o bölüme kendisi kayar
  (azaltılmış hareket yoksa yumuşak) ve bölüm henüz belgede değilse (tembel bölümler) görünene dek adım adım aşağı
  kaydırır (en çok 12 deneme). Bu, hash yönlendiricide de çalışır.
- **Hap.** Üzerine gelinen ya da odaklanan bağlantının altına kayar, geçerli olana döner; RTL'de aynalanır.
  `pill={false}` kaldırır; `pillColor` renklendirir.
- **Mobil.** Bağlantı varsa ve `menu` `false` değilse menü düğmesi bir Drawer açar (`drawerSide`'dan, varsayılan sağ);
  bağlantıları ve aynı `actions`'ı listeler. Bağlantı seçmek önce çekmeceyi kapatır, sonra gezinir.
- `onNavigate(href)` masaüstünde ya da çekmecede her bağlantı seçiminde çağrılır.

## Prop'lar

- `brand` — Brand prop'ları, ad ya da düğüm (zorunlu).
- `links`, `actions`, `mode`, `shrink`, `hide`, `threshold`, `source`, `sticky` (varsayılan true), `onNavigate`.
- `pill`, `pillColor`, `menu`, `menuIcon`, `drawerSide` (`"left"` | `"right"`).
- `labels` — `{ main, openMenu, menu }`: gezinmenin erişilebilir adı ("Main"), menü düğmesinin adı ("Open menu") ve
  çekmece başlığı ("Menu").
- `class` — header'a ek sınıf.

## Örnek

```tsx
import { SiteNav } from "march/landing";
import { Button } from "march/ui";

function Header() {
  let $section = "features";
  return <SiteNav
    brand={{ name: "HADİ", href: "/" }}
    mode="transparent"
    hide
    links={[
      { label: "Features", href: "#features", active: () => $section === "features" },
      { label: "Pricing", href: "#pricing", active: () => $section === "pricing" },
      { label: "Docs", href: "/docs" },
    ]}
    actions={<><Button variant="ghost" href="/login">Sign in</Button><Button variant="primary" href="/signup">Get started</Button></>}
    onNavigate={(href) => console.log("go", href)}
  />;
}
```

## Erişilebilirlik ve klavye

Bağlantılar `<nav aria-label="Main">` içindedir. Geçerli sayfa `aria-current="page"` taşır. Hap imleç kadar klavye
odağını da izler. Menü düğmesi "Open menu" adlı bir IconButton'dır; Drawer odağı hapseder, Escape ile kapanır ve odağı
geri verir. Kaydırınca gizlenen çubuk, kullanıcı yukarı kaydırır kaydırmaz geri gelir.

## Sık yapılan hatalar

- Hero olmayan açık renkli sayfada `mode="transparent"`: kaydırılana dek yazının kontrastı olmaz.
- `active`'i rotayla eşzamanlı tutmamak: hap ve `aria-current` ilk sayfada kalır.
- Kapsayıcı içinde kaydırıp `source`'u unutmak: çubuk sayfayı dinler ve hiç tepki vermez.
- Üstte gerekli bir eylem için `hide` kullanmak: çubuk kaydırırken gizlenir; kritik eylemleri başka yerde de ver.
