`IntInput`, tam sayılar için hazır ayarlanmış `NumberInput`'tur: `decimals` varsayılan olarak `0`'dır; kullanıcı yalnızca
rakam (ve `min` izin veriyorsa eksi işareti) yazabilir, saklanan değer her zaman bir tam sayı ya da `null`'dır. Adet,
yaş, miktar, koltuk sayısı, yıl gibi "2,5"in anlamsız olduğu her şey için kullan. Gerisi tamamen NumberInput'tur: dile
duyarlı yazma, `min` / `max`, ArrowUp / ArrowDown adımları, önek ve sonek.

## Ne zaman kullanılır

- Kesirsiz bir sayım ya da miktar: **IntInput**.
- Ondalıklı olabilen bir sayı: **NumberInput** (ya da MoneyInput / PercentInput).
- Sürükleyerek seçilen küçük bir aralık: **Slider**.
- Sayıya benzeyen kimlikler (sipariş numarası, posta kodu): **TextInput**; bunlar miktar değildir ve sıfırla
  başlayabilir.

## Nasıl çalışır

`IntInput(props)`, `NumberInput`'u aynı prop'larla ve tek bir canlı ezmeyle çağırır: `decimals`, `props.decimals ?? 0`
olur. Yani `decimals` prop'u verilmezse:

- yazılan ondalık ayırıcı reddedilir (ret sallanmasıyla);
- ondalıklı yapıştırılan bir metin en yakın tam sayıya yuvarlanır (`3.6` → `4`); koddan verilen ondalıklı bir değer
  alandan çıkınca yuvarlanır;
- telefon tuş takımı `min` `0` ya da daha büyükse `inputmode="numeric"`, değilse (eksi işaretine izin vermek için)
  `decimal` olur.

Diğer tüm prop'lar ve davranışlar NumberInput'unkidir; tam liste için onun sayfasına bak.

## Prop'lar

**NumberInput**'un prop'ları. Burada en çok önem taşıyanlar:

- `value` / `bind:value` — `number | null` (bir tam sayı). Varsayılan `null`.
- `min`, `max` — sınırlar; `max` yazarken rakamları reddeder, ikisi de çıkışta ve ok adımlarında sıkıştırır.
- `step` — ArrowUp / ArrowDown miktarı. Varsayılan `1`.
- `grouping` — binlik ayırıcılar (`12.500`). Varsayılan `false`.
- `prefix`, `suffix` — çerçevenin içinde metin (`"adet"`, `"kişi"`).
- `decimals` — yine verebilirsin; o zaman hazır `0`'ın önüne geçer.

## Örnek

```tsx
import { IntInput } from "march/ui";
import { Field } from "march/forms";

function Booking() {
  let $guests: number | null = 2;
  return <Field label="Guests" help="1 to 12 people">
    {/* digits only; arrows step by one; never below 1 or above 12 */}
    <IntInput bind:value={$guests} min={1} max={12} suffix="people" />
  </Field>;
}
```

## Erişilebilirlik ve klavye

NumberInput gibi: Field etiketli bir metin girdisi, metin geçersizken `aria-invalid`, adımlamak için ArrowUp /
ArrowDown ve negatif olmayan değerlerde telefonlarda sayısal tuş takımı.

## Sık yapılan hatalar

- `null`'ın `0` olmasını beklemek: boş alan `null` saklar. Sayı gereken yerde `$guests ?? 0` kullan.
- IntInput'a `decimals={2}` vermek: hazır ayarın önüne geçer ve alan yeniden ondalık kabul eder. Kesirlere izin
  veriliyorsa niyet açık olsun diye NumberInput kullan.
