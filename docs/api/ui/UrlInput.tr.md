`UrlInput`, web adresleri için hazırlanmış bir `TextInput`'tur: bir web sitesi, bir profil bağlantısı, bir webhook
adresi. Aynı tek satırlık `<input>`'u aynı değer modeli, Field bağlantısı, önek / sonek ve hata satırıyla çizer ve bir
URL alanının ihtiyacını ayarlar: `type="url"`, telefonda URL klavyesi (`inputmode="url"`, `/` ve `.com` tuşlarıyla),
kişinin beklenen biçimi görmesi için yer tutucu olarak `"https://"` ve kırpma; yapıştırılan bir bağlantının
çevresindeki boşluklar değerine hiç ulaşmaz.

## Ne zaman kullanılır

- Tek bir web adresi tutan alan: **UrlInput**.
- Uygulamanın kendi içinden, listeden seçilen bir yol: yollar üzerinde **Select** ya da **Combobox**.
- Bir bağlantı listesi: **ListEditor** (metin dizisi).
- Yazarken denetlenmesi gereken adres (şema zorunlu, biçim gösterilir): `march/mask/presets`'teki `webUrl()`
  maskesiyle bir TextInput.

## Nasıl çalışır

`UrlInput(props)`, `type` ve `inputmode`'un her zaman `"url"`, `placeholder`'ın seninki ya da `"https://"`,
`transform`'un her zaman `(v) => v.trim()` olduğu bir prop görünümüyle `TextInput`'u çağırır. Diğer her şey geçer ve
canlı kalır; yani TextInput'un davranışı geçerlidir: değer her tuş vuruşunda (kırpılmış) yazılır, `onChange(text)`
çağrılır, dışarıdan gelen değişiklik imleci kaydırmadan girdiyi günceller, `<Field>` içinde etiket, id ve hata alandan
gelir. EmailInput'tan farklı olarak `autocomplete` vermez; tarayıcının kayıtlı adresleri önermesini istiyorsan
(`"url"`) kendin ver.

Yer tutucu yalnızca bir ipucudur. UrlInput yazılanın başına `https://` eklemez ve adresi doğrulamaz: `example.com`
olduğu gibi `example.com` kaydedilir. Kaydettiğin yerde düzelt ya da şemayla (`march/schema`'da `{ type: "url" }`)
veya `webUrl()` maskesiyle doğrula.

## Prop'lar

**TextInput**'un tüm prop'ları, şu farklarla:

- `type`, `inputmode` — `"url"` olarak sabittir.
- `placeholder` — varsayılan `"https://"`; kendi metnini (`"https://siten.com"`) ya da hiç olmaması için `""` ver.
- `transform` — kırpmaya sabittir; kendi işlevin onunla değiştirilir.
- `autocomplete` — varsayılan olarak verilmez (TextInput'un davranışı).
- `value` / `bind:value` (`string`, varsayılan `""`), `prefix` / `suffix`, `error`, `errorSpace`, `maxLength`,
  `readonly`, `disabled`, `required`, `invalid`, `aria-label`, `class`, `ref`, `onKeyDown`, `onPaste`, `onFocus`,
  `onBlur` — TextInput'taki gibi.

## Olaylar

Her değişiklikte kırpılmış metinle `onChange(text)`; `onKeyDown`, `onPaste`, `onFocus`, `onBlur`.

## Örnek

```tsx
import { UrlInput, Field } from "march/ui";
import { Icon, link } from "march/icons";

function ProfileLinks(props: { save: (site: string) => void }) {
  let $site = "";
  // add the scheme when the person typed a bare domain
  const normalise = (v: string) => (v && !/^[a-z][a-z0-9+.-]*:/i.test(v) ? `https://${v}` : v);
  return <Field label="Website" help="Shown on your public profile">
    <UrlInput bind:value={$site} prefix={<Icon of={link} />}
      onBlur={() => { $site = normalise($site); props.save($site); }} />
  </Field>;
}
```

## Erişilebilirlik ve klavye

Field'ı ya da `aria-label` ile adlandırılan yerel bir `<input type="url">`; hatalar `aria-invalid` ve
`aria-describedby` ile bağlanır. Yer tutucu bir etiket değildir: her zaman Field etiketi ya da `aria-label` ver; tek
başına `"https://"` adresin ne için olduğunu söylemez.

## Sık yapılan hatalar

- `"https://"` yer tutucusunu değer sanmak: ilk tuşta kaybolur, hiç kaydedilmez.
- `example.com`'un `https://example.com` olmasını beklemek: değeri kendin düzelt.
- Etiket yerine UrlInput'un yer tutucusuna güvenmek: yer tutucu alanı ekran okuyucuya adlandırmaz.
- Kendi `transform`'unu vermek: kırpmayla değiştirilir; değeri kaydettiğin yerde dönüştür.
