`useFormContext()` bir bileşene, içinde bulunduğu formu prop'larla aşağı taşımadan verir. Bir `<Form>` (ya da `Wizard` /
`EditForm`) içinde her alt öğe onu çağırıp `useForm`'un ürettiği denetleyiciyi alır; böylece özel bir "Kaydet" çubuğu, alan
düzeyinde bir yardımcı ya da özet paneli hataları ve değerleri okuyabilir ya da `submit()` çağırabilir.

## Ne zaman kullanılır

- `<Form>` çocuklarının derininde bir bileşen forma ihtiyaç duyuyor: özel gönder çubuğu, "3 hata" rozeti, başka bir alanın
  değerine bağlı alan: **useFormContext()**.
- Formu aynı bileşende `useForm` ile kendiniz oluşturdunuz: denetleyiciniz zaten elinizde; onu kullanın.
- Yalnızca bir alan çizmek: `<Field name="email" />` formu kendi bulur.
- Formla da formsuz da çalışması gereken bileşen: `null` denetleyin (aşağıya bakın).

## Nasıl çalışır

`<Form>` bir denetleyici oluşturur (ya da `form` prop'uyla alır) ve onu bağlam (context) sistemiyle alt ağacına **sağlar**.
`useFormContext()` en yakın sağlayıcıyı bulur ve o `FormController<V>`'yi döndürür; bileşen bir formun içinde değilse
**`null`** döner. Arama bileşen çalışırken yapılır; bu yüzden onu bileşen gövdesinde (sahip varken) çağırın, sonradan bir olay
işleyicisinde değil.

Kopya değil denetleyicinin kendisini döndürür: `form.values`, `form.errors` ve `form.touched` canlı reaktif depolardır;
`dirty()`, `valid()`, `submitting()` erişimcilerdir; JSX'te ya da etkide okumak değiştiklerinde güncellenir. Genel parametre
değerleri türler: `useFormContext<{ email: string }>()`.

İç içe formlarda en içtekine çözülür.

## Dönüş değeri

`FormController<V> | null`.

## Örnek

```tsx
import { Form, Field, Button, useFormContext } from "march/ui";

// lives inside <Form>: no props needed to reach the form
function SaveBar() {
  const form = useFormContext<{ email: string; name: string }>();
  if (!form) return null; // used outside a form: draw nothing
  return <div class="save-bar">
    <span>{() => (form.dirty() ? "Unsaved changes" : "All saved")}</span>
    <Button on:click={() => form.reset()} disabled={() => !form.dirty()}>Discard</Button>
    <Button type="submit" variant="primary" loading={() => form.submitting()} disabled={() => !form.valid()}>Save</Button>
  </div>;
}

export function Settings() {
  return <Form schema={{ name: "text", email: "email" }} actions={false} onSubmit={(v) => console.log(v)}>
    <Field name="name" />
    <Field name="email" />
    <SaveBar />
  </Form>;
}
```

## Sık yapılan hatalar

- Hiçbir formun dışında çağırıp sonucu kullanmak: `null`'dır; korumazsanız sonraki satır hata verir.
- Olay işleyicisinde ya da zamanlayıcıda çağırmak: o anda sahip yoktur, `null` döner; gövdede bir kez çağırın.
- Kardeş ya da üst bileşenin `useForm` ile oluşturduğu forma erişmeyi beklemek: yalnız `<Form>` (ve Wizard / EditForm)
  sağlar; `<Form form={form}>` olarak vermediğiniz sürece kendi `useForm`'unuz bağlamda değildir.
- Değerleri en başta kopyalamak (`const v = form.values.email`): canlı kalsınlar diye kullanıldıkları yerde okuyun.
