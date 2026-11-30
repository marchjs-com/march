`languageName(code, inLocale?)` bir dilin insan okuyabilir adını verir: `languageName("tr")` "Türkçe",
`languageName("ja")` "日本語", `languageName("tr", "en")` ise "Turkish" döndürür. Adlar tarayıcının
`Intl.DisplayNames`'inden gelir; yani March bir dil adı tablosu taşımaz ve tarayıcının bildiği her dilin bir adı vardır.
`LanguagePicker` girdilerini bununla yazar.

## Parametreler

- `code` — adlandırılacak locale kodu (`"tr"`, `"en-GB"`, `"pt-BR"`).
- `inLocale` — adın yazılacağı dil. Varsayılan: `code`'un kendisi; yani dilin kendi adı, bir dil listesinde konuşanın
  aradığı biçim.

## Dönüş değeri

Bir metin. Tarayıcının adı, ilk harfi o dile göre büyütülmüş olarak (Türkçedeki noktalı ve noktasız "i" `inLocale`'in
kurallarıyla işlenir). Tarayıcı kod için bir ad bilmiyorsa, kod geçerli değilse ya da `Intl.DisplayNames` yoksa (eski
tarayıcı) kodun kendisi döner; fonksiyon hiç hata fırlatmaz.

## Ne zaman kullanılır

- Dil listesindeki etiketler: seçmek için en iyisi kendi adıdır ("Deutsch"); geçerli dildeki ad ikinci satır olarak
  yardımcı olur ("German"). `LanguagePicker` `names="both"` ile ikisini de gösterir.
- Arayüz metinlerini çevirmek için değil: bu yalnızca dilleri adlandırır. Kendi metinlerin için `t` kullan.

## Örnek

```tsx
import { languageName, locale } from "march/i18n";

languageName("tr");            // "Türkçe"
languageName("ja");            // "日本語"
languageName("tr", "en");      // "Turkish"
languageName("xx-unknown");    // "xx-unknown"  (no name known: the code)

function Row(props: { code: string }) {
  // own name, and the name in the active language as a quieter second line
  return <div lang={props.code}>
    <strong>{languageName(props.code)}</strong>
    <small lang={locale()}>{() => languageName(props.code, locale())}</small>
  </div>;
}
```

## Sık yapılan hatalar

- Her tarayıcıda aynı metni beklemek: adlar tarayıcının verisinden gelir; ifade motorlar ve sürümler arasında az da olsa
  değişebilir.
- Sonucu mantıkta sabit bir metinle karşılaştırmak: görüntülemek içindir; kodları karşılaştır.
- Geçerli dili istediğinde ikinci argümanı unutmak: varsayılan dilin kendi adıdır, etkin locale değil.
