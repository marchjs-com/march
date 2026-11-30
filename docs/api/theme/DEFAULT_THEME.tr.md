`DEFAULT_THEME`, başka bir şey seçilmediğinde March'ın kullandığı temanın kimliğidir: `"hadi"` metni.

## Ne zaman kullanılır

- Hangi temanın stil dosyasının çıplak `<html>` üzerinde de geçerli olması gerektiğini bilmesi gereken derleme adımı: `themeCss`'in `isDefault` bağımsız değişkenine `t.id === DEFAULT_THEME` ver.
- Bir seçiciyi varsayılana döndürmek ya da mevcut seçimi onunla karşılaştırmak.
- Uygulaman için *başka* bir varsayılan seçmek için kullanma: o, açılışta `setColorTheme(id)` ya da HTML'indeki `data-m-theme` özniteliğidir.

## Nasıl çalışır

Sabit bir metindir. `THEMES` varsayılanı başa koyar ve `hadi`'nin derlenmiş stil dosyası `isDefault = true` ile üretilir; yani hiçbir betik çalışmadan, `data-m-theme` olmayan sayfa zaten HADİ gibi görünür. Sabiti değiştirmek derlenmiş olanı değiştirmez: özniteliksiz durumda hangi temanın geçerli olduğunu üretilmiş CSS belirler.

## Örnek

```ts
import { THEMES, DEFAULT_THEME, themeCss } from "march/theme";
import { colorTheme, setColorTheme } from "march/ui";

// Build: only the default theme's CSS targets a bare <html>.
const sheets = THEMES.map((t) => ({ id: t.id, css: themeCss(t, t.id === DEFAULT_THEME) }));

// App: a "reset appearance" action.
export const reset = () => { if (colorTheme() !== DEFAULT_THEME) setColorTheme(DEFAULT_THEME); };
```

## Sık yapılan hatalar

- Değerin bir `ThemeDef` olduğunu sanmak: yalnızca kimliktir; tanım `hadi`'dir.
- `"hadi"`'yi birçok yerde elle yazmak: sabiti içe aktar ki ileride değişiklik tek yerde olsun.
