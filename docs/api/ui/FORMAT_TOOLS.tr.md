`FORMAT_TOOLS`, FormatToolbar'a bir `tools` prop'u vermediğinde gösterdiği araçların listesidir: kalın, italik, üstü çizili,
satır içi kod, bağlantı, bir ayırıcı, madde işaretli liste, numaralı liste, alıntı, bir ayırıcı, geri al ve yinele. `"|"`
girdileri gruplar arasına dikey ayırıcılar çizer.

## Ne zaman kullanılır

- Varsayılan çubuğu küçük değişikliklerle istiyorsun: bu diziyi kopyala, kopyayı düzenle ve `tools` olarak ver.
- FormatToolbar üzerine bir düzenleyici yapıyorsun ve `tools` olmadan neyi sunduğunu bilmek istiyorsun.
- RichTextEditor'ın kendi varsayılanı için (başlıklar, emoji ve kod bloğu da var) **DEFAULT_TOOLS**'a bak: bunlar iki ayrı
  listedir.

## Nasıl çalışır

`FormatTool` adlarından ve `"|"`'dan oluşan salt okunur bir dizidir. FormatToolbar `tools`'u çubuk oluşturulurken bir kez
okur (`props.tools ?? FORMAT_TOOLS`); yani değişen bir liste yeni bir çubuk ister. Her ad `"paragraph"`, `"h2"`, `"h3"`,
`"bold"`, `"italic"`, `"strike"`, `"code"`, `"link"`, `"emoji"`, `"ul"`, `"ol"`, `"task"`, `"quote"`, `"codeblock"`,
`"undo"` ve `"redo"`'dan biridir; varsayılan yalnızca bazılarını kullanır (başlık, emoji, görev listesi ve kod bloğu yok).
Çubuk bir basışı `onTool(ad)` olarak bildirir; biçimi uygulamak düzenleyicinin işidir.

## Örnek

```tsx
import { FormatToolbar, FORMAT_TOOLS, type FormatTool } from "march/ui";

// The default tools plus headings in front.
const tools: (FormatTool | "|")[] = ["h2", "h3", "|", ...FORMAT_TOOLS];

export function Bar() {
  return <FormatToolbar tools={tools} onTool={(tool) => console.log("pressed", tool)} />;
}
```

## Sık yapılan hatalar

- `FORMAT_TOOLS`'a `push` yapmak: paylaşılır. Yeni bir diziye yay (spread).
- Basılı görünümü yalnızca listeden beklemek: kalın gibi açma/kapama araçları FormatToolbar'ın `pressed` prop'unu ister.
- Düzenleyicinin işlemediği bir araç adı eklemek: düğme görünür ve `onTool` tetiklenir, ama sen uygulamadıkça bir şey olmaz.
