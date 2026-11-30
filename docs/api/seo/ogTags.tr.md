`ogTags()` bir Open Graph tanımını `<meta property="og:…">` etiketlerinin listesine çevirir. Open Graph; bir bağlantı
yapıştırıldığında önizleme kartını çizmek için Facebook, LinkedIn, Slack, Discord, mesajlaşma uygulamaları ve birçok
yerin okuduğu şeydir: başlık, açıklama, resim, site adı.

## Ne zaman kullanılır

- Uygulamada bir head girdisine `og: { … }` ver (`installSeo` varsayılanları, rotanın `head`'i, `useHead`);
  `resolveHead` bunu çağırır ve eksik başlık, açıklama ve adresi sayfanın kendisinden doldurur.
- Etiketleri kendin kuruyorsan ve aynı çıktı kurallarını istiyorsan `ogTags`'i doğrudan çağır.

## Nasıl çalışır

`{ property, content }` biçiminde `MetaTag[]` döndürür. Eksik ya da boş metin olan alan atlanır; sayılar metne çevrilir.

- `og:type` her zaman vardır, varsayılan `"website"`.
- `title`, `description`, `url`, `siteName`, `locale` sırasıyla `og:title`, `og:description`, `og:url`,
  `og:site_name`, `og:locale` olur.
- `image` bir metin (resim adresi) ya da `OgImage` `{ url, alt, width, height, type }` olabilir; ikincisi
  `og:image:alt`, `og:image:width`, `og:image:height` ve `og:image:type` da üretir.

`resolveHead`'in aksine `ogTags` sayfadan bir şey doldurmaz ve adresi mutlak yapmaz: nihai değerleri ver.

## Parametreler

- `og` — `OgInput`: `title`, `description`, `image`, `url`, `type`, `siteName`, `locale`.

## Dönüş değeri

`MetaTag` dizisi; sıra: type, title, description, url, site adı, locale, görsel alanları.

## Örnek

```ts
import { ogTags } from "march/seo";

ogTags({
  title: "Red running shoes",
  image: { url: "https://shop.example/red.jpg", alt: "A red shoe", width: 1200, height: 630 },
  siteName: "Shop",
});
// og:type=website, og:title, og:site_name, og:image, og:image:alt, og:image:width, og:image:height
```

## Sık yapılan hatalar

- Göreli resim adresi: tarayıcılar (crawler) mutlak adres ister; `/yol` kısayolu yalnızca `site` ile `resolveHead`
  üzerinden çalışır.
- Boyutları vermemek: `width` / `height` yoksa bazı platformlar kartı yerleştirmeden önce resmi indirir.
