`CodeInput`, kullanıcının SMS ya da e-postayla gelen tek kullanımlık kodu, bir PIN'i ya da kısa bir davet kodunu her
kutuya bir karakter olacak biçimde yazdığı küçük kutular satırıdır. Bu kutuların gerçekte ihtiyaç duyduğu her şeyi
halleder: yazdıkça imleç sonraki kutuya atlar, Backspace geri gider, yapıştırılan ya da otomatik doldurulan kod tüm
kutulara dağılır, ait olmayan karakterler (sayısal bir kodda harf) reddedilir ve son kutu dolunca `onComplete` bir kez
çalışır; böylece gönder düğmesi olmadan doğrulayabilirsin. Değer düz bir metindir (`"482913"`).

## Ne zaman kullanılır

- Sabit uzunlukta bir doğrulama kodu, PIN ya da eşleştirme kodu: **CodeInput**.
- Parola ya da uzunluğu belli olmayan bir kod: **PasswordInput** ya da **TextInput**.
- Kalıbı olan serbest bir değer (IBAN, telefon numarası): maskeli **TextInput** ya da **PhoneInput**.

## Nasıl çalışır

Bileşen bir kez çalışır ve `<div role="group" dir="ltr">` içine `length` adet yerel `<input>` kutusu çizer (kodlar her
dilde soldan sağa okunur). İçerideki bir sinyal her kutu için bir karakter tutar; bağladığın değer bu karakterlerin
birleşimidir.

- **Yazma.** Her kutu en fazla bir karakter tutar. Yazılan karakter `march/mask` ile temizlenir (Arapça-Hint ya da tam
  genişlik gibi başka klavyelerin rakamları 0–9 olur; harfler uygulamanın dilinde büyük harfe çevrilir, Türkçede `i` →
  `İ`), yazılır, kısa bir "zıplama" alır ve odak sonraki kutuya geçer. Dolu bir kutunun üstüne yazmak onu değiştirir.
- **Yapıştırma ve otomatik doldurma.** Herhangi bir kutuya yapıştırmak o kutudan başlayarak doldurur; kod uzunluğunda
  (ya da daha uzun) bir metin ilk kutudan başlar; fazla karakterler kesilir. İlk kutuda
  `autocomplete="one-time-code"` vardır; iOS ve Android SMS'teki kodu önerir.
- **Tuşlar.** Boş bir kutuda Backspace bir önceki kutuyu siler ve oraya geçer; ← → kutular arasında gezinir; bir kutuya
  odaklanmak karakterini seçer.
- **Tamamlanma.** Tüm kutular dolunca `onComplete(code)` o kod için bir kez çalışır; kod değişip yeniden tamamlanınca
  tekrar çalışır.
- **Dışarıdan değişiklik.** Bağlı değeri ayarlamak (ör. başarısız denemeden sonra `""`) kutuları yeniden doldurur.
- `length`, `pattern`, `uppercase`, `groups`, `separator` ve `colors` bileşen oluşturulurken bir kez okunur.

## Prop'lar

- `value` / `bind:value` — metin olarak kod. Varsayılan `""`.
- `length` — kutu sayısı, 3–12 arasına sıkıştırılır. Varsayılan `6`.
- `pattern` — `"numeric"` (varsayılan: rakamlar, sayısal tuş takımı, `pattern="[0-9]*"`), `"alpha"` (yalnız harf) ya da
  `"alphanumeric"`.
- `uppercase` — harfleri büyük harfe çevirir. Kalıp sayısal değilse varsayılan `true`.
- `groups` — ayraçlı görsel gruplar: `[3, 3]` → `123 – 456`; bir sayı grup başına kutu sayısıdır (altı kutuda `3`,
  `[3, 3]` demektir). Yalnızca görünüm değişir, değer asla.
- `separator` — gruplar arasındaki işaret: `false` yalnızca boşluğu bırakır; düğüm, metin ya da `() => node` çizgi
  yerine geçer.
- `mask` — karakterleri gizler (kutular `type="password"` olur), PIN'ler için; "göster" düğmesi için erişimci olabilir.
- `colors` — `"single"` (vurgu rengi ya da `m:color`), `"brand"` (sırayla dört HADİ rengi), `"palette"` (temanın
  kategorik renkleri) ya da kendi renk belirteçleri listen. HADİ teması varsayılan olarak `"brand"` kullanır.
- `font` — `"display"` (temanın display yazı tipi), `"mono"` ya da `"body"`.
- `size` — `"sm"`, `"md"` (varsayılan), `"lg"`. Dar ekranlarda kutular taşmak yerine küçülür.
- `variant` — `"outline"` (varsayılan), `"filled"` ya da `"underline"`.
- `animate` — `true` (varsayılan; azaltılmış harekette atlanır), `false`, ya da kendi hareketin için `(box) => void`.
- `boxLabel(position, length)` — her kutunun erişilebilir adı. Varsayılan "Character 2 of 6".
- `autofocus` — açılışta ilk kutuya odaklanır.
- `onComplete(code)` — tüm kutular dolunca bir kez çağrılır.
- `disabled`, `readonly`, `required`, `invalid`, `name`, `aria-label`, `labelledby`, `describedby`, `id`, `onBlur`,
  `class` — ortak denetim prop'ları: `disabled` / `readonly` / `required` / `invalid` / `onBlur` her kutuya, etiket
  (`aria-label`, `labelledby`) ve açıklama gruba gider; `name` ise tüm kodu yerel forma taşıyan gizli bir girdiye.

## Olaylar

Her değişimde `onChange(code)` (eksikken de), dolunca `onComplete(code)`, her kutudan `onBlur`.

## Örnek

```tsx
import { CodeInput } from "march/ui";
import { Field } from "march/forms";

function VerifyPhone(props: { check: (code: string) => Promise<boolean> }) {
  let $code = "";
  let $wrong = false;
  let $busy = false;
  const verify = async (code: string) => {
    $busy = true;
    const ok = await props.check(code);
    $busy = false;
    // a wrong code: mark the field and empty the boxes for a new try
    if (!ok) { $wrong = true; $code = ""; }
  };
  return <Field label="Code we sent you" group error={$wrong ? "That code did not match" : null}>
    <CodeInput bind:value={$code} length={6} groups={[3, 3]} autofocus
      invalid={$wrong} disabled={$busy}
      onChange={() => { $wrong = false; }} onComplete={verify} />
  </Field>;
}
```

## Erişilebilirlik ve klavye

Kutular, çevreleyen `Field`'ın adlandırdığı bir `role="group"` oluşturur; her kutunun kendi adı vardır ("Character 2 of
6"; başka diller için `boxLabel` ile değiştir). Her kutu Tab sırasındaki yerel bir girdidir; ekran okuyucu kullananlar
← → kadar Tab ile de gezinebilir. `invalid` her kutuya `aria-invalid` yazar. Sayısal kalıpta telefonlar sayısal tuş
takımını gösterir ve ilk kutu işletim sisteminin tek kullanımlık kod önerisini kabul eder.

## Sık yapılan hatalar

- Doğrulamayı `onChange` içinde yapmak: her karakterde çalışır. `onComplete` kullan.
- Her kutunun `name` ile gönderilmesini beklemek: kutularda `name` yoktur. `name` verilince gizli bir girdi birleşik
  kodu taşır; `FormData`'da şimdiye kadar yazılan karakterlerle tek bir alan olur.
- Oluşturduktan sonra `length` ya da `groups` değiştirmek: bir kez okunurlar; yeni bir CodeInput çiz.
- Kodu sayı olarak saklamak: `"012345"` baştaki sıfırını kaybeder. Metin olarak tut.
