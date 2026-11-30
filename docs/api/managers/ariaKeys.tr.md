`ariaKeys(combo)`, March biçiminde yazılmış bir kısayolu, yardımcı teknolojilerin `aria-keyshortcuts` özniteliğinde
beklediği metne çevirir. `"mod+shift+k"` yazarsınız; işlev Windows ve Linux'ta `"Control+Shift+K"`, Mac'te
`"Meta+Shift+K"` üretir; böylece ekran okuyucu, bir denetimi hangi tuşların tetiklediğini kullanıcıya söyleyebilir.

## Ne zaman kullanılır

- Bir kısayol için kendi düğmenizi, menü öğenizi ya da araç çubuğu denetiminizi kurup duyurulmasını istiyorsanız:
  `el.setAttribute("aria-keyshortcuts", ariaKeys("mod+s"))`.
- `command:id` öğeleri için gerekmez: onlar özniteliği komutun `shortcut`'ından bu işlevle zaten ayarlar.
- Kısayolu gören kullanıcıya etiket olarak göstermek (`⌘S`, `Ctrl+S`) için arayüzün tuş etiketi yardımcılarını
  kullanın, bunu değil.

## Parametreler ve dönüş değeri

`ariaKeys(combo: string): string`. `combo`, `+` ile ayrılmış bir kombinasyondur: `mod` (Mac'te Cmd, diğerlerinde Ctrl),
`ctrl`, `meta`/`cmd`, `alt`, `shift` değiştiricileri ve bir tuş. Değiştiricileri sabit sırada (`Control`, `Meta`, `Alt`,
`Shift`) ve ardından tuşu döndürür: tek karakter büyütülür (`"s"` olur `"S"`), adlı tuşun ilk harfi büyür (`"enter"` olur
`"Enter"`, `"escape"` olur `"Escape"`). `mod` yüzünden sonuç platforma bağlıdır.

## Örnek

```tsx
import { ariaKeys } from "march/managers";

ariaKeys("mod+s");          // "Control+S" on Windows/Linux, "Meta+S" on a Mac
ariaKeys("mod+shift+k");    // "Control+Shift+K"
ariaKeys("alt+enter");      // "Alt+Enter"

export const SaveLink = () => (
  <button aria-keyshortcuts={ariaKeys("mod+s")} on:click={() => save()}>Kaydet</button>
);
```

## Sık yapılan hatalar

- Tuşları bağlamadan `aria-keyshortcuts` ayarlamak: öznitelik yalnız tarif eder; kısayolu çalıştırmaz.
- Her platform için `"Control+S"` yazmak; `mod` kullanın.
