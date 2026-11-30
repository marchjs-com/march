`nearestWeight(font, want)`, bir yazı tipi ailesinin gerçekten sahip olduğu kalınlıklar arasından, istediğin kalınlığa en
yakın olanı seçer. Yazı tiplerinin her kalınlığı yoktur: bir aile yalnızca 400 ve 700 sunabilir; bu yüzden 500 isteyince
var olan bir şeye inmek gerekir. Bu işlev o seçimi yapar; kalınlığı değiştirip başka bir aileye geçtiğinde FontPicker da
aynısını yapar.

## Ne zaman kullanılır

- Bir "istenen" kalınlık tutuyorsun (gövde metni için 400) ve onu farklı ailelere uyguluyorsun: `nearestWeight(font, 400)`
  yüklenecek ve `font-weight`'e yazılacak kalınlığı verir.
- Kendi kalınlık seçicini yapıyorsun ve aile değişince mevcut en yakın kalınlığı önceden seçmek istiyorsun.
- Yazı tipinde istediğin kalınlık varsa gerekmez; olmama ihtimali için vardır.

## Nasıl çalışır

İşlev saftır. `font.weights` içindeki ilk kalınlıkla başlar ve listeyi gezerek, `want`'a (mutlak fark) kesin olarak daha
yakın bir kalınlık bulunca tahminini değiştirir. Yani tam eşleşme her zaman kazanır; eşitlikte listede önce gelen kazanır,
March kataloğunun sıralı listelerinde bu daha hafif olandır (`[400, 600]` içinden 500 istemek 400 verir).
`font.weights` boşsa 400 döner. Yalnızca `weights` (dik kalınlıklar) okunur; italikler ailenin ayrı bir listesidir.

## Parametreler

- `font` - `weights` dizisi olan herhangi bir şey; örneğin bir `FontFamily`.
- `want` - istediğin kalınlık, 100 ile 900 arası. Varsayılan 400.

## Dönüş değeri

`font.weights` içinden bir kalınlık sayısı; liste boşsa 400.

## Örnek

```ts
import { nearestWeight, type FontFamily } from "march/ui";

const display: Pick<FontFamily, "weights"> = { weights: [400, 700] };

nearestWeight(display);        // 400 (exact)
nearestWeight(display, 600);   // 700 (700 is 100 away, 400 is 200 away)
nearestWeight(display, 550);   // 700
nearestWeight({ weights: [] }, 300); // 400 (nothing to choose from)
```

## Sık yapılan hatalar

- Sonucu italik kalınlığı olarak kullanmak: italiklerin kendi `font.italics` listesi vardır; bir ailenin bir kalınlığı dik
  olup italiği olmayabilir.
- Dize kalınlık vermek ("bold"): sayı bekler.
