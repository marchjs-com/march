`iban()` uluslararası banka hesap numarasını dörtlü gruplarla yazdırır; standart mod-97 algoritması ve ülkenin uzunluğuyla
denetler. Yalnızca biçimler ve denetler; bankayla iletişim kurmaz.

## Ne zaman kullanılır

- Banka hesabı alanı: **iban**. Yalnız Türkiye'ye yönelik formda `country: "TR"` ver.
- Kimlik ya da vergi numarası: **tcKimlikNo** / **vknNo**. Tek başına denetim: `march/mask/validators`'taki `iban`.

## Nasıl çalışır

Seçeneksiz maske dinamiktir: ilk iki harf ülkeyi belirler, uzunluk kayıt listesinden gelir (yaklaşık 80 ülke, `TR` = 26
karakter); bilinmeyen ülke en çok 34 alır. İlk iki karakter harf (büyük), sonraki ikisi rakam, kalanı harf ya da rakamdır;
hepsi büyük harf ve her dört karakterde bir boşluk. Ham değer boşluksuz metindir, `"TR330006100519786457841326"`;
`state.name` ülke kodudur.

`country: "TR"` ile `TR` alanda hazırdır ve kullanıcı 24 rakamı yazar; yapıştırılan `TR33 …` okunur, ham değer 24
rakamdır. `maskValue="parsed"` o zaman tam `"TR33…"` verir. Ülke kayıt listesindeki herhangi bir kod olabilir; diğerleri
34 karaktere düşer.

Uzunluğu ya da kontrol hanesi yanlış tam değerde `check` "Invalid IBAN" der. Bu yazım hatalarını yakalar, kapanmış
hesabı değil.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { iban } from "march/mask/presets";

export function Payout() {
  let $iban = "";
  return (
    <Field label="IBAN" hint="TR33 0006 1005 1978 6457 8413 26">
      <TextInput bind:value={$iban} mask={iban()} />
    </Field>
  );
}
```

## Sık yapılan hatalar

- `country: "TR"` ile ham değeri bağlayıp `TR` önekini beklemek: `maskValue="parsed"` kullan.
- Tamamlanmış olmayı geçerli IBAN saymak; `state.error`'a ya da `onMaskState`'e bak.
