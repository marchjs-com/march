`TOKENS`, desen maskesinin kutudan çıktığı gibi anladığı karakter tablosudur. Her kayıt bir yuvanın hangi karakterleri
kabul ettiğini ve istenirse kabul edilen karakterin nasıl dönüştürüleceğini söyler. Düz bir nesnedir, okuyabilirsiniz;
ama uygulama kodu onu değiştirmek yerine maske başına `pattern(…, { tokens })` ile genişletir.

| Belirteç | Yuva alır | Dönüşüm |
| --- | --- | --- |
| `9` | `0`–`9` rakamı | yok |
| `a` | herhangi bir harf (her alfabe) | yok |
| `A` | herhangi bir harf | alanın dilinde büyük harf (Türkçede `i` → `İ`) |
| `*` | herhangi bir harf ya da rakam | yok |

## Ne zaman kullanılır

- Bir desen harfinin ne demek olduğunu okumak ya da daha büyük bir belirteç kurarken birini yeniden kullanmak.
- Desene kendi belirteçlerinizi vermek: `pattern("##-##", { tokens: { "#": { test: /[0-9a-f]/i } } })`. Belirteçleriniz
  `TOKENS`'ın üzerine birleştirilir; yalnız o maske için harf ekleyebilir ya da dört belirteçten birini
  değiştirebilirsiniz.

## Belirtecin yapısı

`MaskToken`: `test` (tek karakterde denenen RegExp ya da işlev), isteğe bağlı `transform(ch, locale)` ve isteğe bağlı
`placeholder` (boş yuvanın gösterdiği karakter; yoksa maskenin `slotChar`'ı, varsayılan `"_"`).

## Örnek

```ts
import { pattern, TOKENS } from "march/mask";

// A hex colour: "H" accepts a hex digit and writes it in capitals; "\\#" is a literal "#".
const hex = pattern("\\#HHHHHH", {
  tokens: { H: { test: /^[0-9a-f]$/i, transform: (c) => c.toUpperCase() } },
});
hex.format("ff8800").text;   // "#FF8800"

// Reuse a built-in test inside a new token:
const letters = { ...TOKENS["a"]!, placeholder: "·" };
```

## Sık yapılan hatalar

- `TOKENS`'ı genel olarak değiştirmek: uygulamadaki her maske değişir. Bunun yerine tek desene `tokens` verin.
- Testin tam olarak bir karakter aldığını unutmak: `/^[0-9a-f]$/i` gibi çapalayın, yoksa daha uzun bir eşleşme geçebilir.
- Aynı karakteri hem belirteç hem sabit olarak kullanmak: sabit karakteri ters eğik çizgiyle kaçırın (metinde `\\#`).
