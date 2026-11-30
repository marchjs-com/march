`formatShortcut(event)`, bir `keydown` olayını okur ve tuş birleşiminin hangi biçimlendirme aracını (varsa) temsil ettiğini
söyler: Ctrl ya da Cmd ile B `"bold"`, I `"italic"` demektir, vb. Araç adını ya da tuşlar bir biçimlendirme kısayolu
değilse `undefined` döndürür. RichTextEditor ve MarkdownEditor onu kullanır; kendi düzenleyicinde yerleşik olanlarla aynı
kısayolları almak için sen de kullan.

## Ne zaman kullanılır

- FormatToolbar üzerine bir düzenleyici yapıyorsun ve Ctrl/Cmd+B, I, E, K ile liste kısayollarının RichTextEditor'daki gibi
  çalışmasını istiyorsun.
- Hangi kısayolun hangi aracı tetiklediğini göstermek istiyorsan **FORMAT_KEYS**'i oku (ters yön).
- Kendi tuş bağlamalarını istiyorsan kendi işleyicini yaz; bu işlev yalnızca aşağıdaki sabit kümeyi bilir.

## Nasıl çalışır

Saf bir işlevdir. Platformun ana değiştirici tuşu basılı değilse (Windows ve Linux'ta Ctrl, macOS'ta Cmd; `isMod` ile) ya da
Alt basılıysa `undefined` döner. Sonra:

- Shift olmadan: `B` `"bold"`, `I` `"italic"`, `E` `"code"`, `K` `"link"`.
- Shift ile: `X` `"strike"`, `7` `"ol"`, `8` `"ul"`, `9` `"quote"`. Ayrıca yaygın düzenlerde bu rakam tuşlarının ürettiği
  karakterleri (`&`, `*`, `(`) ve fiziksel rakam tuşlarını (`Digit7`, `Digit8`, `Digit9`) da kabul eder; böylece Shift+7'nin
  "7" olmadığı klavyelerde de kısayollar çalışır.
- Harfler küçük harfle eşleştirilir; Caps Lock fark etmez.

`preventDefault()` çağırmaz ve aracı çalıştırmaz. Bunu işleyicin yapar: tarayıcı tuşu kullanmasın diye
`event.preventDefault()` çağır (Ctrl+K ve Ctrl+E bazı tarayıcılarda adres çubuğuna odaklanır ya da arama yapar) ve sonra aracı
çalıştır.

## Parametreler

- `e` - bir `KeyboardEvent`.

## Dönüş değeri

Bir `FormatTool` adı ya da `undefined`.

## Örnek

```tsx
import { formatShortcut } from "march/ui";

export function Notes() {
  let $log = "";

  const apply = (tool: string) => ($log = `apply ${tool}`);

  return (
    <div
      contenteditable
      on:keydown={(e: KeyboardEvent) => {
        const tool = formatShortcut(e);
        if (tool) {
          e.preventDefault(); // keep the browser from using the key
          apply(tool);
        }
      }}
    >
      Press Ctrl+B ({$log})
    </div>
  );
}
```

## Sık yapılan hatalar

- `preventDefault()`'u unutmak: tarayıcının kendi eylemi de çalışır.
- `Alt` birleşimlerini ya da başlıkları beklemek: RichTextEditor Alt+0 / 2 / 3'ü kendisi işler; bu işlev işlemez.
- `keyup`'ta çağırmak: iptal edebileceğin olay olan `keydown`'u kullan.
