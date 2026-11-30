`Layout`, bir uygulamanın bütün ekranlarının paylaştığı çerçevedir. Sayfadan sayfaya değişmeyen parçaları (üst çubuk,
yan gezinme, içindekiler, alt bilgi, başa dön düğmesi) bir kez yazarsın; değişen sayfayı, çoğunlukla yönlendiricinin
`<Outlet/>`'ini, içine koyarsın. Görünen bölgelerin yanında **özellikler** (features) de çalıştırır: "kaydırınca başa
dön düğmesi göster", "sayfa değişince odağı yeni sayfaya taşı" gibi sayfa çapında küçük davranışlar; her biri adıyla
açılır ya da kapanır. İçindeki sayfalar gösterildikleri sürece çerçeveye bir şey ekleyebilir ya da bir bölgeyi
değiştirebilir.

## Ne zaman kullanılır

- Yönlendiricisi olan bir uygulamanın kökü: `<Outlet/>`'in çevresinde **Layout**; gerektiği kadar `header`, `nav`,
  `aside`, `footer`.
- Bölge olmasa da atlama bağlantısını ve `<main>`'i hep çizmesi gereken uygulama çerçevesi: **AppShell**
  (`Layout.extend({ framed: true })`'dur).
- Birden çok çerçeve türü (içindekiler tablolu belge düzeni, sade bir ödeme düzeni): işaretlemeyi kopyalamak yerine
  her birini **defineLayout** ya da `Layout.extend({ … })` ile kur.
- Tek bir ekranın başlığı, eylemleri, iz yolu ve sekmeleri: **Page**. Bir Layout'un içine girer (yoksa varsayılanı
  kendisi getirir).
- Her sayfanın alması gereken kendi davranışın (yardım düğmesi, sayfa değişiminde analitik): **defineLayoutFeature**
  ile yaz, `features` içinde aç.

## Nasıl çalışır

`Layout` bir kez çalışır. Her prop'u okur; verilmemişse varyantının varsayılanına (`defineLayout(defaults)`) düşer ve
iki şeyden birini çizer:

- **Hiç bölge yoksa** (ve `framed` verilmemişse): `display: contents` olan bir `<div class="m-layout">`; kutu
  eklemez, yalnızca özellikleri ve köşeleri iş görür. O zaman `<main>` yoktur, yani `region("main")` `null` döner.
