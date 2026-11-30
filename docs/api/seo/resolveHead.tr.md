`resolveHead()`, March'ın head yönetiminin saf kısmıdır: birkaç head tanımını (uygulama varsayılanları, bir rotanın
head'i, bir bileşenin head'i) alır ve yazılacak tek bir düz etiket listesine birleştirir. DOM'a ve global duruma
dokunmaz; bu yüzden derleme zamanında, sunucuda, önizlemede ve testte de çalışır.

## Ne zaman kullanılır

- Statik bir sayfanın ya da önizlemenin `<head>`'ini üretmek: `resolveHead(...)`, sonra `headToHtml(tags)`.
- Verilen girdilerin ne üreteceğini test etmek.
- Uygulamada normalde bunu sizin yerinize çağıran `installSeo` ve `useHead` kullanılır.

## Nasıl çalışır

Girdiler sırayla gezilir; yanlış değerler (`null`, `undefined`, `false`) atlanır. Her alanda sonraki girdi kazanır:
`title`, `description`, `canonical`, `robots`. `og` ve `twitter` nesneleri anahtar anahtar birleşir (`false` kartı
kapatır). `meta` ve `link` kayıtları anahtarlıdır (`name:description`, `property:og:title`, `link:canonical`…), aynı
anahtarlı sonraki kayıt öncekinin yerini alır; `jsonLd` blokları birikir.

- Başlık, `title`'ın `titleTemplate`'ten (`%s` içeren metin ya da işlev) geçmiş halidir; `title` yoksa `titleRaw`
  olduğu gibi kullanılır.
- `canonical: true`, seçeneklerde `site` ve `path` ikisi de verilirse `site` + `path` olur.
- `og` head'in kendi değerlerinden doldurulur (başlık, açıklama, canonical `og:url` olarak); `/göreli` görsel `site` ile
  mutlak yapılır. `twitter`, Open Graph değerlerine düşer. Açıkça verilen `meta` kayıtları bu üretilen etiketlerce
  ezilmez.

## Parametreler

- `inputs` — `HeadInput | null | undefined | false` dizisi, en düşük öncelik başta.
- `opts` — `{ site?, path? }`: site kökeni ve geçerli rota yolu; `canonical: true` ve mutlak görsel adresleri için.

## Dönüş değeri

Bir `Tag[]`: `{ tag: "title", key, text }`, `{ tag: "meta" | "link", key, attrs }` ve
`{ tag: "script", key, attrs, text }` (JSON-LD). `key`, `applyHead`'in mevcut etiketlerle eşleştirdiği anahtardır.

## Örnek

```ts
import { resolveHead, headToHtml } from "march/seo";

const tags = resolveHead(
  [
    { titleTemplate: "%s · Shop", og: { siteName: "Shop" } },
    { title: "Shoes", description: "All our shoes.", canonical: true },
  ],
  { site: "https://shop.example", path: "/shoes" },
);
console.log(headToHtml(tags));
// <title>Shoes · Shop</title> + description, og:*, twitter:*, canonical https://shop.example/shoes
```

## Sık yapılan hatalar

- Girdileri yanlış sırada vermek: sonuncu kazanır, varsayılanlar başa gider.
- `canonical: true`'nun `site` ve `path` olmadan çalışmasını beklemek: bağlantı üretilmez.
