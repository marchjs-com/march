`renderFields` bir formun girdilerini çizer: her şema alanı için bir `<Field>` (etiket, denetim, yardım metni ve hata mesajı);
tek sütun ya da ızgara olarak dizilir. `<Form>`'un şemayı girdilere çeviren parçasıdır; bu girdileri kendi işaretlemenize
yerleştirebilesiniz diye dışa açılmıştır.

## Ne zaman kullanılır

- Otomatik üretilen alanları istiyor ama `<Form>`'un gönder çubuğunu ya da fieldset'lerini istemiyorsunuz: formu `useForm`
  ile kurun, alanları `renderFields` ile çizin, düğmeleri kendiniz ekleyin.
- Form sekmelere ya da adımlara bölünmüş: bir sekmede `renderFields(form, ["name", "email"])`, sonrakinde
  `renderFields(form, ["address", "city"])` çağırın; hepsi tek denetleyiciyi paylaşır.
- Düz bir alan listesi, özel bir şey yok: `<Form schema={…} />` zaten bunu çağırır.
- Tek alanın konumunu tam denetlemek: `form.field("email")` (tek `<Field>`) ya da çocuklu `<Form>` içinde `<Field
  name="email" />`.

## Nasıl çalışır

`renderFields` bir kez çalışır ve bir `<div>` döndürür: sınıfı `m-form-stack` (tek sütun) ya da `m-form-grid m-cols-N`
(ızgara). İçinde her alan adı bir kez denetlenir: `hidden: true` ya da `type: "hidden"` olan alanlar baştan atlanır. Kalan
her yuva reaktiftir: şemanın `isActive(name, form.values)` değeri doğru olduğu sürece bir `<Field form name>` çizer, yanlış
olunca kaldırır. `when: (values) => …` koşullarının, kullanıcı yazdıkça alanları canlı göstermesi ve gizlemesi böyle olur. Her
`<Field>` denetimini `inputFor(field)` ile seçer (bkz. `registerInput`), `id`, `aria-invalid` ve `aria-describedby`
bağlarını kurar ve değeri `form.values`'a bağlar.

## Parametreler

- `form` — `useForm`'dan gelen denetleyici (ya da `<Form>` içinde `useFormContext()`).
- `names` — çizilecek alanlar, verilen sırayla. `null` / `undefined` tüm şema alanlarını şema sırasıyla çizer. Gizli ya da
  bilinmeyen adlar atlanır.
- `layout` — bir nesne: `layout: "stack"` (varsayılan) ya da `"grid"`; `cols` ızgaranın sütun sayısıdır (varsayılan 2).

## Dönüş değeri

Kendi işaretlemenize konabilecek bir `Element` (`<div>`). Sinyal değildir; görünmesini istediğiniz her yer için bir kez
çağırın.

## Örnek

```tsx
import { useForm, renderFields, Button } from "march/ui";

function Signup(props: { create: (v: { email: string; plan: string; company?: string }) => Promise<void> }) {
  const form = useForm(
    {
      email: { type: "email", required: true },
      plan: { type: "select", options: ["free", "team"], required: true },
      // shown only for the team plan
      company: { type: "text", when: (v) => v.plan === "team", required: true },
    },
    { plan: "free" },
    { onSubmit: props.create },
  );
  return <form on:submit={(e: Event) => form.submit(e)}>
    {renderFields(form, null, { layout: "grid", cols: 2 })}
    <Button type="submit" variant="primary" loading={() => form.submitting()}>Create account</Button>
  </form>;
}
```

## Sık yapılan hatalar

- Gönder çubuğu beklemek: `renderFields` yalnız alan çizer; `<Form>` ya da `<FormActions>` kullanın.
- Şemada olmayan adlarla çağırmak: sessizce atılırlar.
- Aynı alanı bir ekranda iki yere koymak: ikisi de aynı denetim id'sini kullanır.
- `on:submit`'i `form.submit`'e bağlamadan alan çizmek: hiçbir şey doğrulanmaz ya da gönderilmez.
