`checkHtml()` tek bir üretilmiş HTML sayfasını, arama motorları ve bağlantı önizlemelerinin ihtiyaç duyduğu temeller için
denetler: başlık, açıklama, canonical bağlantı, görsel alt metni, dil, tek bir `<h1>`. `march seo check` komutunun her
derlenmiş `.html` dosyasında çalıştırdığı işlevdir; tarayıcıda ya da testte bir metin üzerinde de çalışır
(`document.documentElement.outerHTML`). Yalnızca metin okur, DOM gerekmez.

## Ne zaman kullanılır

- CI'da, bir sayfa başlığını ya da canonical bağlantısını kaybettiğinde derlemeyi başarısız yapmak için.
- Önceden üretilmiş çıktının testinde ya da geçerli sayfayı puanlayan bir geliştirme aracında.
- Kendi çözdüğün head'i denetlemek için `headToHtml` çıktısını minimal bir sayfa içinde ver.

## Nasıl çalışır

Sayfa etiketlere taranır (`scanTags`), sonra her kural bir sorun ekler. Sorunların bir `level`'ı, kısa bir `rule` kimliği
ve bir `message`'ı vardır.

Hatalar (arama motorlarının ihtiyacı): `title` (yok ya da boş), `description` (`<meta name="description">` yok),
`canonical` (canonical bağlantı yok) ve `canonical-absolute` (href `http(s)://…` değil), `img-alt` (`alt` niteliği
olmayan `<img>`; süs görselleri için boş `alt=""` sorun değildir), `json-ld` (geçerli JSON olmayan JSON-LD bloğu).

Uyarılar (çoğu sayfada olması gerekenler): `title-length`, `description-length`, `lang` (`<html lang>` yok), `h1` (hiç
yok ya da birden fazla), `viewport`, `og-image` (`og:image` olmadan `og:title`).

`robots` değeri `noindex` içeren bir sayfadan canonical bağlantı istenmez.

## Parametreler

- `html` — metin olarak sayfa.
- `opts` — `SeoCheckOptions`:
  - `canonical` — varsayılan `true`; rota başına canonical olmayan hash yönlendirmeli uygulamalar için `false` ver.
  - `titleMax` — önerilen başlık uzunluğu, varsayılan `60`.
  - `descriptionRange` — `[min, max]`, varsayılan `[50, 160]`.

## Dönüş değeri

`SeoIssue` `{ level: "error" | "warn", rule, message }` dizisi; her şey geçtiyse boştur.

## Örnek

```ts
import { checkHtml, formatIssues } from "march/seo";
import { readFileSync } from "node:fs";

const issues = checkHtml(readFileSync("dist/about/index.html", "utf8"), { titleMax: 70 });
if (issues.some((i) => i.level === "error")) {
  console.error(formatIssues("about/index.html", issues));
  process.exit(1);
}
```

## Sık yapılan hatalar

- İstemcide çizilen bir uygulamanın boş kabuğunu denetlemek: gerçek head yalnızca önceden üretilmiş ya da sunucuda
  yazılmış HTML'de bulunur.
- Uyarıları her yerde isteğe bağlı saymak: eksik `og:image` ya da `<h1>` ucuza düzelir ve önizlemeleri etkiler.
