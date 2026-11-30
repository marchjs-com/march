`FormatToolbar`, bir metin düzenleyicisinin biçimlendirme çubuğudur: kalın, italik, bağlantı, liste, geri al vb. için,
ayırıcılarla gruplanmış bir ikon düğmesi sırası. Kendisi hiçbir şeyi biçimlendirmez; bir düğmeye basılınca `onTool("bold")`
çağırır ve biçimi düzenleyicin uygular. RichTextEditor ve MarkdownEditor onun üzerine kuruludur; aynı görünüm, etiketler,
kısayol ipuçları ve klavye davranışı için kendi düzenleyicinin üstüne sen de koyabilirsin.

## Ne zaman kullanılır

- Özel bir düzenleyici yazıyorsun (bir textarea, bir contenteditable, metin tuvali) ve standart bir araç çubuğu gerekiyor.
- Eksiksiz bir düzenleyici istiyorsan **RichTextEditor** (biçimli, Markdown değeri) ya da **MarkdownEditor** (Markdown'ı
  gösterir); bunlar onu zaten içerir.
- Rastgele eylemlerden oluşan bir araç çubuğu (metin biçimlendirme değil): **IconButton**'lı **Toolbar**; FormatToolbar
  sabit biçimlendirme araçları listesine özgüdür.
- Düzenleyici ile çubuğun etrafındaki çerçeve: **EditorFrame**; araç çubuğunu onun `head`'ine koy.

## Nasıl çalışır

Çubuk, ayırıcılarla ayrılmış IconButton'lardan oluşan bir araç çubuğundan bir kez kurulur. `tools` neyin gösterileceğini
sırayla listeler (varsayılan FORMAT_TOOLS; `"|"` ayırıcıdır) ve bir kez okunur; listeyi değiştirmek için yeni bir çubuk
oluştur. Her aracın yerleşik bir ikonu, çevrilmiş bir adı (bkz. formatToolName) ve bazıları için bir kısayolu vardır.

- `onTool(tool)` tıklamada çağrılır. Düğmeler fare ile basılınca odak almaz; böylece düzenleyicinin metin seçimi kalır ve
  işleyicin biçimi ona uygulayabilir.
- `pressed`, "açık" olabilen araçları işaretler: araç adına göre erişimcilerden oluşan bir nesne (`{ bold: () => $isBold }`).
  Basılı bir araç `aria-pressed` ve basılı görünümü alır; diğerleri sıradan düğmedir. Erişimcileri düzenleyicinin seçiminden
  güncelle.
- `disabled`, tüm çubuğu devre dışı bırakmak için `true` (ya da bir erişimci) ya da tek tek araçlar için bir
  `(tool) => boolean` işlevidir (geçmiş boşken "undo"yu devre dışı bırak).
- `labels` araçları yeniden adlandırır (`{ bold: "Strong" }`); `name(tool)` aynısını canlı bir işlev olarak yapar ve
  `labels`'ın önüne geçer; `label` araç çubuğunu adlandırır (varsayılan "Formatting"). `icons` bir ikonu başka bir ikon, metin
  ya da düğümle değiştirir (`false` ikon çizmez; düğme erişilebilir adını korur).
- `keys` bir aracın `aria-keyshortcuts` değerini ayarlar (standartları FORMAT_KEYS doldurur; `false` birini kaldırır).
  `hints` ile ipucu kısayolu da gösterir ("Bold (Ctrl+B)"). Kısayollar yalnızca anlatır; onları formatShortcut() ile bağla.
- `size` `"xs"`, `"sm"` (varsayılan) ya da `"md"`'dir.
- `attrs(tool)` tek bir düğmeye öznitelik ekler (`aria-haspopup`, `aria-expanded`, `ref`, bir sınıf); bir sahip, bağlantı
  panelini bağlantı düğmesinden böyle açar.
- `prefix`, kendi sınıf adlarını koruyan sahipler içindir: `"m-mde"` ile parçalar ayrıca `m-mde-toolbar`, `m-mde-tool`
  vb. alır.

## Örnek

```tsx
import { FormatToolbar, formatShortcut } from "march/ui";

export function Notes() {
  let $bold = false;
  let $italic = false;

  const exec = (tool: string) => {
    if (tool === "bold") $bold = !$bold;
    if (tool === "italic") $italic = !$italic;
  };

  return (
    <div>
      <FormatToolbar
        tools={["bold", "italic", "|", "ul", "ol"]}
        onTool={exec}
        pressed={{ bold: () => $bold, italic: () => $italic }}
        hints
      />
      <div
        contenteditable
        on:keydown={(e: KeyboardEvent) => {
          const tool = formatShortcut(e); // the same shortcuts as FORMAT_KEYS
          if (tool) { e.preventDefault(); exec(tool); }
        }}
      />
    </div>
  );
}
```

## Erişilebilirlik ve klavye

Çubuk, tek Tab durağı olan etiketli bir araç çubuğudur: Tab içeri girer, ArrowLeft ve ArrowRight düğmeler arasında gezer,
Tab çıkar. Her düğmenin erişilebilir bir adı (çevrilmiş araç adı) ve kısayolu olan yerde `aria-keyshortcuts` değeri vardır.
Açma/kapama araçları `aria-pressed` sunar.

## Sık yapılan hatalar

- Oluşturduktan sonra `tools`'u değiştirip güncelleme beklemek: liste bir kez okunur.
- Düğmelerin metni biçimlendirmesini beklemek: yalnızca `onTool` çağırırlar.
- Hiç değişmeyen `pressed` değerleri kullanmak: erişimcide düzenleyicinin geçerli biçimini oku; böylece görünüm imleci izler.
