`ColorInput`, `#rrggbb` olarak yazılan tek bir renk için bir form alanıdır: tıklayınca tarayıcının kendi renk seçicisini
açan bir renk örneği ve yanında hex kodunun yazılabildiği ya da yapıştırılabildiği bir metin alanı. İkisi eşit tutulur:
yerel seçicide seçmek metni yazar, geçerli bir hex yazmak örneği değiştirir. Bir formun tek bir renk sakladığı her
yerde kullan: marka rengi, etiket rengi, tema vurgusu.

## Ne zaman kullanılır

- Tek bir opak rengi hex olarak saklayan bir form alanı: **ColorInput**.
- Sabit bir renk kümesinden seçim: bir sıra **Swatch** düğmesi (ya da renk önizlemeli ChoicePicker).
- Paletler, saydamlık, gradyanlar, renk uzayları ya da karşıtlık denetimi: **ColorPicker**.

## Nasıl çalışır

Bileşen bir kez çalışır ve en fazla iki parçası olan bir `<span class="m-color">` döndürür:

- **Örnek.** Bir `Swatch` (dama desensiz) geçerli rengi gösterir. Üstünde görünmez bir yerel `<input type="color">`
  durur; tıklama, klavye ve işletim sisteminin seçicisi tarayıcınındır. Bir renk seçmek onu küçük harfle yazar
  (`"#1d9ad6"`). Geçerli değer geçerli bir `#rrggbb` değilse örnek ve yerel seçici `#000000` gösterir.
- **Metin alanı.** Aynı değere bağlı, 7 karakterle sınırlı, yazım denetimi ve otomatik tamamlaması kapalı bir
  `TextInput`. Her tuş vuruşu kırpılır, küçük harfe çevrilir ve değere **olduğu gibi** yazılır: hex doğrulaması yoktur;
  yazarken değer `"#1d"` olabilir ve kullanıcının orada bıraktığı her metin değerde kalır.
- `swatch={false}` yalnızca metin alanını bırakır; `text={false}` yalnızca örneği bırakır ve o zaman yerel seçici
  etiketlenen denetim olur (`id`, `name`, `aria-*` ve Field'ın etiketini alır).
- `disabled` ya da `readonly` yerel seçiciyi devre dışı bırakır; metin alanı TextInput'un kendi `disabled` /
  `readonly` davranışını izler.

## Prop'lar

- `value` / `bind:value` — metin olarak renk, normalde küçük harfli `#rrggbb`. Varsayılan `""`.
- `swatch` — `false` örneği ve yerel seçiciyi kaldırır.
- `text` — `false` metin alanını kaldırır.
- `swatchLabel` — yerel seçicinin erişilebilir adı. Varsayılan: `aria-label`, o da yoksa "Pick a color".
- `placeholder` — metin alanının yer tutucusu. Varsayılan `"#RRGGBB"`.
- `id`, `name`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `describedby`, `onFocus`, `onBlur`,
  `class` — ortak denetim prop'ları. Metin alanı görünürken ona gider; `class` sarmalayıcıdadır.

## Olaylar

Her seçimde ve metin alanındaki her tuş vuruşunda `onChange(value)`.

## Örnek

```tsx
import { ColorInput } from "march/ui";
import { Field } from "march/forms";

const HEX = /^#[0-9a-f]{6}$/;

function BrandSettings(props: { save: (color: string) => void }) {
  let $color = "#ff7a1a";
  // the text field accepts any typing: check the format before saving
  const valid = () => HEX.test($color);
  return <form on:submit|prevent={() => valid() && props.save($color)}>
    <Field label="Brand color" error={valid() ? null : "Use the #rrggbb form"}>
      <ColorInput bind:value={$color} />
    </Field>
    {/* only the sample, for a compact toolbar */}
    <ColorInput bind:value={$color} text={false} swatchLabel="Brand color" />
  </form>;
}
```

## Erişilebilirlik ve klavye

İki parça da Tab sırasındaki yerel girdilerdir. Yerel seçicinin kendi adı vardır ("Pick a color" ya da `swatchLabel`)
ve her tarayıcıda olduğu gibi Enter ya da Boşluk ile açılır; metin alanı Field'ın etiketini alır. `text={false}` ile
Field etiketini ve `aria-label`'ı yerel seçicinin kendisi alır.

## Sık yapılan hatalar

- Değeri denetlemeden kaydetmek: metin alanı yarım ya da geçersiz metin yazar. Kaydetmeden önce yukarıdaki gibi
  `/^#[0-9a-f]{6}$/` ile sına.
- Üç haneli hex (`"#fff"`), ad (`"red"`) ya da `rgb()` kullanmak: yerel seçici yalnızca `#rrggbb` anlar, örnek siyah
  görünür. Altı haneli hex sakla.
- Saydamlık beklemek: yerel seçicinin alfa kanalı yoktur. Saydam renkler için ColorPicker kullan.
- Değeri büyük harfle verip sonra karşılaştırmak: seçimler ve yazılanlar küçük harfle saklanır.
