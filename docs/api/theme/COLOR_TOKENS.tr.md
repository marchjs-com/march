`COLOR_TOKENS`, bir bileşenin `color` prop'unun kabul ettiği renk adlarının listesidir: `"primary"`, `"info"`, `"success"`, `"warn"`, `"danger"`, `"special"`, `"warning"` (`warn` ile aynı), `"neutral"`, `"brand-orange"`, `"brand-blue"`, `"brand-green"`, `"brand-purple"`, `"brand-gold"`, `"brand-pink"`, `"gold"` ve `"cat-1"` … `"cat-8"`. Bunlar temadaki renklerin adlarıdır; ham CSS rengi değildir. `ColorToken` tipi bu metinlerin birleşimidir.

## Ne zaman kullanılır

- Kendi bileşeninin izin verdiği renkleri doğrulamak ya da listelemek: `COLOR_TOKENS.includes(x)` ya da bu listeden renk açılır menüsü kurmak.
- Prop tipi vermek: `color?: ColorToken`, kullanıcılarına yerleşik bileşenlerdeki otomatik tamamlamayı sağlar.
- Uygulama kodunda bir şeyi renklendirmek için listeye gerek yok: `<Badge color="success">` ya da `m:color="brand-blue"` yaz, gerisini bileşen yapar.

## Nasıl çalışır

`color` prop'u olan bileşen değeri `data-m-color` özniteliğine yazar (`colorAttr`); stil dosyası her adı bir tema değişkenine eşler: `primary` → `--m-primary`, `warning` → `--m-warn`, `neutral` → `--m-text-2`, `gold` → `--m-brand-gold` (yoksa `--m-cat-6`), `brand-blue` → `--m-brand-blue` (yoksa `--m-cat-2`), `cat-3` → `--m-cat-3`. Renk etkin temada aranır; bu yüzden tema değişince her şey kod değiştirmeden yeniden renklenir. `"#ff0000"` gibi ham değer bilerek kabul edilmez: koyu kipi ve karşıtlık kurallarını yok sayardı.

`brand-*` adları temanın `brand` renklerine çözülür (yerleşik `hadi` yedi tane tanımlar); `brand` tanımlamayan tema kategori paletine düşer. `cat-1` … `cat-8`, her temanın tanımlaması zorunlu olan sekiz kategori rengidir.

## Örnek

```tsx
import { COLOR_TOKENS, type ColorToken } from "march/theme";
import { Badge } from "march/ui";

// Accept only names the theme system knows; fall back to "primary" for anything else.
export const safeColor = (c: string): ColorToken => (COLOR_TOKENS as readonly string[]).includes(c) ? (c as ColorToken) : "primary";

// A tag editor's colour choices come straight from the list.
export const choices = COLOR_TOKENS.filter((c) => c.startsWith("brand-"));

export const Status = () => <Badge color="success">Paid</Badge>;
```

## Sık yapılan hatalar

- Onaltılık ya da `rgb()` renk vermek: listede yoktur, bileşen yok sayar. Rengi bir temada (`brand`) tanımla ve adıyla kullan.
- `"neutral"`'in gri olduğunu sanmak: temanın ikincil yazı rengidir.
