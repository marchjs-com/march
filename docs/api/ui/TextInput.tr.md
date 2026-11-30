`TextInput`, March'ın tek satırlık metin alanıdır: bir ad, bir başlık, bir arama sözcüğü, bir kod. Temanın
çerçevesi, odak halkası ve hata görünümüyle gerçek bir `<input>` çizer ve kendini formun geri kalanına bağlar: bir
`<Field>` içindeyken alanın id'sini, etiketini, ipucunu ve hatasını alır; tek başına kullanıldığında kendi hata
satırını gösterebilir. Ona bir değer verirsin (çoğunlukla `bind:value` ile) ve yazılan metni aynı sinyalden okursun.
`mask` ile yazarken biçimlendirme de yapar (telefon, kart numarası, IBAN, tarih, para); tuş işleme kodu yazmazsın.

## Ne zaman kullanılır

- Tek satırlık serbest metin: **TextInput**.
- E-posta ya da web adresi: **EmailInput** / **UrlInput** (doğru klavye, otomatik doldurma ve kırpma ile aynı denetim).
- Parola: **PasswordInput** (göster / gizle düğmesi, `current-password` otomatik doldurma).
- Birden çok satır (açıklama, JSON): **Textarea**.
- Artırma düğmeli, min / max'lı, yerel ayraçlı sayı: **NumberInput**; telefon numarası: **PhoneInput**.
- Bir listeyi gecikmeli süzme, temizle düğmesi ve "/" kısayolu: **SearchBox**.
- Yazarken bilinen bir listeden seçmek: **Combobox**.

## Nasıl çalışır

Bileşen bir kez çalışır ve girdiyi (ya da onu saran öğeyi) döndürür. Değer modeli March'ın her yolunu kabul eder:
`bind:value={$name}` (iki yönlü), `value` olarak verilen bir sinyal, canlı bir `value` ile `onChange`, ya da düz bir
başlangıç `value`'su (denetimsiz). Her tuş vuruşu yeni metni yazar ve `onChange(text)` onunla çağrılır. Değer dışarıdan
değişince girdi yalnızca metni farklıysa güncellenir; imleç yerinden oynamaz.

- `transform(v)`, yazılan metni değer olmadan önce dönüştürür (`(v) => v.toUpperCase()`). `mask` varken kullanılmaz
  (değeri orada maske belirler).
- `prefix` / `suffix` girdiyi bir `span.m-affix` ile sarar ve aynı çerçevenin içine metin ya da düğüm çizer ("₺", "kg",
  bir ikon). Bu durumda `class` girdiye değil, bu sarmalayıcıya gider.
- `<Field>` içinde id, `aria-invalid` ve `aria-describedby` alandan gelir. Alan yoksa `error` ver: metni varken girdi
  geçersizdir ve metin altında `role="alert"` bir satırda, `aria-describedby` ile bağlı olarak görünür. `errorSpace`
  bu satır boşken de yüksekliğini korur; hata çıkınca sayfa kaymaz.
- `mask`, maske kodunu (march/mask) ilk maskeli TextInput oluşturulduğunda yükler; düz girdiler onu hiç indirmez.
  İmleç ayraçların üzerinde yerinde kalır, yapıştırma ve Android klavyeleri çalışır, maskenin kendi hataları (geçersiz
  kart numarası, olmayan bir tarih) girdiyi geçersiz işaretler.

## Prop'lar

- `value` / `bind:value` — metin, `string`, varsayılan `""`. `mask` ile `maskValue`'ya bak.
- `onChange` — `(text) => void`, her değişiklikte çağrılır.
- `type` — girdi türü, varsayılan `"text"` (`"search"`, `"tel"`…).
- `placeholder`, `autocomplete`, `inputmode`, `maxLength` / `minLength`, `spellcheck`, `autofocus`, `readonly` —
  `<input>`'a geçer; `placeholder` ve `readonly` canlı olabilir.
