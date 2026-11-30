`MoneyInput`, tek bir para birimindeki tutar için hazır ayarlanmış `NumberInput`'tur. Ona bir ISO 4217 kodu (`"EUR"`,
`"TRY"`, `"JPY"`) verirsin; para biriminin simgesini dilin yazdığı tarafa koyar (İngilizcede `$12.50`, Almancada
`12,50 €`), para biriminin sahip olduğu kadar ondalığa izin verir (çoğunda 2, yende 0), bunları her zaman gösterir ve
binlikleri gruplar. Değer, para biriminin ana biriminde düz bir `number`'dır: `12.5` on iki avro elli sent demektir,
sent değil.

## Ne zaman kullanılır

- Bilinen bir para biriminde fiyat, bütçe, maaş, havale tutarı: **MoneyInput**.
- Birimi para olmayan bir sayı (`kg`, `m²`): `suffix` ile **NumberInput**.
- Bir oran ya da indirim: **PercentInput**.
- Tutarı düzenlemek değil göstermek: salt okunur alan yerine `money` borusuyla biçimle (`{$price | money("EUR")}`).

## Nasıl çalışır

`MoneyInput(props)`, `currencyInfo(locale, currency)`'yi hesaplanan bir değerde okur (böylece dil ya da para birimi
değişince izler) ve `NumberInput`'u şu canlı ezmelerle çağırır:

- `decimals` — `props.decimals`, yoksa para biriminin küçük birim basamakları (EUR / USD / TRY için `2`, JPY / KRW
  için `0`).
- `minDecimals` — `props.minDecimals`, yoksa `decimals` ile aynı sayı; alandan çıkınca `3`, `3.00` olarak gösterilir.
- `grouping` — `props.grouping`, yoksa `true` (`1.250,00`).
- `prefix` / `suffix` — verdiysen seninkiler, yoksa para biriminin dar simgesi (`$`, `€`, `₺`), dilin koyduğu tarafta;
  diğer taraf boştur.

Yazma, `min` / `max`, ok adımları ve geri kalanı NumberInput'unkidir: dilin ayırıcıları, ondalık ayırıcı olarak `,` ya
da `.`, para biriminin ondalıklarını aşan rakamın reddi.

## Prop'lar

**NumberInput**'un tüm prop'ları ve:

- `currency` — ISO 4217 kodu. Varsayılan `"USD"`. Intl'in reddettiği bir kod (üç harf değilse) 2 ondalıkla, kodun
  kendisi sonek olarak gösterilerek karşılanır.
- `locale` — simgenin tarafını ve ayırıcıları belirler. Varsayılan: uygulamanın dili.
- `decimals` — para biriminin basamak sayısını ezer (ör. tam avroluk bütçeler için `0`).
- `grouping` — `false` binlik ayırıcıları kapatır.
- `min`, `max`, `step` — NumberInput'taki gibi, para birimi cinsinden. Negatif tutarı yasaklamak için `min={0}`.

## Örnek

```tsx
import { MoneyInput } from "march/ui";
import { Field } from "march/forms";

function PriceEditor(props: { currency: string }) {
  let $price: number | null = 19.9;
  let $budget: number | null = null;
  return <>
    <Field label="Price">
      {/* symbol and decimals follow the currency; never negative */}
      <MoneyInput bind:value={$price} currency={props.currency} min={0} />
    </Field>
    <Field label="Yearly budget" help="Whole euros">
      <MoneyInput bind:value={$budget} currency="EUR" decimals={0} max={1_000_000} />
    </Field>
  </>;
}
```

## Erişilebilirlik ve klavye

NumberInput gibi: Field'ıyla etiketlenen bir metin girdisi, `inputmode="decimal"` (0 ondalık ve negatif olmayan `min`
ile `numeric`), metin geçersizken `aria-invalid`, `step` kadar adımlamak için ArrowUp / ArrowDown. Simge, girdinin
yanında çerçevenin içinde düz metindir; ekran okuyucu onu alanla birlikte okur.

## Sık yapılan hatalar

- Sent olarak saklamak: değer ana birimdedir (`12.5`). API'n tam sayı sent istiyorsa 100 ile kendin çarp ve yuvarla
  (`Math.round($price * 100)`).
- Kendi `prefix` / `suffix`'ini verip para simgesinin de durmasını beklemek: seninkiler o taraftaki simgenin yerini
  alır; simge yanlarına eklenmez.
- `currency`'yi değiştirip sayının çevrilmesini beklemek: yalnızca simge ve ondalıklar değişir.
- `minDecimals`'ı `decimals`'tan büyük vermek: yazma `decimals`'ta durur, fazladan doldurmanın anlamı olmaz.
  `minDecimals`'ı `decimals`'a eşit ya da küçük tut.
