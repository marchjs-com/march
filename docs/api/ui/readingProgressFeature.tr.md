`readingProgressFeature`, `features={{ readingProgress: … }}`'un arkasındaki hazır düzen özelliğidir: pencerenin üst
kenarına sabitlenmiş, okuyucu sayfada aşağı indikçe baş taraftan dolan ince bir çubuk. Uzun bir yazıdan ne kadar
kaldığını gösterir. Varsayılan olarak kapalıdır; düzen ya da sayfa başına açılır.

## Ne zaman kullanılır

- Uzun okuma sayfaları: makaleler, belgeler, hukuki metinler.
- Sayfa olarak kaymayan uygulama ekranları (panolar, editörler) için değil: çubuk boş durur.
- Bir işin ilerlemesi (yükleme, adım adım form) okuma ilerlemesi değildir: orada `Progress` ya da `Stepper` kullan.

## Nasıl çalışır

Özellik başlarken `<body>`'nin sonuna bir `div.m-reading-progress` ekler (yapışkan üst çubuğun üstünde, sabit, tam
genişlikte, `pointer-events: none` bir şerit). İlk boyamadan sonra `Progress`'i ve kaydırma motorunu kendi
parçalarında yükler ve içine izsiz (track'siz) bir `Progress` çizgisi çizer; çizginin dolgusu sayfanın kaydırma
konumuna göre baş taraftan ölçeklenir (sağdan sola sayfalarda aynalanır) ve okuyucu kaydırdıkça çubuğun `aria-valuenow` değerini yazar. Süs değil bilgi olduğu için kullanıcı azaltılmış
hareketi tercih etse de hareket etmeye devam eder. Yazdırırken gizlenir. Çubuk ve kaydırma dinleyicisi, düzen (ya da
onu başlatan sayfa) gidince kaldırılır.

## Seçenekler

- `color` — bir tema renk belirteci (`"primary"`, `"success"`, `"brand-orange"`, `"cat-3"`, …) ya da herhangi bir
  CSS rengi (`"#e11d48"`, `"rebeccapurple"`). Varsayılan: Progress rengi (temanın ana rengi).
- `height` — çubuğun piksel cinsinden kalınlığı. Varsayılan `3`.
- `label` — ilerleme çubuğunun erişilebilir adı. Varsayılan "Reading progress", çevrilir.

## Örnek

```tsx
import { Layout, Page } from "march/ui";
import { Outlet } from "march/router";

// Every page of this layout gets the bar, in the brand colour.
export const BlogLayout = () =>
  <Layout features={{ readingProgress: { color: "brand-orange", height: 4, label: "Article progress" } }}>
    <Outlet />
  </Layout>;

// Only this page gets it; it leaves with the page.
export const Terms = () =>
  <Page title="Terms of service" features={{ readingProgress: true }}>
    <article>…</article>
  </Page>;
```

## Sık yapılan hatalar

- Belirteç ya da CSS rengi olmayan bir renk adı vermek (`"orange-500"`): geçerli bir şey ayarlanmaz, çubuk varsayılan
  rengi kullanır.
- Kayan bir paneli izlemesini beklemek: sayfanın kaydırmasını izler, içindeki bir kutuyu değil.
