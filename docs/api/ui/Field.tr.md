`Field`, bir formun tek satırıdır: bir **etiket**, **denetim** (girdi), isteğe bağlı bir **yardım** satırı ve bir **hata**
satırı; hepsi sizin yerinize birbirine bağlanır. Eşleşen id'ler üretir, etiketi girdiye bağlar (`for`), yardım ve hata
metnini `aria-describedby` ile bağlar, zorunlu alanları yıldızla işaretler ve geçersiz durumu ayarlar. İki şekilde
kullanılır: kendi girdinizin çevresinde (`<Field label="Name"><TextInput /></Field>`) ya da `name` ile bir şema alanına
bağlı; o zaman doğru girdiyi, etiketi, yardımı ve hatayı formdan alır.

## Ne zaman kullanılır

- Görünür etiketi ve hata mesajı olması gereken her girdi: **Field** ile sarın.
- Şemadan üretilen tam bir form: her şema alanı için bir Field çizen `Form`.
- Bir `Form` içinde özel yerleşimde tek bir şema alanı: `<Field name="email" />`.
- Kendi etiketini çizen bir denetim (metinli Checkbox): Field gerekmez.

## Prop'lar

- `name`: çevreleyen formun (ya da `form`'un) bir şema alanı. Verilirse Field o alanın girdisini çizer ve etiket, yardım,
  zorunluluk ve hatayı formdan okur. Bilinmeyen ad, alanı belirten bir hata fırlatır. `name` yoksa alt öğeler sarılır.
- `form`: form denetleyicisi. Varsayılan: çevreleyen `Form` / `EditForm`.
- `id`: denetimin id'si (varsayılan: formdan ya da üretilir).
- `label`, `help`: metin ya da düğüm. Varsayılanlar şema alanından gelir.
- `error`: hata mesajı; varsayılan formun bu alan için hatasıdır. Boş değer hiçbir şey göstermez.
- `required`: etikete " *" ekler (süs amaçlı, ekran okuyuculardan gizli). Kendiniz sardığınız denetimde `required`'ı denetimin
  üzerine de koyun; şemaya bağlı denetim bunu şemadan alır.
- `inline`: etiketi denetimin yanına koyar. `compact`: daha sıkı boşluk.
- `group`: etiketi `<label for>` yerine grup başlığı (`div`) olarak çizer; radyo ve onay kutusu grupları için.
- `disabled`, `readonly`: Field'ın bir şema alanından kurduğu denetime uygulanır (kendiniz sardığınız denetimde onun üzerine koyun).
- `controlProps`: Field'ın şema alanından kurduğu denetim için ek prop'lar.
- `class`: ek sınıflar. `children`: `name` yokken sarılacak denetim.

## Nasıl çalışır

Field bir kez çalışır ve alt öğelerine bir **alan bağlamı** (`FieldContext`: id, etiket id'si, geçersiz durumu,
`aria-describedby`) sağlar. Yerleşik girdiler bunu kendiliğinden okur; Field içindeki bir `TextInput` hiçbir şey vermeden doğru
`id`, `aria-invalid` ve `aria-describedby` değerlerini alır. Hata satırı canlı bir bölgedir (`aria-live="polite"`), yani
ekran okuyucular yeni mesajı duyurur; boşken gizlidir. Şema alanında `span` varsa o kadar ızgara sütunu kaplar.

## Örnek

```tsx
import { Field, TextInput, Form } from "march/ui";

let $name = "";

// Around your own control
export const Standalone = () => (
  <Field label="Display name" help="Shown on your profile." required error={$name.length > 30 ? "Too long" : null}>
    <TextInput bind:value={$name} />
  </Field>
);

// Bound to a schema field inside a Form
export const Custom = () => (
  <Form schema={{ email: { type: "email", label: "Email", required: true } }}>
    <Field name="email" help="We never share it." />
  </Form>
);
```

## Sık yapılan hatalar

- Çevreleyen form ya da `form` prop'u olmadan `name` vermek: hiçbir şey aranmaz ve alt öğeler olduğu gibi sarılır.
- Onay kutusu ya da radyo grubunu `group` olmadan sarmak: etiket tek bir girdiye bağlanır; `group` kullanın.
- Bir Field'a iki denetim koymak: etiket tek bir denetime bağlanır.
