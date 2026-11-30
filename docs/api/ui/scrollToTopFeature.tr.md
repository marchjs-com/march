`scrollToTopFeature`, `features={{ scrollToTop: … }}`'un arkasındaki hazır düzen özelliğidir: okuyucu aşağı kaydırınca
sayfa köşesinde beliren ve basılınca yumuşakça başa kaydıran bir "başa dön" düğmesi. Varsayılan `Layout`'ta açıktır;
çoğu uygulama hiçbir şey yazmadan ona sahip olur. Bu dışa aktarım, onu bir listede ayarlamak ya da koddan başlatmak
istediğinde kullanacağın fabrikadır.

## Ne zaman kullanılır

- Elle başa dönmenin yorucu olduğu uzun sayfalar (makaleler, akışlar, ayarlar): açık bırak.
- Sayfanın kendisinin kaymadığı kısa ekranlar ya da tam yükseklikte uygulamalar (bir editör, bir harita):
  `features={{ scrollToTop: false }}` ile kapat.
- Sayfa değil, tek bir kayan kutunun (bir günlük paneli) başa dön düğmesi: orada `<ScrollToTop target={box} inline />`
  çiz.

## Nasıl çalışır

Düzen başlarken özellik köşeye (varsayılan `bottom-end`) boş bir sarmalayıcı koyar ve `ScrollToTop` bileşenini kendi
parçasında yükler; ilk boyamadan sonra düğmeyi o sarmalayıcıya çizer. Düğme sayfanın kaydırmasını izler (pencere ya
da kayan alan oysa uygulamanın ana alanı), `threshold` pikselden sonra (ya da o kadar kayamayan bir sayfanın sonunda)
görünür ve hareket motoruyla başa kaydırır. Düzen kaldırılınca düğme ve dinleyicileri de kaldırılır.

## Seçenekler

- `threshold` — düğme görünmeden önce kaydırılacak piksel. Varsayılan `320`; `0` hep gösterir.
- `corner` — `"bottom-end"` (varsayılan), `"bottom-start"`, `"top-start"` ya da `"top-end"`.
- `order` — o köşedeki diğer denetimler arasındaki yeri (küçük = kenara yakın). Varsayılan `0`.
- `label` — erişilebilir ad ve ipucu. Varsayılan "Back to top", çevrilir.
- Diğer `ScrollToTop` prop'ları: `icon`, `motion` (`"pop"`, `"fade"`, `"slide"`, `"none"`), `smooth`, `target`,
  `class`.

## Örnek

```tsx
import { Layout, scrollToTopFeature, readingProgressFeature } from "march/ui";

// As a config: keep it, but show it later and on the other side.
const a = <Layout features={{ scrollToTop: { threshold: 800, corner: "bottom-start", label: "Top" } }}>…</Layout>;

// As a list (replaces the defaults): only these two features run.
const b = <Layout features={[scrollToTopFeature({ motion: "fade" }), readingProgressFeature()]}>…</Layout>;
```

## Sık yapılan hatalar

- Düzen özelliği açıkken bir de kendi `<ScrollToTop />`'unu eklemek: iki düğme çıkar. Bunun yerine özelliği ayarla.
- Bir sayfada Page'in `features={{ scrollToTop: false }}` prop'uyla kapatmaya çalışmak: düzenin özelliğini durdurmaz.
  `useLayout().disable("scrollToTop")` ya da onsuz bir Layout varyantı kullan.
