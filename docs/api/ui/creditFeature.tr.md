`creditFeature`, `features={{ credit: … }}`'in arkasındaki hazır düzen özelliğidir: düzene küçük "Developed with March and
💗" satırını (`MadeWithMarch` bileşeni) ekler. Düzenin bir `footer`'ı varsa satır alt bilginin sonuna gider; yoksa bir
sayfa köşesinde durur. Varsayılan olarak kapalıdır.

## Ne zaman kullanılır

- Satırı her sayfaya elle koymadan March'a teşekkür etmek isteyen bir site ya da uygulama.
- Kendi cümlen, bağlantın ya da kalbinle bir teşekkür: `<MadeWithMarch text={…} />`'ı olması gereken yere kendin çiz;
  özellik yalnızca `variant` ve `corner` sunar.

## Nasıl çalışır

Özellik başlarken yeri seçer: bir `footer` bölgesi varsa ve `corner` verilmemişse alt bilgi, yoksa verilen `corner`,
o da yoksa `bottom-start`. Oraya boş bir sarmalayıcı ekler (sıra 100; böylece köşedeki diğer denetimlerden sonra gelir)
ve ilk boyamadan sonra `MadeWithMarch`'ı kendi parçasında yükleyip içine çizer. Cümle tek bir çevrilmiş mesajdır; kelime
sırası sayfanın diline uyar, bağlantı March sitesine gider. Düzen gidince satır kaldırılır.

## Seçenekler

- `variant` — `"small"` (burada varsayılan: sıkışık ve soluk), `"text"` (düz satır) ya da `"badge"` (kenarlıklı hap).
- `corner` — `"bottom-start"`, `"bottom-end"`, `"top-start"` ya da `"top-end"`. Köşe vermek, düzenin alt bilgisi olsa da
  satırı oraya koyar.

## Örnek

```tsx
import { Layout } from "march/ui";
import { Outlet } from "march/router";

// With a footer: the credit is added at the end of it.
export const SiteLayout = () =>
  <Layout footer={<p>© 2026 Acme</p>} features={{ credit: true }}>
    <Outlet />
  </Layout>;

// Without a footer: a badge in the bottom-end corner.
export const AppLayout = () =>
  <Layout features={{ credit: { variant: "badge", corner: "bottom-end" } }}>
    <Outlet />
  </Layout>;
```

## Sık yapılan hatalar

- `corner` verip satırı alt bilgide beklemek: köşe her zaman kazanır. Alt bilgiyi kullanmak için `corner` verme.
- `MadeWithMarch` varsayılanı `"text"` olduğu için burada da öyle sanmak: özelliğin varsayılanı `"small"`.
