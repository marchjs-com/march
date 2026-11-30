`scanTags()`, `checkHtml`'in arkasındaki küçük HTML etiket tarayıcısıdır. Bir HTML metnini okur ve her başlangıç etiketini
nitelikleriyle, ayrıca ham metinli öğelerin (`script`, `style`, `title`, `textarea`) metnini belge sırasıyla döndürür.
DOM gerektirmez; Node'da, worker'da ya da derleme betiğinde çalışır. Kendi SEO kurallarını yazan araçlar için dışa
açılmıştır.

## Ne zaman kullanılır

- Aynı tarayıcının üzerine özel bir denetim yazıyorsan (örneğin "her sayfada bir `hreflang` alternatifi var").
- Genel olarak gerçek HTML ayrıştırmak için gerçek bir ayrıştırıcı kullan (`march/dom/sanitize` içindeki `parseHtml` ya
  da tarayıcının `DOMParser`'ı): bu tarayıcı bilerek sınırlıdır.

## Nasıl çalışır

Bir düzenli ifade metni gezer, yorumları atlar ve her başlangıç etiketi için `{ name, attrs, text? }` kurar. Etiket ve
nitelik adları küçük harfe çevrilir; nitelik değerlerinde (çift tırnaklı, tek tırnaklı ya da tırnaksız) HTML varlıkları
çözülür (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;`, `&nbsp;`, sayısal `&#…;` / `&#x…;`). Değersiz nitelik boş metin
alır; bu yüzden `"alt" in attrs`, niteliğin var olup olmadığını söyler.

`script`, `style`, `title` ve `textarea` için `text`, kapanış etiketine kadar her şeydir ve çözülmez. Kapanış etiketleri
döndürülmez, iç içe yapı kurulmaz, ham metinli öğeler dışındaki metin yok sayılır.

## Parametreler

- `html` — metin olarak sayfa ya da parça.

## Dönüş değeri

`{ name: string; attrs: Record<string, string>; text?: string }` dizisi.

## Örnek

```ts
import { scanTags } from "march/seo";

const tags = scanTags(`<title>Hi &amp; bye</title><img src="/a.png" alt><meta name="robots" content="noindex">`);
tags.find((t) => t.name === "title")?.text;              // "Hi &amp; bye" (raw text, not decoded)
tags.find((t) => t.name === "img")?.attrs;               // { src: "/a.png", alt: "" }
tags.filter((t) => t.name === "meta").map((t) => t.attrs.name); // ["robots"]
```

## Sık yapılan hatalar

- Çözülmüş başlık metni beklemek: ham metinli öğelerin `text`'i kaynakta olduğu gibidir; `checkHtml` onu çözer.
- Metin benzeri içerik ya da `<template>` yapısı içindeki öğeleri bulmak için kullanmak: yalnızca etiketleri bilir,
  iç içe yapıyı bilmez.
