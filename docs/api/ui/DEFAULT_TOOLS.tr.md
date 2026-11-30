`DEFAULT_TOOLS`, RichTextEditor'a bir `toolbar` prop'u vermediğinde gösterdiği araç çubuğu düğmelerinin sıralı listesidir:
paragraf, başlık 2, başlık 3, kalın, italik, üstü çizili, satır içi kod, bağlantı, emoji, madde işaretli liste, numaralı liste,
alıntı, kod bloğu, geri al ve yinele; gruplar arasına ayırıcı çizen `"|"` girdileriyle birlikte.

## Ne zaman kullanılır

- Varsayılan araç çubuğunu birkaç düğme ekleyip çıkararak istiyorsun: bu diziden başla, bir kopyasını değiştir ve `toolbar`
  olarak ver.
- Varsayılan araçları başka bir yerde gösteriyorsun (kişilerin düğmeleri açıp kapatabildiği bir ayarlar sayfası).
- Kendi basit düzenleyicin için bir araç çubuğu istiyorsan **FormatToolbar** ile **FORMAT_TOOLS** kullan; o liste daha
  küçüktür (başlık ve emoji yok) ve kendi araç adları vardır.

## Nasıl çalışır

`ToolName` dizelerinden oluşan sabit, salt okunur bir dizidir. RichTextEditor, `toolbar` `true` ya da verilmemişse onu okur.
Verdiğin bir araç çubuğu onun yerini tamamen alır; bu yüzden yalnızca ayarlamak istiyorsan varsayılanı yay (spread).
`toolbar={false}` çubuğu gizler (Ctrl+B gibi klavye kısayolları yine çalışır). Girdiler `"paragraph"`, `"h2"`, `"h3"`,
`"bold"`, `"italic"`, `"strike"`, `"code"`, `"link"`, `"emoji"`, `"ul"`, `"ol"`, `"quote"`, `"codeblock"`, `"undo"`,
`"redo"` ve `"|"`'dır. `emoji={false}` verince `"emoji"` düğmesi otomatik olarak çıkar.

## Örnek

```tsx
import { RichTextEditor, DEFAULT_TOOLS, type ToolName } from "march/ui";

// The default bar without strikethrough and the code block.
const tools: ToolName[] = DEFAULT_TOOLS.filter((t) => t !== "strike" && t !== "codeblock");

export function Comment() {
  let $text = "";
  return <RichTextEditor bind:value={$text} toolbar={tools} placeholder="Write a comment..." />;
}
```

## Sık yapılan hatalar

- `DEFAULT_TOOLS`'a `push` yapmak: her düzenleyici onu paylaşır. Önce kopyala (`[...DEFAULT_TOOLS]`).
- Bir aracı çıkarıp kısayolunun da durmasını beklemek: kısayol düğmenin değil düzenleyicinin; yazarken Markdown
  kısayolları için `shortcuts={false}` ver, yalnızca düğmeleri değiştirmek içinse araç çubuğunu gizle.
