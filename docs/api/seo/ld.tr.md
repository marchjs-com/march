`ld`, JSON-LD için bir oluşturucu kümesidir. JSON-LD, arama motorlarının zengin sonuçlar göstermek için okuduğu
yapılandırılmış veridir (schema.org sözlüğü): ürünün altında yıldız ve fiyat, bağlantı altında ekmek kırıntısı, sonuçlarda
açılan SSS. Her oluşturucu küçük, tipli bir nesne alır ve `@context` ile `@type` doldurulmuş düz bir JSON nesnesi
döndürür; bir head girdisinde `jsonLd` olarak verilmeye hazırdır. Boş değerler (`undefined`, `null`, `""`) dışarıda
bırakılır.

## Ne zaman kullanılır

- Sayfanın içeriğini arama motorlarına anlatmak: bir ürün, bir makale, sitenin arkasındaki kuruluş, ekmek kırıntısı
  yolu, soru-cevap listesi.
- Oluşturucusu olmayan bir schema.org türü için nesneyi kendin yaz (`{ "@context": "https://schema.org", "@type": … }`);
  `jsonLd` her nesneyi kabul eder.

## Nasıl çalışır

`ld`, işlevlerden oluşan bir nesnedir; hiçbiri sayfaya dokunmaz. Sonucu `installSeo` varsayılanlarında, bir rotanın
`head`'inde ya da `useHead`'de `jsonLd`'ye verirsin; March bunu `jsonLdText` ile bir
`<script type="application/ld+json">` olarak yazar (değerler script'ten kaçamaz). Önceden üretilmiş sayfalarda blok
derleme zamanında yazılır.

- `ld.website({ name, url, search? })`: bir WebSite; `search`, `{q}` içeren bir URL şablonudur ve siteye sonuçlarda
  arama kutusu eylemi kazandırır.
- `ld.organization({ name, url?, logo?, sameAs? })`: şirket; `sameAs` sosyal profil adreslerini listeler.
- `ld.breadcrumbs([[name, path], …], site?)`: ekmek kırıntısı listesi; göreli yollar `site` ile mutlak yapılır.
- `ld.article({ headline, description?, image?, datePublished?, dateModified?, author?, url? })`: `author` bir ad ya da
  `{ name, url }`; tarihler ISO metnidir.
- `ld.product({ name, description?, image?, sku?, brand?, price?, currency?, availability?, rating? })`: `price`
  verilirse bir Offer eklenir (`availability`: `"InStock"`, `"OutOfStock"` ya da `"PreOrder"`); `rating`,
  `{ value, count }`'tur.
- `ld.faq([[soru, cevap], …])`: bir FAQPage.

## Parametreler

Girdi tipleri `OrgInput`, `ArticleInput` ve `ProductInput`'tur; ayrıntı yukarıda her oluşturucuda.

## Dönüş değeri

Bir `JsonLd` nesnesi (birden çok blok için `jsonLd`'ye dizi ver).

## Örnek

```tsx
import { useHead, ld } from "march/seo";

function ShoePage(props: { shoe: () => { name: string; price: number } }) {
  useHead(() => ({
    title: props.shoe().name,
    jsonLd: [
      ld.breadcrumbs([["Home", "/"], ["Shoes", "/shoes"], [props.shoe().name, "/shoes/1"]], "https://shop.example"),
      ld.product({ name: props.shoe().name, price: props.shoe().price, currency: "EUR", availability: "InStock" }),
    ],
  }));
  return <h1>{props.shoe().name}</h1>;
}
```

## Sık yapılan hatalar

- Sayfanın göstermediği şeyleri anlatmak (kimsenin vermediği bir puan): arama motorları bunu cezalandırabilir.
- `price` ile `currency` vermemek: Offer eksik kalır.
- Göreli görsel ya da `url` değerleri: mutlak adres kullan; yalnızca `breadcrumbs` yolları çevirir, o da `site` ile.
