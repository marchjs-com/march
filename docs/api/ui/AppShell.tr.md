`AppShell`, uygulamaların çoğunun içinde durduğu çerçevedir: solda (sağdan sola sayfalarda sağda) gezinme için bir kenar
çubuğu, sayfanın üstünde yapışkan bir başlık, kayan sayfanın kendisi ve her şeyden önce bir "İçeriğe atla" bağlantısı.
Dar ekranlarda tek sütuna döner: kenar çubuğu ince bir çubuğa iner (içindeki NavMenu menü düğmesini gösterir ve
çekmeceye dönüşür), `aside` paneli de bir köşe düğmesiyle açılan alt sayfa olur. Sen gezinmeni, başlığını ve yollarını
yuvalarına koyarsın; düzeni, işaret bölgelerini (landmark) ve odağı çerçeve halleder.

## Ne zaman kullanılır

- Kenar menülü bir uygulamanın dış çerçevesi: panolar, yönetim ekranları, araçlar. Yönlendiricinin `<Outlet />`'unu alt
  öğesi yap.
- Hep görünen kenar çubuğu olmadan bir sayfa çerçevesi (bir web sitesi, bölgeleri yalnız bazen olan bir düzen):
  çerçeveyi yalnızca bir bölge verilince çizen **Layout**'u kullan. AppShell tam olarak `Layout.extend({ framed: true })`.
- Çerçeveye ekleme yapan tek bir sayfa (kendi köşe düğmeleri, görünürken bir başlık): kabuğun içinde **Page** ya da
  `useLayout().set(…)`.
- Üstte gezinme çubuğu olan bir tanıtım sitesi: kenar çubuğu yerine **SiteNav** ve site bölümleri.

## Nasıl çalışır

AppShell bir kez çalışır ve bölgelerini çizer. Her bölgenin içeriği bir sinyalde durur; böylece bir sayfa görünürken onu
değiştirebilir (`useLayout().set("header", …)` bir geri alma işlevi döndürür ve sayfa gidince kendiliğinden geri alır).
Yapı şöyledir:

- `<a class="m-skip">` (atlama bağlantısı, odakta görünür), ardından `nav` için `<aside class="m-shell-nav">`;
- bir gövde sütunu: `top` (boşken kapanan bir duyuru yuvası), yapışkan `<header>`, `<main>` (`id="main"`,
  `tabindex="-1"`) ile `aside`'ı taşıyan bir satır ve `<footer>`.

Masaüstünde kenar çubuğu yapışkandır ve görüntü alanı kadar uzundur, başlık bulanık zeminiyle üste yapışır, pencereyle
yalnızca sayfa kayar. 900 px ve altında ızgara tek sütun olur; başlık varsa kenar çubuğunun menü düğmesi başlığın başına
yüzer. 640 px ve altında başlık yalnızca son ekmek kırıntısını ve sıkı bir arama tetikleyicisini gösterir.

**Özellikler** (features) sayfa genelindeki davranışlardır; ilk çizimden sonra kendi parçalarında yüklenir.
Varsayılanlar `scrollToTop` (sağ alt köşede yukarı çık düğmesi) ve `routeFocus`'tur (yol değişince odak `<main>`'e geçer
ve yeni belge başlığı okunur). Adıyla açılabilen diğerleri: `readingProgress`, `autoHideHeader`, `shortcuts`,
`consent`, `toasts`, `credit`, `connection`, `feedback`, `devOverlay`. Bir düzenin içindeki düzen, dıştakinin zaten
çalıştırdığı özellikleri başlatmaz. Bir bölgenin, özelliğin ya da köşenin eklediği her şey kabuk gidince kaldırılır.

## Prop'lar