- `prefix` / `suffix` — çerçevenin içinde metnin önünde / arkasında metin ya da düğüm.
- `transform` — `(v) => string`, yazılan metni dönüştürür (`mask` ile yok sayılır).
- `error` — `string | null` ya da erişimci: `<Field>` olmadan girdinin kendi hata metni. Hata yokken `null` ya da `""`
  ver. `errorSpace` — `true` hata satırının yüksekliğini ayırır.
- `onKeyDown`, `onPaste` — girdinin işleyicileri; `onPaste` içinde `preventDefault()` yapıştırılan metni almaz.
- `ref` — `(el) => void`, `<input>` öğesiyle çağrılır.
- `mask` — desen (`"(999) 999 99 99"`: `9` rakam, `a` harf, `A` büyük harf, `*` ikisi de, `[ ]` isteğe bağlı, `{n,m}`
  tekrar), ayraç ve RegExp dizisi, hazır maske (`cardNumber()`, `iban()`, `date()`, `money()`) ya da bir işlev.
- `maskValue` — değerin ne tuttuğu: `"raw"` (varsayılan, `"5551234567"`), `"masked"` (`"(555) 123 45 67"`) ya da
  `"parsed"` (sayı, ISO tarih).
- `maskPlaceholder` — `"lazy"` (varsayılan), `"eager"` (`(___) ___ __ __`), `"ghost"`, `"none"`.
- `maskMotion`, `maskDone`, `maskHint`, `maskLabels` — maskenin animasyonları, tamamlanan değerin onay işareti, ekran
  okuyucu için biçim ipucu ve "Complete" duyurusu; her biri kapatılabilir ya da değiştirilebilir.
- `onMaskState(state)` / `onComplete(state)` — her değişiklikte / değer her tamamlandığında
  `{ text, raw, complete, error, value, name }` (`name`: kart türü, ülke).
- Ortak denetim prop'ları: `id`, `name`, `disabled`, `required`, `invalid`, `describedby`, `aria-label`, `onFocus`,
  `onBlur`, `class`.

## Olaylar

Her değişiklikte `onChange(text)`, ayrıca `onKeyDown(e)`, `onPaste(e)`, `onFocus(e)`, `onBlur(e)`; maskeyle
`onMaskState` ve `onComplete`. Enter'ı TextInput işlemez: bir `<form>` içinde tarayıcı formu gönderir.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { Icon, search } from "march/icons";
import { iban } from "march/mask/presets";

function BillingForm() {
  let $company = "";
  let $code = "";
  let $iban = "";
  // a standalone input shows its own error line
  const $codeError = $code && !/^[A-Z]{3}\d{3}$/.test($code) ? "Use three letters and three digits" : null;
  return <div>
    <Field label="Company"><TextInput bind:value={$company} prefix={<Icon of={search} />} /></Field>
    <TextInput bind:value={$code} aria-label="Coupon" transform={(v) => v.toUpperCase()}
      error={$codeError} errorSpace maxLength={6} />
    {/* formats while typing; the value stays the raw characters */}
    <Field label="IBAN"><TextInput bind:value={$iban} mask={iban()} /></Field>
  </div>;
}
```

## Erişilebilirlik ve klavye

Yerel bir `<input>`'tur: adını Field'ının `<label for>`'undan ya da `aria-label`'dan alır; hatalar `aria-invalid` ve
`aria-describedby` ile bağlanır. Önek ve sonek girdinin yanındaki düz metindir. Maskeyle ekran okuyucu her tuşu değil,
biçim ipucunu, hataları ve tamamlanmayı duyar; geri al / yinele çalışmaya devam eder.

## Sık yapılan hatalar

- Sinyali bir kez okumak: `value={$name.peek()}` değişiklikleri izlemez; `bind:value={$name}` kullan.
- `bind:` ya da `onChange` olmadan `value={$name}` vermek: girdi metni gösterir ama sinyalin hiç yazılmaz.
- Maskeli girdide `transform`'un çalışmasını beklemek: `mask` varken değeri maske biçimlendirir.
- Önekli bir TextInput'a `class` verip onu girdi gibi biçimlemek: orada sınıf sarmalayıcıdadır.
- Hem Field'a hem girdiye `error` vermek: Field içindeyken hatayı Field göstersin.
