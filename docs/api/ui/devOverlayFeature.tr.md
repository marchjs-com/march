`devOverlayFeature`, `features={{ devOverlay: true }}`'nun arkasındaki hazır düzen özelliğidir; bir geliştirme
yardımcısıdır. Açıkken **Alt+Shift+L** tuşlarına basınca düzenin her bölgesinin (nav, top, header, main, aside, footer)
ve her sayfa köşesinin çevresine kesik çizgili bir çerçeve çizilir; ekranın altında da bu düzenin çizdiği bölgeleri ve
şu an çalışan özellikleri listeleyen küçük bir panel çıkar. Tuşlara yeniden basınca hepsi gizlenir. Tarayıcının
geliştirici araçlarını açmadan "bu hangi bölge?" ve "özelliğim gerçekten çalışıyor mu?" sorularını yanıtlar. Varsayılan
olarak kapalıdır.

## Ne zaman kullanılır

- Bir düzeni ya da kendi özelliğini kurarken veya hata ayıklarken.
- Üretimde değil: yalnızca geliştirme derlemelerinde ya da kendi makinende aç.

## Nasıl çalışır

Özellik başlarken sayfaya gizli bir panel (`role="note"`, "Layout regions" etiketli) ekler ve penceredeki `keydown`
olaylarını dinler. Alt+Shift+L, `<html>` üzerindeki `data-m-layout-debug` özniteliğini açıp kapatır; öznitelik
varken düzenin CSS'i bölgelerin ve köşelerin çevresini çizer. Katman her açıldığında panel metni yeniden yazılır:
`Layout · Regions: … · Features: …`; değerler `api.region()` ve `api.features()`'tan gelir. Açıkken güncellenmez;
yenilemek için kapatıp aç. Özellik durunca dinleyici, öznitelik ve panel kaldırılır. Yazdırırken gizlenir. Özelliğin
seçeneği yoktur.

## Örnek

```tsx
import { Layout } from "march/ui";
import { Outlet } from "march/router";

// Only on a local dev server: Alt+Shift+L outlines the regions and lists the features.
const dev = location.hostname === "localhost";

export const App = () =>
  <Layout header={<strong>Acme</strong>} aside={<p>On this page</p>}
    features={{ devOverlay: dev, readingProgress: true }}>
    <Outlet />
  </Layout>;
```

## Sık yapılan hatalar

- Üretimde açık bırakmak: kısayol zararsızdır ama kullanıcılarının açabileceği gizli bir hata ayıklama panelidir.
- Özellikler başlayıp durdukça listenin canlı değişmesini beklemek: katman açılırken çizilir; yenilemek için kapatıp aç.
- Bölgesi olmayan bir Layout'ta kullanmak: yalnızca `main` ve köşeler vardır, çizilecek pek bir şey yoktur.