- `nav` — kenar çubuğu; genelde bir `NavMenu` ya da `NavSidebar`.
- `header` — ana sütunun yapışkan başlığı: başlık ya da ekmek kırıntısı, arama, kullanıcı menüsü.
- `top` — başlığın üstünde bir duyuru (güncelleme var, çevrimdışı uyarısı).
- `aside` — sayfanın yanında bir yan panel; dar ekranda "Panel" köşe düğmeli bir alt sayfa.
- `footer` — sayfanın altında bir alt bilgi.
- `children` — sayfa; genelde yönlendiricinin `<Outlet />`'u.
- `corners` — sayfanın dört köşesi için içerik: `{ "top-end": <Status /> }`; anahtarlar `top-start`, `top-end`,
  `bottom-start`, `bottom-end` (sağdan sola sayfalarda aynalanır).
- `features` — özellikleri açıp kapamak için `{ ad: true | false | seçenekler }` (varsayılanlarla ada göre birleşir),
  onların yerine geçen bir liste ya da varsayılan listeyi alan bir işlev.
- `titleTemplate` — sayfaların başlığı yazarken kullandığı kalıp, ör. `"%s · Acme"`. Varsayılan `"%s"`.
- `mainId` — `<main>`'in id'si, atlama bağlantısının hedefi. Varsayılan `"main"`.
- `labels` — `{ skip, panel }`: atlama bağlantısının metni (varsayılan "Skip to content") ve yan panel düğmesinin metni
  (varsayılan "Panel"); ikisi de çevrilir.
- `skipLink` — `false` atlama bağlantısını kaldırır. Varsayılan `true`.
- `asideToggle` — `false` yan panelin köşe düğmesini kaldırır; paneli aside'a `data-open` yazarak kendin açarsın.
  Varsayılan `true`.
- `class` — çerçeveye (`.m-shell`) eklenen sınıf.

## Örnek

```tsx
import { AppShell, NavMenu, CommandPalette } from "march/ui";
import { Outlet } from "march/router";
import { home, users, settings } from "march/icons";

const items = [
  { id: "home", title: "Overview", href: "/", icon: home },
  { id: "customers", title: "Customers", href: "/customers", icon: users },
  { id: "settings", title: "Settings", href: "/settings", icon: settings },
];

// PageTitle is your own component; the palette's trigger turns compact on phones
export function App() {
  return <AppShell
    nav={<NavMenu items={items} />}
    header={<><PageTitle /><CommandPalette /></>}
    titleTemplate="%s · Acme Admin"
    features={{ readingProgress: false, connection: true }}>
    <Outlet />
  </AppShell>;
}
```

## Erişilebilirlik ve klavye

Atlama bağlantısı ilk Tab durağıdır ve odak alınca görünür; Enter `<main>`'e götürür. İşaret bölgeleri gerçek
elementlerdir: kenar çubuğu ve yan panel için `<aside>`, `<header>`, `<main>`, `<footer>`. `routeFocus` açıkken
(varsayılan) her yol değişiminden sonra odak `<main>`'e geçer ve yeni başlık kibar bir canlı bölgeden okunur; ilk
yüklemede hiçbir şey kıpırdamaz. Dar ekranda Escape yan paneli kapatır ve odağı, `aria-controls` ile `aria-expanded`
taşıyan düğmesine geri verir.

## Sık yapılan hatalar

- Yalnızca varsayılanları değiştirmek için AppShell'i kendi bileşenine sarmak: türet:
  `const DocsShell = AppShell.extend({ aside: <Toc />, features: { readingProgress: true } })`.
- Sayfanın başlık çubuğunu `top`'a koymak: `top` duyurular içindir; başlık yapışkan olan `header`'a aittir.
- Yanlışlıkla iç içe iki AppShell (biri uygulamada, biri bir yolda): içteki dıştakinin çalıştırdığı özellikleri atlar ama
  ikisi de kenar çubuğu çizer. Yollarda Page ya da `useLayout()` kullan.
- Bir bölge prop'unu sonradan değiştirip çerçevenin izlemesini beklemek: bölgeler bir kez okunur; içeriği
  `useLayout().set(slot, content)` ile değiştir ya da kendisi reaktif bir bileşen ver.
