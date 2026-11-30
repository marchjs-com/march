`FORMAT_KEYS`, hangi klavye kısayolunun hangi biçimlendirme aracına ait olduğunu söyleyen bir tablodur: `bold` için
`"Control+B"`, `italic` için `"Control+I"` gibi. FormatToolbar bu dizeleri her düğmenin `aria-keyshortcuts` değerine yazar;
böylece ekran okuyucular ve araçlar kişilere bir düğmenin kısayolunu söyleyebilir. Düzenleyici yazarları için küçük bir
sabittir; uygulama kodu ona nadiren dokunur.

## Ne zaman kullanılır

- FormatToolbar üzerine bir düzenleyici yapıyorsun ve aynı kısayol ipuçlarını kendi yardım metninde ya da ipucunda
  istiyorsun.
- Tersini yapan **formatShortcut()** ile eşleştirirsin (tuş basışından araç adına); böylece gösterilen kısayol listesi
  gerçekten çalışanla hep uyumlu kalır.
- Bir araç için farklı bir kısayol istiyorsun: bu tabloyu değiştirme; FormatToolbar'a `keys` prop'u ver
  (`keys={{ bold: "Control+Shift+B" }}`; birini kaldırmak için `false`).

## Nasıl çalışır

Araç adıyla anahtarlanmış düz bir nesnedir (`Partial<Record<FormatTool, string>>`). Değerler, `Control`'ün platformun ana
değiştirici tuşunu temsil ettiği `aria-keyshortcuts` sözdizimini kullanır: Windows ve Linux'ta Ctrl, macOS'ta Cmd (tuş
işleyicisindeki isMod() ikisini de kabul eder). Yerleşik girdiler:

| Araç | Kısayol |
|---|---|
| `bold` | Control+B |
| `italic` | Control+I |
| `strike` | Control+Shift+X |
| `code` | Control+E |
| `link` | Control+K |
| `ol` | Control+Shift+7 |
| `ul` | Control+Shift+8 |
| `quote` | Control+Shift+9 |

Diğer araçların (başlıklar, geri al, görev listesi...) burada girdisi yoktur; geri al ve yinele için düzenleyici kendi
tuşlarını işler. FormatToolbar'ın `hints` prop'uyla ipucu, `Control` yerine platformun kendi tuş etiketiyle girdiyi gösterir
("Bold (Ctrl+B)" ya da "Bold (⌘B)"). Tablo yalnızca kısayolları anlatır; onları bağlamak düzenleyicinin işidir, `formatShortcut()`
bunun içindir.

## Örnek

```tsx
import { FORMAT_KEYS, formatToolName, type FormatTool } from "march/ui";

// A cheat sheet that stays in sync with the toolbar.
export function ShortcutHelp() {
  const rows = Object.entries(FORMAT_KEYS) as [FormatTool, string][];
  return (
    <ul>
      <For each={rows}>
        {(row) => <li>{formatToolName(row()[0])}: <kbd>{row()[1].replace("Control", "Ctrl")}</kbd></li>}
      </For>
    </ul>
  );
}
```

## Sık yapılan hatalar

- Bir tuşu yeniden bağlamak için tabloyu değiştirmek: tüm araç çubukları onu paylaşır ve gerçek tuş işleyicisi bu tablo
  değil `formatShortcut()`'tır. İpucu için araç çubuğunda `keys`, davranış için kendi tuş işleyicini kullan.
- RichTextEditor'ın her kısayolunu listelediğini sanmak: başlık kısayolları (Alt+0 / 2 / 3) ve geri al / yinele burada yok.
