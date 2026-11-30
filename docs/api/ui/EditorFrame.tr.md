`EditorFrame`, bir düzenleyicinin etrafındaki kutudur: bir kenarlık, içeride bir şey odaktayken yanan bir odak halkası,
üstte isteğe bağlı bir üst çubuk (araç çubuğu, sekmeler, arama alanı, durum) ve altta isteğe bağlı bir alt çubuk (sayımlar,
ipuçları). Aralarına düzenleme alanın gelir. RichTextEditor, MarkdownEditor ve TreeEditor hep bunun içinde çizilir; böylece
kendi düzenleyicin, onların CSS'ini kopyalamadan onlar gibi görünür ve davranır.

## Ne zaman kullanılır

- Özel bir düzenleyici yapıyorsun (bir kod alanı, bir canvas, bir formül kutusu) ve araç çubuğu ile durum satırı olan standart
  düzenleyici çerçevesini istiyorsun.
- Hazır bir düzenleyici istiyorsan **RichTextEditor** ya da **MarkdownEditor** kullan; bu çerçeveyi zaten içerirler.
- Yalnızca başlıklı bir kart ya da panel gerekiyorsa **Panel** ya da **Card**; çerçeve düzenleme yüzeylerine özgüdür.
- Yalnızca çubuk gerekiyorsa **PanelHeader**; EditorFrame iki çubuğu için de onu kullanır.

## Nasıl çalışır

`EditorFrame` bir kez çalışır ve bir `div` döndürür; `children` çubukların arasındaki orta kısım olur. Çubuklar tembel
kurulan `PanelHeader`'lardır:

- Üst çubuk, `head` ya da `actions` verince görünür (ya da `showHead`'i `false` dışında bir şeye ayarlayınca). `head` ana
  alanı, `actions` bitiş tarafını doldurur (görünüm sekmeleri, bir durum, geri al ve yinele). Soluk tonludur ve altında bir
  ayırıcı vardır.
- Alt çubuk (bir `<footer>`), `foot` verince ya da `showFoot` ayarlanınca görünür.
- `showHead` ve `showFoot` bir boolean ya da erişimci kabul eder; böylece bir çubuk düzenleyici yaşarken belirip
  kaybolabilir (`showHead={() => !$zen}`); `false` her zaman gizler.
- `headProps` ve `footProps` çubuklara ek prop'lar iletir (`sticky`, `tone`, `divider`, `size`, `class`, `aria-live`...).
  Sen değiştirmedikçe iki çubuk da `"sm"` boyutundadır.
- `disabled` `is-disabled` (soluk), `readonly` `is-readonly` ekler; çerçeve yalnızca durumu işaretler, ne anlama geldiğine
  düzenleyicin karar verir. `ring={false}` odak halkasını kaldırır (`is-plain`); kendi halkasını çizen düzenleyiciler için.
- Geri kalan her şey (`id`, `style`, `data-*`, `ref`, dinleyiciler) çerçeve `div`'ine gider; `class`, çerçevenin kendi
  sınıflarına eklenir.

## Prop'lar

- `head`, `actions`, `showHead`, `headProps` - üst çubuk.
- `foot`, `showFoot`, `footProps` - alt çubuk.
- `disabled`, `readonly`, `ring` - durum sınıfları ve odak halkası.
- `children` - düzenleme alanı ve ondan sonraki her şey (paneller, açılır öğeler).
- `class`, `color` ve çerçeve öğesi için diğer her öznitelik.

## Örnek

```tsx
import { EditorFrame, FormatToolbar } from "march/ui";

export function NoteEditor() {
  let $text = "";
  let $bold = false;

  return (
    <EditorFrame
      head={<FormatToolbar tools={["bold", "italic"]} pressed={{ bold: () => $bold }} onTool={(t) => t === "bold" && ($bold = !$bold)} />}
      actions={<span>Draft</span>}
      foot={() => <span>{$text.split(/\s+/).filter(Boolean).length} words</span>}
    >
      <textarea bind:value={$text} rows={8} style={{ width: "100%", border: 0 }} />
    </EditorFrame>
  );
}
```

## Erişilebilirlik ve klavye

Çerçevenin rolü yoktur ve odaklanamaz; odak içeride herhangi bir yerdeyken etrafında odak halkası görünür. Düzenleme alanına
bir rol ve erişilebilir ad ver; üst çubuğun içeriğine de kendilerininkini (FormatToolbar etiketli bir araç çubuğudur).
Alt çubuk değişen sayımları duyuruyorsa `footProps={{ "aria-live": "polite" }}` kullan.

## Sık yapılan hatalar

- Çerçevenin düzenlemeyi yönetmesini beklemek: yalnızca bir kutu çizer.
- `head`'e bir araç çubuğu verip `children` içine ikincisini koymak: çubukların yeri `head` ve `foot`'tur.
