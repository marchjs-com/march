`locale`, uygulamanın **etkin dilini tutan sinyaldir**; `"en"`, `"tr"` ya da `"pt-BR"` gibi bir kod. Metin çeviren her şey
(`t`, `messages`, derleyicinin i18n çıktısı) onu okur; bu yüzden değiştiğinde yalnız gösterilen metinler güncellenir ve
sayfanın durumu korunur. Dili bilmek için okursun, değiştirmek için `setLocale()` kullanırsın.

## Ne zaman kullanılır

- Geçerli dili göstermek (dil seçicinin seçili değeri, `<html lang>` benzeri mantık): `locale()`.
- Dile göre biçimlendirmek: bir bağlama içindeki `new Intl.NumberFormat(locale()).format(n)`, dil değişince yeniden biçimlenir.
- Dili değiştirmek: `locale.set("de")` **yazma**; `await setLocale("de")` çağır. Önce tembel paketi yükler, sonra sinyali
  ayarlar ve `<html lang>` ile `<html dir>`'i günceller.
- Yönü (soldan sağa ya da sağdan sola) okumak: `march/i18n`'deki `dir` sinyali.

## Nasıl çalışır

`locale` başlangıçta `navigator.language`'in ilk iki harfiyle oluşturulur (`tr-TR` bir tarayıcı `"tr"` ile başlar; tarayıcı
yoksa `"en"`). Normal bir March sinyalidir: `locale()` okur ve abone olur, `locale.peek()` abone olmadan okur. Sinyal
olduğundan onu okuyan her şey (bir `t` metni, bir tarih biçimi) değişince yeniden çalışır.

`t("key")` metni etkin dilin sözlüğünde arar; o dilde anahtar yoksa temel dili dener (`"pt-BR"` için `"pt"`), sonra yedek
dili (varsayılan `"en"`), en sonda anahtarın kendisini gösterir. Derleyicinin `i18n` seçeneğiyle derlenen yapılarda JSX'te
yazdığın metinler anahtardır ve aynı şekilde aranır.

`<html>`'in `lang` ve `dir` öznitelikleri sinyali değil `setLocale()` yazar. Sinyali doğrudan ayarlamak metinleri değiştirir
ama `<html lang>` olduğu gibi kalır.

## Tür

`Sig<string>`: `peek()` ve `set(v)` olan `() => string` fonksiyonu.

## Örnek

```tsx
import { locale, setLocale, messages, loadLocale, t } from "march/i18n";

messages("en", { greeting: "Hello" });
messages("tr", { greeting: "Merhaba" });
loadLocale("de", () => import("./de.js")); // loaded when first selected

function LanguageSwitch() {
  return <div>
    {/* locale() is live: the text and the selected state follow the signal */}
    <p>{t("greeting")} ({locale()})</p>
    <button on:click={() => setLocale("tr")}>Türkçe</button>
    <button on:click={() => setLocale("de")}>Deutsch</button>
  </div>;
}
```

## Sık yapılan hatalar

- `locale.set("de")` çağırıp `<html lang>` ve tembel paketin neden eksik olduğunu merak etmek: `setLocale` kullan.
- `locale()`'ı modülün en üstünde bir kez okumak (`const lang = locale()`): hiç izlemez. Bir bağlama ya da etki içinde oku.
- İki harfli değer varsaymak: öyle ayarlanırsa `"pt-BR"` olabilir; `locale().startsWith("pt")` ile karşılaştır.
