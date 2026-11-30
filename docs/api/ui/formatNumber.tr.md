`formatNumber`, bir sayıyı girdi alanının içinde gösterilecek metne çevirir: `1234.5` İngilizcede `"1234.5"`, Türkçede
`"1234,5"` olur. `parseNumber`'ın eşidir: sayı alanları (`NumberInput`, `MoneyInput`, `PercentInput`) birinle biçimler,
ötekiyle kullanıcının yazdığını okur. Düzenleme için yapılmıştır, gösterim için değil.

## Ne zaman kullanılır

- Kullanıcının düzenleyeceği bir sayıyla kendi metin alanını doldurmak: `formatNumber`.
- Metni geri okumak: `parseNumber` (öbür dilin ayracını da kabul eder).
- Bir tabloda ya da kartta, `1.234,50` ya da `€1.234,50` gibi okunaklı gösterim: `Intl.NumberFormat` ya da gösterim
  bileşenlerinin `format` yardımcılarını kullan; ya da buraya `grouping: true` ver.

## Nasıl çalışır

`Intl.NumberFormat`'ın üstünde ince bir katmandır:

- `null`, `undefined`, `NaN` ve sonsuzlar `""` verir (boş alan; asla "NaN" yazısı çıkmaz).
- Binlik ayraçlar varsayılan olarak **kapalıdır** (`1234567`, `1.234.567` değil): yazarken ve imleci oynatırken basamak
  grupları engel olur.
- Sondaki sıfırlar `minDecimals` istemedikçe atılır; `decimals` verilmezse en çok 10 ondalık tutulur.
- Dil kodu geçersizse `String(n)`'e düşer.

## Parametreler

- `n` — sayı; boş alan için `null` / `undefined`.
- `loc` — `"tr"` ya da `"de-DE"` gibi bir dil; verilmezse tarayıcının varsayılan dili kullanılır (March'ın `locale()`'i
  değil: uygulamanın diline uymasını istiyorsan onu ver).
- `options.decimals` — gösterilecek en çok ondalık (varsayılan 10).
- `options.minDecimals` — en az ondalık (varsayılan 0); `formatNumber(5, "en", { minDecimals: 2 })` `"5.00"` verir.
  `decimals` ile sınırlanır.
- `options.grouping` — `true` binlik ayraç ekler (varsayılan false).

## Dönüş değeri

Bir `string`; sonlu bir sayı yoksa `""`.

## Örnek

```tsx
import { formatNumber, parseNumber, TextInput } from "march/ui";
import { locale } from "march";

function PriceField(props: { value: number | null; onChange: (v: number | null) => void }) {
  // show the number in the app's language: 12.5 → "12,5" in Turkish
  const text = () => formatNumber(props.value, locale(), { decimals: 2 });
  return <TextInput
    value={text()}
    inputmode="decimal"
    on:change={(e: Event) => {
      const n = parseNumber((e.target as HTMLInputElement).value, locale());
      props.onChange(Number.isNaN(n) ? props.value : n); // keep the old value for garbage input
    }}
  />;
}
```

## Sık yapılan hatalar

- Çıktıyı sayı gibi kullanmak: dilin biçiminde bir metindir (`"1234,5"`). `parseNumber` ile geri çevir.
- Kullanıcının düzenlediği bir metin alanına `grouping: true` vermek: ayraçların üstüne yazılır ve imleç zıplar.
- `loc`'u unutmak: alan, uygulamanın geçtiği dili değil tarayıcının dilini izler.
