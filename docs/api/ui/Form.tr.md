`Form`, bir **şemayı** (alanlarınızın tanımını) çalışan bir forma çevirir: her alanı etiketi, yardımı ve hata mesajıyla çizer,
doğrular, Kaydet / İptal çubuğunu gösterir ve kişi gönderince `onSubmit`'inizi temizlenmiş değerlerle çağırır. Verinin *ne*
olduğunu siz tanımlarsınız; tür dönüşümünü, doğrulama zamanlamasını, hata gösterimini, meşgul durumunu ve ilk hataya
odaklanmayı `Form` üstlenir.

## Ne zaman kullanılır

- Alanları bir şemaya uyan bir oluşturma ya da ayar formu: **Form**.
- Yüklenip düzenlenen ve gerekçe sorusuyla kaydedilen kayıtlı bir kayıt: Form üzerine kurulu `EditForm`.
- Çok adımlı akış: `Wizard`.
- Denetleyici üzerinde tam kontrol (`form.values` okumak, `form.set()` çağırmak): `useForm(schema, initial, opts)` ile
  oluşturup `form={...}` olarak verin ya da içeride `useFormContext()` ile okuyun.
- Şemasız tek seferlik girdiler (arama kutusu): form gerekmez.

## Prop'lar

- `schema`: bir `schema()` ya da `{ email: { type: "email", required: true }, age: "int" }` gibi düz tanım.
- `initial`: başlangıç değerleri (nesne ya da nesne döndüren fonksiyon); şemanın varsayılanlarının üstüne konur.
- `onSubmit(values, form)`: form geçerliyken türleri dönüştürülmüş değerlerle çağrılır (sayılar sayı, tarihler ISO metni).
  Meşgul durumunu göstermek için bir söz döndürün. Sunucu hatalarını alanlara koymak için `{ fieldErrors: { email: "Already used" } }`
  fırlatın; başka her hata çubukta gösterilir.
- `validateOn`: `"blur"` (varsayılan: alandan çıkınca), `"change"` (her düzenlemede) ya da `"submit"`. `onChange(name, value, values)`
  her alan değişiminde tetiklenir.
- `form`: `useForm`'dan var olan bir denetleyici; bu durumda `schema`, `initial` ve `onSubmit` yok sayılır.
- `layout`: `"stack"` (varsayılan, tek sütun) ya da `"grid"`; `cols`: ızgara sütunları (varsayılan 2).
- `sections`: fieldset olarak çizilen başlıklı gruplar `[{ title, description, fields, cols }]`.
- `children`: otomatik çizilen alanlar yerine kendi gövdeniz; içinde `<Field name="…" />` kullanın.
- `submitLabel` (varsayılan "Save"), `cancel` (`true` = formu sıfırla ya da bir fonksiyon; İptal düğmesi gösterir),
  `cancelLabel`, `extraActions` (İptal / Kaydet'ten önce düğmeler), `requireDirty` (bir şey değişene kadar Kaydet kapalı),
  `actions` (`false` çubuğu gizler).
- `readonly`: tüm alanlar yalnız okunur ve çubuk gizli. `confirmLeave`: kaydedilmemiş değişiklikle sayfadan çıkarken uyarır.
- `onReady(form)`: denetleyiciyle bir kez çağrılır. `class`: ek sınıflar.

## Nasıl çalışır

`Form` bir form denetleyicisi oluşturur (ya da alır), içindeki her şeyle `FormContext` aracılığıyla paylaşır ve March'ın
doğrulama mesajları tarayıcınınkilerin yerini alsın diye `<form novalidate>` çizer. Gönderim her alanı doğrular, ilk geçersiz
alana odaklanır, değerleri şemayla dönüştürür ve ardından `onSubmit`'i çağırır. Sözünüz sürerken Kaydet düğmesi dönen
gösterge gösterir ve form `aria-busy` olur. Başka alanlara bağlı alanlar (şemadaki `when` / `hidden`) tepkisel olarak
belirir ve kaybolur. Görünür gönder çubuğu yokken (`actions={false}` ya da `readonly`) bir metin girdisinde Enter'a basmak yine gönderir.

## Örnek

```tsx
import { Form } from "march/ui";

const fields = {
  name: { type: "text", label: "Name", required: true },
  email: { type: "email", label: "Email", required: true },
  age: { type: "int", label: "Age", help: "Optional" },
};

export const Signup = () => (
  <Form
    schema={fields}
    initial={{ name: "" }}
    layout="grid"
    submitLabel="Create account"
    onSubmit={async (values) => {
      const res = await api.signup(values);       // values.age is a number
      if (res.emailTaken) throw { fieldErrors: { email: "Already registered" } };
    }}
  />
);
```

## Sık yapılan hatalar

- Hem `form` hem `schema` / `onSubmit` vermek: `form` verilince bunlar yok sayılır; `onSubmit`'i `useForm` seçeneklerine koyun.
- Değerleri DOM'dan okumak: doğrulanmış ve dönüştürülmüş olan `onSubmit` argümanını kullanın.
- `readonly`'nin yalnız devre dışı görünüm vermesini beklemek: işlem çubuğunu da kaldırır.
