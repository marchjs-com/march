`inputFor(field)` şu soruyu yanıtlar: "bu şema alanını hangi girdi bileşeni çizer?" March şeması bir alanı `type` ile
tanımlar (`"text"`, `"email"`, `"date"`, `"money"`…); `inputFor` o türü uygun bileşene (`TextInput`, `EmailInput`,
`DatePicker`, `MoneyInput`…) eşler. `<Form>`, `<Field>` ve kayıt düzenleyicisi, bir şemadan formu kendiliğinden kurmak
için bunu çağırır. Bir şema alanını kendin çizeceksen sen de kullanırsın.

## Ne zaman kullanılır

- Bir şemanın alanını kendi yerleşiminde çizmek: `const Input = inputFor(field); Input({ … })`.
- Formun tamamını otomatik kurmak: `<Form>` kullan (her alan için `inputFor`'u o çağırır).
- Kendi alan türünü eklemek: türü `fieldType("iban", …)` ile tanımla (`march/schema`; şemalar kabul etsin diye) ve
  bileşenini `registerInput("iban", IbanInput)` ile kaydet; sonra `inputFor` onu `type: "iban"` olan her alan için bulur.
- Yalnız tek bir alan için belirli bir bileşen kullanmak: alana `control` ver (bir bileşen ya da kayıtlı birinin adı);
  kayıt gerekmez.

## Nasıl çalışır

Arama şu sırayla yapılır:

1. `field.control` bir **fonksiyon**: olduğu gibi döner (yalnız bu alan için kendi bileşenin).
2. Değilse anahtar `field.control` (kayıtlı bir ad) ya da yoksa `field.type` olur.
3. Anahtar kayıtlıysa bileşeni döner. `hidden` alanlar `null`'a eşlenir: hiçbir şey çizilmez.
4. Bilinmeyen anahtar `TextInput`'a düşer; türdeki bir yazım hatası bile düzenlenebilir bir alan verir.

Yerleşik tablo metin benzeri türleri (`text`, `textarea`, `password`, `email`, `url`, `phone`), sayıları (`number`, `int`,
`money`, `percent`), seçimleri (`bool`, `switch`, `pick` / `select`, `radio`, `segmented`, `checkboxes`, `combobox`,
`multi`), tarihleri (`date`, `datetime`, `time`, `daterange`), ayrıca `list`, `keyvalue`, `json`, `markdown`, `color`,
`file`, `code`, `slider`'ı kapsar. Büyük olanlar (tarihler, düzenleyiciler, dosya yükleme, seçiciler) bir form ilk kez
gösterdiğinde yüklenir; yerlerinde bir girdi iskeleti durur. Yalnız metin alanlı bir form bunları indirmez.

## Parametreler

- `field` — bir şema alanı (`{ type, control?, … }`).

## Dönüş değeri

Bir girdi bileşeni (prop nesnesi alan herhangi bir fonksiyon); `hidden` alanlar için `null`. Denetim prop'larıyla
çağır: `value`, `onChange`, `id`, alanın kendi seçenekleri vb.

## Örnek

```tsx
import { inputFor, registerInput } from "march/ui";
import { schema, fieldType } from "march/schema";

// one custom type, used by name in any schema
function IbanInput(props: { value?: string; onChange?: (v: string) => void }) {
  return <input value={props.value ?? ""} on:input={(e: Event) => props.onChange?.((e.target as HTMLInputElement).value.toUpperCase())} />;
}
registerInput("iban", IbanInput);   // which component draws it
fieldType("iban", { coerce: (v) => String(v ?? ""), empty: "" });   // so a schema accepts the type

const fields = schema({ name: { type: "text" }, account: { type: "iban" } }).fields;

function Preview() {
  return <div>
    <For each={fields}>{(f) => {
      const Input = inputFor(f());
      return Input ? <label>{f().label}<Input value="" /></label> : null;
    }}</For>
  </div>;
}
```

## Sık yapılan hatalar

- Sonucun her zaman var olduğunu sanmak: `hidden` alan için `null`'dır.
- Türü form çizildikten sonra kaydetmek: kayıt, sonradan kurulan formları etkiler.
- Bilinmeyen tür için hata beklemek: sessizce metin girdisine dönüşür.
