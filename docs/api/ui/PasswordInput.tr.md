`PasswordInput`, parola ya da kişinin yazdığı başka bir gizli bilgi (PIN, API anahtarı) için alandır. Sonunda küçük
bir göz düğmesi olan yerel bir `<input type="password">` çizer: düğmeye basmak yazılan karakterleri gösterir, kişi
onları kontrol eder; yeniden basmak gizler. Parola yöneticilerinin ve tarayıcıların dayandığı ayrıntıları da ayarlar:
varsayılan olarak `autocomplete="current-password"` ve kapalı yazım denetimi; gizli bilgi hiçbir yazım servisine
gitmez.

## Ne zaman kullanılır

- Giriş, kayıt, parola değiştirme, parola doğrulama: **PasswordInput**.
- Sabit uzunlukta tek kullanımlık kod (SMS'ten ya da doğrulama uygulamasından 6 rakam): **CodeInput**.
- Bir kez gösterip kişinin kopyaladığı gizli bilgi (yeni oluşturulan bir API anahtarı): girdi değil, kopyala düğmeli
  salt okunur bir metin.
- Diğer her tek satırlık metin: **TextInput**.

## Nasıl çalışır

Bileşen bir kez çalışır ve girdiyi ve aç/kapa düğmesini içeren bir `span.m-affix.m-password` döndürür.

- Değer modeli her March denetimindeki gibidir: `bind:value`, `value` olarak bir sinyal, `value` + `onChange` ya da
  denetimsiz bir başlangıç değeri. Her tuş vuruşu metni yazar; dışarıdan gelen değişiklik imleci kaydırmadan girdiyi
  günceller.
- Yerel bir sinyal "gösteriliyor" durumunu tutar. Girdinin `type`'ı onu izler (gösterilirken `"text"`, gizliyken
  `"password"`); düğmenin ikonu, adı ve basılı durumu da onu izler. Her değişimde `onToggle(shown)` çağrılır.
- Aç/kapa düğmesi varsayılan olarak bir göz `IconButton`'ıdır (dar ve her dilde aynı). `toggle="text"` onu "Show" /
  "Hide" sözcüklü hayalet bir `Button`'a çevirir; `(shown) => node` işlevi kendi içeriğini çizer; `false` düğmeyi
  kaldırır. `toggle` olmadan `labels.show` / `labels.hide` vermek de metin düğmesine geçirir.
- Bir `<Field>` içinde girdi, diğer denetimler gibi alanın id'sini, etiketini, ipucunu ve hatasını alır. `disabled`
  hem girdiyi hem düğmeyi devre dışı bırakır.

## Prop'lar

- `value` / `bind:value` — `string`, varsayılan `""`; her tuş vuruşunda `onChange(text)`.
- `autocomplete` — varsayılan `"current-password"`. Kayıt ve parola değiştirme formlarında `"new-password"` kullan;
  parola yöneticileri yeni bir parola üretip kaydetmeyi önersin. Hesap parolası olmayan gizli bilgiler için `"off"`.
- `toggle` — `"icon"` / `true` (varsayılan göz), `"text"`, `(shown) => node` ya da `false`.
- `labels` — `{ show, hide, showPassword, hidePassword }`: metin düğmesinin sözleri ("Show" / "Hide") ve düğmenin
  erişilebilir adı ile ipucu ("Show password" / "Hide password").
- `onToggle` — `(shown) => void`.
- `placeholder`, `maxLength`, `minLength`, `autofocus`, `readonly` — girdiye geçer.
- Ortak denetim prop'ları: `id`, `name`, `disabled`, `required`, `invalid`, `describedby`, `aria-label`, `onFocus`,
  `onBlur`, `class` (sarmalayıcıya).

## Olaylar

Her tuş vuruşunda `onChange(text)`, kişi parolayı gösterince ya da gizleyince `onToggle(shown)`; girdiden `onFocus` ve
`onBlur`.

## Örnek

```tsx
import { PasswordInput, Field, Button } from "march/ui";

function SignUpPassword(props: { submit: (pw: string) => void }) {
  let $pw = "";
  let $again = "";
  const $short = $pw.length > 0 && $pw.length < 10;
  const $mismatch = $again.length > 0 && $again !== $pw;
  return <form on:submit|prevent={() => props.submit($pw)}>
    <Field label="New password" help="At least 10 characters" error={$short ? "Too short" : null}>
      {/* new-password: the password manager offers to generate one */}
      <PasswordInput bind:value={$pw} autocomplete="new-password" minLength={10} />
    </Field>
    <Field label="Repeat password" error={$mismatch ? "The passwords differ" : null}>
      <PasswordInput bind:value={$again} autocomplete="new-password" toggle={false} />
    </Field>
    <Button type="submit" variant="primary" disabled={$short || $mismatch || !$pw}>Create account</Button>
  </form>;
}
```

## Erişilebilirlik ve klavye

Girdi, Field'ı tarafından adlandırılan yerel bir parola alanıdır. Aç/kapa düğmesi Tab ile ulaşılan gerçek bir
düğmedir; `aria-pressed` taşır ve adı basınca ne olacağını söyler (önce "Show password", sonra "Hide password");
Enter ya da Boşluk onu çevirir. Yazım denetimi kapalıdır.

## Sık yapılan hatalar

- Kayıt formunda `"current-password"`'ı bırakmak: parola yöneticileri yeni parola yerine eskisini önerir.
- Düğmeyi her yerde kaldırmak (`toggle={false}`): kişiler daha çok yazım hatası yapar; en azından ilk alanda tut.
- "Beni hatırla" için bağlı sinyali düz metin olarak günlüğe yazmak ya da saklamak: parolayı yalnızca isteğin ihtiyacı
  kadar tut.
- Bir kuralı `maxLength` ile uygulamak: yapıştırılan parolaları sessizce keser; uzunluğu denetle ve hata göster.
