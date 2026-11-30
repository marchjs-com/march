`rovingFocus(container, options)`, bir denetim grubunu (araç çubuğu, sekme şeridi, düğme listesi, radyo grubu) Tab
sırasında **tek** durak gibi davranan hale getirir. Tab gruba bir kez girer, ok tuşları öğeler arasında gezdirir ve Tab
gruptan çıkarır. Bu olmadan on iki düğmeli bir araç çubuğu, klavye kullanıcısına geçmek için on iki Tab basışına mal
olur. Bu tekniğe "roving tabindex" denir ve erişilebilirlik kılavuzları araç çubukları, sekmeler, menüler ve benzeri
bileşenler için bunu önerir.

## Ne zaman kullanılır

- Odağın oklarla taşındığı gerçek odaklanabilir düğme, sekme ya da öğe sırası ya da sütunu: **rovingFocus()**.
- Seçenek listesi vurgulanırken odağın metin alanında kaldığı yerler (combobox, komut paleti): gerçek odağı taşımayan
  **listNav()**.
- İmleç taşıyan ızgaralar ve ağaçlar: indeks hesabı için `moveCursor()`.

## Nasıl çalışır

Çağrıldığında etkin öğeyi seçer: zaten `tabindex="0"` olanı, yoksa ilkini; ona `tabindex="0"`, diğer tüm öğelere `-1`
verir. Sonra kapsayıcıyı dinler:

- `keydown`: seçilen `orientation`'ın ok tuşları odağı önceki ya da sonraki öğeye taşır, Home ve End ilk ve son öğeye
  gider. Yeni öğe `tabindex="0"` alan tek öğe olur ve `onMove(el)` çağrılır.
- `focusin`: bir öğe başka yolla (fare tıklaması, betik) odak alınca etkin öğe o olur.

Seçenekler:

- `orientation` — `"vertical"` (varsayılan: ArrowUp / ArrowDown), `"horizontal"` (ArrowLeft / ArrowRight) ya da
  `"both"` (dört ok da hareket ettirir). Sağdan sola yazıda yatay oklar yer değiştirir; "sonraki" görsel olarak ileri
  kalır.
- `wrap` — sonuncudan sonra ilkine, ilkinden önce sonuncusuna geç (varsayılan true). `false` uçlarda durur.
- `selector` — hangi çocukların katılacağı. Varsayılan: düğmeler, input, select, textarea, `href`'li bağlantılar ve
  `tabindex` ya da `data-roving` taşıyan her şey. Devre dışı öğeler ve `[hidden]` içindekiler atlanır; zaten
  `tabindex="-1"` ile park edilmiş öğeler katılır.
- `onMove(el)` — yeni etkin öğe (seçin, görünüme kaydırın).

Fonksiyon iki dinleyiciyi kaldıran `stop`'u döndürür. Öğeler her tuş basışında yeniden aranır; sonradan eklenenler
bulunur. Çağrıdan sonra eklenen öğe, bir sonraki tuş basışı ya da odak grubu yeniden işaretleyene kadar kendi `tabindex`
değerini korur (düğme Tab durağı olarak kalır).

## Örnek

```tsx
import { rovingFocus } from "march/behaviors/roving-focus";

function Toolbar() {
  return <div
    role="toolbar"
    aria-label="Text formatting"
    use:rovingFocus={[rovingFocus, { orientation: "horizontal", onMove: (el) => console.log("focus on", el.textContent) }]}
  >
    <button>Bold</button>
    <button>Italic</button>
    <button disabled>Underline</button>   {/* skipped: disabled */}
    <button>Link</button>
  </div>;
}
```

## Sık yapılan hatalar

- Sonradan öğelerin `tabindex`'ini kendiniz ayarlamak: davranış onun sahibidir.
- Odağın metin alanında kalması gereken liste için kullanmak: `listNav()` kullanın.
- Kapsayıcının rolünü (`toolbar`, `tablist`, `radiogroup`) unutmak: tuşlar çalışır ama ekran okuyucular bağlam alamaz.
