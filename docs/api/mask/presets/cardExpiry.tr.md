`cardExpiry()` ödeme kartının son kullanma tarihini `AA/YY` biçiminde yazdırır ve süresi dolmuş kartı reddeder. Tarih
maskesinin üstüne kuruludur; bu yüzden yazarken ayı da düzeltir. Yalnızca biçimlendirir, ödeme yapılmaz.

## Ne zaman kullanılır

- Kart formundaki "son kullanma" alanı: **cardExpiry**.
- Tam takvim tarihi (`GG.AA.YYYY`): **dateField**. Kart numarası **cardNumber**'dır.

## Nasıl çalışır

Ham değer dört rakamdır (`"0327"`). Yazarken denetlenir: ay için `00` ya da `12`'den büyük değer reddedilir, aydaki 2–9
arası tek rakam başına sıfır alır (`4` → `04`). Dört rakam dolunca `check` kartı bulunduğun ayla karşılaştırır: daha
önceki ay "Card expired" hatası verir; bu ay hâlâ geçerlidir. İpucu `MM/YY`'dir (çevrilebilir).

Ayrıştırılmış değer (`maskValue="parsed"`) `"03/27"` metnidir, alan eksikken `null`. İki haneli yıl 20YY olarak okunur.
Ön ayar kart numarasına bakmaz: bu ay ya da sonrası her ay-yıl çifti geçer.

Testlerde sonucun günün tarihine bağlı kalmaması için `now: () => new Date(2027, 0, 1)` ver.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { cardExpiry } from "march/mask/presets";

export function Expiry() {
  let $exp = ""; // "0327" raw
  return (
    <Field label="Son kullanma">
      <TextInput bind:value={$exp} mask={cardExpiry()} maskPlaceholder="ghost" />
    </Field>
  );
}
```

## Sık yapılan hatalar

- Dört haneli yıl beklemek: ikinci parça her zaman iki hanedir.
- Ham değeri "AA/YY" sanmak; ham değerde eğik çizgi yoktur. `"03/27"` için `maskValue="parsed"` kullan.
