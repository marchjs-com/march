`twitterTags()` bir Twitter / X kart tanımını `<meta name="twitter:…">` etiketlerine çevirir. X, paylaşılan bağlantının
önizleme kartını çizmek için bunları okur; yoksa Open Graph etiketlerine düşer. Bu yüzden çoğu sayfa yalnızca `og`
verir, gerisini March türetir.

## Ne zaman kullanılır

- Uygulamada, X kartı Open Graph kartından farklı olacaksa (bir `site` hesabı, farklı görsel) head girdisine
  `twitter: { … }` ver; `resolveHead` bunu çağırır ve boşlukları Open Graph değerlerinden doldurur.
- Etiketleri kendin derliyorsan `twitterTags`'i doğrudan çağır.

## Nasıl çalışır

`{ name, content }` biçiminde `MetaTag[]` döndürür; eksik ya da boş alanlar atlanır.

- `twitter:card`: verdiğin `card` (`"summary"`, `"summary_large_image"`, `"app"`, `"player"`); vermezsen `image`
  varsa `"summary_large_image"`, yoksa `"summary"`.
- `site` ve `creator` (`@hesap`), `title`, `description`, `image` sırasıyla `twitter:site`, `twitter:creator`,
  `twitter:title`, `twitter:description`, `twitter:image` olur; `imageAlt`, `twitter:image:alt` olur.

`resolveHead` içinde `twitter`'da eksik başlık, açıklama ve görsel önce `og`'dan, sonra head'in kendisinden alınır.
`twitterTags` tek başına böyle bir doldurma yapmaz.

## Parametreler

- `tw` — `TwitterInput`: `card`, `site`, `creator`, `title`, `description`, `image`, `imageAlt`.

## Dönüş değeri

`MetaTag` dizisi.

## Örnek

```ts
import { twitterTags } from "march/seo";

twitterTags({ site: "@shop", title: "Red running shoes", image: "https://shop.example/red.jpg", imageAlt: "A red shoe" });
// twitter:card=summary_large_image, twitter:site, twitter:title, twitter:image, twitter:image:alt
```

## Sık yapılan hatalar

- Görsel vermeden `card: "summary_large_image"` seçmek: kart boş çıkar.
- Hesabı `@` olmadan yazmak: `"@shop"` biçiminde ver.
