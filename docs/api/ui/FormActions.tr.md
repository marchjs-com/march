`FormActions`, bir formun altındaki düğme çubuğudur: isteğe bağlı bir **İptal** düğmesi, eklediğiniz ek düğmeler ve **Kaydet**
(gönder) düğmesi; formun gönderim hatası bunların üstünde kırmızı bir uyarı olarak gösterilir. `Form` zaten bir tane
çizer; formu elle yerleştiriyorsanız ve çubuğun yerini siz seçmek istiyorsanız ya da bir pencerenin alt kısmına koymak
istiyorsanız `FormActions`'ı kendiniz kullanın.

## Ne zaman kullanılır

- Alanları kendiniz yerleştirdiğiniz, `useForm` ile elle kurulmuş bir yerleşim: çubuğun olması gereken yere `<FormActions form={form} />` ekleyin.
- Normal bir `Form`: bir tane daha eklemeyin; yerleşik çubuğu `submitLabel`, `cancel`, `requireDirty`, `extraActions` ile ayarlayın.
- Yerleşik çubuğu gizleyip kendininkini koymak: `<Form actions={false}>…<FormActions /></Form>`.

## Prop'lar

- `form`: form denetleyicisi. Varsayılan: çevreleyen `Form` (bağlam üzerinden bulunur); bir `Form` içinde atlayabilirsiniz.
- `cancel`: `true` formu sıfırlayan bir İptal düğmesi gösterir; `(form) => …` fonksiyonu onun yerine sizin kodunuzu çalıştırır
  (pencereyi kapat, başka sayfaya git). İptal düğmesi istemiyorsanız vermeyin.
- `cancelLabel`: İptal metni (varsayılan "Cancel").
- `submitLabel`: gönder düğmesinin metni (varsayılan "Save"); `busyLabel`: gönderirken metin (varsayılan "Saving…").
- `requireDirty`: bir alan başlangıç değerinden farklılaşana kadar Kaydet kapalı kalır.
- `extra`: İptal / Kaydet'ten önce yerleşen düğmeler ("Sil" düğmesi, "Taslak olarak kaydet").
- `class`: çubuğa eklenen sınıflar.

## Nasıl çalışır

Kaydet düğmesi gerçek bir `type="submit"` düğmesidir; formun içindeki Enter ve tıklama formun kendi `onSubmit`'inden geçer.
`form.submitting()` değerini okur: gönderim sürerken meşguldür (dönen gösterge) ve İptal düğmesi devre dışıdır; böylece
çift gönderim olmaz. Düğmelerin üstünde, `onSubmit` bir alana bağlı olmayan bir mesajla başarısız olunca `form.submitError()`
bir uyarıda gösterilir. Tüm metin prop'ları metin, düğüm ya da erişimci kabul eder; dile uyabilir.

## Örnek

```tsx
import { FormActions, Field, Button, useForm } from "march/ui";

export function Contact() {
  const form = useForm({ email: { type: "email", required: true }, note: "textarea" }, {}, {
    onSubmit: (v) => api.send(v),
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); form.submit(); }} novalidate>
      <Field form={form} name="email" />
      <Field form={form} name="note" />
      <FormActions
        form={form}
        cancel
        cancelLabel="Clear"
        submitLabel="Send"
        busyLabel="Sending…"
        requireDirty
        extra={<Button on:click={() => api.saveDraft(form.values)}>Save draft</Button>}
      />
    </form>
  );
}
```

## Sık yapılan hatalar

- `FormActions`'ı `form` vermeden bir `Form` dışında kullanmak: bulunacak çevreleyen form yoktur ve hata verir.
- Elle kurulan `<form>`'da `onSubmit`'in `form.submit()` çağırmaması: gönder düğmesi sayfayı yeniler.
- `cancel`'ın bir pencereyi kendiliğinden kapatmasını beklemek: `true` yalnız formu sıfırlar; kapatmak için fonksiyon verin.
