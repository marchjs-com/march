`regionKey(value)`, bir bölgenin adını, kimliğini ya da kodunu düz bir karşılaştırma anahtarına çevirir; böylece
`"İstanbul"`, `"istanbul"` ve `"ISTANBUL"` aynı şey olur. `ChoroplethMap`, hangi satırın hangi bölgeye ait olduğuna
karar vermek için hem veri satırlarını hem şekilleri bundan geçirir. Kendi verini haritanın bölgeleriyle eşleştirirken
(örneğin iki kaynaktan gelen satırları birleştirirken ya da bir `focus` listesi kurarken) sen de kullanabilirsin.

## Parametreler

- `v` — herhangi bir değer: yazı, sayı ya da `null`. Önce yazıya çevrilir (`null` ve `undefined` `""` olur).

## Dönüş değeri

Bir yazı. Adımlar sırasıyla:

1. Baştaki ve sondaki boşluklar atılır.
2. Türkçe `İ`, `I` ve `ı` `i` olur; sonra her şey küçük harf olur.
3. Aksanlar kaldırılır (`ş` → `s`, `ğ` → `g`, `ü` → `u`, `ö` → `o`, `ç` → `c`, `é` → `e`).
4. `a-z` ve `0-9` dışındaki her şey atılır (boşluk, tire, nokta, kesme işareti).
5. Yalnızca rakamlardan oluşan anahtar baştaki sıfırları kaybeder: `"034"`, `34` ve `"34"` hepsi `"34"` olur.

## Örnek

```ts
import { regionKey } from "march/charts";

regionKey("İstanbul");        // "istanbul"
regionKey("ŞANLIURFA");       // "sanliurfa"
regionKey("Kahramanmaraş");   // "kahramanmaras"
regionKey("TR-34");           // "tr34"
regionKey(" 034 ");           // "34"
regionKey(null);              // ""

// Join two data sources whose spellings differ
const population = new Map(popRows.map((r) => [regionKey(r.province), r.population]));
const rate = (name: string) => population.get(regionKey(name)) ?? 0;
```

## Sık yapılan hatalar

- `"TR-34"` ile `"34"`'ün eşleşeceğini sanmak: yalnızca rakamlardan oluşan anahtara uygulanan kural burada işlemez;
  `"TR-34"` `"tr34"` olur.
- Görüntü için kullanmak: anahtar yalnızca karşılaştırma içindir; etiketler için özgün yazıyı sakla.
- Yalnızca aksan ya da noktalamayla ayrılan iki farklı bölge aynı anahtarı alır.
