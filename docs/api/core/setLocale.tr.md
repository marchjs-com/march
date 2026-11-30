`setLocale(loc)` uygulamanın dilini değiştirir. Dil tembel paket olarak kayıtlıysa mesajlarını yükler, `locale` sinyalini
ayarlar ve tarayıcının, ekran okuyucuların ve CSS'in değişikliği görmesi için `<html lang>` ile `<html dir>`'i günceller.
O anda ekranda olan her `t` metni ve her biçimleme pipe'ı yerinde güncellenir: yeniden yükleme yok, bileşenler yeniden
yaratılmaz.

## Ne zaman kullanılır

- Dil seçici ya da açılışta kayıtlı tercihi uygulamak için (`await setLocale(saved ?? "en")`).
- `loadLocale("de", () => import("./de.js"))` ile (`march/i18n`'den) tembel paket kaydettikten sonra: `setLocale("de")`
  ilk çağrıda paketi indirir.
- Güncel dili okumak için bu fonksiyonu değil `locale` sinyalini (`locale()`) kullan.
- Eksik anahtarlar için hangi dilin kullanılacağını seçmek için `setFallbackLocale`.

## Nasıl çalışır

1. `loc` için bir yükleyici kayıtlıysa ve `loc`'un mesajı henüz yoksa yükleyici çağrılıp beklenir; sonucu (modülün
   `default` nesnesi ya da nesnenin kendisi) dilin mesajlarına eklenir. Daha önce yüklenmiş dil yeniden indirilmez.
2. `locale.set(loc)` çalışır. `locale()` okuyan her şey yeniden çalışır: `t`, `{x | date}` gibi pipe'lar, `dir`.
3. `document.documentElement` üzerine `lang="loc"` ve `dir="rtl"` ya da `"ltr"` yazılır. Arapça, İbranice, Farsça, Urduca ve
   birkaç dil sağdan sola yazılır; bu, ilk `-` öncesindeki kısma bakılarak belirlenir. Tarayıcı dışında (test, SSR) bu adım
   atlanır.

Fonksiyon **asenkrondur**: ardından gelen kod yeni dile bağlıysa `await` et. Yükleyici hata fırlatırsa söz reddedilir ve dil
eskisi gibi kalır. March seçimi kalıcı yapmaz ve ilk yüklemeden sonra tarayıcı dilini sezmez: başlangıç dili
`navigator.language`'ın ilk iki harfidir; kullanıcının seçimini saklamak (localStorage, çerez) senin kodunun işidir.

## Parametreler

- `loc` (`string`): `"tr"` ya da `"pt-BR"` gibi dil etiketi. Mesajı olmayan etiket kabul edilir; metinler temel dile, yedek
  dile ve anahtara düşer.

## Dönüş değeri

`Promise<void>`: locale sinyali ve `<html>` öznitelikleri güncellendikten sonra çözülür.

## Örnek

```tsx
import { setLocale, locale, messages } from "march";
import { loadLocale } from "march/i18n";

messages("en", { "Language": "Language" });
loadLocale("tr", () => import("./messages/tr.json"));   // downloaded on first use

function LanguagePicker() {
  const choose = async (loc: string) => {
    await setLocale(loc);                  // loads the pack if needed
    localStorage.setItem("lang", loc);     // remembering the choice is up to you
  };
  return <div>
    <button disabled={locale() === "en"} on:click={() => choose("en")}>English</button>
    <button disabled={locale() === "tr"} on:click={() => choose("tr")}>Türkçe</button>
  </div>;
}
```

## Sık yapılan hatalar

- `await` etmemek: paket inerken `setLocale("de")`'den sonraki satır hâlâ eski dili görür.
- İlk dilin tarayıcıdan türetildiğini unutmak: uygulamanın seçtiğin bir dille başlaması gerekiyorsa açıkça ayarla.
- `setLocale`'in düz metin olarak saklanmış yazıları çevireceğini sanmak: yalnızca `t` ya da derleyicinin i18n yapısının
  ürettiği metinler ve biçimleme pipe'ları değişikliği izler.
