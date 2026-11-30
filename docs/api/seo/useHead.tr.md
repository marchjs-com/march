`useHead()` bir bileşenin, ekranda kaldığı sürece sayfanın `<head>` kısmına etiket eklemesini sağlar: başlık, açıklama,
Open Graph ve Twitter kartları, canonical bağlantı, JSON-LD. Bileşen kalkınca etiketleri de gider ve önceki değerler geri
gelir.

## Ne zaman kullanılır

- Head'i çalışma zamanında yüklenen veriye bağlı sayfa bileşeni (bir ürün, bir makale): **`useHead`**.
- Yalnızca rotaya ve parametrelerine bağlı head: onun yerine rotaya `head` ver (bkz. `installSeo`).
- Uygulama geneli değerler (site adı, varsayılan görsel): `installSeo`'daki `defaults`.

## Nasıl çalışır

`useHead(input)` ortak head listesine bir kayıt ekler ve onu kaldıran bir işlev döndürür. Kayıtlar eklenme sırasıyla,
uygulama varsayılanlarından ve rotanın head'inden sonra birleşir; bu yüzden bileşenin `title`'ı rotanınkini yener. Bir
bileşen içinde çağırırsan (bir sahip varsa) temizlikte kendini kaldırır; dışarıda döndürülen işlevi kendin çağırmalısın.

`input` bir `HeadInput` nesnesi ya da onu döndüren bir işlevdir (`null` döndürmek bir şey eklemez). İşlev **izlenir**:
içinde okunan her sinyal değişince birleştirme yeniden çalışır ve yalnızca etkilenen etiketler yeniden yazılır; kendi
etkini (effect) yazmana gerek yoktur.

## Parametreler

- `input` — `HeadInput` ya da `() => HeadInput | null | undefined`. Alanlar: `title`, `titleTemplate`, `description`,
  `canonical` (bir adres ya da site ve yoldan üretmek için `true`), `robots`, `lang`, `meta[]`, `link[]`,
  `og` / `twitter` (nesne ya da kartı kapatmak için `false`), `jsonLd`.

## Dönüş değeri

Bu kaydın etiketlerini kaldıran bir işlev. İki kez çağırmak zararsızdır.

## Örnek

```tsx
import { useHead, ld } from "march/seo";

function ProductPage(props: { product: () => { name: string; blurb: string; photo: string; price: number } }) {
  // A function: the head follows the product signal
  useHead(() => ({
    title: props.product().name,
    description: props.product().blurb,
    og: { image: props.product().photo },
    jsonLd: ld.product({ name: props.product().name, price: props.product().price, currency: "EUR" }),
  }));
  return <h1>{props.product().name}</h1>;
}
```

## Sık yapılan hatalar

- Sinyallerden bir kez nesne üretmek (`useHead({ title: $name })` `$name`'i yalnızca bir kez okur): işlev ver.
- Bileşen dışında çağırıp döndürülen işlevi hiç çağırmamak: etiketler gezinmeden sonra da kalır.
- `title` verip şablon olmamasını beklemek: `titleTemplate`, `title`'a uygulanır.
