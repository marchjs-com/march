`tagKey()` bir head etiketinin kimliğini hesaplar: `name:description`, `property:og:title` ya da `link:canonical` gibi
kısa bir metin. Aynı anahtarlı iki etiket "aynı etiket"tir; sonraki öncekinin yerini alır ve DOM yazıcısı güncellemesi
gereken öğeyi bulabilir. Head okuyan ya da yazan araçlar için dışa açılmış iç bir yardımcıdır.

## Ne zaman kullanılır

- Kendi aracın mevcut HTML'den etiket okuyup bunları `resolveHead` çıktısıyla eşleştirmek zorundaysa.
- Uygulama kodunda nadiren gerekir: eşleşmeyi yönetmek için meta ya da link'e `key` alanı ver, ya da `useHead` kullan.

## Nasıl çalışır

`tagKey(tag, attrs)` öğe adını ve niteliklerini alır (`null` ya da eksik nitelik "yok" demektir) ve şunu döndürür:

- `"title"` için `title`.
- `meta` için: `charset`, yoksa `name:<name>`, yoksa `property:<property>`, yoksa `http-equiv:<küçük harfli değer>`;
  bunların hiçbiri olmayan meta'nın anahtarı yoktur (`null`).
- `rel`'li `link` için: canonical bağlantıda `link:canonical`; diğerlerinde `link:<rel>:<hreflang>:<media>:<href>`;
  `rel="alternate"` ve `hreflang`'li bağlantılarda `href` anahtara girmez, böylece dil başına tek bir alternatif olur.
  Diğer etiketler (`script`…) `null` verir.

March'ın yazdığı etiketlerde ve HTML'de bulunan etiketlerde aynı kurallar kullanılır; statik etiketlerin yerinde
güncellenebilmesini bu sağlar.

## Parametreler

- `tag` — küçük harfli öğe adı (`"meta"`, `"link"`, `"title"`).
- `attrs` — nitelik haritası; `null` / `undefined` değerler eksik sayılır.

## Dönüş değeri

Anahtar metni; etiketin anahtarı çıkarılamıyorsa `null`.

## Örnek

```ts
import { tagKey } from "march/seo";

tagKey("meta", { name: "description" });                    // "name:description"
tagKey("meta", { property: "og:title" });                   // "property:og:title"
tagKey("link", { rel: "canonical", href: "https://a.dev" }); // "link:canonical"
tagKey("link", { rel: "alternate", hreflang: "tr", href: "/tr" }); // "link:alternate:tr::"
tagKey("script", {});                                       // null
```

## Sık yapılan hatalar

- Farklı dosyalar için iki `<link rel="preload">`'un çakışmasını beklemek: `href` anahtarın parçasıdır, çakışmazlar.
- Büyük harfli öğe adı vermek: küçük harfle (`"meta"`) karşılaştırılır, yoksa anahtar `null` olur.
