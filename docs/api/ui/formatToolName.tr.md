`formatToolName(tool)`, bir biçimlendirme aracının insan okunur adını geçerli dilde döndürür: `"bold"` "Bold",
`"h2"` "Heading 2", `"codeblock"` "Code block" olur. FormatToolbar bunu her düğmenin erişilebilir etiketi ve ipucu olarak
kullanır; kendi arayüzün aynı araçları adlandırıyorsa (bir menü, bir yardım listesi, bir komut paleti girdisi) sen de kullan.

## Ne zaman kullanılır

- Bir aracın adını kısayolunun yanında ya da bir menüde gösteriyorsun ve araç çubuğuyla aynı ifadeyi ve çeviriyi istiyorsun.
- Bir düzenleyicinin çevresinde yardımcı teknolojiler için etiketler kuruyorsun ("Bold açık").
- Kendi ifadeni istiyorsan FormatToolbar'a `labels` ya da `name` ver ya da metni kendin yaz; bu işlev yalnızca yerleşik adları
  döndürür.

## Nasıl çalışır

Adlar, March'ın çeviri etiketleriyle yazılmış, `FormatTool` ile anahtarlanmış bir tabloda durur. Çağrı her seferinde geçerli
dili okur; dil değiştikten sonra döndürülen ad yeni dildedir (dil değişebiliyorsa, modül yüklenirken bir kez değil, çizimi
yapan kodun içinde çağır). Yerleşik adlar Paragraph, Heading 2, Heading 3, Bold, Italic, Strikethrough, Inline code, Link,
Emoji, Bulleted list, Numbered list, Task list, Quote, Code block, Undo ve Redo'dur; Türkçe çevirileri yerleşiktir. İşlev,
dili okumak dışında saftır.

## Parametreler

- `tool` - bir `FormatTool` adı. `"|"` ayırıcısı bir araç değildir.

## Dönüş değeri

Çevrilmiş ad, bir dize olarak.

## Örnek

```tsx
import { formatToolName, FORMAT_KEYS, type FormatTool } from "march/ui";

// A line of help text: "Bold: Control+B".
export function Hint(props: { tool: FormatTool }) {
  return <small>{formatToolName(props.tool)}: {FORMAT_KEYS[props.tool] ?? "no shortcut"}</small>;
}
```

## Sık yapılan hatalar

- `"|"` ya da `FormatTool` olmayan bir ad vermek: yalnızca listelenen araçların adı vardır.
- Dil değiştiren bir uygulamada sonucu modül yüklenirken bir sabitte saklamak: çizim yaptığın yerde çağır.
