`ChoicePicker`, görünümünü verdiğin seçeneklere bakarak kendisi seçen tek seçimlik bir denetimdir. Ona bir liste ve bir
değer verirsin; bölümlü bir satırın mı, chip'lerin mi, önizlemeli kartların mı yoksa aranabilir bir combobox'ın mı en iyi
oturduğuna o karar verir. Böylece bir ayar paneli üç seçeneği açılır listenin arkasına saklamaz, kırk seçeneği de düğme
olarak dizmez. Değer, seçilen tek seçeneğin değeridir (ya da `null`).

## Ne zaman kullanılır

- Seçenek listesi veriden gelen, kısa da uzun da olabilen bir seçenek paneli ya da ayar formu: **ChoicePicker**.
- İstediğin görünümü zaten biliyorsan o bileşeni doğrudan kullan (**Segmented**, `variant="chip"` ya da `"card"` ile
  **RadioGroup**, **Combobox**); ChoicePicker o zaman `kind` anahtarı dışında bir şey katmaz.
- Birden çok değer seçilebiliyorsa: **CheckboxGroup** ya da `multiple` ile Combobox.
- Kapalı bir alanın beklendiği sık bir form satırında uzun liste: **Select** ya da **Combobox**.

## Nasıl çalışır

`kind="auto"` (varsayılan) ile görünümü `pickerKind` şu kurala göre, sırayla bakarak seçer:

1. 10 ya da daha çok seçenek → `"combobox"` (yazarak süz).
2. Herhangi bir seçeneğin `preview`'i var → `"cards"` (önizleme kutuları, 16:10).
3. En fazla 6 seçenek ve etiketlerin toplamı 42 karakter ya da daha az → `"segmented"` (telefon genişliğine sığar).
4. Diğer durumlar → `"chips"`.

Başka bir `kind` o görünümü zorlar; `"grid"`'e yalnızca zorlayarak ulaşılır ve kare kutular çizer; renk örneği gibi
seçimler için uygundur (karışım modları, dokular).

Bileşen hesaplanan (computed) bir düğüm döndürür: görünüm **yalnızca seçenekler ya da `kind` değişince** yeniden
kurulur, değer değişince asla; böylece kullanıcı seçerken odak ve Segmented'ın kayan göstergesi korunur. Aynı prop
nesnesi parçaya aktarılır, bu yüzden `bind:value`, `disabled`, `aria-label` ve diğer ortak prop'lar parçada canlı kalır:

- `segmented` → `Segmented`; `combobox` → `Combobox`.
- `chips` → `variant="chip"`, `inline`, `size="sm"` ile `RadioGroup`.
- `cards` / `grid` → `variant="card"`, `inline`, `size="sm"` ile `RadioGroup`; her seçeneğin `preview`'i bir kez
  çağrılır ve kartın resmi olarak gösterilir, kutular sıkı kalsın diye `hint` atılır.

Parçalar `h(...)` ile çizilir; üst öğedeki `m:parts={{ Segmented: {…}, RadioGroup: {…} }}` onlara ulaşır.

## Prop'lar

- `value` / `bind:value` — seçilen seçeneğin değeri ya da `null` (varsayılan).
- `options` — `[value]`, `[{ value, label, hint?, disabled?, preview? }]` ya da virgülle ayrılmış metin (`"Gün, Hafta,
  Ay"`). `preview` bir düğüm ya da `() => node`'dur; kartta / kutuda çizilir.
- `kind` — `"auto"` (varsayılan), `"segmented"`, `"chips"`, `"cards"`, `"grid"` ya da `"combobox"`.
- `id`, `name`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `labelledby`, `describedby`, `onBlur`,
  `class` — her denetimin aldığı prop'lar; hangi parça çizilirse ona ulaşırlar.

## Olaylar

Her seçimden sonra `onChange(value)`; çizdiği parçadaki gibi.

## Örnek

```tsx
import { ChoicePicker, Swatch } from "march/ui";
import { Field } from "march/forms";

const BLENDS = ["normal", "multiply", "screen", "overlay", "darken", "lighten"];

function LayerOptions(props: { fonts: string[] }) {
  let $align = "start";
  let $blend = "normal";
  let $font: string | null = null;
  return <>
    {/* 3 short labels: drawn as a segmented row */}
    <Field label="Align" group><ChoicePicker bind:value={$align} options="start, center, end" /></Field>
    {/* forced square tiles with a preview of each mode */}
    <Field label="Blend" group>
      <ChoicePicker bind:value={$blend} kind="grid"
        options={BLENDS.map((m) => ({ value: m, label: m, preview: () => <Swatch color="linear-gradient(90deg, #ff7a1a, #2563eb)" /> }))} />
    </Field>
    {/* 10+ options: drawn as a combobox you can type into */}
    <Field label="Font"><ChoicePicker bind:value={$font} options={props.fonts} /></Field>
  </>;
}
```

## Erişilebilirlik ve klavye

Hangi görünümü alırsa o bileşenin kalıbını izler. Segmented, chip'ler, kartlar ve kutular `role="radio"` öğeleri olan
bir `role="radiogroup"`'tur: Tab gruba girer, oklar seçimi taşır. Combobox görünümü WAI-ARIA combobox kalıbıdır: odak
metin alanında kalır, ↑ ↓ listede gezinir, Enter seçer, Escape kapatır. Radyo görünümlerinde etiket bütün grubu
adlandırsın diye `<Field group>` kullan.

## Sık yapılan hatalar

- Seçenekleri her seçimde değişen bir sinyalden satır içinde kurmak (ör. `selected` bayrakları eklemek): görünüm her
  seferinde yeniden kurulur ve odak kaybolur. Seçenekleri değerden bağımsız tut.
- Kartlarda ya da kutularda `hint` beklemek: orada atılır; metni `label`'a ya da önizlemeye koy.
- `auto`'nun `"grid"` seçmesini beklemek: auto önizlemeler için `"cards"` seçer; kare kutular için `kind="grid"` ver.
- Çoklu seçim için kullanmak: değer tek bir seçenektir, asla dizi değildir.
