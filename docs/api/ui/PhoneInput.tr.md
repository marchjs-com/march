`PhoneInput` telefon numarası alanıdır. Kişi yazarken rakamlar numaranın ülkesinin biçiminde gruplanır (Türkiye'de
`(532) 111 22 33`, Birleşik Krallık'ta `7700 900123`), ama sana gelen değer her zaman `+` ve rakamlardan oluşan tek bir
standart metindir (`"+905321112233"`): saklamaya, karşılaştırmaya ya da bir SMS servisine göndermeye hazır.
Yapıştırılan numaralar her yaygın biçimde (`+44 …`, `0044 …`, `0…`) doğru okunur. `march/mask`'in `phone()` maskesini
kullanan bir `TextInput`'tur; imleç davranışı, hata satırı ve Field bağlantısı oradakiyle aynıdır.

## Ne zaman kullanılır

- Her telefon numarası alanı (kayıt, teslimat iletişimi, iki adımlı doğrulama kurulumu): **PhoneInput**.
- Alandan geçmeyen numaraları temizlemek (içe aktarma, bir API): **normalizePhone**.
- Yalnız sabit `0 (5xx)` düzenli bir Türkiye cep numarası: `march/mask/presets`'teki `phoneTR()` ile bir TextInput.
- Yalnızca rakama benzeyen bir şey (sipariş kodu, PIN): desen maskeli bir TextInput ya da **CodeInput**.

## Nasıl çalışır

Bileşen `type="tel"`, `inputmode="tel"`, bir `phone({ country })` maskesi ve `maskValue="parsed"` ile bir TextInput
kurar.

- **`country` ile** — telefon kodu (`"+44"`) ya da ISO kodu (`"GB"`) — telefon kodu çerçevenin içinde sabit bir önek
  olarak görünür, kişi ulusal numarayı yazar, değer telefon kodu ile bu numaradır. Başa yazılan ya da yapıştırılan
  şehir içi `0` atılır; ülke kodunu zaten taşıyan yapıştırılmış bir numarada kod iki kez eklenmez. ISO koduyla önek,
  ülke tablosu yüklenene kadar `+`, sonra kodun kendisini (`+44`) gösterir.
- **`country` olmadan** numara uluslararasıdır: kişi `+` ve telefon kodunu yazar, gruplama o kodun ait olduğu ülkeyi
  izler. `onMaskState` bu ülkeyi `name` olarak bildirir (`"GB"`); bir bayrak gösterebilir ya da ülkeye göre
  doğrulayabilirsin.
- Ülke biçimleri ilk kullanımda yüklenen ayrı, küçük bir parçadır; gelene kadar rakamlar genel biçimde gruplanır, sonra
  yeniden biçimlendirilir.
- Ülkenin biçimi dolunca numara tamamlanmış sayılır. `<Field>` olmadan, kişi alandan eksik bir numarayla çıkınca girdinin
  altında "Enter a valid phone number" görünür ve girdi geçersiz işaretlenir; bir Form içinde şema karar verir.

## Prop'lar

- `value` / `bind:value` — `string`, `"+"` ve rakamlar; varsayılan `""`. Her değişiklikte `onChange(value)`.
- `country` — `"+90"`, `"90"` ya da `"TR"`; verilmezse numara uluslararasıdır.
- `placeholder` — senin metnin; `maskPlaceholder="eager"` ile şablonun kendisi görünür.
- `autocomplete` — `country` ile varsayılan `"tel-national"`, olmadan `"tel"`.
- `prefix` / `suffix` — `country` yokken kullanılır (ülke varken önek telefon kodudur).
- `maskPlaceholder` — `"lazy"` (varsayılan), `"eager"` (`(___) ___ __ __`) ya da `"ghost"`.
- `maskMotion` — maskenin küçük animasyonları; `false` kapatır.
- `maskDone` — tamamlanan numaranın onay işareti; `false` gizler.
- `onMaskState` — `{ text, raw, complete, error, value, name }` ile `(state) => void`.
- Ortak denetim prop'ları: `id`, `name`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `onFocus`,
  `onBlur`, `class` (ayrıca TextInput'taki gibi `error`, `errorSpace`, `onComplete`).

## Olaylar

Standart numarayla `onChange(value)`; her değişiklikte `onMaskState(state)`; numara her tamamlandığında
`onComplete(state)`.

## Örnek

```tsx
import { PhoneInput, Field } from "march/ui";

function ContactStep() {
  let $phone = "";
  let $intl = "";
  let $region = "";
  return <div>
    {/* national: the person types "0532 111 22 33", the value is "+905321112233" */}
    <Field label="Mobile number"><PhoneInput bind:value={$phone} country="TR" /></Field>
    {/* international: the country follows the calling code typed */}
    <Field label="Office line" help={$region ? `Country: ${$region}` : "Start with + and the country code"}>
      <PhoneInput bind:value={$intl} maskPlaceholder="ghost" onMaskState={(s) => { $region = s.name ?? ""; }} />
    </Field>
  </div>;
}
```

## Erişilebilirlik ve klavye

`type="tel"` ve `inputmode="tel"` mobilde telefon tuş takımını açar. Telefon kodu öneki alanla birlikte okunan düz
metindir. Biçim ipucu `aria-describedby` ile bağlıdır; ekran okuyucu her rakamı değil, tamamlanmayı ve hataları duyar.
Numaralar sağdan sola sayfalarda da her zaman soldan sağa okunur. Geri al ve yinele çalışmaya devam eder.

## Sık yapılan hatalar

- Görüneni saklamak: alan `(532) 111 22 33` gösterir ama `value` `+905321112233`'tür; değeri sakla.
- Kaydetmeden önce değeri yeniden biçimlendirmek: zaten standarttır; yalnız gösterim için biçimlendir.
- Tam bir geçerlilik denetimi beklemek: alan biçim uzunluğunu denetler, numaranın kullanımda olup olmadığını değil.
- PhoneInput kabul ediyor diye `normalizePhone`'a ISO kodu vermek: işlev telefon kodunu ister.
