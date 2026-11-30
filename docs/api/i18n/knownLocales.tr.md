`knownLocales()` "bu uygulama hangi dillere sahip?" sorusunu locale kodlarından oluşan bir listeyle yanıtlar.
`LanguagePicker`'a `languages` vermediğinde listelediği, `startLocale`'e `available` vermediğinde seçim yaptığı liste
budur. Kendi dil anahtarını, bir ayarlar sayfasını ya da bir `hreflang` listesini kurarken de kullanabilirsin.

## Ne zaman kullanılır

- Uygulamanın gerçekten sunduğu dillerle tutarlı kalması gereken kendi dil listeni kurarken: eskiyebilecek elle
  yazılmış bir dizi yerine `knownLocales()`.
- Göstermek istediğin kodlar sabit bir sırada ya da mesajı olmayan ek dillerle olacaksa: `LanguagePicker`'a kendi
  `languages` listeni ver.

## Dönüş değeri

Tekrarsız, yeni bir metin dizisi; sırası şöyledir: yedek dil (kaynak metinlerin yazıldığı dil; `setFallbackLocale`
değiştirmediyse `"en"`), sonra `messages()` ile kaydedilen her locale, sonra `loadLocale()` ile kaydedilen her locale;
her biri kayıt sırasıyla. İki yolla da kaydedilen locale bir kez görünür.

Çağrı reaktiftir. Kayıt sürümünü okur; bu yüzden bir etkinin, türetilmiş değerin ya da JSX erişimcisinin içinde, sonradan
bir paket kaydedilince yeniden çalışır. Tembel paket, henüz yüklenmemiş olsa da bilinen sayılır.

## Örnek

```tsx
import { messages, loadLocale, knownLocales, languageName } from "march/i18n";

messages("tr", { Save: "Kaydet" });
loadLocale("de", () => import("./locales/de.js"));

console.log(knownLocales());   // ["en", "tr", "de"]

function LanguageLinks() {
  // re-renders the list if another pack is registered later
  return <ul>
    <For each={() => knownLocales()}>{(code) => <li lang={code}>{languageName(code)}</li>}</For>
  </ul>;
}
```

## Sık yapılan hatalar

- Başlangıçta bir sabite bir kez okuyup sonradan gelen paketlerin görünmesini beklemek: bir erişimcinin içinde çağır.
- Etkin dilin başta olmasını beklemek: sıra kayıt sırasıdır, geçerli locale değil.
- Tarayıcının gösterebildiğine göre süzmesini beklemek: yalnızca kayıtlı locale'leri listeler; tarayıcının dilleriyle
  karşılaştırmak için `matchLocale` kullan.
