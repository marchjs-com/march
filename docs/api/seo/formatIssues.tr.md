`formatIssues()`, `checkHtml` sonucunu okunabilir metne çevirir: sorun başına bir satır, başında geldiği dosya adıyla.
`march seo check`'in yazdırdığı şeydir; kendi CI betiğin ya da bir geliştirme aracı paneli için de işe yarar.

## Ne zaman kullanılır

- `checkHtml`'den sonra, sorunları terminale ya da log'a yazdırmak için.
- Arayüzde liste için sorunlar üzerinde kendin map et: bu işlev düz metin içindir.

## Nasıl çalışır

Her sorun `file: error title ...` ya da `file: warn  description-length ...` olur: dosya adı, düzey (`error` ya da
sütunlar hizalansın diye ardından boşluk gelen `warn`), 18 karaktere tamamlanmış kural kimliği ve mesaj. Satırlar `\n`
ile birleşir; boş liste boş metin verir, bu yüzden sonucu yalnızca boş değilse yazdırabilirsin.

## Parametreler

- `file` — her satırın başında görünen ad (yol, URL, rota).
- `issues` — `checkHtml`'den gelen `SeoIssue[]`.

## Dönüş değeri

Sorun başına bir satır içeren metin.

## Örnek

```ts
import { checkHtml, formatIssues } from "march/seo";

const html = "<html><head><title>Hi</title></head><body><img src=\"/a.png\"></body></html>";
const text = formatIssues("index.html", checkHtml(html));
// index.html: error description        missing <meta name="description">
// index.html: error canonical          missing <link rel="canonical">
// index.html: error img-alt            1 <img> without alt: /a.png
// index.html: warn  lang               <html> has no lang
// …
if (text) console.log(text);
```

## Sık yapılan hatalar

- Çıktıyı ayrıştırmak: biçim insanlar içindir; bunun yerine `SeoIssue` nesnelerini oku.
- Sorun yokken yazdırmak: boş metin boş bir satır yazdırır, önce kontrol et.
