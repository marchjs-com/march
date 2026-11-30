`RICH_SCHEMA`, zengin metnin neler içerebileceğine karar veren izin listesidir: hangi HTML öğeleri kalır, her biri hangi
nitelikleri koruyabilir ve hangi etiketler kanonik bir etikete yeniden adlandırılır. `parseHtml` ve `sanitizeNode`,
panodan yapıştırılan ya da dışarıdan alınan HTML'i temizlemek için onu okur; Markdown çizici ve zengin metin
editörleri de paylaşır. Listelenmeyen her şey kaldırılır (metni kalır).

## Ne zaman kullanılır

- Güvenilmeyen HTML'i zengin metin alt kümesine temizlemek: `parseHtml(html)` ya da `sanitizeNode(node)` çağır; şema
  onların varsayılanıdır, vermen gerekmez.
- Farklı bir alt küme (yalnızca kalın ve bağlantıya izin veren yorumlar): daha az etiketli kendi `SafeSchema`'nı kur ve
  ikinci argüman olarak ver.
- Görüntülemek için HTML'i "kaçışlamak" için asla: düz metinde `textContent` ata.

## Nasıl çalışır

Bir `SafeSchema`'dır: `tags` bir öğe adını üzerinde izin verilen nitelik adlarına, `rename` diğer adları izin verilen
birine eşler.

- İzin verilen öğeler: `p`, `br`, `strong`, `em`, `u`, `s`, `code`, `a`, `h1`–`h4`, `blockquote`, `ul`, `ol`, `li`,
  `pre`, `hr`, `span`.
- İzin verilen nitelikler: `code` `class` tutar (yalnızca `language-…` değerleri), `a` `href` tutar (yalnızca güvenli
  adresler: http(s), mailto, tel, göreli), `ol` `start` tutar, `li` `data-task` tutar (`"x"` ya da `" "`, görev listesi
  onay kutusu durumu), `span` `data-mention` tutar (bahsetme çipi; bunsuz `span` açılıp içeriği bırakılır). Diğer her
  nitelik düşer: `style`, diğer öğelerdeki `class` ve tüm olay işleyiciler dahil.
- Yeniden adlandırmalar: `b` → `strong`, `i` → `em`, `strike` ve `del` → `s`, `ins` → `u`, `h5` ve `h6` → `h4`, ve
  `tt`, `kbd`, `samp` → `code`.

Şema değiştirebileceğin bir nesnedir, ama sabit gibi davran: genişletmek için kopyala
(`{ tags: { ...RICH_SCHEMA.tags, … } }`).

## Örnek

```ts
import { parseHtml, RICH_SCHEMA, type SafeSchema } from "march/dom/sanitize";

// A stricter schema: only bold, italic and links
const COMMENT: SafeSchema = {
  tags: { p: [], br: [], strong: [], em: [], a: ["href"] },
  rename: { b: "strong", i: "em" },
};
const clean = parseHtml('<p onclick="x()">Hi <b>there</b> <script>alert(1)</script></p>', COMMENT);
// <p>Hi <strong>there</strong> </p>: onclick and the script are gone
const rich = parseHtml("<h5>Title</h5>", RICH_SCHEMA); // <h4>Title</h4>
```

## Sık yapılan hatalar

- Şemanın kopyasına `style`, `class` ya da `on…` nitelikleri eklemek: URL denetiminden geçmezler; şemanın kapatmak için
  var olduğu açıkları yeniden açarsın. Yalnızca değerleri zararsız nitelikleri ekle.
- Kaynak denetimi olmadan `img` ya da `iframe` eklemek: yalnızca `href` ve `src` değerleri güvenli URL sınamasından geçer.
