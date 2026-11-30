`MarkdownEditor`, kişinin Markdown yazıp sonucu görmesini sağlar. Düzenlediği değer Markdown **kaynak metnidir** (bir
string); metin alanının yanında canlı bir önizleme gösterebilir ya da aynı değeri düğmelerle, söz dizimi görünmeden
düzenleyen zengin metin görünümüne geçebilir. Yorumlar, gönderiler, README alanları, notlar ve içerik yönetimi
gövdeleri için kullan: Markdown olarak sakladığın ama herkesin söz dizimini bilmesini bekleyemediğin her yerde.

## Ne zaman kullanılır

- Markdown olarak sakladığın ve çizdiğin içerik (gönderi gövdesi, bilgi tabanı makalesi): **MarkdownEditor**.
- Söz dizimi görmek istemeyen ve HTML ya da belge ağacı sakladığın kullanıcılar: **RichTextEditor** (bu düzenleyicinin
  "Rich text" görünümü de onu kullanır ve Markdown'a geri çevirir).
- Kaynak kod ya da düzyazı olmayan metin: **CodeEditor**.
- Biçimlendirmesiz tek satırlık ya da düz çok satırlı alan: **TextInput** / **Textarea**.
- Zaten var olan Markdown'ı yalnızca göstermek: düzenleyici değil, Markdown yardımcıları (buradaki önizleme
  `markdownNodes` kullanır).

## Nasıl çalışır

Kontrol, March'ın olağan değer modelini izler: `bind:value={$md}`, bir sinyal, canlı `value` ile `onChange` ya da
başlangıç `value`'su. Metin alanına yazmak değeri her tuşta günceller.

- **Görünümler.** `write` (metin alanı), `preview` (çizilmiş Markdown), `split` (yeniden boyutlandırılabilir bir
  bölücüde yan yana; `syncScroll={false}` demedikçe birlikte kayar) ve `rich` (aynı değer üzerinde bir
  `RichTextEditor`, ilk açılışta yüklenir). Hap biçimli bir sekme şeridi bunlar arasında geçirir; `views` hangilerinin
  hangi sırayla sunulacağını seçer (varsayılan dördü de; tek görünüm şeridi gizler). `view` ilk görünümdür ve bir kez
  okunur; eski `preview="split"` aynı etkiyi yapar.
- **Ayrıştırma isteğe bağlıdır.** Önizleme yalnızca görünürken çizilir; yani yazma görünümünde yazarken her tuşta
  Markdown ayrıştırılmaz.
- **Araç çubuğu ve kısayollar.** Araç çubuğu (önizleme ve zengin görünümde gizli) söz dizimini metne yazar: 2. ve 3.
  düzey başlık, kalın, italik, üstü çizili, satır içi kod, bağlantı, madde / numaralı / görev listesi, alıntı ve kod
  bloğu. Seçimi ya da imlecin altındaki sözcüğü sarar; yeniden uygulanınca işaretleri kaldırır. Her düzenleme
  tarayıcının kendi geri alma yığınından geçer; Ctrl+Z her metin alanındaki gibi çalışır. Enter listeyi sürdürür, Tab ve
  Shift+Tab liste satırlarını içeri / dışarı alır.
- **Yapıştırma.** Bir web sayfasından ya da ofis uygulamasından (panoda HTML) yapıştırılan içerik Markdown'a çevrilir;
  kod ya da düz metin olduğu gibi kalır.
- **Alt bilgi.** Sözcük sayısı ve okuma süresi (`stats`) ile söz dizimi hatırlatması (`hint`, zengin görünümde gösterilmez).

## Prop'lar

- `value`, `bind:value`, `onChange` — Markdown metni (varsayılan `""`).
- `rows` — kaynağın satır cinsinden yüksekliği (varsayılan 10). `placeholder` — boş kaynağın yer tutucusu.
- `view`, `views`, `preview` — Görünümler'e bak. `split` — bölünmüş görünümde kaynak bölmesinin payı, 0 ile 1 arası
  (varsayılan 0.5).
- `toolbar` — `true` (varsayılan), `false` ya da sırayla araçların dizisi: `"h2"`, `"h3"`, `"bold"`, `"italic"`,
  `"strike"`, `"code"`, `"link"`, `"ul"`, `"ol"`, `"task"`, `"quote"`, `"codeblock"`; `"|"` ayırıcıdır.
- `icons` — araç başına kendi ikonun. `stats`, `hint`, `syncScroll` — alt bilgi sayıları, söz dizimi ipucu, bağlı
  kaydırma (hepsi varsayılan true).
- `labels` — kendi metinlerin: görünüm adları, `view`, `formatting`, `tools` (araç başına ad), `source`, `resize`, `hint`
  ve `words(count)` ile `minutes(count)` işlevleri.
- `readonly`, `disabled`, `aria-label`, `class`, `m:color` — ortak prop'lar. Salt okunur düzenleyici önizlemeyi yine
  gösterir.

## Örnek

```tsx
import { MarkdownEditor } from "march/ui";
import { Button } from "march/ui";

function PostForm(props: { save: (md: string) => Promise<void> }) {
  let $body = "## Hello\n\nWrite **something**.";
  let $busy = false;
  const save = async () => {
    $busy = true;
    try { await props.save($body); } finally { $busy = false; }
  };
  return <form on:submit={(e: Event) => { e.preventDefault(); void save(); }}>
    {/* the value is the Markdown source; "split" shows source and result together */}
    <MarkdownEditor bind:value={$body} view="split" rows={14} placeholder="Write your post…" />
    <Button type="submit" variant="primary" loading={$busy}>Publish</Button>
  </form>;
}
```

## Erişilebilirlik ve klavye

Metin alanı etiketli çok satırlı bir metin kutusudur ("Markdown source" ya da senin `aria-label`'ın); görünüm seçici bir
sekme listesidir ve bir sekme paneli vardır; önizleme odaklanabilir bir bölgedir. Kısayollar platformu izler (Ctrl ya
da Cmd): kalın, italik ve diğer araçlar zengin metin araç çubuğuyla aynı tuşları kullanır. Seçim bir listedeyse Tab
satırları içeri alır; başka yerde odağı her zamanki gibi ilerletir.

## Sık yapılan hatalar

- `view`'ın bir sinyali izleyeceğini sanmak: yalnızca ilk görünümü belirler. Kişinin kendi seçimini bileşen saklamaz.
- Saklanan değeri `innerHTML`'e koymak: o Markdown'dır, HTML değil. DOM düğümleri kuran ve kaynaktaki HTML'i düz metin
  gösteren `markdownNodes` ile çiz.
- `views={["rich"]}` verip düz Markdown'ın aynen döneceğini beklemek: zengin görünüm değeri yeniden serileştirir; bu
  yüzden düzenlenince boşluklar ve söz dizimi biçimleri normalleşebilir.
