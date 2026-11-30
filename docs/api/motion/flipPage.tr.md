`flipPage` bir **sayfa geçişidir**: yönlendirici bir sayfadan diğerine geçerken eski sayfa dikey ekseni etrafında bir
kart gibi dönerek yan dura gelir, yeni sayfa kartın arka yüzü olarak belirir ve size dönerek yüzünü gösterir.
`march/motion`'dan `flipPage` adıyla dışa aktarılır (geçişin adı, yani rotalarda kullandığınız dize `"flip"`'tir); böylece
`flip()` liste yardımcısıyla çakışmaz.

## Ne zaman kullanılır

- Kart çevirir gibi hissettirmesi gereken bir rota değişimi: bir bilgi kartı destesi, ayrıntı yüzünü açan bir ürün,
  bir profilin "arkasındaki" ayarlar sayfası.
- Başka rotalar için başka hareketler: `circle`, `wipe`, `stack`, `cube`, `zoomThrough`, `curtain`, `blinds`,
  `pixelDissolve`, `morphPage`. `PAGE_VARIANTS` hepsini listeler.
- Varsayılanlar (`fade`, `slide`, `scale`) içe aktarma gerektirmez: `pageTransitions({ type: "slide" })`.
- Liste yeniden sıralamasını canlandırmak için: o başka bir şeydir, `flip()` / `<For animate>`.

## Nasıl çalışır

`flipPage` bir `PageVariant`'tır: `{ name: "flip", frames }` nesnesi. `frames(side, direction, rtl)`, ayrılan sayfanın
(`"out"`) ya da gelen sayfanın (`"in"`) keyframe'lerini döndürür:

- Eski sayfa `perspective(1400px)` içinde `rotateY(0)`'dan `rotateY(±90deg)`'e döner ve yarı yolda gizlenir; böylece
  aynadaki görüntüsünü hiç görmezsiniz.
- Yeni sayfa `rotateY(∓90deg)` ile (gizli) başlar, yarı yolda görünür olur ve `rotateY(0)`'a döner.
- **Geri** gidişte dönüş yönü tersine çevrilir; sağdan sola sayfada (`dir="rtl"`) aynalanır.

Kaydedene kadar hiçbir şey olmaz: `usePageTransitions(flipPage)` onu `"flip"` adıyla ekler, sonra bir sayfa
`meta.transition` ile seçer. Yönlendiricinin sayfa geçişlerinin `pageTransitions()` ile açılmış olması gerekir. Süre ve easing varyanttan değil, sayfa geçişi ayarlarından gelir. Hareket duraklatılmış
ya da azaltılmışsa motor geçişi hemen bitirir.

## Örnek

```ts
// src/main.ts: once at startup, after createRouter()
import { pageTransitions, usePageTransitions, flipPage, cube } from "march/motion";

pageTransitions();                 // page transitions on (default type: fade)
usePageTransitions(flipPage, cube); // register only the variants your pages use

// src/pages/card/[id].ts: this page turns over like a card
export const meta = { transition: "flip" };

// src/pages/gallery.ts: a type with its own timing
export const meta = { transition: { type: "cube", duration: 700 } };
```

## Sık yapılan hatalar

- `meta: { transition: "flipPage" }` yazmak: geçişin adı `"flip"`'tir; `flipPage` yalnızca dışa aktarımın adıdır.
- `usePageTransitions(flipPage)`'i unutmak: kaydedilmemiş ad hiçbir şey yapmaz.
- Yanlış `flip`'i içe aktarmak: `import { flip } from "march/motion"` liste yardımcısıdır; sayfa varyantı `flipPage`'tir.
