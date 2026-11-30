`fold(text)`, her metni düz ve karşılaştırılabilir bir biçime çevirir; böylece arama ve eşleştirme, kimsenin umursamadığı
farkları yok sayar: harf büyüklüğü, aksanlar ve Türkçe noktalı / noktasız i. `fold("İstanbul")`, `fold("ISTANBUL")` ve
`fold("istanbul")` hepsi `"istanbul"` olur; `fold("Çiğdem")` `"cigdem"` olur. **Her iki tarafı** da, sorguyu ve veriyi
katlayın, sonra karşılaştırın.

## Ne zaman kullanılır

- Kullanıcı yazarken bir listeyi süzmek (arama kutusu, combobox, tablo süzgeci): `fold(item.name).includes(fold(query))`.
- Eşleştirme ya da tekilleştirme için addan kararlı bir anahtar üretmek.
- Görüntü için sıralama: yerel ayara duyarlı bir karşılaştırma (`Intl.Collator`) kullanın; `fold` eşleştirme içindir, sıralama için değil.
- Yazım hatasına toleranslı eşleştirme: önce katlayın, sonra `distance()` kullanın.

## Parametreler

- `text`: herhangi bir değer. `null` ve `undefined` `""` olur; metin olmayan diğer değerler `String()` ile çevrilir.

## Dönüş değeri

Bir metin:

- küçük harf;
- aksanlar ve ayraçlar kaldırılmış (`é`, `ü`, `ğ`, `ş`, `ç`, `ö` sırasıyla `e`, `u`, `g`, `s`, `c`, `o` olur);
- `İ`, `I` ve `ı` hepsi `i` olur (Türkçe metin, kullanıcı noktalı ya da noktasız nasıl yazarsa yazsın eşleşir);
- ayrışımı olmayan birkaç harf açılır: `ß` → `ss`, `æ` → `ae`, `ø` → `o`, `đ` → `d`, `ł` → `l`.

Saf ASCII metin hızlı yoldan geçer ve yalnızca küçük harfe çevrilir.

## Örnek

```tsx
import { fold } from "march/ui";

fold("İstanbul");   // "istanbul"
fold("ISPARTA");    // "isparta"
fold("Çağrı Ünal"); // "cagri unal"
fold(null);         // ""

// A live filter that works for "ünal", "UNAL" and "Ünal"
let $query = "";
const people = [{ name: "Çağrı Ünal" }, { name: "Ada Lovelace" }];
const shown = () => people.filter((p) => fold(p.name).includes(fold($query)));
```

## Sık yapılan hatalar

- Yalnız sorguyu katlamak: veri de katlanmalıdır, yoksa `"Ünal"`, `"unal"` ile hiç eşleşmez.
- Katlanmış metni insanlara göstermek: yalnız karşılaştırma içindir; gösterim için özgününü saklayın.
- `I` harfini ayrı bir harf saymak: `fold` içinde İngilizce `I` ile Türkçe `İ` / `ı` hepsi `i` olur; yalnız bu harfle ayrılan iki sözcük eşleşir.
