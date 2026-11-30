`useForm`, **tek bir formun durumunu ve davranışını** oluşturur: değerler, her alanın hata mesajı, hangi alanlara dokunulduğu,
bir şeyin değişip değişmediği, formun geçerli olup olmadığı ve doğrulayan, hataları gösteren, işleyicinizi çağıran bir
`submit()`. Ona bir şema (alanların ve kurallarının listesi) verirsiniz; `<Form>`, `renderFields`, `form.field("name")` ya da
kendi işaretlemenizle çizebileceğiniz bir denetleyici döndürür.

## Ne zaman kullanılır

- Formun durumuna formun dışında ihtiyacınız var: "Kaydet" düğmesini `dirty()` olana kadar devre dışı bırakmak, `submitError()`
  için bant göstermek, değerleri sunucu yanıtıyla doldurmak, yazarken `values` okumak: **useForm**.
- Standart düğmeleriyle ekranda bir form istiyorsunuz: içeride `useForm` çağıran `<Form schema={…} onSubmit={…} />`.
- Neden isteme ve toast'lı yükle → düzenle → kaydet ekranı: `EditForm`.
- Doğrulaması ve gönderimi olmayan tek girdi: form gerekmez; girdiyi bir sinyale bağlayın.

## Nasıl çalışır

`useForm(schema, initial?, opts?)` bir kez çalışır. `schema`, bir `schema()` nesnesi ya da `{ email: "email", age: { type:
"int", min: 18 } }` gibi düz bir tanımdır (metin bir alan türüdür). `initial` (nesne ya da fonksiyon) şema varsayılanlarının
üzerine yazar; değeri `dirty` için taban değerdir.

Denetleyicinin parçaları reaktiftir: `values`, `errors` ve `touched` depodur (JSX'te `form.values.email` okuyun, yalnız o metin
güncellenir); `dirty()`, `valid()`, `submitting()`, `submitError()` ve `submitCount()` erişimcilerdir.

- **Doğrulama** `validateOn`'u izler: `"blur"` (varsayılan) alan odağı kaybedince, `"change"` her düzenlemede, `"submit"`
  yalnız gönderimde doğrular. Mod ne olursa olsun, ilk gönderim denemesinden sonra ve zaten hata gösteren alan için düzenleme
  hemen doğrulanır; hata düzelir düzelmez kaybolur.
- **`submit(e?)`** olayın varsayılanını engeller, biri çalışırken ikinci çağrıyı yok sayar, her şeyi doğrular, tüm alanları
  dokunulmuş işaretler, ilk geçersiz alana odaklanıp kaydırır (ve `onInvalid(errors)` çağırır); aksi halde `onSubmit(values,
  form)`'u **etkin** alanların **dönüştürülmüş** değerleriyle çağırır (sayılar sayıdır; `when` ile gizlenen alanlar dışarıda
  kalır). İşleyicinin sonucuna, hiçbir şey döndürmediyse `true`'ya, engellendiyse ya da başarısız olduysa `false`'a çözülür.
  Çalışırken `submitting()` doğrudur; başarıdan sonra gönderilen değerler yeni taban olur, böylece `dirty()` yine yanlıştır.
- **Sunucu hataları**: `onSubmit`'ten `{ fieldErrors: { email: "Already taken" } }` fırlatın; bilinen alanlar mesajını alır ve
  odaklanır, diğerleri `submitError()`'a gider. Fırlatılan başka her hata `submitError()` metni olur. `CANCELLED` fırlatmak
  sessizce bitirir.
- `reset(v?)` tabanı geri yükler ya da `v`'den baştan başlar; `set`, `get`, `blur`, `validate(name?)`, `setErrors`,
  `clearErrors`, `focus(name)` adlarının dediğini yapar; `register(name)` düz bir `<input>` için prop'lar döndürür.

## Parametreler

- `schema` — bir şema ya da tanım.
- `initial` — değerler ya da onları döndüren fonksiyon; yalnız varsayılanlar için `null` / verilmez.
- `opts` — `onSubmit(values, form)`, `validateOn`, `onChange(name, value, values)` ve `onInvalid(errors)`.

## Dönüş değeri

Bir `FormController<V>` (üyeleri yukarıda).

## Örnek

```tsx
import { useForm, renderFields, Button, Alert } from "march/ui";

export function ProfileEditor(props: { user: { name: string; email: string }; save(v: { name: string; email: string }): Promise<void> }) {
  const form = useForm(
    { name: { type: "text", required: true }, email: { type: "email", required: true } },
    props.user,
    { validateOn: "blur", onSubmit: (values) => props.save(values as { name: string; email: string }) },
  );

  return <form on:submit={(e: Event) => form.submit(e)} novalidate>
    {renderFields(form)}
    {() => form.submitError() && <Alert tone="danger">{form.submitError()}</Alert>}
    <Button type="submit" variant="primary" loading={() => form.submitting()} disabled={() => !form.dirty()}>
      Save changes
    </Button>
    <Button on:click={() => form.reset()}>Discard</Button>
  </form>;
}
```

## Sık yapılan hatalar

- `useForm`'u yeniden çalışan bir etki ya da dal içinde çağırmak: her seferinde yeni form üretir; bileşen gövdesinde bir kez
  çağırın.
- `values`'u parçalamak (`const { email } = form.values`): değeri dondurur; kullanıldığı yerde `form.values.email` okuyun.
- Düğmeye `type="submit"` koyup tıklama işleyicisinde ayrıca `form.submit()` çağırmak: form iki kez gönderilir.
- `validateOn: "submit"`'in gönderimden önce hiç doğrulamayacağını sanmak: ilk denemeden sonra hatalar yine canlı güncellenir.
