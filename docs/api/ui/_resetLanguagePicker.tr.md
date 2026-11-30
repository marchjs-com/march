`_resetLanguagePicker` testler için bir yardımcıdır; uygulama kodunda kullanılmaz. `LanguagePicker`, ilk ziyaret dil
seçimini (`startLocale`) sayfa başına yalnızca bir kez yapar ve bunu modül düzeyinde bir bayrakta tutar.
`_resetLanguagePicker()` bayrağı temizler; böylece oluşturulan sonraki `LanguagePicker`, yeni bir sayfadaki ilk seçici
gibi davranır ve dili yeniden algılar.

## Ne zaman kullanılır

- Her biri bir `LanguagePicker` oluşturup hangi dili uyguladığına (hatırlanan, tarayıcının ya da `default`) bakan
  testlerin arasında. Sıfırlama olmazsa dosyadaki yalnızca ilk test başlangıç seçimini görür.
- Uygulamada değil: orada sayfa başına tek başlangıç tam istediğindir; üst çubuktaki seçicinin yanındaki altbilgi
  seçicisi ikinci kez algılama yapmaz. Dili çalışma anında yeniden seçmek istersen `startLocale()` ya da `setLocale()`
  çağır.

## Nasıl çalışır

Modül tek bir boolean tutar: `started`. `auto`'su false olmayan ilk `LanguagePicker` onu açar ve `startLocale`
çağırır; sonraki seçiciler başlangıcı atlar. `_resetLanguagePicker()` onu tekrar `false` yapar ve bir şey döndürmez.
Etkin dile, saklanan `"march-locale"` değerine ve kayıtlı mesajlara dokunmaz; testin temiz bir başlangıca ihtiyacı
varsa bunları kendin sıfırla (`localStorage.removeItem("march-locale")`, `setLocale("en")`).

## Dönüş değeri

`void`. Parametre almaz.

## Örnek

```ts
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { LanguagePicker, _resetLanguagePicker } from "march/ui";
import { messages, locale } from "march/i18n";

beforeEach(() => {
  _resetLanguagePicker();                    // let the next picker run the start-up again
  localStorage.removeItem("march-locale");   // and forget any earlier choice
});

test("starts in the remembered language", async () => {
  messages("tr", { Hello: "Merhaba" });
  localStorage.setItem("march-locale", "tr");
  LanguagePicker({ languages: ["en", "tr"] });
  await new Promise((r) => setTimeout(r));   // startLocale is async
  assert.equal(locale(), "tr");
});
```

## Sık yapılan hatalar

- Dili "yenilemek" için uygulama kodunda çağırmak: yalnızca bir bayrağı temizler, hiçbir şey uygulamaz.
- Saklanan seçimi unutmak: sıfırlamadan sonra da sonraki seçici `localStorage`'ı okur; önceki testten kalan değer
  tarayıcının dilinden önce gelir.
- Dilin eşzamanlı uygulanmasını beklemek: başlangıç asenkrondur (tembel bir paket yüklenebilir); bir tur bekle ya da
  testte `startLocale`'i kendin `await` et.
