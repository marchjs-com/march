`parseHtml()`, güvenilmeyen bir HTML metnini yalnızca bir izin listesinin izin verdiklerini içeren bir
`DocumentFragment`'e çevirir. Senin yazmadığın HTML için kullan: panodan yapıştırılan metin, bir Word ya da Google Docs
parçası, içe aktarılan not, e-posta gövdesi. Sonuç sayfaya eklenmek için güvenlidir; script'ler, olay işleyiciler,
stiller ve bilinmeyen öğeler gider.

## Ne zaman kullanılır

- Bir editöre zengin metin yapıştırmak, HTML içe aktarmak, kullanıcının verdiği biçimlendirmeyi göstermek:
  **`parseHtml(html)`**.
- Var olan DOM düğümlerini (bir `contenteditable` ağacı) temizlemek: **`sanitizeNode(node)`**.
- Kullanıcıdan düz metin: ayrıştırma; `textContent` ata.
- Kullanıcıdan Markdown: Markdown çiziciin kendi güvenli yolu vardır.

## Nasıl çalışır

`innerHTML` ya da `DOMParser` çağırmaz. Küçük bir ayrıştırıcı metni gezer ve öğeleri `createElement` / `setAttribute` ile
kurar; bu yüzden Trusted Types'ın HTML metinlerini yasakladığı yerde de (`require-trusted-types-for 'script'`) çalışır.

- **İçeriğiyle birlikte atılanlar**: `script`, `style`, `iframe`, `object`, `embed`, `svg`, `math`, `template`, `form`,
  `input`, `button`, `select`, `textarea`, `audio`, `video`, `canvas`, `head`, `meta`, `link` ve benzerleri. Yorumlar,
  doctype ve işlem yönergeleri atlanır.
- **Açılanlar**: şemada olmayan diğer öğeler (`div`, `font`, `table`…) kaybolur ama metni ve izinli çocukları kalır.
- **Nitelikler**: yalnızca şemanın o etiket için listelediği; `href` / `src` ayrıca `isSafeLink`'ten geçmeli
  (`javascript:`, `data:`, `vbscript:` olmaz). Güvenli adresi olmayan bağlantı düz metne döner. Olay işleyiciler ve
  `style` asla kopyalanmaz.
- **Yeniden adlandırma**: `b` → `strong`, `i` → `em` gibi (bkz. `RICH_SCHEMA`).
- **Ofis stilleri**: `span` ya da `font` üzerindeki satır içi `font-weight: bold`, `font-style: italic` ve altı çizili /
  üstü çizili stiller `strong`, `em`, `u`, `s` öğelerini yeniden kurmak için okunur (stilin kendisi saklanmaz). Google
  Docs sarmalayıcısı `<b style="font-weight:normal">` kalın sayılmaz.
- **Boşluk**: ardışık boşluklar tek boşluğa iner, `pre` içi hariç. Metin `decodeEntities` ile çözülür.

Yapıyı onarmaz: temiz paragraflar için parçayı `normalizeBlocks`'tan geçir.

## Parametreler

- `html` — işaretleme metni.
- `schema` — bir `SafeSchema`; varsayılan `RICH_SCHEMA`.
- `d` — düğümleri oluşturan `Document`; varsayılan `document`.

## Dönüş değeri

İzinli düğümlerden oluşan bir `DocumentFragment`.

## Örnek

```ts
import { parseHtml, normalizeBlocks } from "march/dom/sanitize";

editor.addEventListener("paste", (e) => {
  const html = e.clipboardData?.getData("text/html");
  if (!html) return;
  e.preventDefault();
  // Untrusted clipboard HTML -> clean nodes -> tidy blocks
  const frag = normalizeBlocks(parseHtml(html));
  editor.appendChild(frag);
});
```

## Sık yapılan hatalar

- Sonucun serileştirilmiş kopyasını `innerHTML`'e vermek: tarayıcının yeniden ayrıştırması az önce kazandığın güvenliği
  yok eder. Parçanın kendisini ekle.
- Tablo, görsel ya da renk beklemek: zengin metin şeması bunlara izin vermez; daha geniş bir şemayı bilerek ver.
- Tam bir HTML5 ayrıştırıcısı sanmak: okuyamadığı belirteçler (başıboş bir `<`) metne döner.
