`toMarkdown()` bir DOM ağacını Markdown metni olarak yazar. Zengin metin alt kümesini (paragraflar, başlıklar, alıntılar,
listeler, kod blokları, bağlantılar, vurgu, bahsetme çipleri) zengin metin editörlerinin değer olarak sakladığı Markdown'a
çevirir; böylece kişinin görsel olarak düzenlediği şey saklanabilir, aranabilir, karşılaştırılabilir ve March'ın Markdown
çizicisiyle yeniden çizilebilir.

## Ne zaman kullanılır

- Bir zengin metin editörünün değerini okumak ya da yapıştırılan HTML'i Markdown'a çevirmek:
  `toMarkdown(normalizeBlocks(parseHtml(html)))`.
- Belge kaynağını görsel editörünün yanında göstermek.
- Markdown'ı DOM'a çizmek için `march/forms` içindeki Markdown çiziciyi kullan; bu tersi yöndür.

## Nasıl çalışır

`toMarkdown(root)`, `root`'un her **çocuğunu** bir bloğa çevirir ve boş olmayan blokları boş satırla birleştirir.
`root`'un blok içermesi beklenir (dağınık girdi için önce `normalizeBlocks` çalıştır).

- `h1`–`h6` başlıkları `#`…`######` olur; `hr` `---` olur; `pre`, dili `code` çocuğundaki `language-xxx` sınıfından alınan
  çitli bir blok olur.
- `blockquote` her satırın başına `> ` ekler (iç bloklar önce çevrilir); `ul` / `ol` `- ` / `1. ` öğeleri olur
  (`ol`'un `start`'ına uyulur). Görev öğeleri (`data-task="x"` ya da işaretli onay kutusu) `[x]` / `[ ]` olur.
- Satır içi: `strong` / `b` → `**`, `em` / `i` → `*`, `s` / `del` → `~~`, `code` → ters tırnak, `br` → ters eğik çizgili
  satır sonu, `a` → yalnızca adres `isSafeLink`'ten geçerse `[metin](href)` (yoksa sadece metin), `img` → yalnızca
  `https://` kaynaklar için `![alt](src)`. `<span data-mention="u1">@Deniz</span>` bahsetme çipi `[@Deniz](mention:u1)`
  olur; Markdown çizici bunu yeniden çipe çevirir.
- Metin kaçışlanır (`\ ` * _ [ ] ~` ve satır başındaki `# ` ya da `- ` gibi blok başlangıçları); düz karakterler
  biçimlendirmeye dönüşmesin diye. Vurgu çevresindeki boşluklar işaretlerin dışına alınır (`** kalın **` değil
  `**kalın** `).
- Bilinmeyen öğeler satır içi içeriklerini katar; giriş öğeleri atlanır.

## Parametreler

- `root` — çocukları blok olan düğüm.

## Dönüş değeri

Bir Markdown metni; yazılacak bir şey yoksa boş.

## Örnek

```ts
import { toMarkdown } from "march/dom/to-markdown";
import { parseHtml, normalizeBlocks } from "march/dom/sanitize";

const html = "<h2>Release</h2><p>Now <b>faster</b>, see <a href=\"https://march.dev\">docs</a>.</p><ul><li>one</li><li>two</li></ul>";
const md = toMarkdown(normalizeBlocks(parseHtml(html)));
// "## Release\n\nNow **faster**, see [docs](https://march.dev).\n\n- one\n- two"
```

## Sık yapılan hatalar

- Çevirmek istediğin öğeyi değil kapsayıcısını vermek: yalnızca `root`'un **çocukları** yazılır.
- Temizlenmemiş girdi: güvenli olmayan bağlantılar atılır, ama yapıştırılan HTML için önce `parseHtml` çalıştır; yapı da
  temiz olsun.
- Tablo ya da renklerin korunmasını beklemek: buradaki Markdown yalnızca zengin metin alt kümesini kapsar.
