`CAPTION_FONTS`, adı verilmiş beş altyazı yazı tipini temsil ettikleri CSS yazı tipi yığınlarına eşler: `sans` (sayfanın kendi `--m-font` değeri, yoksa sistem arayüz yazı tipi), `serif`, `mono`, `rounded` ve `casual`. Dondurulmuş bir metin kaydıdır.

## Ne zaman kullanılır

- Altyazı ayarları için bir yazı tipi menüsü kurarken: `Object.keys(CAPTION_FONTS)`, `CaptionSettings`'in sunduğu adların listesidir.
- Kendi altyazı metninizi çiziyor ve `CaptionOverlay` ile aynı yazı tiplerini istiyorsanız: `CAPTION_FONTS[prefs.font] ?? prefs.font`.
- Sayfanın geri kalan yazı tipleri için değil: onlar temadan gelir.

## Nasıl çalışır

Bir altyazı yazı tipi değeri bu adlardan biri ya da herhangi bir yazı tipi ailesidir. `captionVars()` değeri burada arar: ad yığınına dönüşür, başka her şey yazıldığı gibi kullanılır. Yığınlar genel ailelerle biter; ilk yazı tipi olmayan izleyici yine benzer bir tanesini alır.

## Örnek

```tsx
import { CAPTION_FONTS } from "march/player";

// a menu of the named fonts
const names = Object.keys(CAPTION_FONTS); // ["sans", "serif", "mono", "rounded", "casual"]

// the CSS stack for a saved value: a name, or any family used as written
const stack = (font: string) => CAPTION_FONTS[font] ?? font;
stack("mono"); // "ui-monospace, ..."
stack("Atkinson Hyperlegible"); // "Atkinson Hyperlegible"
```

## Sık yapılan hatalar

- Bilinmeyen bir adın hata vermesini beklemek: anahtar olmayan bir değer doğrudan yazı tipi ailesi olarak kullanılır.
- Yazı tipi eklemek için kaydı düzenlemek: dondurulmuştur. Bunun yerine `CaptionPrefs.font` içine bir aile yazın, örneğin `"Atkinson Hyperlegible"`.
