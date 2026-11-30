`installSeo()` rota bazlı head yönetimini açar. Bir sayfanın bulunduğu sayfayla uyumlu bir `<title>`, açıklama, canonical
bağlantı ve sosyal kartlara ihtiyacı vardır; tek sayfalı uygulamada bunlar her gezinmede değişir ve arama motorları ile
bağlantı önizlemeleri bunları okur. `installSeo`'dan sonra her rota kendi `head`'ini tanımlayabilir ve March rota
değiştikçe birleşmiş sonucu `document.head`'e yazar.

## Ne zaman kullanılır

- Rotaları olan ve arama motorlarında bulunması ya da bağlantı önizlemesi olarak paylaşılması gereken bir uygulamada,
  açılışta bir kez: **`installSeo({ site, titleTemplate, defaults })`**.
- Ekranda durduğu sürece etiket ekleyip değiştirmesi gereken bir bileşen (kendi görseli ve JSON-LD'si olan ürün
  sayfası): **`useHead()`**.
- Tarayıcı olmadan bir derleme adımı ya da önizleme için HTML yazmak: `resolveHead()` ve `headToHtml()` doğrudan
  kullanılır.

## Nasıl çalışır

Head girdileri sırayla birleşir, sonrakiler kazanır: seçeneklerdeki `titleTemplate` ve `defaults`, otomatik canonical
bağlantı, geçerli rotanın `head`'i, sonra her `useHead()` kaydı. Birleştirme bir etki (effect) içinde çalışır; head
işlevi içinde okunan sinyaller yalnızca değişen etiketleri yeniden yazar. Sonuç `applyHead`'den geçer (statik HTML'de
zaten bulunan etiketler yerinde güncellenir, artık istenmediğinde eski haline döner).

Bir rotanın `head`'i nesne ya da rota hedefinin (`to.params`, `to.query`, `to.meta`) işlevi olabilir. Rotanın kendi
başlığı varsa ve head başlık vermiyorsa, o başlık şablonsuz olduğu gibi kullanılır. Bulunamayan rota, kapatmazsan
`robots: "noindex"` alır. `installSeo`'yu yeniden çağırmak seçenekleri değiştirir.

## Parametreler

`installSeo(opts?)`, `SeoOptions` ile:

- `site` — yayınlanan sitenin mutlak kökeni (ve taban yolu), örn. `"https://shop.example"`. Canonical bağlantı,
  `og:url` ve `/image.png` gibi adresleri mutlak yapmak için gerekir.
- `titleTemplate` — `"%s · Shop"` ya da `(title) => string`; `title` ile verilen başlıklara uygulanır.
- `defaults` — her sayfaya uygulanan bir `HeadInput` (site adı, varsayılan görsel, `lang`…).
- `canonical` — `site` ve yoldan otomatik canonical bağlantı. `site` verilince varsayılan olarak açıktır; her rotanın
  tek belge olduğu hash yönlendirmede hiç eklenmez. `false` kapatır.
- `noindexNotFound` — varsayılan `true`: bulunamayan sayfalar `robots: noindex` alır.
- `jsonLd` — varsayılan `true`. Trusted Types altında (`require-trusted-types-for 'script'`) `false` yap; çalışma
  zamanında yazılan script metni orada engellenir. Önceden üretilmiş sayfalar JSON-LD'yi derlemeden taşır.

## Dönüş değeri

Yok (`void`).

## Örnek

```tsx
import { installSeo } from "march/seo";
import { createRouter } from "march/router";

installSeo({
  site: "https://shop.example",
  titleTemplate: "%s · Shop",
  defaults: { lang: "en", og: { siteName: "Shop" } },
});

const router = createRouter({
  routes: {
    "/": { load: () => import("./Home.tsx"), head: { title: "Home", description: "Shoes, bags and more." } },
    // A head can be a function of the route target
    "/shoes/:id": { load: () => import("./Shoe.tsx"), head: (to) => ({ title: `Shoe ${to.params.id}` }) },
  },
});
```

## Sık yapılan hatalar

- `site` vermemek: göreli görsel adresleri ve canonical bağlantı mutlak yapılamaz.
- Hash yönlendirmede canonical beklemek: bilerek atlanır; gerekiyorsa sayfa başına `canonical` ver.
- `installSeo`'yu ilk gezinmeden sonra çağırmak: ilk rota da kapsansın diye yönlendirici başlamadan önce kur.
