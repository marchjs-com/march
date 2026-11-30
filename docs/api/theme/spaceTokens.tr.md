`spaceTokens(space = 4, density = "normal")`, bir temanın boşluk ölçeğini CSS değişken adlarından (`--m-` olmadan) `rem` değerlerine düz bir nesne olarak verir: `space-1` … `space-8`; yoğunluk normal değilse bir de denetim yükseklikleri.

## Ne zaman kullanılır

- Bir temayla aynı boşluk sayılarına ihtiyaç duyan bir derleme adımı ya da araç yazarken; örneğin tema düzenleyicide bir yoğunluğu önizlemek için.
- Tema tanımında nadiren çağırırsın: `style: { density: "compact" }` yaz, `themeCss` onu senin yerine çağırır.

## Nasıl çalışır

Sekiz basamak, `space` biriminin (px) katlarıdır: 1, 2, 3, 4, 6, 8, 12, 16. Her biri yoğunluk çarpanıyla (`"compact"` 0,875, `"normal"` 1, `"comfortable"` 1,125) çarpılır, 16'ya bölünür ve en çok dört ondalıkla `rem` olarak döner. Varsayılan birim 4 ile: `space-1` = `0.25rem` (4 px), `space-4` = `1rem`, `space-8` = `4rem`. Yoğunluk `"normal"` değilse sonuçta ayrıca `control-h` (36 px x çarpan), `control-h-sm` (30 px x çarpan) ve `control-h-lg` (44 px x çarpan) bulunur; `"normal"`'de bunlar stil dosyasının kendi varsayılanlarına bırakılır. Bilinmeyen yoğunluk 1 sayılır.

## Örnek

```ts
import { spaceTokens } from "march/theme";

spaceTokens();                 // { "space-1": "0.25rem", "space-2": "0.5rem", ... "space-8": "4rem" }
spaceTokens(4, "compact");     // space-4 = "0.875rem", "control-h": "1.9688rem" (31.5 px) ...

// Turn it into CSS variables for a scoped preview.
const vars = Object.entries(spaceTokens(4, "comfortable")).map(([k, v]) => `--m-${k}: ${v};`).join(" ");
```

## Sık yapılan hatalar

- Aynı değişkenleri hem `tokens` içinde elle hem `style`'da `density` ile yazmak: ikisi de aynı değişkenleri yazar; sonraki kazanır. `density` kullan.
- Px beklemek: değerler `rem` metnidir, kullanıcının kök font boyutunu izler.
