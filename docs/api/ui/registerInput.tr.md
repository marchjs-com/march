`registerInput`, şemalı formlara bir alan türü için hangi bileşenin çizileceğini öğretir. `<Form>`, `renderFields()` ya da
`form.field()` bir şema alanını çizerken input kayıt defterinden bir bileşen ister: `field.type` için kayıtlı olanı
(`"email"` → `EmailInput`, `"date"` → `DatePicker`, …) ya da alanın `control` değeri varsa onun adını. `registerInput(type,
Component)` kendi girdinizi ekler ya da yerleşik birini değiştirir.

## Ne zaman kullanılır

- Alan, March'ın göndermediği bir denetim istiyor (IBAN kutusu, puan seçici, harita noktası): uygulama başlarken bir kez
  kaydedin, uygulamadaki her form onu adıyla kullanır.
- Uygulamadaki her `"date"` alanının kendi tarih seçicinizi kullanmasını istiyorsunuz: yerleşik `"date"` adıyla kaydedin.
- Yalnız bir alan özel denetim istiyorsa kayıt defterini atlayıp bileşeni doğrudan verin: `{ type: "text", control:
  IbanInput }`. Kayıt, yeniden kullanım içindir.
- Şema dışında kendiniz çizeceğiniz alan: bileşeni doğrudan kullanın (`<IbanInput bind:value={$iban} />`).

## Nasıl çalışır

Kayıt defteri, bir adı bir bileşene eşleyen modül düzeyinde bir haritadır. `registerInput` bir girdi yazar (var olan ad
değiştirilir); hiçbir şey yeniden çizilmez, bu yüzden onu ihtiyaç duyan formlar çizilmeden önce çağırın. `inputFor(field)`
şu sırayla çözer: `field.control` bir fonksiyonsa olduğu gibi kullanılır; değilse `field.control ?? field.type` adı
haritada aranır; haritada olmayan ad `TextInput`'a düşer. Yerleşik adlar: `text`, `textarea`, `password`, `email`, `url`,
`phone`, `number`, `int`, `money`, `percent`, `bool`, `switch`, `date`, `datetime`, `time`, `daterange`, `pick`, `select`,
`radio`, `segmented`, `combobox`, `multi`, `checkboxes`, `list`, `keyvalue`, `json`, `markdown`, `color`, `file`, `code`,
`slider`, `hidden`. Büyük olanlar (tarihler, editörler, dosya yükleme, seçiciler, renk) bir formda ilk gösterildiklerinde
yüklenir; o sürede metin kutusu boyunda bir iskelet durur.

Kayıtlı bileşen her alan için bir kez, bir prop nesnesiyle çağrılır: `id` (denetimin DOM id'si; etiket buna bağlanır),
`name`, `field` (alanın tüm tanımı), canlı bir `value` erişimcisi, değeri geri yazan `setValue(v)`, `onBlur()` (alanı
dokunulmuş yapar, gerekirse doğrular), canlı `disabled` ve `readonly` erişimcileri, alanın varsa `options`'ı ve alan
tanımındaki diğer tüm anahtarlar (`placeholder`, `min`, `max`, …) ile alanın `props` nesnesi.

## Parametreler

- `type` — kaydedilecek ad: bir alan `type`'ı (`"iban"`) ya da bir `control` adı. Yerleşik bir adı kaydetmek onu tüm
  uygulama için değiştirir.
- `Component` — tek bir prop nesnesi alıp düğüm döndüren fonksiyon. `null` "input yok" kaydeder: alan çizilmez (`"hidden"`
  böyle çalışır).

Bir şey döndürmez.

## Örnek

```tsx
import { registerInput, Form } from "march/ui";
import { schema, fieldType } from "march/schema";

// a minimal control: read props.value (a getter), write with props.setValue
function IbanInput(props: { id: string; value: string; setValue(v: string): void; onBlur(): void; disabled: boolean }) {
  return <input
    id={props.id}
    value={() => props.value ?? ""}
    disabled={() => props.disabled}
    on:input={(e: Event) => props.setValue((e.target as HTMLInputElement).value.toUpperCase().replace(/\s/g, ""))}
    on:blur={props.onBlur}
  />;
}

// 1. register the schema type (value coercion / validation), 2. register the control for it
fieldType("iban", { coerce: (v) => String(v ?? ""), empty: "" });
registerInput("iban", IbanInput);

const Payout = schema({ owner: { type: "text", required: true }, account: { type: "iban", label: "IBAN" } });
export const PayoutForm = () => <Form schema={Payout} onSubmit={(v) => console.log(v)} />;
```

## Sık yapılan hatalar

- Şemanın tanımadığı bir tür için denetim kaydetmek: tür `fieldType()` ile (`march/schema`) tanıtılana kadar `schema()`
  `unknown field type "iban"` hatası fırlatır. Yerleşik bir türü kullanacaksanız `control` verin: `{ type: "text", control:
  "iban" }`.
- Form çizildikten sonra kaydetmek: zaten çizilmiş formlar eski bileşeni korur.
- `props.id`'yi odaklanabilir elemana koymayı unutmak: etiket ve hata metni o id'ye bağlanır.
- Prop'ları parçalamak (`const { value } = props`): `value` bir erişimcidir; canlı kalması için bir fonksiyon ya da etki
  içinde okuyun.
- Birden çok odaklanabilir parçadan oluşan denetim (kutu grubu) `label for` yerine grup etiketi ister; yerleşik grup
  denetimlerini form tanır, özel bir denetim tek denetim gibi etiketlenir.
