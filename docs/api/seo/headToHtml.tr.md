`headToHtml()` bir head etiketi listesini HTML metnine çevirir. Canlı belgenin olmadığı yerler içindir: her sayfanın
HTML'ini yazan derleme adımı, sunucu, önizleme paneli, anlık görüntü testi.

## Ne zaman kullanılır

- Önceden üretilmiş bir sayfanın `<head>`'ini yazmak: `headToHtml(resolveHead(inputs, opts), { mark: true })`.
- Bir araçta "head nasıl görünecek"i göstermek.
- Tarayıcıda etiketler `applyHead` ile (DOM çağrılarıyla) yazılır; orada HTML metnine gerek yoktur.

## Nasıl çalışır

Her `Tag` bir satır olur: `<title>…</title>`, `<meta …>`, `<link …>` ya da `<script …>…</script>`; satırlar yeni satırla
birleşir. Nitelik değerleri ve başlık metni kaçışlanır (`& < > "`). JSON-LD gövdesi olduğu gibi eklenir; çünkü
`resolveHead` onu `jsonLdText` ile zaten güvenli yapmıştır (içinde `</script` ve `<!--` olmaz).

`mark: true` ile başlık dışındaki her etikete `data-m-head` niteliği eklenir. Tarayıcı bunları March'ınkiler olarak böyle
tanır: `applyHead` işaretli etiketi kopya eklemek yerine yerinde günceller, rota artık istemeyince siler.

## Parametreler

- `tags` — `resolveHead`'den `Tag[]`.
- `options.mark` — varsayılan `false`. İstemcinin etiketleri devralması için `data-m-head` ekler (önceden üretilmiş
  sayfalarda kullan).

## Dönüş değeri

Bir metin; satır başına bir etiket, çevresinde `<head>` yok.

## Örnek

```ts
import { resolveHead, headToHtml } from "march/seo";

const tags = resolveHead([{ title: "About", description: "Who we are.", robots: "index,follow" }]);
const html = headToHtml(tags, { mark: true });
// <title>About</title>
// <meta name="description" content="Who we are." data-m-head>
// <meta name="robots" content="index,follow" data-m-head>
```

## Sık yapılan hatalar

- Önceden üretilmiş sayfalarda `mark: true`'yu unutmak: istemci bunları devralmak yerine ikinci bir etiket seti ekler.
- Çıktıyı bir HTML niteliğinin ya da script'in içine koymak: yalnızca belge head'i içindir.
