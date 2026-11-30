`hexColor()` onaltılı yazılmış renk için bir maskedir; CSS ve tasarım araçlarının yazdığı gibi: bir `#` ve ardından
`0-9` ile `A-F` rakamları. `#`'i senin için ekler, harfleri büyütür ve uzunluğu yanlış rengi bildirir.

## Ne zaman kullanılır

- Renk kodu için metin alanı: **hexColor**.
- Rengi görsel olarak seçmek: `ColorPicker` bileşeni (bu alanın yanında durabilir).

## Nasıl çalışır

Desen `#HHH[HHH][HH]`'dir: `#` hemen görünür, sonrasında yalnızca onaltılı rakamlar gelir, gerisi reddedilir. Geçerli
renk 3 (`#F80`), 4 (`#F80C`, alfalı kısa biçim), 6 (`#FF8800`) ya da 8 (`#FF880080`, alfa kısmıyla) haneli olur. Desen
5 ve 7 hane yazmaya da izin verir ama `check` o zaman "Use a #RRGGBB color" der ve alan geçerli olmaz.

Ham değer `#` olmadan rakamlardır (`"FF8800"`). `maskValue="parsed"` ile değer `"#FF8800"`'dür; uzunluk 3, 4, 6 ya da 8
değilse boş metindir. Yapıştırılan `#ff8800` ya da `ff8800` okunur.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { hexColor } from "march/mask/presets";

export function Brand() {
  let $color = "#FF8800";
  return (
    <Field label="Marka rengi">
      <TextInput bind:value={$color} mask={hexColor()} maskValue="parsed" />
      <div style={{ background: $color || "transparent", height: "2rem" }} />
    </Field>
  );
}
```

## Sık yapılan hatalar

- Ham değeri CSS rengi olarak kullanmak: `#` yoktur. `maskValue="parsed"` kullan.
- 5 ya da 7 hanenin geçerli olmasını beklemek: yalnızca 3, 4 (`#RGBA`), 6 ve 8 hane geçerlidir.
