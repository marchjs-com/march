`displayAt(formatted, n)`, "n ham karakterden sonra" ifadesini görünen metindeki imleç konumuna çevirir. `(555) 12`
içinde üçüncü rakam yazıldıktan sonra imleç nereye gider? O rakamın hemen arkasına, ardından gelen sabit karakterlerden
önce. `rawAt`'in tersidir; `maskInput`, alanın metnini yeniden yazdıktan sonra imleci bununla yerine koyar.

## Ne zaman kullanılır

- Özel bir düzenleyicide maskeli değeri değiştirdikten sonra imleci kendiniz koymak: **displayAt**.
- Ters yön (görünen indeksten ham indekse): `rawAt`.
- Sıradan formlarda `TextInput mask` ve `maskInput` imleci sizin yerinize doğru tutar.

## Parametreler

- `formatted` — `mask.format(raw)` sonucu.
- `n` — imlecin önünde kaç ham karakter olması gerektiği.

## Dönüş değeri

`formatted.text` içinde bir indeks. `n` 0 ya da daha küçükse ilk ham karakterin konumudur (baştaki `(` gibi çerçeveden
sonra), hiçbir şey yazılmamışsa 0. `n` ham uzunluğu aşarsa metnin sonudur.

## Örnek

```ts
import { compile, displayAt } from "march/mask";

const input = document.querySelector<HTMLInputElement>("#phone")!;
const mask = compile("(999) 999 99 99");
const f = mask.format("5551");           // text "(555) 1"

input.value = f.text;
const p = displayAt(f, 4);              // 7: the end, after the fourth raw digit
input.setSelectionRange(p, p);
```

## Sık yapılan hatalar

- Ham uzunluğu görünen indeks diye kullanmak: `"(555) 1"` 4 ham karakter için 7 karakterdir; `displayAt` kullanın.
- Düzenlemeden önceki bir `Formatted` ile çağırmak: önce yeniden biçimlendirin.