- **Bir bölge bile varsa**: çerçeve. Bir atlama bağlantısı (`a.m-skip` → `#main`), `<aside class="m-shell-nav">`
  olarak nav, sonra gövde sütunu: `top`, yapışkan `<header>`, `<main id="main" tabindex="-1">` ile `aside`'ın yan
  yana durduğu satır ve `<footer>`. 1100 px altında aside alttan açılan bir sayfaya dönüşür; açmak için sol alt
  (bottom-start) köşede bir "Panel" düğmesi belirir (Escape ya da düğme kapatır). 900 px altında nav bir çekmece
  çubuğuna dönüşür (AppShell CSS'i).

Her bölgenin içeriği bir sinyalde tutulur; böylece bir sayfa, gösterildiği sürece onu değiştirebilir
(`useLayout().set("aside", <Filters/>)` ya da Page'in `layout` prop'u) ve sayfa gidince çerçevenin kendi içeriği geri
gelir. `corners` içeriği sayfanın dört sabit köşesine (`top-start`, `top-end`, `bottom-start`, `bottom-end`; start ve
end yazı yönünü izler) gider; köşedeki denetimler üst üste binmez, sırayla dizilir.

Özellikler çerçeve kurulduktan sonra başlar. Hazır özelliklerin kendisi çok küçüktür; çizdikleri şey (bir Button,
Progress çubuğu, ScrollToTop düğmesi) ilk boyamadan sonra kendi parçasında (chunk) yüklenir, açılışı yavaşlatmaz.
Layout'un eklediği her şey (köşe düğümleri, dinleyiciler, özellikler) Layout yok edilince temizlenir. Başka bir
Layout'un içindeki Layout, dıştakinin zaten çalıştırdığı adlı bir özelliği yeniden başlatmaz; gömülü bir demoda ikinci
başa dön düğmesi çıkmaz.

Bileşen API'sini `LayoutContext` ile sağlar; içindeki bileşenler onu `useLayout()` ile okur.

## Prop'lar

- `top`, `header`, `nav`, `aside`, `footer` — bölge içeriği (düğüm, metin ya da erişimci). `null`, `undefined` ya da
  `false` "bölge yok" demektir; `header={$signedIn && <TopBar/>}` çalışır. Herhangi bir bölge çerçeveyi açar.
- `children` — sayfa içeriği; `<main>` içine çizilir.
- `corners` — sayfa köşeleri için içerik: `{ "top-end": <Status/>, "bottom-start": [a, b] }`, her biri bir düğüm ya da
  liste.
- `features` — sayfa çapındaki davranışlar. Ada göre bir nesne: `true` açık, `false` kapalı, bir nesne = o seçeneklerle
  açık, bir işlev = o adla senin özelliğin (işlev sarılır, değiştirilmez; adsız özellikler benzersiz ad alır, biri
  ötekini artık durdurmaz). Bir liste (`[scrollToTopFeature({ threshold: 600 })]`) varsayılanların
  yerine geçer; `(defaults) => liste` işlevi onları düzenler. `Layout`'un varsayılanları `scrollToTop` ve `routeFocus`.
- `titleTemplate` — Page'in belge başlığını yazarken kullandığı kalıp: `"%s · Acme"`. Varsayılan `"%s"`.
- `framed` — `true` bölge olmasa da çerçeveyi çizer. Varsayılan: bir bölge verilince açık.
- `mainId` — `<main>`'in id'si ve atlama bağlantısının hedefi. Varsayılan `"main"`.
- `labels` — `{ skip, panel }`: atlama bağlantısının metni (varsayılan "Skip to content") ve aside düğmesinin metni
  (varsayılan "Panel"); her biri metin ya da erişimci. Varsayılanlar çevrilir.
- `skipLink` — `false` atlama bağlantısını kaldırır. Varsayılan `true`.
- `asideToggle` — `false` dar ekrandaki aside düğmesini kaldırır; sayfayı `.m-layout-aside`'a `data-open` vererek
  kendin açarsın. Varsayılan `true`.
- `class` — `.m-layout`'a eklenen sınıflar.

Adıyla kullanılan hazır özellikler: `scrollToTop`, `readingProgress`, `routeFocus`, `autoHideHeader`, `shortcuts`,
`consent`, `toasts`, `credit`, `connection`, `feedback`, `devOverlay`. Her birinin kendi sayfası var
(`scrollToTopFeature`, …).

## Örnek

```tsx
import { Layout } from "march/ui";
import { Outlet, Link } from "march/router";

function App() {
  let $signedIn = true;
  // footer: `false` (signed out) means "no footer".
  // features: the defaults stay on (scrollToTop, routeFocus); this adds the reading bar and tunes back-to-top.
  return <Layout
    titleTemplate="%s · Acme"
    header={<div class="topbar"><Link href="/">Acme</Link></div>}
    nav={<nav><Link href="/orders">Orders</Link><Link href="/customers">Customers</Link></nav>}
    footer={$signedIn && <small>Signed in</small>}
    corners={{ "top-end": <span class="env">staging</span> }}
    features={{ readingProgress: true, scrollToTop: { threshold: 600 } }}
    labels={{ skip: "Skip to the page" }}
  >
    <Outlet />
  </Layout>;
}
```

## Erişilebilirlik ve klavye

Çerçeve ekran okuyuculara yer işaretleri (landmark) verir: `header`, nav `aside`'ı, `main`, yan `aside` ve `footer`.
Atlama bağlantısı odaklanabilen ilk öğedir; `<main>`'e atlar. `<main>` odağı yalnızca koddan alır (`tabindex="-1"`) ve
odak halkası çizmez. Köşeler çevrilmiş bir adla `role="group"`'tur. Aside düğmesi `aria-controls` ve `aria-expanded`
taşır; Escape sayfayı kapatır ve odağı düğmeye geri verir. `routeFocus` (varsayılan açık) her yol değişiminde odağı
`<main>`'e taşır ve yeni belge başlığını okutur.

## Sık yapılan hatalar

- Layout'a verilmemiş bir bölgenin gizli kalacağını sanmak: `useLayout().set("aside", …)` ya da Page'in
  `layout={{ aside }}` prop'u çağıran yaşadığı sürece o bölgeyi doldurur ve çerçeve sınıfları buna uyar. Bölge her zaman
  orada olsun istiyorsan onu Layout'a kendisi ver.
- Tek bir özellik eklemek için `features`'a liste vermek: liste varsayılanların yerine geçer, başa dön ve rota odağı
  gider. Eklemek için nesne biçimini kullan (`{ readingProgress: true }`).
- Her sayfayı kendi `<Layout>`'una sarmak: kökte tek bir Layout olsun; sayfaya özel değişiklikler için **Page**'i
  (`layout`, `corners`, `features` ile) kullan.
- İki özelliği aynı köşeye koyup sabit bir konum beklemek: köşe denetimleri `order` değerine göre dizilir (küçük =
  kenara yakın). Birini `corner` seçeneğiyle taşı (`scrollToTop` ayrıca `order` alır).
- Çerçeveyi kendi sarmalayıcılarınla yeniden biçimlendirmek: bunun yerine parçalarını hedefle (`.m-shell-header`,
  `.m-layout-aside`, `.m-layout-footer`, `.m-layout-main`, `.m-layout-aside-btn`).
