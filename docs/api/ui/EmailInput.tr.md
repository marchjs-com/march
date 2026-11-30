`EmailInput`, e-posta adresleri için hazırlanmış bir `TextInput`'tur. Aynı tek satırlık `<input>`'u aynı değer
modeli, Field bağlantısı, önek / sonek ve hata satırıyla çizer; e-posta alanında kolayca unutulan dört ayrıntıyı da
sabitler: `type="email"`, telefonda e-posta klavyesi (`inputmode="email"`, `@` tuşuyla), tarayıcının kullanıcının
adresini otomatik doldurması (`autocomplete="email"`) ve kırpma; böylece başa ya da sona yazılan veya yapıştırılan bir
boşluk değerine hiç ulaşmaz.

## Ne zaman kullanılır

- Tek bir e-posta adresi tutan alan (kayıt, davet, iletişim formu): **EmailInput**.
- Birden çok adres (birkaç alıcı): dizi tutan **ListEditor** ya da `allowCustom`'lı **MultiSelect**; EmailInput tek
  bir metin tutar.
- Bilinen kişiler arasından seçilen adres: `search`'lü **Combobox**.
- Adres olmayan her şey: düz **TextInput**.

## Nasıl çalışır

`EmailInput(props)`, dört prop'u sabitlenmiş bir prop görünümüyle `TextInput`'u çağırır: `type` her zaman `"email"`,
`inputmode` her zaman `"email"`, `autocomplete` seninki ya da `"email"`, `transform` her zaman `(v) => v.trim()`. Diğer
tüm prop'lar değişmeden geçer ve canlı kalır (`bind:value` dahil). Bu yüzden TextInput sayfasındaki her şey geçerlidir:
değer her tuş vuruşunda (kırpılmış olarak) yazılır, `onChange(text)` çağrılır, girdi dışarıdan imleci kaydırmadan
güncellenir, `<Field>` içinde id, etiket ve hata alandan gelir.

Adresi doğrulamaz. `type="email"` tarayıcının yerel form kontrolünde geçersiz adresi işaretlemesini sağlar ama değer
yazıldığı gibi kaydedilir. Adresi form şemanda (`march/schema`'da `{ type: "email" }`) denetle ya da `error`'u kendin
ver.

## Prop'lar

**TextInput**'un tüm prop'ları, şu farklarla:

- `type`, `inputmode` — `"email"` olarak sabittir; verdiğin değerler yok sayılır.
- `autocomplete` — varsayılan `"email"`. Kullanıcının kendi adresi olmayan bir alanda (davet formu) `"off"`, kullanıcı
  adı e-posta olan bir giriş formunda `"username"` ver.
- `transform` — kırpmaya sabittir; kendi `transform`'un onunla değiştirilir.
- `value` / `bind:value` (`string`, varsayılan `""`), `placeholder`, `prefix` / `suffix`, `error`, `errorSpace`,
  `maxLength`, `readonly`, `disabled`, `required`, `invalid`, `aria-label`, `class`, `ref`, `onKeyDown`, `onPaste`,
  `onFocus`, `onBlur` — TextInput'taki gibi.
- `mask` — kabul edilir ama maske kırpmanın yerine geçer (TextInput maskeyle `transform`'u atlar); bu durum için
  `march/mask/presets`'te `email()` hazır maskesi vardır.

## Olaylar

Her değişiklikte kırpılmış metinle `onChange(text)`; ayrıca `onKeyDown`, `onPaste`, `onFocus`, `onBlur`.

## Örnek

```tsx
import { EmailInput, Field, Button } from "march/ui";
import { Icon, mail } from "march/icons";

function InviteForm(props: { invite: (email: string) => Promise<void> }) {
  let $email = "";
  let $sent = false;
  // a very small check; real validation belongs in the form schema
  const $error = $email && !$email.includes("@") ? "Enter an e-mail address" : null;
  return <div>
    <Field label="Colleague's e-mail" error={$error}>
      {/* not the user's own address: switch the browser's autofill off */}
      <EmailInput bind:value={$email} autocomplete="off" placeholder="name@company.com" prefix={<Icon of={mail} />} />
    </Field>
    <Button variant="primary" disabled={!$email || !!$error}
      on:click={async () => { await props.invite($email); $sent = true; }}>Send invite</Button>
  </div>;
}
```

## Erişilebilirlik ve klavye

TextInput ile aynı: Field'ının `<label for>`'u ya da `aria-label` ile adlandırılan yerel bir `<input type="email">`;
hatalar `aria-invalid` ve `aria-describedby` ile bağlanır. Telefonlar e-posta klavyesini açar; parola yöneticileri
alanı `autocomplete="email"`'den tanır.

## Sık yapılan hatalar

- EmailInput'un yanlış adresi reddetmesini beklemek: yalnızca kırpar; şemada doğrula ya da `error` ver.
- `transform={(v) => v.toLowerCase()}` vermek: kırpmayla değiştirilir; değeri kaydettiğin yerde küçült.
- Başkasının adresi için olan alanda `autocomplete="email"`'i bırakmak: tarayıcı kullanıcının kendi adresini önerir.
- Virgülle ayrılmış birden çok adres için kullanmak: listeyi ListEditor ya da MultiSelect ile tut.
